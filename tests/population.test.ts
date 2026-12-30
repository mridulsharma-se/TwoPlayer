import test from 'node:test'
import assert from 'node:assert/strict'
import { act, advanceBots, connect, counts, empty, view } from '../server/arena.ts'
import { isBot } from '../server/bots.ts'
import { humanSearchDelay, poolTarget, poolStep, poolInterval } from '../server/population.ts'
import type { Game } from '../play/catalog.ts'

const join = (l: ReturnType<typeof empty>, id: string, game: Game, now: number) => {
  connect(l, id, 'device-' + id, now).managed = true
  act(l, id, { type: 'join', game }, now)
}
const population = (l: ReturnType<typeof empty>, now: number) => counts(l, now).practice!.online

test('capacity varies slowly, falls with human activity, and obeys configured limits', () => {
  const quiet = Array.from({ length: 8 }, (_, i) => poolTarget(30, 1, 0, i * 45000))
  assert(new Set(quiet).size > 3)
  assert(quiet.every((n) => n >= 20 && n <= 30))
  assert(poolTarget(30, 10, 8, 0) < poolTarget(30, 1, 0, 0))
  assert(poolTarget(30, 10, 8, 0) < poolTarget(30, 10, 0, 0))
  assert.equal(poolTarget(30, 30, 30, 0), 0)
  assert.equal(poolTarget(0, 1, 0, 0), 0)
  assert.equal(humanSearchDelay(1), 5000)
  assert.equal(humanSearchDelay(30), 12000)
})

test('actual online seats change, without artificial counts or abrupt churn', () => {
  const l = empty(30)
  connect(l, 'visitor', 'device', 100).managed = true
  advanceBots(l, 100)
  const before = population(l, 100)
  assert.equal(before, poolTarget(30, 1, 0, 100))
  advanceBots(l, 45100)
  const after = population(l, 45100)
  assert(after > before)
  assert(after - before <= poolStep)
  assert.equal(after, Object.keys(l.players).filter(isBot).length)
  advanceBots(l, 45101)
  assert.equal(population(l, 45101), after)
})

test('a traffic burst shrinks ambient rooms but never evicts a human opponent', () => {
  const l = empty(30)
  join(l, 'solo', 'rps', 100)
  advanceBots(l, 5100)
  const original = view(l, 'solo', 5100).room!
  assert(original.computer)
  const initial = population(l, 5100)
  for (let i = 0; i < 30; i++) join(l, 'human-' + i, 'tic', 5200)
  for (let i = 0; i < 12; i++) advanceBots(l, 13100 + i * poolInterval)
  assert.equal(view(l, 'solo', 101100).room?.id, original.id)
  assert.equal(view(l, 'solo', 101100).room?.present, true)
  assert(population(l, 101100) < initial)
  assert.equal(population(l, 101100), 1)
  for (let i = 0; i < 30; i++) assert.equal(view(l, 'human-' + i, 101100).room?.computer, false)
})

test('a busy lobby with zero ambient seats can provision one after the human search window', () => {
  const l = empty(30)
  for (let i = 0; i < 30; i++) join(l, 'human-' + i, 'tic', 100)
  join(l, 'solo', 'chess', 100)
  advanceBots(l, 100)
  assert.equal(population(l, 100), 0)
  advanceBots(l, 12099)
  assert.equal(view(l, 'solo', 12099).room, undefined)
  advanceBots(l, 12100)
  assert(view(l, 'solo', 12100).room?.computer)
  assert.equal(population(l, 12100), 1)
})

test('a second compatible human arriving during the extended search window wins over fallback', () => {
  const l = empty(30)
  for (let i = 0; i < 6; i++) join(l, 'busy-' + i, 'tic', 100)
  join(l, 'waiting', 'chess', 100)
  advanceBots(l, 5100)
  assert.equal(view(l, 'waiting', 5100).room, undefined)
  join(l, 'arriving', 'chess', 6200)
  assert.equal(view(l, 'waiting', 6200).room?.computer, false)
  assert.equal(view(l, 'waiting', 6200).room?.id, view(l, 'arriving', 6200).room?.id)
})

test('a turn-based opponent waits after the visitor makes a move', () => {
  const l = empty(30)
  join(l, 'solo', 'tic', 100)
  advanceBots(l, 5100)
  const p = l.players.solo
  const r = l.rooms[p.room!]
  const me = r.players[0] === 'solo' ? 0 : 1
  const opponent = r.players[1 - me]
  assert(r.state.kind === 'tic')
  // Isolate the visitor's turn regardless of random starting seat.
  r.state.turn = me
  act(l, 'solo', { type: 'move', room: r.id, round: r.round, move: { cell: 0 } }, 6000)
  const due = l.players[opponent].botAt!
  assert(due > 6000)
  advanceBots(l, due - 1)
  assert.equal(r.state.cells.filter(Boolean).length, 1)
  advanceBots(l, due)
  assert.equal(r.state.cells.filter(Boolean).length, 2)
})
