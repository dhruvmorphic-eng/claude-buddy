export type Mood = 'idle' | 'busy' | 'waiting' | 'done'
export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

declare module 'claude-code' {
  interface PluginState {
    'pixel-buddy': {
      mood: Mood
      waitingFor: string | null
      limits: Limit[]
      contextPercent: number | null
      notified: string[]
      word: string
      frame: number
      idleLong: boolean
    }
  }
}
