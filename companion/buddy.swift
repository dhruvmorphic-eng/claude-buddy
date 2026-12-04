// Pixel Buddy companion (macOS): a tiny floating mascot that shows up over
// your other apps while Claude is working, waiting on you, or just finished.
//
// The pixel-buddy plugin builds this file with `swiftc` on first run and
// starts it while Claude is open. It exits when Claude does. Nothing to install.
//
// Usage: buddy <state.json> [--snapshot out.png [hover]]
import AppKit

// MARK: - State written by the plugin

struct Limit: Decodable { let label: String; let percent: Double; let resets: String? }
struct BuddyState: Decodable {
    var mood: String = "idle"
    var line: String = ""
    var limits: [Limit] = []
    var context: Double? = nil
}

let args = CommandLine.arguments
guard args.count >= 2 else { FileHandle.standardError.write("usage: buddy <state.json>\n".data(using: .utf8)!); exit(2) }
let statePath = args[1]
let claudeBundle = "com.anthropic.claudefordesktop"

let orange = NSColor(srgbRed: 0xD9/255, green: 0x77/255, blue: 0x57/255, alpha: 1)
let eyeColor = NSColor(srgbRed: 0x1F/255, green: 0x1E/255, blue: 0x1D/255, alpha: 1)
let gold = NSColor(srgbRed: 0xF2/255, green: 0xC9/255, blue: 0x4C/255, alpha: 1)
let sky = NSColor(srgbRed: 0x56/255, green: 0xCC/255, blue: 0xF2/255, alpha: 1)

func loadState() -> BuddyState? {
    guard let data = FileManager.default.contents(atPath: statePath) else { return nil }
    return try? JSONDecoder().decode(BuddyState.self, from: data)
}

// MARK: - The view

final class BuddyView: NSView {
    var state = BuddyState()
    var frameNo = 0
    var hovering = false
    var walkX: CGFloat = 0
    var walkDir: CGFloat = 1
    private var dragStart: NSPoint?
    private var dragged = false

    let px: CGFloat = 5
    let creatureW: CGFloat = 14
    let creatureH: CGFloat = 7

    override var isFlipped: Bool { true }

    override func updateTrackingAreas() {
        trackingAreas.forEach(removeTrackingArea)
        addTrackingArea(NSTrackingArea(rect: bounds, options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect], owner: self))
    }
    override func mouseEntered(with event: NSEvent) { hovering = true; needsDisplay = true }
    override func mouseExited(with event: NSEvent) { hovering = false; needsDisplay = true }

    var isHot: Bool { state.limits.contains { $0.percent >= 80 } }

    func tick() {
        frameNo += 1
        if state.mood == "busy" {
            walkX += walkDir * 2
            if abs(walkX) > 20 { walkDir *= -1 }
        } else {
            walkX += (0 - walkX) * 0.3
        }
        needsDisplay = true
    }

    override func draw(_ dirtyRect: NSRect) {
        guard let ctx = NSGraphicsContext.current?.cgContext else { return }
        ctx.setShouldAntialias(false)
        let m = state.mood
        let f = frameNo

        let cw = creatureW * px
        let baseX = (bounds.width - cw) / 2 + walkX
        var baseY = bounds.height - creatureH * px - 4 - px * 2
        switch m {
        case "idle": if (f / 5) % 2 == 1 { baseY -= px * 0.5 }
        case "busy": if f % 2 == 1 { baseY -= px * 0.5 }
        case "waiting", "done": if (f / 3) % 2 == 0 { baseY -= px * 1.5 }
        default: break
        }

        func rect(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ c: NSColor) {
            c.setFill()
            NSRect(x: baseX + x * px, y: baseY + y * px, width: w * px, height: h * px).fill()
        }

        NSColor.black.withAlphaComponent(0.18).setFill()
        NSBezierPath(ovalIn: NSRect(x: (bounds.width - cw) / 2 + walkX + px, y: bounds.height - px * 2 - 2, width: cw - px * 2, height: px)).fill()

        let armDy: CGFloat = (m == "waiting" || m == "done") && (f / 2) % 2 == 0 ? -1 : 0
        rect(0, 2 + armDy, 2, 1, orange)
        rect(12, 2 + armDy, 2, 1, orange)
        rect(2, 0, 10, 5, orange)
        if m == "done" {
            for (x, y) in [(3, 2), (4, 1), (5, 2), (8, 2), (9, 1), (10, 2)] { rect(CGFloat(x), CGFloat(y), 1, 1, eyeColor) }
        } else if m == "idle" && f % 30 >= 28 {
            rect(4, 2, 1, 0.4, eyeColor); rect(9, 2, 1, 0.4, eyeColor)
        } else {
            rect(4, 1, 1, 2, eyeColor); rect(9, 1, 1, 2, eyeColor)
        }
        let upA = m == "busy" && f % 2 == 0, upB = m == "busy" && f % 2 == 1
        for x: CGFloat in [3, 8] { rect(x, 5, 1, upA ? 1.4 : 2, orange) }
        for x: CGFloat in [5, 10] { rect(x, 5, 1, upB ? 1.4 : 2, orange) }

        if m == "busy" {
            for i in 0...2 { rect(4 + CGFloat(i) * 2.5, -2.5, 1, 1, orange.withAlphaComponent(i <= (f / 2) % 3 ? 1 : 0.2)) }
        }
        if m == "done" && f % 4 < 2 {
            rect(-1, -3, 1, 3, gold); rect(-2, -2, 3, 1, gold)
            rect(14, -4, 1, 3, gold); rect(13, -3, 3, 1, gold)
        }
        if isHot {
            rect(12.5, -1 + CGFloat(f % 10) * 0.3, 1, 1.4, sky.withAlphaComponent(1 - CGFloat(f % 10) / 12))
        }

        drawBubble(above: baseY - px * 3)
    }

    func drawBubble(above creatureTop: CGFloat) {
        var lines: [(String, NSColor, Bool)] = [(state.line, .labelColor, true)]
        if hovering {
            for l in state.limits {
                let pct = Int(l.percent.rounded())
                let bar = String(repeating: "▰", count: min(10, pct / 10)) + String(repeating: "▱", count: max(0, 10 - pct / 10))
                let tail = (l.resets ?? "").isEmpty ? "" : " · \(l.resets!)"
                lines.append(("\(l.label.replacingOccurrences(of: " limit", with: ""))  \(bar) \(pct)%\(tail)", .secondaryLabelColor, false))
            }
            if let c = state.context { lines.append(("Context  \(Int(c.rounded()))%", .secondaryLabelColor, false)) }
        }
        let attrs = lines.filter { !$0.0.isEmpty }.map { text, color, bold in
            NSAttributedString(string: text, attributes: [
                .font: bold ? NSFont.systemFont(ofSize: 12, weight: .semibold) : NSFont.monospacedSystemFont(ofSize: 10.5, weight: .regular),
                .foregroundColor: color,
            ])
        }
        if attrs.isEmpty { return }
        let w = min(bounds.width - 8, (attrs.map { $0.size().width }.max() ?? 0) + 20)
        let h = attrs.reduce(0) { $0 + $1.size().height + 2 } + 10
        let x = (bounds.width - w) / 2
        let y = max(2, creatureTop - h - 8)
        let box = NSRect(x: x, y: y, width: w, height: h)

        NSGraphicsContext.current?.cgContext.setShouldAntialias(true)
        let path = NSBezierPath(roundedRect: box, xRadius: 9, yRadius: 9)
        path.move(to: NSPoint(x: bounds.width / 2 - 6, y: box.maxY))
        path.line(to: NSPoint(x: bounds.width / 2, y: box.maxY + 6))
        path.line(to: NSPoint(x: bounds.width / 2 + 6, y: box.maxY))
        NSColor.windowBackgroundColor.withAlphaComponent(0.96).setFill()
        path.fill()
        (state.mood == "waiting" ? orange : NSColor.separatorColor).setStroke()
        path.lineWidth = state.mood == "waiting" ? 1.5 : 1
        path.stroke()

        var ty = box.minY + 5
        for a in attrs {
            a.draw(at: NSPoint(x: box.minX + 10, y: ty))
            ty += a.size().height + 2
        }
    }

    // Drag to move, click to jump to Claude, right-click to hide.
    override func mouseDown(with event: NSEvent) { dragStart = event.locationInWindow; dragged = false }
    override func mouseDragged(with event: NSEvent) {
        guard let start = dragStart, let win = window else { return }
        let p = event.locationInWindow
        let dx = p.x - start.x, dy = p.y - start.y
        if abs(dx) + abs(dy) > 2 { dragged = true }
        win.setFrameOrigin(NSPoint(x: win.frame.origin.x + dx, y: win.frame.origin.y + dy))
    }
    override func mouseUp(with event: NSEvent) {
        if dragged, let o = window?.frame.origin {
            UserDefaults.standard.set([o.x, o.y], forKey: "pixelBuddyOrigin")
        } else {
            openClaude()
        }
        dragStart = nil
    }
    override func rightMouseDown(with event: NSEvent) {
        let menu = NSMenu()
        menu.addItem(withTitle: "Open Claude", action: #selector(openClaude), keyEquivalent: "").target = self
        menu.addItem(.separator())
        menu.addItem(withTitle: "Hide Buddy until Claude restarts", action: #selector(hideForGood), keyEquivalent: "").target = self
        NSMenu.popUpContextMenu(menu, with: event, for: self)
    }
    @objc func openClaude() {
        if let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: claudeBundle) {
            NSWorkspace.shared.openApplication(at: url, configuration: .init())
        }
    }
    @objc func hideForGood() { exit(3) }
}

// MARK: - Snapshot mode, for checking the drawing without a window

if let i = args.firstIndex(of: "--snapshot"), i + 1 < args.count {
    let v = BuddyView(frame: NSRect(x: 0, y: 0, width: 280, height: 140))
    if let s = loadState() { v.state = s }
    v.hovering = args.contains("hover")
    v.appearance = NSAppearance(named: .aqua)
    let rep = v.bitmapImageRepForCachingDisplay(in: v.bounds)!
    v.cacheDisplay(in: v.bounds, to: rep)
    try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: args[i + 1]))
    exit(0)
}

// MARK: - One buddy at a time, across all Claude sessions

let lockFD = open(statePath + ".lock", O_CREAT | O_RDWR, 0o644)
if lockFD < 0 || flock(lockFD, LOCK_EX | LOCK_NB) != 0 { exit(0) }
let parentAtStart = getppid()

// MARK: - App

final class AppDelegate: NSObject, NSApplicationDelegate {
    var panel: NSPanel!
    let view = BuddyView()
    var lastMTime: Date?
    var claudeInFront = false

    func applicationDidFinishLaunching(_ note: Notification) {
        let size = NSSize(width: 280, height: 140)
        let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        var origin = NSPoint(x: screen.maxX - size.width - 16, y: screen.minY + 8)
        if let saved = UserDefaults.standard.array(forKey: "pixelBuddyOrigin") as? [CGFloat], saved.count == 2 {
            origin = NSPoint(x: saved[0], y: saved[1])
        }

        panel = NSPanel(contentRect: NSRect(origin: origin, size: size),
                        styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        panel.hidesOnDeactivate = false
        panel.contentView = view

        Timer.scheduledTimer(withTimeInterval: 0.16, repeats: true) { [weak self] _ in self?.view.tick() }
        Timer.scheduledTimer(withTimeInterval: 0.4, repeats: true) { [weak self] _ in self?.reload() }

        NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main) { [weak self] n in
            let app = n.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication
            self?.claudeInFront = app?.bundleIdentifier == claudeBundle
            self?.updateVisibility()
        }
        claudeInFront = NSWorkspace.shared.frontmostApplication?.bundleIdentifier == claudeBundle
        reload()
        updateVisibility()
    }

    // Shown only while Claude has something going on and you're in another app.
    func updateVisibility() {
        let show = !claudeInFront && view.state.mood != "idle"
        if show { if !panel.isVisible { panel.orderFrontRegardless() } } else if panel.isVisible { panel.orderOut(nil) }
    }

    func reload() {
        if getppid() != parentAtStart { exit(0) } // Claude went away
        guard let attrs = try? FileManager.default.attributesOfItem(atPath: statePath),
              let mtime = attrs[.modificationDate] as? Date else { return }
        if mtime == lastMTime { return }
        lastMTime = mtime
        if let s = loadState() {
            view.state = s
            view.needsDisplay = true
            updateVisibility()
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let delegate = AppDelegate()
app.delegate = delegate
app.run()
