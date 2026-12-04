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

const WORKING_WORDS = [
  'Flibbertigibbeting',
  'Booping',
  'Noodling',
  'Moonwalking',
  'Clauding',
  'Whatchamacalliting',
  'Dilly-dallying',
  'Honking',
]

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
  if (m === 'done') return 'All done!'
  if (m === 'waiting') return w === 'permission prompt' ? 'Needs your permission!' : w === 'input needed' ? 'Waiting for your reply' : `Waiting on you (${w ?? 'input'})`
  return 'Chilling. Give me something to do.'
}

function shortMood(m: Mood, w: string | null, busyWord = 'Working'): string {
  if (m === 'busy') return `${busyWord}…`
  if (m === 'done') return 'Done!'
  if (m === 'waiting') return w === 'permission prompt' ? 'Needs your OK' : 'Your turn'
  return 'Chilling'
}

export const register: Register = on => {
  let busySince = 0
  let doneTimer: { cancel: () => void } | undefined
  let tick: { cancel: () => void } | undefined

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'buddy', description: 'Open the Claude Buddy pane' })
    return next(e)
  })

  on('command.run', { command: 'buddy' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Buddy' })
    return { text: 'Buddy is here.' }
  })

  on('session.state', async ($, e, next) => {
    const now = await $.clock.now()
    const prev = await read($, mood)

    if (e.status === 'busy') {
      doneTimer?.cancel()
      if (prev !== 'busy' && prev !== 'waiting') {
        busySince = now
        const pick = WORKING_WORDS[Math.floor(Math.random() * WORKING_WORDS.length)] ?? 'Working'
        await update($, word, () => pick)
      }
      await update($, mood, () => 'busy')
      await update($, waitingFor, () => null)
    } else if (e.status === 'waiting') {
      await update($, mood, () => 'waiting')
      await update($, waitingFor, () => e.waitingFor ?? null)
      const w = e.waitingFor
      const text =
        w === 'permission prompt' ? 'Claude needs your permission to continue'
          : w === 'input needed' ? 'Claude is waiting for your reply'
            : `Claude is waiting on you (${w ?? 'input'})`
      void $.ui.notify(text, { title: 'Buddy' }).catch(() => undefined)
    } else {
      await update($, waitingFor, () => null)
      if (prev === 'busy' || prev === 'waiting') {
        await update($, mood, () => 'done')
        doneTimer?.cancel()
        const took = busySince ? now - busySince : 0
        if (took >= DONE_NOTIFY_AFTER_MS) {
          const secs = Math.round(took / 1000)
          const dur = secs >= 60 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${secs}s`
          void $.ui.notify(`Task finished in ${dur}`, { title: 'Buddy' }).catch(() => undefined)
        }
        busySince = 0
        doneTimer?.cancel()
        doneTimer = $.clock.after(8000, () => {
          void update($, mood, m => (m === 'done' ? 'idle' : m))
        })
      } else {
        await update($, mood, () => 'idle')
      }
    }
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await update($, limits, () => e.rateLimits)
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
    const { Box, Text, Svg } = $.ui.resolve(e) as any

    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        {Svg ? (
          <Svg source={svg(m, isHot)} alt={`Claude Buddy: ${moodLine(m, w)}`} width={30} />
        ) : (
          <Text color={ORANGE}>▐▛█▜▌</Text>
        )}
        <Text>{shortMood(m, w, busyWord)}</Text>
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
          <Svg source={svg(m, isHot)} alt={`Claude Buddy: ${moodLine(m, w)}`} width={180} />
        </Box>
        <Text bold>{moodLine(m, w)}</Text>
        {usage(Progress, Text)}
      </Box>
    )
  })
}
