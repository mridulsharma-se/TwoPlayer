import { once } from 'node:events'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { WebSocket } from 'ws'
import { unstable_dev } from 'wrangler'
import { client, exerciseGames } from './players.ts'
import { reasons } from '../play/catalog.ts'

async function start(persistTo: string, computers = 0) {
  const worker = await unstable_dev('cloudflare/index.ts', {
    config: 'wrangler.jsonc',
    local: true,
    ip: '127.0.0.1',
    port: 0,
    inspectorPort: 0,
    persistTo,
    logLevel: 'error',
    vars: { BOT_PLAYERS: String(computers) },
    experimental: { disableExperimentalWarning: true, watch: false, disableDevRegistry: true },
  })
  return { origin: 'http://' + worker.address + ':' + worker.port, stop: () => worker.stop() }
}

test('Cloudflare serves the static app and private WebSocket games', async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), 'twoplayers-cf-'))
  const worker = await start(dir)
  t.after(async () => {
    await worker.stop()
    rmSync(dir, { force: true, recursive: true })
  })
  const origin = worker.origin
  const home = await fetch(origin)
  assert.equal(home.status, 200)
  assert.match(await home.text(), /<title>TwoPlayers/)
  assert.match(home.headers.get('Content-Security-Policy') ?? '', /frame-ancestors 'none'/)
  assert.equal(
    (await fetch(origin + '/games/chess.webp')).headers.get('content-type'),
    'image/webp',
  )
  assert.equal((await fetch(origin + '/play')).status, 426)
  const url = origin.replace('http:', 'ws:') + '/play'
  const foreign = new WebSocket(url, { origin: 'https://other.invalid' })
  const [error] = await once(foreign, 'error')
  assert.match(error.message, /403/)
  const malformed = new WebSocket(url, { origin })
  await once(malformed, 'open')
  malformed.send('{}')
  const [code] = await once(malformed, 'close')
  assert.equal(code, 1008)
  await exerciseGames(origin)
})

test('A block survives a Cloudflare runtime restart', async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), 'twoplayers-cf-'))
  let worker = await start(dir)
  t.after(async () => {
    await worker.stop()
    rmSync(dir, { force: true, recursive: true })
  })
  const a = client(worker.origin),
    b = client(worker.origin)
  for (const p of [a, b]) {
    await p.wait((v) => v.online === 2)
    p.push({ type: 'join', game: 'chess' })
  }
  await a.wait((v) => !!v.room)
  a.push({ type: 'report', reason: reasons[0] })
  await a.wait((v) => !!v.room?.reported)
  a.push({ type: 'block' })
  await b.wait((v) => !!v.room?.left)
  for (const p of [a, b]) p.s.close()
  await worker.stop()
  worker = await start(dir)
  const c = client(worker.origin, a.identity),
    d = client(worker.origin, b.identity)
  for (const p of [c, d]) {
    await p.wait((v) => v.online === 2)
    p.push({ type: 'join', game: 'chess' })
  }
  await c.wait((v) => v.waiting.chess === 2)
  assert(c.events.every((v) => !v.room))
  c.s.close()
  d.s.close()
})

test('Idle seats, large drawings and the reconnect deadline survive quiet periods', async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), 'twoplayers-cf-'))
  const worker = await start(dir)
  t.after(async () => {
    await worker.stop()
    rmSync(dir, { force: true, recursive: true })
  })
  const a = client(worker.origin),
    b = client(worker.origin),
    waiting = client(worker.origin)
  await Promise.all([a, b, waiting].map((p) => p.wait((v) => v.online === 3)))
  waiting.push({ type: 'join', game: 'four' })
  await waiting.wait((v) => v.queue === 'four')
  for (const p of [a, b]) p.push({ type: 'join', game: 'draw' })
  const [one] = await Promise.all([a, b].map((p) => p.wait((v) => v.room?.game === 'draw')))
  const [painter, guesser] = one.room!.me === 0 ? [a, b] : [b, a]
  const line = { ink: 2, size: 3, points: Array(200).fill(250) }
  for (let i = 0; i < 40; i++) painter.push({ type: 'move', move: { line } })
  await guesser.wait(
    (v) => v.room?.state.kind === 'draw' && 'offset' in v.room.state && v.room.state.offset === 39,
  )
  // Give the local runtime time to save a drawing larger than a WebSocket attachment.
  await new Promise((resolve) => setTimeout(resolve, 1500))
  guesser.s.close()
  await painter.wait((v) => !!v.room && !v.room.present)
  const back = client(worker.origin, guesser.identity)
  const restored = await back.wait((v) => v.room?.id === one.room!.id)
  assert(restored.room?.state.kind === 'draw')
  assert.equal(restored.room.state.lines.length, 40)
  assert.match(restored.room.state.word, /^_+$/)
  back.push({ type: 'chat', text: 'nice drawing' })
  await painter.wait((v) => v.room?.messages[0]?.text === 'nice drawing')
  painter.s.close()
  await back.wait((v) => !!v.room && !v.room.present)
  await new Promise((resolve) => setTimeout(resolve, 21000))
  await back.wait((v) => !!v.room?.left)
  await new Promise((resolve) => setTimeout(resolve, 15000))
  back.push({ type: 'leave' })
  await back.wait((v) => !v.room && v.online === 2 && v.waiting.four === 1)
  back.push({ type: 'join', game: 'four' })
  const v = await waiting.wait((v) => v.room?.game === 'four')
  assert.equal(v.active.four, 2)
  waiting.s.close()
  back.s.close()
})

test('Cloudflare practice matchmaking makes moves and preserves the room on reconnect', async (t) => {
  const dir = mkdtempSync(resolve(tmpdir(), 'twoplayers-cf-bots-'))
  const worker = await start(dir, 24)
  t.after(async () => {
    await worker.stop()
    rmSync(dir, { force: true, recursive: true })
  })
  const a = client(worker.origin)
  await a.wait((v) => v.online === 1 && (v.practice?.online ?? 0) >= 16 && (v.practice?.online ?? 0) <= 24)
  a.push({ type: 'join', game: 'rps' })
  const matched = await a.wait((v) => v.room?.computer === true, 9000)
  assert.equal(matched.room?.messages[0].text, 'hi')
  await a.wait((v) => v.room?.state.kind === 'rps' && v.room.state.picks[1 - v.room.me] === -1, 5000)
  a.s.close()
  const b = client(worker.origin, a.identity)
  await b.wait((v) => v.room?.id === matched.room?.id && v.room?.present === true)
  b.push({ type: 'move', move: { choice: 0 } })
  await b.wait((v) => v.room?.state.kind === 'rps' && v.room.state.hands === 1)
  b.push({ type: 'chat', text: 'where r u from' })
  await b.wait((v) => v.room?.typing === true, 5000)
  const reply = await b.wait((v) => v.room?.messages.length === 3 && !v.room.typing, 8000)
  assert.notEqual(reply.room!.messages[2].text, 'hi')
  b.s.close()
})
