import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Limit, Mood } from '../types'

const P = 'pixel-buddy'
const PANE = 'pixel-buddy'

const mood = atom({ plugin: 'pixel-buddy', key: 'mood' } as const, 'idle' as Mood)
const waitingFor = atom({ plugin: 'pixel-buddy', key: 'waitingFor' } as const, null as string | null)
const limits = atom({ plugin: 'pixel-buddy', key: 'limits' } as const, [] as Limit[])
const contextPercent = atom({ plugin: 'pixel-buddy', key: 'contextPercent' } as const, null as number | null)
const notified = atom({ plugin: 'pixel-buddy', key: 'notified' } as const, [] as string[])
const word = atom({ plugin: 'pixel-buddy', key: 'word' } as const, 'Working')
const frame = atom({ plugin: 'pixel-buddy', key: 'frame' } as const, 0)
// true once Buddy has sat idle for IDLE_NUDGE_MS: "Chilling" turns into "Let's get Clauding"
const idleLong = atom({ plugin: 'pixel-buddy', key: 'idleLong' } as const, false)
const IDLE_NUDGE_MS = 10_000
const DONE_TEXT = "Claude's Plan"

const WORKING_WORDS = [
  'Flibbertigibbeting',
  'Booping',
  'Noodling',
  'Moonwalking',
  'Clauding',
  'Whatchamacalliting',
  'Dilly-dallying',
  'Honking',
  'Accomplishing',
  'Actioning',
  'Baking',
  'Choreographing',
  'Cultivating',
  'Fermenting',
  'Jerking',
  'Gaslighting',
  'Incubating',
  'Puzzling',
  'Quantumizing',
  'Zigzagging',
]

function nextWord(current: string): string {
  const others = WORKING_WORDS.filter(w => w !== current)
  return others[Math.floor(Math.random() * others.length)] ?? 'Working'
}

const ORANGE = '#D97757'
const EYE = '#1F1E1D'
const THRESHOLDS = [50, 80, 95]
const DONE_NOTIFY_AFTER_MS = 10_000

// ── the creature, as pixels on a 14 × 7 grid ──────────────────────────────
type Px = [x: number, y: number, w: number, h: number]
const BODY: Px = [2, 0, 10, 5]
const ARM_L: Px = [0, 2, 2, 1]
const ARM_R: Px = [12, 2, 2, 1]
const EYES: Px[] = [[4, 1, 1, 2], [9, 1, 1, 2]]
const HAPPY_EYES: Px[] = [[3, 2, 1, 1], [4, 1, 1, 1], [5, 2, 1, 1], [8, 2, 1, 1], [9, 1, 1, 1], [10, 2, 1, 1]]
const LEGS_A: Px[] = [[3, 5, 1, 2], [8, 5, 1, 2]]
const LEGS_B: Px[] = [[5, 5, 1, 2], [10, 5, 1, 2]]

const rect = ([x, y, w, h]: Px, fill: string, cls = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${cls ? ` class="${cls}"` : ''}/>`

function svg(m: Mood, isHot: boolean): string {
  const eyes = m === 'done' ? HAPPY_EYES.map(p => rect(p, EYE)).join('') : EYES.map(p => rect(p, EYE, 'eye')).join('')
  const bubble =
    m === 'waiting'
      ? `<g class="bubble"><rect x="12" y="-5" width="5" height="5" rx="1" fill="#FFFFFF" stroke="${ORANGE}" stroke-width="0.4"/><rect x="14" y="-4" width="1" height="2" fill="${ORANGE}"/><rect x="14" y="-1.5" width="1" height="0.8" fill="${ORANGE}"/></g>`
      : ''
  const dots =
    m === 'busy'
      ? `<g class="dots"><rect class="d1" x="4" y="-3" width="1" height="1" fill="${ORANGE}"/><rect class="d2" x="6.5" y="-3" width="1" height="1" fill="${ORANGE}"/><rect class="d3" x="9" y="-3" width="1" height="1" fill="${ORANGE}"/></g>`
      : ''
  const sparkles =
    m === 'done'
      ? `<g class="spark s1"><rect x="-1" y="-3" width="1" height="3" fill="#F2C94C"/><rect x="-2" y="-2" width="3" height="1" fill="#F2C94C"/></g><g class="spark s2"><rect x="14" y="-4" width="1" height="3" fill="#F2C94C"/><rect x="13" y="-3" width="3" height="1" fill="#F2C94C"/></g>`
      : ''
  const sweat = isHot ? `<rect class="sweat" x="12.5" y="-1" width="1" height="1.4" rx="0.4" fill="#56CCF2"/>` : ''

  const css = `
    .all{animation:${m === 'waiting' ? 'hop .8s' : m === 'busy' ? 'bob .5s' : m === 'done' ? 'hop 1.2s' : 'bob 1.6s'} steps(1) infinite}
    @keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-.5px)}}
    @keyframes hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-1.5px)}60%{transform:translateY(-.5px)}}
    .eye{transform-box:fill-box;transform-origin:center;animation:blink 3.4s infinite}
    @keyframes blink{0%,90%,100%{transform:scaleY(1)}93%,96%{transform:scaleY(.15)}}
    .la{animation:${m === 'busy' ? 'step .3s steps(1) infinite' : 'none'}}
    .lb{animation:${m === 'busy' ? 'step .3s steps(1) infinite reverse' : 'none'}}
    @keyframes step{0%{transform:translateY(0)}50%{transform:translateY(-.6px)}}
    .arms{animation:${m === 'waiting' || m === 'done' ? 'wave .4s steps(1) infinite' : 'none'}}
    @keyframes wave{0%{transform:translateY(0)}50%{transform:translateY(-1px)}}
    .d1,.d2,.d3{animation:dot 1.2s steps(1) infinite}.d2{animation-delay:.2s}.d3{animation-delay:.4s}
    @keyframes dot{0%,100%{opacity:.15}30%{opacity:1}}
    .bubble{animation:pop 1s steps(1) infinite}
    @keyframes pop{0%,100%{opacity:1}50%{opacity:.6}}
    .spark{animation:twinkle .9s steps(1) infinite}.s2{animation-delay:.45s}
    @keyframes twinkle{0%,100%{opacity:1}50%{opacity:0}}
    .sweat{animation:drip 1.4s linear infinite}
    @keyframes drip{0%{transform:translateY(0);opacity:1}80%{transform:translateY(3px);opacity:.8}100%{transform:translateY(3px);opacity:0}}
    @media (prefers-reduced-motion:reduce){*{animation:none!important}}
  `

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 13" shape-rendering="crispEdges"><style>${css}</style><g transform="translate(3 5)"><g class="all">${bubble}${dots}${sparkles}${sweat}<g class="arms">${rect(ARM_L, ORANGE)}${rect(ARM_R, ORANGE)}</g>${rect(BODY, ORANGE)}${eyes}<g class="la">${LEGS_A.map(p => rect(p, ORANGE)).join('')}</g><g class="lb">${LEGS_B.map(p => rect(p, ORANGE)).join('')}</g></g></g></svg>`
}

// ── pixel battery: what's left of the 5-hour limit ─────────────────────────
function batteryCells(used: number): number {
  return Math.max(0, Math.min(5, Math.ceil((100 - used) / 20)))
}
function batterySvg(used: number): string {
  const left = batteryCells(used)
  const fill = left <= 1 ? '#E5484D' : ORANGE
  let cells = ''
  for (let i = 0; i < 5; i++) {
    cells += `<rect x="${2 + i * 3}" y="2" width="2" height="4" fill="${fill}" opacity="${i < left ? 1 : 0.18}"/>`
  }
  const blink = left <= 1 ? '<style>.b{animation:b 1s steps(1) infinite}@keyframes b{50%{opacity:.35}}</style>' : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 8" shape-rendering="crispEdges">${blink}<g class="b"><rect x="0.5" y="0.5" width="17" height="7" fill="none" stroke="${fill}" stroke-opacity=".7"/><rect x="18" y="2.5" width="1.5" height="3" fill="${fill}" fill-opacity=".7"/>${cells}</g></svg>`
}

// ── terminal frames: the same grid, two characters a pixel ────────────────
function grid(m: Mood, f: number): string[][] {
  const W = 14
  const H = 10 // 2 rows of headroom + 7 creature + 1 for bobbing
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill(' '))
  const lift = (m === 'idle' && f % 2 === 1) || ((m === 'waiting' || m === 'done') && f % 2 === 0) ? 1 : 0
  const paint = ([x, y, w, h]: Px, c: string, dy = 0) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const yy = y + j + 2 - lift + dy
      if (yy >= 0 && yy < H && x + i >= 0 && x + i < W) g[yy]![x + i] = c
    }
  }
  const armDy = (m === 'waiting' || m === 'done') && f % 2 === 0 ? -1 : 0
  paint(ARM_L, 'o', armDy)
  paint(ARM_R, 'o', armDy)
  paint(BODY, 'o')
  const blink = m === 'idle' && f % 8 === 7
  if (m === 'done') HAPPY_EYES.forEach(p => paint(p, 'e'))
  else if (!blink) EYES.forEach(p => paint(p, 'e'))
  else EYES.forEach(([x]) => paint([x, 2, 1, 1], 'e'))
  const legUp = m === 'busy' ? f % 2 : -1
  LEGS_A.forEach(([x, y, w, h]) => paint(legUp === 0 ? [x, y, w, h - 1] : [x, y, w, h], 'o'))
  LEGS_B.forEach(([x, y, w, h]) => paint(legUp === 1 ? [x, y, w, h - 1] : [x, y, w, h], 'o'))
  if (m === 'waiting' && f % 2 === 0) { g[0]![13] = "!"; g[1]![13] = "!" }
  if (m === 'busy') for (let i = 0; i <= f % 3; i++) g[0]![4 + i * 2] = '.'
  return g
}

// ── words ─────────────────────────────────────────────────────────────────
const KIND: Record<string, string> = { five_hour: '5-hour limit', seven_day: 'Weekly limit', spend_limit: 'Spend limit' }
const kindName = (k: string) => KIND[k] ?? k.replace(/_/g, ' ')

function untilText(iso: string | undefined, now: number): string {
  if (!iso) return ''
  const ms = Date.parse(iso) - now
  if (!Number.isFinite(ms) || ms <= 0) return ' · resetting'
  const mins = Math.round(ms / 60000)
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  return ` · resets in ${d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`}`
}

function moodLine(m: Mood, w: string | null): string {
  if (m === 'busy') return 'Working on it…'
  if (m === 'done') return DONE_TEXT
  if (m === 'waiting') return w === 'permission prompt' ? 'Needs your permission!' : w === 'input needed' ? 'Waiting for your reply' : `Waiting on you (${w ?? 'input'})`
  return 'Chilling. Give me something to do.'
}

function shortMood(m: Mood, w: string | null, busyWord = 'Working', isIdleLong = false): string {
  if (m === 'busy') return `${busyWord}…`
  if (m === 'done') return DONE_TEXT
  if (m === 'waiting') return w === 'permission prompt' ? 'Needs your OK' : 'Your turn'
  return isIdleLong ? "Let's get Clauding" : 'Chilling'
}

// A window whose reset time has passed is empty again, even before Claude's next reply says so.
function afterResets(ls: readonly Limit[], now: number): Limit[] {
  return ls.map(l => (l.resetsAt && Date.parse(l.resetsAt) <= now ? { ...l, percentUsed: 0 } : l))
}

// Claude Code only learns the limits from a reply, so a new chat starts with none.
// Every chat saves its latest reading in the store; a new chat starts from that one,
// and open chats pick up each other's readings once a minute.
async function refreshLimits($: any) {
  try {
    const now = await $.clock.now()
    let next = await read($, limits)
    let own: Limit[] = []
    try { own = (await $.session.usage())?.rateLimits ?? [] } catch {}
    const shared = (await $.store.get('lastLimits')) as { at: number; limits: Limit[] } | undefined
    // Every chat writes its readings to the store, so the store holds the newest one.
    if (shared?.limits?.length) next = shared.limits
    else if (own.length) next = own
    next = afterResets(next, now)
    const prev = await read($, limits)
    if (JSON.stringify(next) !== JSON.stringify(prev)) {
      await update($, limits, () => next)
      await publish($)
    }
  } catch {}
}

// ── mood changes ─────────────────────────────────────────────────────────
let idleTimer: { cancel: () => void } | undefined
let doneTimer: { cancel: () => void } | undefined
let inTurn = false // Claude is still working (a mid-turn git push returns to busy, not idle)

// Set the mood; idle starts the 10 s clock to "Let's get Clauding", anything else stops it.
async function setMood($: any, m: Mood) {
  await update($, mood, () => m)
  idleTimer?.cancel()
  idleTimer = undefined
  await update($, idleLong, () => false)
  if (m === 'idle') {
    idleTimer = $.clock.after(IDLE_NUDGE_MS, () => {
      void read($, mood).then(cur => (cur === 'idle' ? update($, idleLong, () => true) : undefined))
    })
  }
}

// Show "Claude's Plan" for a few seconds, then go back to idle (or busy, mid-turn).
async function showDone($: any) {
  await setMood($, 'done')
  doneTimer?.cancel()
  doneTimer = $.clock.after(8000, () => {
    void read($, mood).then(async cur => {
      if (cur === 'done') { await setMood($, inTurn ? 'busy' : 'idle'); await publish($) }
    })
  })
}

// ── floating companion (macOS and Windows) ────────────────────────────────
// macOS: the plugin builds companion/buddy.swift once into its data folder.
// Windows: it runs companion/buddy.ps1 with the built-in Windows PowerShell.
// Either floats over other apps while Claude works, and exits with Claude.
let statePath: string | undefined
let stateFormat: 'json' | 'lines' = 'json'

async function publish($: any) {
  if (!statePath) return
  try {
    const m = await read($, mood)
    const w = await read($, waitingFor)
    const busyWord = await read($, word)
    const ls = await read($, limits)
    const ctx = await read($, contextPercent)
    const now = await $.clock.now()
    const line = m === 'busy' ? `${busyWord}…` : m === 'idle' ? '' : moodLine(m, w)
    const isHot = ls.some(l => l.percentUsed >= 80)
    if (stateFormat === 'lines') {
      await $.fs.write(statePath, `${m}\n${isHot ? 1 : 0}\n${line}\n`)
      return
    }
    const state = {
      mood: m,
      line,
      limits: ls.map(l => ({ label: kindName(l.kind), percent: l.percentUsed, resets: untilText(l.resetsAt, now).replace(' · ', '') })),
      context: ctx,
    }
    await $.fs.write(statePath, JSON.stringify(state))
  } catch {
    // the companion is optional; never break the session over it
  }
}

// What to run for the floating buddy on this machine, or undefined where it can't run.
async function companionCommand($: any, env: Record<string, string>, data: string): Promise<string[] | undefined> {
  const root: string = $.plugin.root
  if ((await $.env.get('OS')) === 'Windows_NT') {
    stateFormat = 'lines'
    statePath = `${data}/state.txt`
    const ps1 = `${root}/companion/buddy.ps1`
    return ['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-STA', '-WindowStyle', 'Hidden',
      '-File', ps1, statePath, env.CLAUDE_PID ?? '0']
  }

  const os = await $.process.run(['uname']).catch(() => undefined)
  if (os?.stdout.trim() !== 'Darwin') return undefined
  const src = `${root}/companion/buddy.swift`
  const bin = `${data}/buddy`
  const stamp = `${data}/buddy.built-from.swift`
  const source: string = await $.fs.read(src)
  const built: string = await $.fs.read(stamp).catch(() => '')
  if (built !== source) {
    const r = await $.process.run(['/usr/bin/swiftc', '-O', '-swift-version', '5', src, '-o', bin], { timeoutMs: 300_000 })
    if (r.exitCode !== 0) {
      $.ui.log(`pixel-buddy: floating buddy not built (needs Xcode command-line tools): ${r.stderr.slice(0, 400)}`, { to: 'debug' })
      return undefined
    }
    await $.fs.write(stamp, source)
  }
  stateFormat = 'json'
  statePath = `${data}/state.json`
  return [bin, statePath]
}

// Tiny 8-bit chirps (sounds/, made by scripts/make-sounds.py). /buddy mute turns them off.
async function chirp($: any, name: 'done' | 'needs-you') {
  try {
    if (await $.store.get('muted')) return
    await $.audio.play({ asset: `sounds/${name}.wav` })
  } catch {
    // no player here (a Windows or Linux terminal): stay quiet
  }
}

async function startCompanion($: any) {
  try {
    const env: Record<string, string> = await $.process.hookEnv()
    const data = env.CLAUDE_PLUGIN_DATA
    if (!data) return
    const argv = await companionCommand($, env, data)
    if (!argv) return
    await publish($)

    // Keep one buddy alive while Claude runs. Several sessions share it; a
    // second copy exits at once and is retried in case the first one goes.
    for (;;) {
      const it = $.process.spawn({ argv })[Symbol.asyncIterator]()
      let r = await it.next()
      while (!r.done) r = await it.next()
      await $.clock.sleep(30_000)
    }
  } catch {
    // unloaded, or the platform can't run it
  }
}

export const register: Register = on => {
  let busySince = 0
  let tick: { cancel: () => void } | undefined
  let wordTimer: { cancel: () => void } | undefined
  let limitTimer: { cancel: () => void } | undefined

  on('session.start', async ($, e, next) => {
    void startCompanion($)
    void refreshLimits($)
    if ((await read($, mood)) === 'idle') await setMood($, 'idle')
    limitTimer?.cancel()
    limitTimer = $.clock.every(60_000, () => void refreshLimits($))
    await $.command.register({ name: 'buddy', description: 'Open Buddy, show / hide the floating Buddy, or mute / unmute its sounds', argumentHint: '[show | hide | mute | unmute]' })
    return next(e)
  })

  on('command.run', { command: 'buddy' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'mute' || arg === 'unmute') {
      await $.store.set('muted', arg === 'mute')
      return {
        text: arg === 'mute'
          ? 'Buddy\'s sounds are off. Type /buddy unmute to turn them back on.'
          : 'Buddy\'s sounds are on.',
      }
    }
    if (arg === 'show' || arg === 'hide') {
      const data = (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA
      if (!data) return { text: 'Could not find Buddy\'s data folder.' }
      // The floating Buddy reads this file (see companion/), on Mac and Windows.
      const file = `${data}/${stateFormat === 'lines' ? 'state.txt' : 'state.json'}.hidden`
      await $.fs.write(file, arg === 'hide' ? 'forever' : '')
      return {
        text: arg === 'hide'
          ? 'Floating Buddy hidden. Type /buddy show to bring it back.'
          : 'Floating Buddy is back. It shows up over other apps while Claude works.',
      }
    }
    await $.ui.open({ id: PANE, title: 'Buddy' })
    return { text: 'Buddy is here. Type /buddy hide or /buddy show for the floating Buddy.' }
  })

  on('session.state', async ($, e, next) => {
    if (e.status !== 'busy') {
      wordTimer?.cancel()
      wordTimer = undefined
    }
    const now = await $.clock.now()
    const prev = await read($, mood)

    inTurn = e.status === 'busy' || e.status === 'waiting'
    if (e.status === 'busy') {
      doneTimer?.cancel()
      if (prev !== 'busy' && prev !== 'waiting') busySince = now
      if (!wordTimer) {
        await update($, word, w => nextWord(w))
        // a new silly word every 1.7 s while Claude works
        wordTimer = $.clock.every(1700, () => {
          void update($, word, w => nextWord(w)).then(() => publish($))
        })
      }
      await setMood($, 'busy')
      await update($, waitingFor, () => null)
    } else if (e.status === 'waiting') {
      await setMood($, 'waiting')
      await update($, waitingFor, () => e.waitingFor ?? null)
      const w = e.waitingFor
      const text =
        w === 'permission prompt' ? 'Claude needs your permission to continue'
          : w === 'input needed' ? 'Claude is waiting for your reply'
            : `Claude is waiting on you (${w ?? 'input'})`
      void $.ui.notify(text, { title: 'Buddy' }).catch(() => undefined)
      if (prev !== 'waiting') void chirp($, 'needs-you')
    } else {
      await update($, waitingFor, () => null)
      // busySince is still set when a git push already showed "Claude's Plan" mid-turn
      if (prev === 'busy' || prev === 'waiting' || busySince) {
        await showDone($)
        const took = busySince ? now - busySince : 0
        if (took >= DONE_NOTIFY_AFTER_MS) {
          const secs = Math.round(took / 1000)
          const dur = secs >= 60 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${secs}s`
          void $.ui.notify(`Task finished in ${dur}`, { title: 'Buddy' }).catch(() => undefined)
          void chirp($, 'done')
        }
        busySince = 0
      } else {
        await setMood($, 'idle')
      }
    }
    await publish($)
    return next(e)
  })

  // A git push that went through shows "Claude's Plan" too.
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    if (e.tool !== 'Bash') return ran
    const r = ran as { deny?: unknown; isError?: boolean }
    if (r.deny === undefined && r.isError !== true && /\bgit\s+push\b/.test(e.command)) {
      await showDone($)
      await publish($)
    }
    return ran
  })

  on('session.measure', async ($, e, next) => {
    const measuredAt = await $.clock.now()
    await update($, limits, () => afterResets(e.rateLimits, measuredAt))
    if (e.rateLimits.length) await $.store.set('lastLimits', { at: measuredAt, limits: e.rateLimits })
    await update($, contextPercent, () => e.context.percent ?? null)

    const sent = await read($, notified)
    const fresh: string[] = []
    for (const l of e.rateLimits) {
      const crossed = THRESHOLDS.filter(t => l.percentUsed >= t).pop()
      if (crossed === undefined) continue
      const key = `${l.kind}:${l.resetsAt ?? ''}:${crossed}`
      if (sent.includes(key)) continue
      fresh.push(key)
      const now = await $.clock.now()
      void $.ui
        .notify(`${kindName(l.kind)} is at ${Math.round(l.percentUsed)}%${untilText(l.resetsAt, now)}`, { title: 'Buddy · usage' })
        .catch(() => undefined)
    }
    if (fresh.length) await update($, notified, list => [...list, ...fresh].slice(-50))
    await publish($)
    return next(e)
  })

  // A small buddy that always sits right above the prompt box.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const m = await read($, mood)
    const w = await read($, waitingFor)
    const ls = await read($, limits)
    const isHot = ls.some(l => l.percentUsed >= 80)
    const busyWord = await read($, word)
    const isIdleLong = await read($, idleLong)
    const fiveHour = ls.find(l => l.kind === 'five_hour')
    const { Box, Text, Svg } = $.ui.resolve(e) as any

    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        {Svg ? (
          <Svg source={svg(m, isHot)} alt={`Pixel Buddy: ${moodLine(m, w)}`} width={30} />
        ) : (
          <Text color={ORANGE}>▐▛█▜▌</Text>
        )}
        <Text>{shortMood(m, w, busyWord, isIdleLong)}</Text>
        <Box flexGrow={1} />
        {fiveHour
          ? Svg
            ? <Svg source={batterySvg(fiveHour.percentUsed)} alt={`${100 - Math.round(fiveHour.percentUsed)}% of your 5-hour limit left`} width={30} />
            : <Text color={batteryCells(fiveHour.percentUsed) <= 1 ? 'error' : ORANGE}>{'▮'.repeat(batteryCells(fiveHour.percentUsed)) + '▯'.repeat(5 - batteryCells(fiveHour.percentUsed))}</Text>
          : null}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const m = await read($, mood)
    const w = await read($, waitingFor)
    const ls = await read($, limits)
    const ctx = await read($, contextPercent)
    const now = await $.clock.now()
    const isHot = ls.some(l => l.percentUsed >= 80)

    const usage = (Progress: any, Text: any) => [
        ls.length === 0 && <Text dimColor>Usage limits show up after Claude's first reply.</Text>,
        ...ls.map(l => (
          <Progress
            label={kindName(l.kind)}
            value={Math.min(100, l.percentUsed)}
            max={100}
            valueText={`${Math.round(l.percentUsed)}%${untilText(l.resetsAt, now)}`}
            color={l.percentUsed >= 95 ? 'error' : l.percentUsed >= 80 ? 'warning' : ORANGE}
          />
        )),
        ctx !== null && <Progress label="Context" value={ctx} max={100} valueText={`${Math.round(ctx)}%`} />,
      ].filter(Boolean)

    if (e.surface === 'terminal') {
      const { Box, Text, Progress } = $.ui.resolve(e)
      if (!tick) tick = $.clock.every(450, () => void update($, frame, f => (f + 1) % 24))
      const f = await read($, frame)
      const rows = grid(m, f)
      return (
        <Box flexDirection="column">
          {rows.map(row => (
            <Text>
              {row.map(c =>
                c === 'o' ? <Text color={ORANGE}>██</Text>
                  : c === 'e' ? <Text color={EYE}>██</Text>
                    : c === '!' ? <Text color="warning" bold>!!</Text>
                      : c === '.' ? <Text color={ORANGE}>▪ </Text>
                        : <Text>{'  '}</Text>,
              )}
            </Text>
          ))}
          <Text bold>{moodLine(m, w)}</Text>
          <Text> </Text>
          {usage(Progress, Text)}
        </Box>
      )
    }

    const { Box, Text, Progress, Svg } = $.ui.resolve(e) as any
    return (
      <Box flexDirection="column" gap={1}>
        <Box alignItems="center">
          <Svg source={svg(m, isHot)} alt={`Pixel Buddy: ${moodLine(m, w)}`} width={180} />
        </Box>
        <Text bold>{moodLine(m, w)}</Text>
        {usage(Progress, Text)}
      </Box>
    )
  })
}
