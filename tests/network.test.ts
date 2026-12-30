import { once } from 'node:events'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createApp } from '../server/index.ts'
import { reasons } from '../play/catalog.ts'
import { client, exerciseGames } from './players.ts'

test('Actual sockets can join each game, play, chat, rematch, reconnect and leave privately', async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), 'twoplayers-'))
  const app = createApp(dir, undefined, 0)
  t.after(() => {
    app.stop()
    rmSync(dir, { force: true, recursive: true })
  })
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const address = app.http.address()
  assert(address && typeof address !== 'string')
  const origin = 'http://127.0.0.1:' + address.port
  await exerciseGames(origin)
})

test('Reports and blocks persist in SQLite across instance restarts', async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), 'twoplayers-'))
  let app = createApp(dir, undefined, 0)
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
  app = createApp(dir, undefined, 0)
  const next = await host()
  const c = client(next, a.identity),
    d = client(next, b.identity)
  await Promise.all([c, d].map((client) => client.wait((x) => x.online === 2)))
  for (const p of [c, d]) p.push({ type: 'join', game: 'chess' })
  await c.wait((v) => v.waiting.chess === 2)
  assert(c.events.every((v) => !v.room))
})

test('a lone WebSocket visitor gets a practice opponent that actually plays', async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), 'twoplayers-bots-'))
  const app = createApp(dir, undefined, 24)
  t.after(() => {
    app.stop()
    rmSync(dir, { force: true, recursive: true })
  })
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const address = app.http.address()
  assert(address && typeof address !== 'string')
  const a = client('http://127.0.0.1:' + address.port)
  await a.wait((v) => v.online === 1 && (v.practice?.online ?? 0) >= 16 && (v.practice?.online ?? 0) <= 24)
  a.push({ type: 'join', game: 'rps' })
  const matched = await a.wait((v) => v.room?.computer === true, 9000)
  assert.equal(matched.room?.messages[0].text, 'hi')
  await a.wait((v) => v.room?.state.kind === 'rps' && v.room.state.picks[1 - v.room.me] === -1, 5000)
  a.push({ type: 'move', move: { choice: 0 } })
  await a.wait((v) => v.room?.state.kind === 'rps' && v.room.state.hands === 1)
  a.push({ type: 'chat', text: 'where r u from' })
  await a.wait((v) => v.room?.typing === true, 5000)
  const reply = await a.wait((v) => v.room?.messages.length === 3 && !v.room.typing, 8000)
  assert.notEqual(reply.room!.messages[2].text, 'hi')
  a.push({ type: 'leave' })
  await a.wait((v) => !v.room)
  a.s.close()
})
