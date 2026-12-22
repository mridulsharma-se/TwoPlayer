import { other } from './catalog.ts'
import type { Pair, Side } from './catalog.ts'

export type Checkers = {
  kind: 'checkers'
  pieces: number[]
  chain?: number
  last?: number
  quiet: number
}
export type Mancala = { kind: 'mancala'; pits: number[]; last?: number }
export type Letters = {
  kind: 'word'
  word: string
  category: string
  guesses: number[]
  previous: string[]
  scores: Pair<number>
}
export type Slider = { kind: 'slide'; boards: Pair<number[]>; count: Pair<number>; start: number }
export type Classics = Checkers | Mancala | Letters | Slider
export const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export const owner = (piece: number) => (piece - 1) % 2
export type Step = { checker: number; landing: number; jump?: number }
// In English draughts men move and take forward, kings in either direction.
// A continuing capture is locked to a single piece.
export function steps(s: Checkers, side: Side) {
  const jumps: Step[] = [],
    walks: Step[] = []
  for (let checker = 0; checker < 64; checker++) {
    const piece = s.pieces[checker]
    if (owner(piece) !== side || (s.chain !== undefined && checker !== s.chain)) continue
    for (const dy of piece > 2 ? [-1, 1] : [side ? 1 : -1]) {
      for (const dx of [-1, 1]) {
        const x = (checker % 8) + dx,
          y = Math.floor(checker / 8) + dy
        const next = y * 8 + x
        if (x < 0 || x >= 8 || y < 0 || y >= 8) continue
        if (!s.pieces[next]) walks.push({ checker, landing: next })
        else if (
          owner(s.pieces[next]) === other(side) &&
          x + dx >= 0 &&
          x + dx < 8 &&
          s.pieces[next + dy * 8 + dx] === 0
        )
          jumps.push({ checker, landing: next + dy * 8 + dx, jump: next })
      }
    }
  }
  return jumps.length || s.chain !== undefined ? jumps : walks
}
export const pits = (side: Side) => Array.from({ length: 6 }, (_, i) => side * 7 + i)
export const store = (side: Side) => side * 7 + 6
export function sow(board: number[], side: Side, index: number) {
  const next = board.slice()
  let seeds = next[index],
    last = index
  next[last] = 0
  while (seeds) {
    last = (last + 1) % 14
    if (last === store(other(side))) continue
    next[last]++
    seeds--
  }
  if (pits(side).includes(last) && next[last] === 1 && next[12 - last] > 0) {
    next[store(side)] += 1 + next[12 - last]
    next[12 - last] = next[last] = 0
  }
  const ended = pits(0).every((i) => !next[i]) || pits(1).every((i) => !next[i])
  if (ended)
    for (const player of [0, 1] as const)
      for (const i of pits(player)) {
        next[store(player)] += next[i]
        next[i] = 0
      }
  return { next, last, ended }
}

export const goal = [1, 2, 3, 4, 5, 6, 7, 8, 0]
export const correct = (board: number[]) =>
  board.reduce((sum, v, i) => sum + Number(v === i + 1), 0)
export function slideMoves(board: number[]) {
  const i = board.indexOf(0)
  return [i - 3, i + 3, ...(i % 3 ? [i - 1] : []), ...(i % 3 !== 2 ? [i + 1] : [])].filter(
    (x) => x >= 0 && x < 9,
  )
}
export function slide(board: number[], i: number) {
  const next = board.slice()
  next[board.indexOf(0)] = next[i]
  next[i] = 0
  return next
}
export function distance(board: number[]) {
  return board.reduce(
    (sum, v, i) =>
      v
        ? sum +
          Math.abs((i % 3) - ((v - 1) % 3)) +
          Math.abs(Math.floor(i / 3) - Math.floor((v - 1) / 3))
        : sum,
    0,
  )
}
