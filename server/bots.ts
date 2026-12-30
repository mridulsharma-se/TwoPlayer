import { Chess } from 'chess.js'
import { boxEdges, other, type Move, type Side, type State } from '../play/catalog.ts'
import { pick, play } from './games.ts'
import { practiceWords, sketches } from './sketches.ts'

export const defaultBotCount = 24
export const fallbackDelay = 5000
export const botPrefix = 'practice:'
export const isBot = (id: string) => id.startsWith(botPrefix)
export function botCount(value: string | undefined) {
  const n = value === undefined ? defaultBotCount : Number(value)
  return Number.isFinite(n) ? Math.max(0, Math.min(30, Math.floor(n))) : defaultBotCount
}
const names = [
  'Mint Otter', 'Sunny Fox', 'Velvet Panda', 'Blue Tiger', 'Peach Kiwi', 'Ruby Duck',
  'Lime Finch', 'Amber Bunny', 'Coco Koala', 'Violet Orca', 'Coral Gecko', 'Gold Seal',
  'Maple Moose', 'Plum Puffin', 'Lucky Wolf', 'Snow Robin', 'Honey Bear', 'Olive Bat',
  'Mint Pup', 'Sunny Frog', 'Velvet Fox', 'Blue Otter', 'Peach Panda', 'Ruby Koala',
  'Lime Tiger', 'Amber Kiwi', 'Coco Duck', 'Violet Finch', 'Coral Bunny', 'Gold Gecko',
]
export const botName = (id: string) => names[Number(id.slice(botPrefix.length)) % names.length] ?? 'Mochi Cat'
export const thinkTime = () => 900 + Math.floor(Math.random() * 1400)

const emptyCells = (xs: number[]) => xs.flatMap((x, i) => x ? [] : [i])

// Only the player-visible projection is passed to this function. No opponent
// fleets, secret RPS choices, or unrevealed drawing words are available.
export function botMove(s: State, me: Side, now: number, speed = 42): Move | undefined {
  if (s.result) return
  switch (s.kind) {
    case 'tic':
    case 'four': {
      if (s.turn !== me) return
      const cells = s.kind === 'tic' ? emptyCells(s.cells) : emptyCells(s.cells.slice(0, 7))
      if (!cells.length) return
      const win = (side: Side) => cells.find((cell) => {
        const copy: State = { ...s, cells: [...s.cells], turn: side }
        return play(copy, side, { cell }, now) && copy.result?.winner === side
      })
      const cell = win(me) ?? (Math.random() < 0.85 ? win(other(me)) : undefined) ?? pick(cells)
      return { cell }
    }
    case 'chess': {
      if (s.turn !== me) return
      const chess = new Chess(s.fen)
      const moves = chess.moves({ verbose: true })
      if (!moves.length) return
      const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
      const tactical = moves.filter((m) => m.captured || m.promotion || m.san.endsWith('#'))
      const move = tactical.length && Math.random() < 0.8
        ? tactical.sort((a, b) =>
          (values[b.captured ?? 'k'] + Number(!!b.promotion) * 8 + Number(b.san.endsWith('#')) * 100) -
          (values[a.captured ?? 'k'] + Number(!!a.promotion) * 8 + Number(a.san.endsWith('#')) * 100)
        )[0]
        : pick(moves)
      return { from: move.from, to: move.to, promotion: move.promotion }
    }
    case 'rps':
      return s.picks[me] === null ? { choice: Math.floor(Math.random() * 3) } : undefined
    case 'dots': {
      if (s.turn !== me) return
      const open = emptyCells(s.edges)
      if (!open.length) return
      const boxes = Array.from({ length: 16 }, (_, i) => boxEdges(i))
      const closes = open.filter((edge) => boxes.some((b) => b.includes(edge) && b.filter((e) => !s.edges[e]).length === 1))
      const safe = open.filter((edge) => !boxes.some((b) => b.includes(edge) && b.filter((e) => !s.edges[e]).length === 2))
      return { cell: pick(closes.length ? closes : safe.length ? safe : open) }
    }
    case 'ships': {
      if (!s.ready[me]) return { ready: true }
      if (!s.ready[other(me)] || s.turn !== me) return
      const shots = s.shots[me]
      const open = emptyCells(shots)
      const adjacent = open.filter((i) => [i - 7, i + 7, i % 7 ? i - 1 : -1, i % 7 < 6 ? i + 1 : -1].some((j) => shots[j] === 2))
      if (open.length) return { cell: pick(adjacent.length ? adjacent : open) }
      return
    }
    case 'type': {
      if (now < s.start) return
      const progress = Math.min(s.passage.length, Math.floor((now - s.start) * speed / 12000))
      if (progress > s.progress[me]) return { text: s.passage.slice(0, progress) }
      return
    }
    case 'draw': {
      if (s.reveal || s.turn !== me) return
      const line = sketches[s.word]?.[s.lines.length]
      return line ? { line } : undefined
    }
  }
}

export function botGuess(s: State, me: Side, guesses: string[]) {
  if (s.kind !== 'draw' || s.result || s.reveal || s.turn === me || !s.lines.length) return
  // The displayed clue and previous guesses are the only word information.
  const candidates = practiceWords.filter((word) =>
    !guesses.includes(word) && word.length === s.word.length &&
    [...s.word].every((letter, i) => letter === '_' || letter === word[i])
  )
  return candidates.length ? pick(candidates) : undefined
}
