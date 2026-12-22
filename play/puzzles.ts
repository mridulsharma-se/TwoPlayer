import type { Side, Pair } from './catalog.ts'

export const animals = [
  ['🐼', 'Panda'],
  ['🐯', 'Tiger'],
  ['🐘', 'Elephant'],
  ['🦒', 'Giraffe'],
  ['🐧', 'Penguin'],
  ['🦉', 'Owl'],
  ['🐸', 'Frog'],
  ['🐢', 'Turtle'],
  ['🐬', 'Dolphin'],
  ['🦊', 'Fox'],
  ['🐨', 'Koala'],
  ['🐵', 'Monkey'],
] as const
export const pairs = ['🌈', '🍓', '🚀', '🍕', '🍄', '⭐', '🐙', '💎']
export type Animal = {
  kind: 'animal'
  answer: number
  solved: number[]
  misses: number[]
  clues: string[]
  scores: Pair<number>
}
export type MemoryGame = {
  kind: 'memory'
  deck: number[]
  owners: number[]
  open: number[]
  scores: Pair<number>
}
export type Triple = {
  kind: 'triple'
  tiles: number[]
  scores: Pair<number>
  last?: Side
  stage: number
}
