import { once } from 'node:events'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { WebSocket } from 'ws'
import { createApp } from '../server/index.ts'
import { ids, reasons } from '../play/catalog.ts'
import type { Action, Counts, View } from '../play/catalog.ts'

const keys = () => ({
  key: randomBytes(24).toString('hex'),
  device: randomBytes(24).toString('hex'),
})
function client(origin: string, identity = keys()) {
  const s = new WebSocket(origin.replace('http:', 'ws:') + '/play', { origin })
  const events: View[] = []
  const push = (x: Action) => {
    const r = events.at(-1)?.room
    s.send(JSON.stringify({ ...x, room: r?.id, round: r?.round }))
  }
  s.on('open', () => s.send(JSON.stringify(identity)))
  s.on('message', (bytes) => {
    const item = JSON.parse(bytes.toString()) as View | { counts: Counts }
    if ('counts' in item) events.push({ ...events.at(-1)!, ...item.counts })
    else events.push(item)
  })
  async function wait(predicate: (x: View) => boolean) {
    for (let i = 0; i < 300; i++) {
      const latest = events.at(-1)
      if (latest && predicate(latest)) return latest
      await new Promise((r) => setTimeout(r, 5))
    }
    throw new Error(
      'No update for ' + String(predicate) + ' Last snapshot ' + JSON.stringify(events.at(-1)),
    )
  }
  return { s, push, wait, identity, events }
}

test('Actual sockets can join each game, play, chat, rematch, reconnect and leave privately', async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), 'twoplayers-'))
  const app = createApp(dir)
  t.after(() => {
    app.stop()
    rmSync(dir, { force: true, recursive: true })
  })
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const address = app.http.address()
  assert(address && typeof address !== 'string')
  const origin = 'http://127.0.0.1:' + address.port
  assert.equal(await (await fetch(origin + '/health')).text(), 'ok')
  assert.equal((await fetch(origin + '/server/index.ts')).status, 404)
  const stranger = client(origin)
  await stranger.wait((x) => x.online === 1)
  let a = client(origin)
  const b = client(origin)
  await Promise.all([a, b].map((c) => c.wait((x) => x.online === 3)))
  for (const game of ids) {
    a.push({ type: 'join', game })
    await stranger.wait((x) => x.waiting[game] === 1)
    b.push({ type: 'join', game })
    const [left, right] = await Promise.all([a, b].map((c) => c.wait((v) => v.room?.game === game)))
    assert.equal(left.room?.id, right.room?.id)
    assert.notEqual(left.room?.me, right.room?.me)
    assert.equal(left.active[game], 2)
    const [first, second] = left.room!.me === 0 ? [a, b] : [b, a]
    if (game === 'tic') {
      for (const [i, cell] of [0, 4, 1, 5, 2].entries()) {
        const actor = i % 2 ? second : first,
          peer = i % 2 ? first : second
        actor.push({ type: 'move', move: { cell } })
        await peer.wait((v) => v.room?.state.kind === 'tic' && v.room.state.last === cell)
      }
      await stranger.wait((x) => x.active.tic === 0)
      a.push({ type: 'chat', text: 'play again?' })
      await b.wait((v) => v.room?.messages[0]?.text === 'play again?')
      a.push({ type: 'rematch' })
      await b.wait((v) => v.room?.rematch.some(Boolean) === true)
      b.push({ type: 'rematch' })
      const rematch = await a.wait((v) => v.room?.round === 2)
      assert.equal(rematch.room!.me, right.room!.me)
      const identity = a.identity
      a.s.close()
      await b.wait((v) => v.room?.present === false && !v.room.left)
      a = client(origin, identity)
      const restored = await a.wait((v) => v.room?.round === 2)
      assert.equal(restored.room!.id, left.room!.id)
      assert.equal(restored.room!.messages.length, 1)
      await b.wait((v) => !!v.room?.present)
    }
    if (game === 'rps') {
      first.push({ type: 'move', move: { choice: 1 } })
      await second.wait((v) => v.room?.state.kind === 'rps' && v.room.state.picks[0] === -1)
    }
    if (game === 'draw') {
      const line = { points: [10, 10, 12, 50], size: 3, ink: 2 }
      first.push({ type: 'move', move: { line } })
      await second.wait(
        (v) =>
          v.room?.state.kind === 'draw' &&
          v.room.state.lines.length === 1 &&
          /^_+$/.test(v.room.state.word),
      )
      first.push({ type: 'move', move: { line } })
      await second.wait(
        (v) =>
          v.room?.state.kind === 'draw' && 'offset' in v.room.state && v.room.state.offset === 1,
      )
    }
    a.push({ type: 'leave' })
    await b.wait((v) => !!v.room?.left)
    b.push({ type: 'leave' })
    await Promise.all([a, b].map((c) => c.wait((v) => !v.room && !v.queue)))
  }
  assert(stranger.events.every((v) => !v.room && !JSON.stringify(v).includes('play again?')))
  assert(!a.events.some((v) => JSON.stringify(v).includes(b.identity.key)))
})

test('Reports and blocks persist in SQLite across instance restarts', async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), 'twoplayers-'))
  let app = createApp(dir)
  t.after(() => {
    app.stop()
    rmSync(dir, { force: true, recursive: true })
  })
  async function host() {
    app.http.listen(0, '127.0.0.1')
    await once(app.http, 'listening')
    const address = app.http.address()
    assert(address && typeof address !== 'string')
    return 'http://127.0.0.1:' + address.port
  }
  const origin = await host()
  const a = client(origin),
    b = client(origin)
  await Promise.all([a, b].map((c) => c.wait((x) => x.online === 2)))
  for (const c of [a, b]) c.push({ type: 'join', game: 'chess' })
  await a.wait((v) => !!v.room)
  a.push({ type: 'report', reason: reasons[0] })
  await a.wait((v) => !!v.room?.reported)
  a.push({ type: 'block' })
  await b.wait((v) => !!v.room?.left)
  app.stop()
  const db = new DatabaseSync(resolve(dir, 'moderation.sqlite'))
  const rows = db.prepare('SELECT entry FROM reports').all()
  assert.equal(rows.length, 1)
  assert.equal(JSON.parse(String(rows[0].entry)).reason, reasons[0])
  assert(!JSON.stringify(rows).includes(a.identity.device))
  db.close()
  app = createApp(dir)
  const next = await host()
  const c = client(next, a.identity),
    d = client(next, b.identity)
  await Promise.all([c, d].map((client) => client.wait((x) => x.online === 2)))
  for (const p of [c, d]) p.push({ type: 'join', game: 'chess' })
  await c.wait((v) => v.waiting.chess === 2)
  assert(c.events.every((v) => !v.room))
})
