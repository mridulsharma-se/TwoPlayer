import test from 'node:test'
import assert from 'node:assert/strict'
import { empty, connect, advanceBots, counts } from '../server/arena.ts'
import { activePlayers, onlinePlayers } from '../play/presence.ts'
import { ids } from '../play/catalog.ts'

test('player-facing totals combine actual human and automated game seats', () => {
  const l = empty(24)
  connect(l, 'visitor', 'device', 100)
  advanceBots(l, 100)
  const c = counts(l, 100)
  assert.equal(c.online, 1)
  assert.equal(onlinePlayers(c), 25)
  assert.equal(ids.reduce((sum, g) => sum + (activePlayers(c, g) ?? 0), 0), 24)
  for (const game of ids) assert((activePlayers(c, game) ?? 0) >= 2)
})

test('player-facing totals work without a pool or while connecting', () => {
  const l = empty()
  connect(l, 'visitor', 'device', 100)
  const c = counts(l, 100)
  delete c.practice
  assert.equal(onlinePlayers(c), 1)
  assert.equal(activePlayers(c, 'chess'), 0)
  assert.equal(activePlayers(undefined, 'chess'), undefined)
})
