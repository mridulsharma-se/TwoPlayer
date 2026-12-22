import { other } from '../play/catalog.ts'
import type { Base, Move, Side } from '../play/catalog.ts'
import type { Animal, MemoryGame, Triple } from '../play/puzzles.ts'

// Keep unrevealed clues and future answers out of player snapshots.
const hints = [
  ['I have fur.', 'I climb trees.', 'My fur is black and white.', 'I love bamboo.'],
  ['I have fur.', 'I hunt for food.', 'I am a big cat.', 'I have black stripes.'],
  ['I walk on four legs.', 'I eat plants.', 'I have enormous ears.', 'I drink with my trunk.'],
  ['I walk on four legs.', 'I eat plants.', 'I have brown patches.', 'I have a very long neck.'],
  ['I have a beak.', 'I eat fish.', 'I have feathers but cannot fly.', 'I waddle on ice.'],
  ['I have a beak.', 'I hunt for food.', 'I fly quietly at night.', 'I say hoot!'],
  [
    'I can swim.',
    'I hatch from an egg.',
    'I catch bugs with my tongue.',
    'I start life as a tadpole.',
  ],
  ['I can swim.', 'I hatch from an egg.', 'I am a reptile.', 'I wear a shell.'],
  ['I can swim.', 'I eat fish.', 'I breathe through a blowhole.', 'I leap through waves in a pod.'],
  ['I have fur.', 'I hunt for food.', 'I have pointy ears.', 'My bushy tail has a white tip.'],
  ['I have fur.', 'I climb trees.', 'I have a pouch.', 'I snack on eucalyptus leaves.'],
  ['I have fur.', 'I climb trees.', 'I can swing from branches.', 'I am a primate.'],
]
const sequence = (n: number) => Array.from({ length: n }, (_, i) => i)
function shuffle(xs: number[]) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = xs[i]
    xs[i] = xs[j]
    xs[j] = temp
  }
  return xs
}
function deal() {
  const [a, b, c, d, e, f] = shuffle(sequence(12))
  return shuffle([a, a, a, b, b, c, c, d, d, e, e, f])
}
function puzzle(solved: number[]) {
  const answer = shuffle(sequence(hints.length).filter((i) => !solved.includes(i)))[0]
  return { answer, misses: [], clues: [hints[answer][0]] }
}
export function createPuzzle(
  kind: 'animal' | 'memory' | 'triple',
): Base & (Animal | MemoryGame | Triple) {
  switch (kind) {
    case 'animal':
      return { kind, turn: 0, solved: [], scores: [0, 0], ...puzzle([]) }
    case 'memory':
      return {
        kind,
        turn: 0,
        deck: shuffle([...sequence(8), ...sequence(8)]),
        owners: Array(16).fill(0),
        open: [],
        scores: [0, 0],
      }
    case 'triple':
      return { kind, turn: 0, tiles: deal(), stage: 0, scores: [0, 0] }
  }
}
export function playPuzzle(s: Base & (Animal | MemoryGame | Triple), me: Side, m: Move) {
  if (s.kind === 'triple') {
    if (
      !('trio' in m) ||
      m.stage !== s.stage ||
      !Array.isArray(m.trio) ||
      m.trio.length !== 3 ||
      new Set(m.trio).size !== 3 ||
      !m.trio.every(
        (i) =>
          Number.isInteger(i) && i >= 0 && i < s.tiles.length && s.tiles[i] === s.tiles[m.trio[0]],
      )
    )
      return false
    s.last = me
    s.stage++
    if (++s.scores[me] === 5) s.result = { winner: me, detail: 'Five triples found!' }
    else s.tiles = deal()
    return true
  }
  if (me !== s.turn || !('cell' in m) || !Number.isInteger(m.cell) || m.cell < 0) return false
  const i = m.cell
  if (s.kind === 'animal') {
    if (i >= hints.length || s.misses.includes(i) || s.solved.includes(i)) return false
    if (i === s.answer) {
      s.solved.push(i)
      if (++s.scores[me] === 3) s.result = { winner: me, detail: 'Three animals guessed!' }
      else Object.assign(s, puzzle(s.solved))
    } else {
      s.misses.push(i)
      const next = hints[s.answer][s.clues.length]
      if (next) s.clues.push(next)
    }
    s.turn = other(me)
    return true
  }
  if (i >= s.deck.length || s.owners[i]) return false
  if (s.open.length === 2) s.open = []
  if (s.open.includes(i)) return false
  s.open.push(i)
  if (s.open.length === 2) {
    const [a, b] = s.open
    if (s.deck[a] !== s.deck[b]) s.turn = other(me)
    else {
      s.owners[a] = s.owners[b] = me + 1
      s.open = []
      s.scores[me]++
      if (s.owners.every(Boolean)) {
        const [left, right] = s.scores
        s.result = {
          winner: left === right ? 'tie' : left > right ? 0 : 1,
          detail: 'All eight pairs found.',
        }
      }
    }
  }
  return true
}

// Clues alone determine the plausible choices in practice mode.
export function candidates(s: Animal) {
  return hints.flatMap((pool, i) =>
    !s.misses.includes(i) && !s.solved.includes(i) && s.clues.every((clue, j) => pool[j] === clue)
      ? [i]
      : [],
  )
}
