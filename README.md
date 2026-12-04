# Claude Buddy

A tiny animated pixel buddy that lives right above your prompt in Claude Code. (Plugin name: `pixel-buddy`. A community project, not affiliated with Anthropic.)

```
 ▐▛█▜▌  Moonwalking…
```

## What it does

- **Reacts to your session.** It chills and blinks when idle, walks with "…" dots while Claude works (Flibbertigibbeting…, Noodling…, Moonwalking…, Honking…), hops with a "!" when Claude needs you, and cheers with sparkles when a task is done. A sweat drop appears once a usage limit passes 80%.
- **Pings you.** A native notification when Claude needs your permission or your reply, when a task that ran 10 seconds or longer finishes, and when your 5-hour or weekly limit crosses 50%, 80% or 95% (once per window).
- **Shows your limits.** Run `/buddy` to see your 5-hour and weekly usage with reset countdowns. Limits appear after Claude's first reply, on subscription plans.
- **Follows you around (macOS and Windows).** While Claude is working, waiting on you or just finished, a small Buddy floats over whatever app you're in, with a tiny speech bubble. Click it to jump back to Claude, drag it anywhere, right-click to hide it. It hides while Claude is in front and goes away when Claude closes.
- **Pixel battery.** A tiny battery at the right end of the bar drains as you use your 5-hour limit, and blinks red when it is nearly empty.
- **Bigger view.** Run `/buddy` to open a side pane with a large buddy, usage bars and context fill.

Works in the Claude desktop app (animated SVG) and in the terminal (block-character frames).

The floating Buddy needs nothing installed system-wide:

- **macOS:** built from source on first run (`companion/buddy.swift`, about two seconds) into the plugin's own data folder. Needs Apple's command-line developer tools (`xcode-select --install`).
- **Windows:** runs `companion/buddy.ps1` with the Windows PowerShell that ships with Windows. *New and not yet tested on a real Windows machine; reports welcome.*
- **Linux:** no floating Buddy; everything else works.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install pixel-buddy --marketplace dhruvmorphic-eng/claude-buddy
```

Answer `y` to add the marketplace, then pick a scope.

From a shell:

```
claude plugin install pixel-buddy --marketplace dhruvmorphic-eng/claude-buddy
```

In the Claude desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `dhruvmorphic-eng/claude-buddy`, then **Add plugin**.

## Tweaking

Colours, animation timings and the notification thresholds are constants near the top of `hooks/register.tsx`.

## License

MIT
