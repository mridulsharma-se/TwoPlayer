import type { Classics } from './classics.ts'
import type { Animal, MemoryGame, Triple } from './puzzles.ts'
export const catalog = {
  chess: {
    name: 'Chess',
    rules:
      'Play white or black. Select a piece, then a highlighted square. Trap the king to win. Castling, en passant, promotion and draws are supported.',
  },
  tic: {
    name: 'Tic-Tac-Toe',
    rules:
      'Alternate placing X and O in empty squares. Get three across, down or diagonally to win.',
  },
  four: {
    name: 'Connect Four',
    rules:
      'Pick a column to drop a disc. Connect four of your own discs horizontally, vertically or diagonally.',
  },
  rps: {
    name: 'Rock Paper Scissors',
    rules:
      'Pick in secret. Rock beats scissors, scissors beat paper, paper beats rock. Ties replay. First to two wins.',
  },
  draw: {
    name: 'Draw and Guess',
    rules:
      'Draw once and guess once. You have 60 seconds per word. Solve both to win together! Each solve earns 100 points plus the seconds left. A letter hint costs 20 points. Guesses appear in chat.',
  },
  type: {
    name: 'Typing Race',
    rules:
      'After the countdown, type the passage exactly, including spaces and punctuation. The first player to finish without errors wins.',
  },
  ships: {
    name: 'Battleship',
    rules:
      'Shuffle your fleet of three ships (lengths 4, 3 and 2), then confirm. Take turns firing one shot on the enemy grid. Sink all three ships to win.',
  },
  five: {
    name: 'Five in a Row',
    rules:
      'Take turns placing stones on the board. Connect five or more of your colour in a straight line, including diagonals.',
  },
  animal: {
    name: 'Guess the Animal',
    rules:
      'Take turns picking the mystery animal. Each miss reveals another clue. A correct guess wins a point and the other player starts the next puzzle. First to three wins.',
  },
  memory: {
    name: 'Memory Match',
    rules:
      'Flip two cards. Keep matching pairs and take another turn. A missed pair stays visible until the next player picks any unmatched card. Collect the most pairs to win.',
  },
  triple: {
    name: 'Triple Match',
    rules:
      'Both players race at once. Find the three tiles with exactly the same shape and colour. Tap again to deselect. Each set wins a point and deals a new board. First to five wins.',
  },
  checkers: {
    name: 'Checkers',
    rules:
      'Move diagonally forward on dark squares. Jumps are mandatory. Keep jumping with the same piece when possible. Reach the far edge to crown a king that can move both ways. Leave your opponent without a move to win.',
  },
  mancala: {
    name: 'Mancala',
    rules:
      'Choose a pit on your bottom row. Sow one stone per pit counterclockwise, skipping their store. Finish in your store for another turn, or in an empty pit of yours to capture its opposite stones. An empty row ends play. Most stones wins.',
  },
  word: {
    name: 'Word Duel',
    rules:
      'Take turns guessing one letter. Score a point for each letter revealed and a bonus point for finishing a word. The highest score after three words wins.',
  },
  slide: {
    name: 'Sliding Race',
    rules:
      'Race on identical scrambled boards. Tap a tile next to the empty space to slide it. Arrange 1 through 8 in order, with the gap at the bottom right, before your opponent.',
  },
  dots: {
    name: 'Dots and Boxes',
    rules:
      'Select a line between two dots. Complete any box to claim it and take another turn. The player with the most boxes wins.',
  },
}
export type Game = keyof typeof catalog
export const ids = Object.keys(catalog) as Game[]
export const isGame = (x: unknown): x is Game => typeof x === 'string' && Object.hasOwn(catalog, x)
export type Side = 0 | 1
export type Pair<T> = [T, T]
export type Move =
  | { cell: number }
  | { checker: number; landing: number }
  | { trio: number[]; stage: number }
  | { from: string; to: string; promotion?: string }
  | { choice: number }
  | { text: string }
  | { shuffle: true }
  | { ready: true }
  | { line: Line }
  | { clear: true }
  | { undo: true }
  | { hint: true }
  | { swapWord: true }
export type Action =
  | { type: 'join'; game: Game }
  | { type: 'host'; game: Game }
  | { type: 'accept'; game: Game; code: string }
  | { type: 'practice' }
  | { type: 'flex'; accept: boolean }
  | { type: 'leave' | 'cancel' | 'next' | 'rematch' | 'resign' | 'block' | 'typing' | 'ping' }
  | { type: 'report'; reason: string }
  | { type: 'chat'; text: string }
  | { type: 'move'; move: Move }
export type Command = Action & { room?: string; round?: number }
export type Message = { from: Side; text: string; at: number }
export type Line = { ink: number; size: number; points: number[] }
export const palette = [
  '#322a29',
  '#ee545d',
  '#f5ad26',
  '#26ab7b',
  '#4089ee',
  '#9957db',
  '#ffffff',
  '#ff8b38',
  '#ed70b3',
  '#915938',
]
export const reasons = [
  'Harassment or hate',
  'Sexual content',
  'Spam or scam',
  'Cheating',
  'Other unsafe behavior',
]
export type Counts = { online: number; active: Record<Game, number>; waiting: Record<Game, number> }
export const other = (side: Side): Side => (side === 0 ? 1 : 0)
export type Outcome = { winner: Side | 'both' | 'none' | 'tie'; detail: string }
export type Base = { result?: Outcome; turn: Side }
export type Grid = { kind: 'tic' | 'four' | 'five'; cells: number[]; last?: number; win?: number[] }
export type Dots = { kind: 'dots'; edges: number[]; boxes: number[]; scores: Pair<number> }
export type ChessState = {
  kind: 'chess'
  fen: string
  history: string[]
  last?: string
  check: boolean
}
export type TypeState = {
  kind: 'type'
  passage: string
  start: number
  progress: Pair<number>
  elapsed?: number
}
export type Rps = {
  kind: 'rps'
  picks: Pair<number | null>
  scores: Pair<number>
  last?: Pair<number>
  hands: number
}
export type Draw = Base & {
  kind: 'draw'
  word: string
  lines: Line[]
  until: number
  points: number
  hints: number
  swapped: boolean
  reveal?: boolean
  first?: { word: string; earned: number }
}
export type Ships = {
  kind: 'ships'
  fleets: Pair<number[][]>
  shots: Pair<number[]>
  ready: Pair<boolean>
  last?: number
}
export type State = Base &
  (
    | Grid
    | Dots
    | ChessState
    | TypeState
    | Rps
    | Draw
    | Ships
    | Animal
    | MemoryGame
    | Triple
    | Classics
  )
export type RoomView = {
  privateMatch?: boolean
  id: string
  game: Game
  round: number
  me: Side
  names: Pair<string>
  present: boolean
  left: boolean
  messages: Message[]
  typing: boolean
  rematch: Pair<boolean>
  state: State
  reported: boolean
}
export type Invite = { code: string; game: Game; expires: number }
export const botDelay = 10_000
export const inviteDuration = 15 * 60_000
export type View = Counts & {
  botAt?: number
  invite?: Invite
  practice?: Game
  queue?: Game
  flexible?: boolean
  typicalWait?: number
  room?: RoomView
  now: number
  notice?: string
}
export const boxEdges = (i: number) => {
  const row = Math.floor(i / 4),
    col = i % 4
  return [i, i + 4, 20 + row * 5 + col, 21 + row * 5 + col]
}
export const sessionPattern = /^[0-9a-f]{48}$/
