import { other } from '../play/catalog.ts'
import type { Base, Move, Side, Pair } from '../play/catalog.ts'
import type { Classics } from '../play/classics.ts'
import {
  alphabet,
  correct,
  distance,
  goal,
  pits,
  slide,
  slideMoves,
  sow,
  steps,
  store,
} from '../play/classics.ts'

const dictionary = {
  Food: 'PANCAKE WAFFLE COCONUT BROWNIE PUMPKIN AVOCADO NOODLES BURRITO APRICOT PEANUT',
  Animals: 'DOLPHIN PENGUIN OCTOPUS RABBIT TURTLE CHEETAH GORILLA GIRAFFE PARROT JAGUAR',
  Places: 'LIBRARY THEATRE AIRPORT SCHOOL ISLAND GARDEN CASTLE MUSEUM STADIUM DESERT',
  Objects: 'LANTERN PENCIL PILLOW CAMERA MIRROR BOTTLE BASKET WALLET MAGNET HELMET',
  Nature: 'THUNDER GLACIER FLOWER VOLCANO SUNSET FOREST RAINBOW PLANET MEADOW AMAZON',
  Music: 'GUITAR DRUMS VIOLIN PIANO TRUMPET FLUTE SINGER MELODY RHYTHM CONCERT',
}
const choice = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
function prompt(previous: string[]) {
  const [category, words] = choice(Object.entries(dictionary))
  return {
    word: choice(words.split(' ').filter((w) => !previous.includes(w))),
    category,
    guesses: [],
  }
}
function puzzle() {
  // A legal walk backwards from the solved board guarantees solvability.
  let board = goal
  for (let attempt = 0; attempt < 6; attempt++) {
    board = goal
    let avoid = -1
    for (let n = 0; n < 20; n++) {
      const cell = choice(slideMoves(board).filter((i) => i !== avoid))
      avoid = board.indexOf(0)
      board = slide(board, cell)
    }
    if (distance(board) >= 10) return board
  }
  return [1, 3, 6, 5, 0, 2, 4, 7, 8]
}
export function createClassic(kind: Classics['kind'], now: number): Base & Classics {
  switch (kind) {
    case 'checkers':
      return {
        kind,
        turn: 0,
        quiet: 0,
        pieces: Array.from({ length: 64 }, (_, i) =>
          (Math.floor(i / 8) + (i % 8)) % 2 ? (i < 24 ? 2 : i >= 40 ? 1 : 0) : 0,
        ),
      }
    case 'mancala':
      return { kind, turn: 0, pits: Array.from({ length: 14 }, (_, i) => (i % 7 === 6 ? 0 : 4)) }
    case 'word':
      return { kind, turn: 0, previous: [], scores: [0, 0], ...prompt([]) }
    case 'slide': {
      const board = puzzle()
      return { kind, turn: 0, boards: [board, board.slice()], count: [0, 0], start: now + 3000 }
    }
  }
}

function winner(scores: Pair<number>) {
  return scores[0] === scores[1] ? 'tie' : scores[0] > scores[1] ? 0 : 1
}
export function playClassic(s: Base & Classics, me: Side, m: Move, now: number) {
  const them = other(me)
  if (s.kind === 'slide') {
    if (now < s.start || !('cell' in m) || !slideMoves(s.boards[me]).includes(m.cell)) return false
    s.boards[me] = slide(s.boards[me], m.cell)
    s.count[me]++
    if (correct(s.boards[me]) === 8)
      s.result = {
        winner: me,
        detail:
          'Solved in ' + s.count[me] + ' moves · ' + ((now - s.start) / 1000).toFixed(1) + 's',
      }
    return true
  }
  if (me !== s.turn) return false
  if (s.kind === 'checkers') {
    if (!('checker' in m)) return false
    const step = steps(s, me).find((x) => x.checker === m.checker && x.landing === m.landing)
    if (!step) return false
    const { checker, landing, jump } = step
    const piece = s.pieces[checker],
      crown = piece < 3 && (me === 0 ? landing < 8 : landing >= 56)
    s.pieces[landing] = crown ? piece + 2 : piece
    s.pieces[checker] = 0
    s.last = landing
    s.quiet = piece > 2 && jump === undefined ? s.quiet + 1 : 0
    if (jump !== undefined) {
      s.pieces[jump] = 0
      s.chain = landing
      if (!crown && steps(s, me).length) return true
    }
    delete s.chain
    s.turn = them
    if (!steps(s, them).length) s.result = { winner: me, detail: 'No legal moves left.' }
    else if (s.quiet >= 80) s.result = { winner: 'tie', detail: '40 moves each without progress.' }
    return true
  }
  if (!('cell' in m) || !Number.isInteger(m.cell)) return false
  if (s.kind === 'mancala') {
    if (!pits(me).includes(m.cell) || !s.pits[m.cell]) return false
    const { next, last, ended } = sow(s.pits, me, m.cell)
    s.pits = next
    s.last = last
    if (last !== store(me)) s.turn = them
    if (ended)
      s.result = {
        winner: winner([next[6], next[13]]),
        detail: 'Final stores · ' + next[6] + ' to ' + next[13],
      }
    return true
  }
  if (m.cell < 0 || m.cell >= alphabet.length || s.guesses.includes(m.cell)) return false
  s.guesses.push(m.cell)
  s.scores[me] += Array.from(s.word).filter((c) => c === alphabet[m.cell]).length
  s.turn = them
  if (Array.from(s.word).every((c) => s.guesses.includes(alphabet.indexOf(c)))) {
    s.scores[me]++
    s.previous.push(s.word)
    if (s.previous.length === 3)
      s.result = { winner: winner(s.scores), detail: s.previous.join(' · ') }
    else Object.assign(s, prompt(s.previous))
  }
  return true
}
