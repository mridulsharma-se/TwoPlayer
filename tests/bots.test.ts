import test from 'node:test'
import assert from 'node:assert/strict'
import { act, advanceBots, connect, counts, empty, grace, initBots, sweep, view } from '../server/arena.ts'
import { botMove, botGuess, fallbackDelay, isBot } from '../server/bots.ts'
import { createGame, play, tick, visibleState } from '../server/games.ts'
import { ids, other, type Side } from '../play/catalog.ts'
import { poolTarget } from '../server/population.ts'

const join = (l: ReturnType<typeof empty>, id: string, game: (typeof ids)[number], now: number) => {
  connect(l, id, 'device-' + id, now).managed = true
  act(l, id, { type: 'join', game }, now)
}
test('adaptive practice opponents run real games across all eight queues without inflating human presence', () => {
  const l = empty(24)
  connect(l, 'a', 'device-a', 100).managed = true
  advanceBots(l, 100)
  const c = counts(l, 100)
  assert.equal(c.online, 1)
  assert.equal(c.practice?.online, poolTarget(24, 1, 0, 100))
  assert.equal(Object.keys(l.rooms).length, Math.floor(c.practice!.online / 2))
  assert.deepEqual(ids.map((g) => c.active[g]), Array(8).fill(0))
  for (const g of ids) assert(c.practice!.active[g] >= 2)
  advanceBots(l, 6000)
  assert(Object.values(l.rooms).some((r) => r.state.kind === 'chess' && r.state.history.length > 0 || r.state.kind === 'rps' && (r.state.hands > 0 || r.state.picks.some((x) => x !== null))))
})

test('human matchmaking wins over practice fallback and cancelled searches do not match', () => {
  const l = empty(24)
  join(l, 'a', 'tic', 100)
  advanceBots(l, 100)
  advanceBots(l, 100 + fallbackDelay - 1)
  assert.equal(view(l, 'a', 100).room, undefined)
  join(l, 'b', 'tic', 100 + fallbackDelay - 1)
  const r = view(l, 'a', 100 + fallbackDelay).room!
  assert.equal(r.id, view(l, 'b', 100 + fallbackDelay).room?.id)
  assert.equal(r.computer, false)
  join(l, 'c', 'chess', 100)
  act(l, 'c', { type: 'cancel' }, 101)
  advanceBots(l, 100 + fallbackDelay)
  assert.equal(view(l, 'c', 100 + fallbackDelay).room, undefined)
})

test('fallback plays, greets once, accepts rematch, returns its seat, and respects next and blocks', () => {
  const l = empty(24)
  join(l, 'a', 'rps', 100)
  advanceBots(l, 100)
  advanceBots(l, 100 + fallbackDelay)
  const p = l.players.a
  const room = l.rooms[p.room!]
  const me: Side = room.players[0] === 'a' ? 0 : 1
  const opp = room.players[other(me)]
  assert(isBot(opp))
  assert.equal(view(l, 'a', 5200).room?.computer, true)
  assert.equal(room.messages.length, 1)
  assert.equal(room.messages[0].text, 'hi')
  assert.equal(counts(l, 5200).online, 1)
  advanceBots(l, 8500)
  assert(room.state.kind === 'rps' && room.state.picks[other(me)] !== null)
  act(l, 'a', { type: 'chat', text: 'explain quantum mechanics in detail', room: room.id }, 8600)
  advanceBots(l, 11000)
  assert.equal(room.messages.length, 2)
  act(l, 'a', { type: 'resign', room: room.id, round: 1 }, 11100)
  act(l, 'a', { type: 'rematch', room: room.id, round: 1 }, 11200)
  advanceBots(l, 14000)
  assert.equal(room.round, 1)
  advanceBots(l, 15200)
  assert.equal(room.round, 2)
  act(l, 'a', { type: 'next', room: room.id, round: 2 }, 16000)
  advanceBots(l, 21000)
  const next = l.rooms[p.room!]
  assert.notEqual(next.id, room.id)
  assert(!next.players.includes(opp))
  const nextOpp = next.players.find((key) => key !== 'a')!
  act(l, 'a', { type: 'block', room: next.id }, 21100)
  assert.equal(l.rooms[next.id], undefined)
  assert.equal(p.room, undefined)
  join(l, 'a', 'rps', 21200)
  advanceBots(l, 27000)
  assert(!l.rooms[p.room!].players.includes(nextOpp))
  p.offline = 27100
  sweep(l, 27100 + grace)
  assert.equal(l.players.a, undefined)
  assert(Object.values(l.rooms).every((r) => !r.players.includes('a')))
})

test('a restored human practice room recreates its computer seat', () => {
  const l = empty(24)
  join(l, 'a', 'tic', 100)
  advanceBots(l, 5100)
  const p = l.players.a
  const r = l.rooms[p.room!]
  const restored = empty(24)
  restored.players.a = structuredClone(p)
  restored.rooms[r.id] = structuredClone(r)
  initBots(restored, 6000)
  assert(view(restored, 'a', 6000).room?.present)
  assert(view(restored, 'a', 6000).room?.computer)
})

test('every practice game accepts computer moves and hidden information stays hidden', () => {
  for (const g of ids) {
    const state = createGame(g, 0, true)
    let moves = 0
    for (let now = 1000; now < 180000 && !state.result; now += 1000) {
      tick(state, now)
      for (const side of [0, 1] as const) {
        const visible = visibleState(state, side)
        const move = botMove(visible, side, now)
        if (move && !state.result) {
          assert(play(state, side, move, now), g + ' rejected computer move')
          moves++
        }
        if (visible.kind === 'draw' && visible.turn !== side && !visible.reveal) {
          const guess = botGuess(visible, side, [])
          assert(guess === undefined || guess.length === visible.word.length)
        }
      }
    }
    assert(moves > 0, g + ' made no moves')
    if (g !== 'chess') assert(state.result, g + ' did not complete')
  }
})
