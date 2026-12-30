import { other, type Game, type Move, type Side, type State } from '../play/catalog.ts'
import { chessChoice, dotsChoice, gridChoice, rpsChoice, shipChoice, typingProgress } from './strategy.ts'
import { drawingPlan, recognizeSketch } from './sketches.ts'

export const defaultBotCount = 30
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
export function botSkill(id: string) {
  return 0.60 + (Number(id.slice(botPrefix.length)) % 8) * 0.05
}

export function thinkTime(game?: Game, id = botPrefix + '0') {
  const index = Number(id.slice(botPrefix.length)) || 0
  const pace = 0.8 + (index % 5) * 0.12
  const range: Partial<Record<Game, [number, number]>> = {
    chess: [1700, 4200], tic: [850, 1900], four: [950, 2100], dots: [1050, 2400],
    ships: [1100, 2600], rps: [700, 1800], type: [700, 1300], draw: [950, 2000],
  }
  const [min, spread] = range[game ?? 'tic'] ?? [900, 1400]
  const pause = game === 'chess' && Math.random() < 0.12 ? 1800 : 0
  return Math.round((min + Math.random() * spread) * pace + pause)
}

// Only the player-visible projection is passed to this function. No opponent
// fleets, secret RPS choices, or unrevealed drawing words are available.
export function botMove(s: State, me: Side, now: number, speed = 42, skill = 0.85,
  seed = 0, rpsHistory: number[] = [], ambient = false): Move | undefined {
  if (s.result) return
  switch (s.kind) {
    case 'tic':
    case 'four': {
      if (s.turn !== me) return
      const cell = gridChoice(s, me, skill, ambient)
      return cell === undefined ? undefined : { cell }
    }
    case 'chess': {
      if (s.turn !== me) return
      const move = chessChoice(s.fen, skill, ambient)
      if (move) return { from: move.from, to: move.to, promotion: move.promotion }
      return
    }
    case 'rps':
      return s.picks[me] === null ? { choice: rpsChoice(rpsHistory, skill) } : undefined
    case 'dots': {
      if (s.turn !== me) return
      const cell = dotsChoice(s, me, skill)
      return cell === undefined ? undefined : { cell }
    }
    case 'ships': {
      if (!s.ready[me]) return { ready: true }
      if (!s.ready[other(me)] || s.turn !== me) return
      const cell = shipChoice(s, me, skill)
      return cell === undefined ? undefined : { cell }
    }
    case 'type': {
      if (now < s.start) return
      const progress = Math.min(s.passage.length, typingProgress(now - s.start, speed, seed))
      if (progress > s.progress[me]) return { text: s.passage.slice(0, progress) }
      return
    }
    case 'draw': {
      if (s.reveal || s.turn !== me) return
      const line = drawingPlan(s.word, seed)[s.lines.length]
      return line ? { line } : undefined
    }
  }
}

export function botGuess(s: State, me: Side, guesses: string[], skill = 0.85) {
  if (s.kind !== 'draw' || s.result || s.reveal || s.turn === me || !s.lines.length ||
      !s.word.includes('_') || guesses.length >= 4) return
  return recognizeSketch(s.lines, s.word, guesses, skill)
}
