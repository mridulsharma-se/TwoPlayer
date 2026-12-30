import type { Counts, Game } from './catalog.ts'

// Present all connected game seats as players. Keep the server's separate
// counters intact for human-first matchmaking, moderation and analytics.
export const onlinePlayers = (counts?: Counts) =>
  (counts?.online ?? 0) + (counts?.practice?.online ?? 0)

export const activePlayers = (counts: Counts | undefined, game: Game) =>
  counts ? counts.active[game] + (counts.practice?.active[game] ?? 0) : undefined
