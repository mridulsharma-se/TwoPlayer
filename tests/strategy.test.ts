import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { botGuess, botMove } from '../server/bots.ts'
import { createGame, play, visibleState } from '../server/games.ts'
import { drawingPlan, practiceWords, recognizeSketch } from '../server/sketches.ts'
import { chessChoice, dotsChoice, gridChoice, shipChoice, typingProgress } from '../server/strategy.ts'

test('tic tac toe searches forks and connect four defends visible threats', () => {
  const tic = createGame('tic', 0)
  assert(tic.kind === 'tic')
  tic.cells[0] = 1
  tic.cells[4] = 2
  tic.cells[8] = 1
  tic.turn = 1
  assert([1, 3, 5, 7].includes(gridChoice(tic, 1, 1)!))
  const four = createGame('four', 0)
  assert(four.kind === 'four')
  four.cells[35] = four.cells[36] = four.cells[37] = 1
  four.turn = 1
  assert.equal(gridChoice(four, 1, 1), 3)
  four.cells[38] = 2
  four.cells[39] = 2
  four.cells[40] = 2
  assert.equal(gridChoice(four, 1, 1), 6)
})

test('chess uses legal tactical moves and takes immediate mate', () => {
  const fen = '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1'
  const move = chessChoice(fen, 1)!
  assert(move.san.endsWith('#'))
  const chess = new Chess(fen)
  chess.move(move)
  assert(chess.isCheckmate())
})

test('dots claims a nearly completed box rather than playing blindly', () => {
  const state = createGame('dots', 0)
  assert(state.kind === 'dots')
  for (const edge of [0, 4, 20]) state.edges[edge] = 1
  assert.equal(dotsChoice(state, 0, 1), 21)
})

test('battleship hunts along a visible hit cluster without consulting hidden ships', () => {
  const s = createGame('ships', 0)
  assert(s.kind === 'ships')
  s.shots[0][15] = s.shots[0][16] = 2
  s.fleets[1] = [[14,15,16,17], [21,22,23], [40,41]]
  const visible = visibleState(s, 0)
  assert(visible.kind === 'ships')
  assert.deepEqual(visible.fleets[1], [])
  const result = shipChoice(visible, 0, 1)!
  assert([14, 17].includes(result))
  assert.equal(s.shots[0][result], 0)
})

test('drawing prompts have original, bounded, progressively rendered sketches', () => {
  assert(practiceWords.length >= 30)
  let recognized = 0
  for (const word of practiceWords) {
    const s = createGame('draw', 0, true)
    assert(s.kind === 'draw')
    s.word = word
    const plan = drawingPlan(word, 3)
    assert(plan.length >= 2)
    for (const line of plan) assert(play(s, 0, { line }, 10), word)
    assert.equal(botGuess(s, 1, [], 1), undefined, 'unmasked word should not be accepted')
    const masked = visibleState(s, 1)
    assert(masked.kind === 'draw')
    if (recognizeSketch(masked.lines, masked.word, [], 1) === word) recognized++
    assert.equal(recognizeSketch([], masked.word, [], 1), undefined)
  }
  assert(recognized >= practiceWords.length * 0.9, 'template sketches should be recognizable')
})

test('typing uses variable pace and RPS only sees submitted public choices', () => {
  assert.equal(typingProgress(0, 80, 1), 0)
  assert(typingProgress(10000, 80, 1) > typingProgress(10000, 38, 1))
  assert(typingProgress(30000, 50, 2) > typingProgress(10000, 50, 2))
  const state = createGame('rps', 0)
  assert(state.kind === 'rps')
  state.picks[0] = 2
  const v = visibleState(state, 1)
  assert(v.kind === 'rps')
  assert.equal(v.picks[0], -1)
  const m = botMove(v, 1, 100, 42, 0.8, 5, [0, 0, 0])
  assert(m && 'choice' in m && m.choice >= 0 && m.choice <= 2)
})

test('an opponent gets moderately harder after the visitor wins a round', async () => {
  const { act, advanceBots, connect, empty } = await import('../server/arena.ts')
  const l = empty(30)
  connect(l, 'visitor', 'device', 100).managed = true
  act(l, 'visitor', { type: 'join', game: 'tic' }, 100)
  advanceBots(l, 5100)
  const r = l.rooms[l.players.visitor.room!]
  const human = r.players[0] === 'visitor' ? 0 : 1
  r.state.result = { winner: human, detail: 'test win' }
  act(l, 'visitor', { type: 'rematch', room: r.id, round: r.round }, 6000)
  advanceBots(l, 9999)
  assert.equal(r.round, 1)
  advanceBots(l, 10000)
  assert.equal(r.round, 2)
  assert.equal(r.botSkillOffset, 0.09)
})
