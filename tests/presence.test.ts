import test from 'node:test'
import assert from 'node:assert/strict'
import { empty, connect, advanceBots, counts } from '../server/arena.ts'
import { activePlayers, onlinePlayers } from '../play/presence.ts'
import { ids } from '../play/catalog.ts'
import { poolTarget } from '../server/population.ts'

test('player-facing totals combine actual human and automated game seats', () => {
  const l = empty(24)
  connect(l, 'visitor', 'device', 100)
  advanceBots(l, 100)
  const c = counts(l, 100)
  assert.equal(c.online, 1)
  const target = poolTarget(24, 1, 0, 100)
  assert.equal(onlinePlayers(c), 1 + target)
  assert.equal(ids.reduce((sum, g) => sum + (activePlayers(c, g) ?? 0), 0), Math.floor(target / 2) * 2)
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
