# Pixel Buddy companion (Windows): a tiny floating mascot that shows up over
# your other apps while Claude is working, waiting on you, or just finished.
#
# The pixel-buddy plugin starts this with the built-in Windows PowerShell while
# Claude is open, and it exits when Claude does. Nothing to install.
#
# Usage: powershell -STA -File buddy.ps1 <state.txt> [claudePid]
# state.txt holds three lines: mood (idle|busy|waiting|done), hot (0|1), text.
param([string]$StatePath, [int]$ClaudePid = 0)

# One buddy at a time, across all Claude sessions.
$created = $false
$mutex = New-Object System.Threading.Mutex($true, 'Local\PixelBuddyCompanion', [ref]$created)
if (-not $created) { exit 0 }

$source = @'
using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

public class PixelBuddyForm : Form
{
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd, int cmd);

    static readonly Color Orange = Color.FromArgb(0xD9, 0x77, 0x57);
    static readonly Color OrangeDim = Color.FromArgb(0x6E, 0x45, 0x38);
    static readonly Color EyeColor = Color.FromArgb(0x1F, 0x1E, 0x1D);
    static readonly Color Gold = Color.FromArgb(0xF2, 0xC9, 0x4C);
    static readonly Color Sky = Color.FromArgb(0x56, 0xCC, 0xF2);
    static readonly Color PillFill = Color.FromArgb(0x2A, 0x2A, 0x28);
    static readonly Color PillEdge = Color.FromArgb(0x4A, 0x4A, 0x47);
    static readonly Color Key = Color.FromArgb(1, 2, 3); // drawn as see-through

    const float Px = 5f;

    readonly string statePath;
    readonly int claudePid;
    string mood = "idle";
    string text = "";
    bool hot = false;
    bool hiddenCache = false;
    DateTime lastWrite = DateTime.MinValue;
    int frame = 0;
    float walkX = 0f;
    float walkDir = 1f;
    Point dragStart;
    bool dragging = false;
    bool dragged = false;
    readonly Font font = new Font("Segoe UI", 9f, FontStyle.Bold);

    public PixelBuddyForm(string statePath, int claudePid)
    {
        this.statePath = statePath;
        this.claudePid = claudePid;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        Size = new Size(280, 140);
        BackColor = Key;
        TransparencyKey = Key;
        DoubleBuffered = true;

        Rectangle wa = Screen.PrimaryScreen.WorkingArea;
        Location = new Point(wa.Right - Width - 16, wa.Bottom - Height - 8);
        LoadPosition();

        ContextMenuStrip menu = new ContextMenuStrip();
        menu.Items.Add("Open Claude", null, delegate { OpenClaude(); });
        menu.Items.Add("Hide for 1 hour", null, delegate { SetHidden(DateTimeOffset.UtcNow.AddHours(1).ToUnixTimeSeconds().ToString()); Hide(); });
        menu.Items.Add("Hide (type /buddy show to bring back)", null, delegate { SetHidden("forever"); Hide(); });
        ContextMenuStrip = menu;

        Timer timer = new Timer();
        timer.Interval = 160;
        timer.Tick += delegate { OnTick(); };
        timer.Start();
        Reload();
    }

    protected override bool ShowWithoutActivation { get { return true; } }

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams cp = base.CreateParams;
            cp.ExStyle |= 0x08000000 | 0x00000080 | 0x00000008; // no-activate, tool window, topmost
            return cp;
        }
    }

    void OnTick()
    {
        frame++;
        if (frame % 3 == 0) { Reload(); hiddenCache = IsHidden(); }
        if (frame % 30 == 0) CheckClaudeAlive();
        if (mood == "busy")
        {
            walkX += walkDir * 2f;
            if (Math.Abs(walkX) > 20f) walkDir = -walkDir;
        }
        else
        {
            walkX += (0f - walkX) * 0.3f;
        }
        UpdateVisibility();
        if (Visible) Invalidate();
    }

    void Reload()
    {
        try
        {
            FileInfo fi = new FileInfo(statePath);
            if (!fi.Exists || fi.LastWriteTimeUtc == lastWrite) return;
            string[] lines = File.ReadAllLines(statePath, Encoding.UTF8);
            lastWrite = fi.LastWriteTimeUtc;
            mood = lines.Length > 0 ? lines[0].Trim() : "idle";
            hot = lines.Length > 1 && lines[1].Trim() == "1";
            text = lines.Length > 2 ? lines[2] : "";
        }
        catch (IOException) { /* being written; try again next tick */ }
        catch (UnauthorizedAccessException) { }
    }

    void CheckClaudeAlive()
    {
        if (claudePid <= 0) return;
        try
        {
            if (Process.GetProcessById(claudePid).HasExited) Environment.Exit(0);
        }
        catch (ArgumentException) { Environment.Exit(0); } // no such process: Claude is gone
        catch (Exception) { } // can't tell (access denied): keep going
    }

    static bool ClaudeInFront()
    {
        try
        {
            uint pid;
            GetWindowThreadProcessId(GetForegroundWindow(), out pid);
            return string.Equals(Process.GetProcessById((int)pid).ProcessName, "claude", StringComparison.OrdinalIgnoreCase);
        }
        catch { return false; }
    }

    // Hiding: "<state>.hidden" holds "forever" or a unix time to hide until.
    // The plugin's /buddy show and /buddy hide write the same file.
    bool IsHidden()
    {
        try
        {
            string path = statePath + ".hidden";
            if (!File.Exists(path)) return false;
            string s = File.ReadAllText(path).Trim();
            if (s.Length == 0) return false;
            if (s == "forever") return true;
            long until;
            if (long.TryParse(s, out until)) return DateTimeOffset.UtcNow.ToUnixTimeSeconds() < until;
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        return false;
    }

    void SetHidden(string value)
    {
        try { File.WriteAllText(statePath + ".hidden", value); } catch { }
    }

    void UpdateVisibility()
    {
        bool show = mood != "idle" && !hiddenCache && !ClaudeInFront();
        if (show && !Visible) { Show(); TopMost = true; }
        else if (!show && Visible) Hide();
    }

    static void OpenClaude()
    {
        foreach (Process p in Process.GetProcessesByName("claude"))
        {
            if (p.MainWindowHandle != IntPtr.Zero)
            {
                ShowWindow(p.MainWindowHandle, 9); // restore
                SetForegroundWindow(p.MainWindowHandle);
                return;
            }
        }
    }

    void Fill(Graphics g, float bx, float by, float x, float y, float w, float h, Color c)
    {
        using (SolidBrush b = new SolidBrush(c)) g.FillRectangle(b, bx + x * Px, by + y * Px, w * Px, h * Px);
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        Graphics g = e.Graphics;
        g.SmoothingMode = SmoothingMode.None;
        int f = frame;

        float cw = 14f * Px;
        float bx = (Width - cw) / 2f + walkX;
        float by = Height - 7f * Px - 4f - Px * 2f;
        if (mood == "busy" && f % 2 == 1) by -= Px * 0.5f;
        if ((mood == "waiting" || mood == "done") && (f / 3) % 2 == 0) by -= Px * 1.5f;

        float armDy = ((mood == "waiting" || mood == "done") && (f / 2) % 2 == 0) ? -1f : 0f;
        Fill(g, bx, by, 0, 2 + armDy, 2, 1, Orange);
        Fill(g, bx, by, 12, 2 + armDy, 2, 1, Orange);
        Fill(g, bx, by, 2, 0, 10, 5, Orange);

        if (mood == "done")
        {
            int[,] eyes = { { 3, 2 }, { 4, 1 }, { 5, 2 }, { 8, 2 }, { 9, 1 }, { 10, 2 } };
            for (int i = 0; i < 6; i++) Fill(g, bx, by, eyes[i, 0], eyes[i, 1], 1, 1, EyeColor);
        }
        else
        {
            Fill(g, bx, by, 4, 1, 1, 2, EyeColor);
            Fill(g, bx, by, 9, 1, 1, 2, EyeColor);
        }

        bool upA = mood == "busy" && f % 2 == 0;
        bool upB = mood == "busy" && f % 2 == 1;
        Fill(g, bx, by, 3, 5, 1, upA ? 1.4f : 2f, Orange);
        Fill(g, bx, by, 8, 5, 1, upA ? 1.4f : 2f, Orange);
        Fill(g, bx, by, 5, 5, 1, upB ? 1.4f : 2f, Orange);
        Fill(g, bx, by, 10, 5, 1, upB ? 1.4f : 2f, Orange);

        if (mood == "busy")
        {
            for (int i = 0; i <= 2; i++) Fill(g, bx, by, 4 + i * 2.5f, -2.5f, 1, 1, i <= (f / 2) % 3 ? Orange : OrangeDim);
        }
        if (mood == "done" && f % 4 < 2)
        {
            Fill(g, bx, by, -1, -3, 1, 3, Gold); Fill(g, bx, by, -2, -2, 3, 1, Gold);
            Fill(g, bx, by, 14, -4, 1, 3, Gold); Fill(g, bx, by, 13, -3, 3, 1, Gold);
        }
        if (hot)
        {
            Fill(g, bx, by, 12.5f, -1f + (f % 10) * 0.3f, 1, 1.4f, Sky);
        }

        DrawPill(g, by - Px * 3f, bx + cw / 2f);
    }

    void DrawPill(Graphics g, float creatureTop, float centerX)
    {
        if (string.IsNullOrEmpty(text)) return;
        SizeF size = g.MeasureString(text, font);
        float w = Math.Min(Width - 8f, size.Width + 16f);
        float h = size.Height + 6f;
        float x = Math.Min(Math.Max(4f, centerX - w / 2f), Width - w - 4f);
        float y = Math.Max(2f, creatureTop - h - 6f);
        float r = h / 2f;

        using (GraphicsPath path = new GraphicsPath())
        {
            path.AddArc(x, y, h, h, 90, 180);
            path.AddArc(x + w - h, y, h, h, 270, 180);
            path.CloseFigure();
            using (SolidBrush b = new SolidBrush(PillFill)) g.FillPath(b, path);
            using (Pen p = new Pen(mood == "waiting" ? Orange : PillEdge, mood == "waiting" ? 1.5f : 1f)) g.DrawPath(p, path);
        }
        g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
        using (SolidBrush tb = new SolidBrush(Color.White))
            g.DrawString(text, font, tb, x + (w - size.Width) / 2f, y + 3f);
    }

    protected override void OnMouseDown(MouseEventArgs e)
    {
        if (e.Button == MouseButtons.Left) { dragStart = e.Location; dragging = true; dragged = false; }
        base.OnMouseDown(e);
    }

    protected override void OnMouseMove(MouseEventArgs e)
    {
        if (dragging)
        {
            int dx = e.X - dragStart.X, dy = e.Y - dragStart.Y;
            if (Math.Abs(dx) + Math.Abs(dy) > 2) dragged = true;
            if (dragged) Location = new Point(Left + dx, Top + dy);
        }
        base.OnMouseMove(e);
    }

    protected override void OnMouseUp(MouseEventArgs e)
    {
        if (e.Button == MouseButtons.Left && dragging)
        {
            dragging = false;
            if (dragged) SavePosition(); else OpenClaude();
        }
        base.OnMouseUp(e);
    }

    void LoadPosition()
    {
        try
        {
            string[] xy = File.ReadAllText(statePath + ".pos").Split(',');
            Point p = new Point(int.Parse(xy[0]), int.Parse(xy[1]));
            foreach (Screen s in Screen.AllScreens)
                if (s.WorkingArea.Contains(p)) { Location = p; return; }
        }
        catch { }
    }

    void SavePosition()
    {
        try { File.WriteAllText(statePath + ".pos", Left + "," + Top); } catch { }
    }

    public static void Run(string statePath, int claudePid)
    {
        Application.EnableVisualStyles();
        PixelBuddyForm form = new PixelBuddyForm(statePath, claudePid);
        form.CreateControl();
        Application.Run(new ApplicationContext());
        GC.KeepAlive(form);
    }
}
'@

Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition $source
[PixelBuddyForm]::Run($StatePath, $ClaudePid)
[GC]::KeepAlive($mutex)
