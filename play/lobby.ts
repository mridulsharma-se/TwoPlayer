import { ids, isGame } from './catalog.ts'
import type { Counts, Game } from './catalog.ts'

const picks: Game[] = ['chess', 'draw', 'tic', 'four']
export function topGames(counts?: Counts) {
  if (!counts) return picks
  const order = [...picks, ...ids.filter((g) => !picks.includes(g))]
  const active = order.filter((g) => counts.active[g] > 0)
  return active.length
    ? active
        .sort(
          (a, b) => counts.active[b] - counts.active[a] || counts.waiting[b] - counts.waiting[a],
        )
        .slice(0, picks.length)
    : picks
}
export function readLink(hash: string) {
  const match =
    /^#invite=([a-z]+)\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.exec(hash)
  if (match && isGame(match[1])) return { game: match[1], code: match[2] }
}
