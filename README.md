# Pixel Buddy for Claude Code

A tiny pixel buddy for Claude Code. It hangs out above your prompt, tells you what Claude is up to, and pings you when Claude is done or needs you.

<img src="assets/bar.png" width="560" alt="Buddy above the prompt: Moonwalking…, Needs your OK, Done!, with a pixel battery on the right">

## Install

**Copy this into your terminal:**

```bash
claude plugin install pixel-buddy --marketplace dhruvmorphic-eng/claude-buddy
```

That's it. Buddy shows up in your next Claude Code session.

> **Works in Claude Code** (terminal, the desktop app's Code tab, VS Code and other editors). **Not in regular Claude chat** (claude.ai or the desktop app's Chat tab), which doesn't run plugins.

<details>
<summary>Other ways</summary>

**Inside a Claude Code session**, type:

```
/plugin install pixel-buddy --marketplace dhruvmorphic-eng/claude-buddy
```

Press `y` when it asks to add the marketplace, then Enter.

**In the Claude desktop app**, click **+** next to the prompt box → **Plugins** → **Add marketplace** → paste `dhruvmorphic-eng/claude-buddy` → **Add plugin**.

**Or just ask Claude:** "install the pixel-buddy plugin from dhruvmorphic-eng/claude-buddy".

</details>

## What it does

<img src="assets/moods.png" width="600" alt="Buddy's moods: chilling, working, needs you, done, and sweating when a limit passes 80%">

- **Shows what Claude is doing.** Chilling when idle. While Claude works it walks and cycles silly words every few seconds: *Flibbertigibbeting… Noodling… Moonwalking… Honking…* It hops with a "!" when Claude needs you, and sparkles when it's done.
- **Pings you.** You get a notification when Claude needs your OK, when a longer task finishes, and when you hit 50%, 80% or 95% of a usage limit.
- **Tiny sounds.** A soft 8-bit chirp when Claude needs you or finishes a longer task. `/buddy mute` turns them off, `/buddy unmute` brings them back.
- **Pixel battery.** The battery on the right drains as you use your 5-hour limit, and blinks red when you're nearly out.
- **Follows you around.** On Mac and Windows, a small Buddy floats over whatever app you're in while Claude works, so you know when to come back. Click it to jump to Claude, drag it to move it.
- **`/buddy`** opens a bigger view with your usage and context.

### Hide or bring back the floating Buddy

- **Hide:** right-click it → **Hide for 1 hour** or **Hide**. Or type `/buddy hide`.
- **Bring it back:** type `/buddy show` in Claude Code.

## Remove

```bash
claude plugin uninstall pixel-buddy
```

## Notes

- The floating Buddy needs nothing installed system-wide. On **Mac** it builds itself from `companion/buddy.swift` the first time (about two seconds), using Apple's free command-line tools (`xcode-select --install` if you don't have them). On **Windows** it runs `companion/buddy.ps1` with the PowerShell that comes with Windows. The Windows version is new: if something looks off, open an issue. On **Linux** there's no floating Buddy; everything else works.
- Usage limits appear after Claude's first reply, on Pro and Max plans.
- Want different colours, words or timings? They're constants near the top of `hooks/register.tsx`.
- The plugin is called `pixel-buddy`. Pixel Buddy is a community project, not affiliated with Anthropic.

## Behind the build

I used Wispr Flow to talk Claude Code through the first version, from Buddy’s little hop to the launch video. [Read how I built Pixel Buddy by voice](https://whatithink.blog/posts/pixel-buddy-built-without-a-keyboard/).

## License

MIT
