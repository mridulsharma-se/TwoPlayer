import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { WebSocket } from 'ws'
import { ids } from '../play/catalog.ts'
import type { Action, Counts, View } from '../play/catalog.ts'

const keys = () => ({
  key: randomBytes(24).toString('hex'),
  device: randomBytes(24).toString('hex'),
})
export function client(origin: string, identity = keys()) {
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
  async function wait(predicate: (x: View) => boolean, timeout = 3000) {
    const deadline = Date.now() + timeout
    while (Date.now() < deadline) {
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

export async function exerciseGames(origin: string) {
  assert.equal(await (await fetch(origin + '/health')).text(), 'ok')
  assert.equal((await fetch(origin + '/server/index.ts')).status, 404)
  const stranger = client(origin)
  await stranger.wait((x) => x.online === 1)
  let a = client(origin)
  const b = client(origin)
  await Promise.all([a, b].map((c) => c.wait((x) => x.online === 3)))
  a.push({ type: 'join', game: 'chess' })
  b.push({ type: 'join', game: 'tic' })
  await a.wait((v) => v.queue === 'chess')
  await b.wait((v) => v.queue === 'tic')
  b.push({ type: 'flex', accept: true })
  await Promise.all([a, b].map((c) => c.wait((v) => v.room?.game === 'chess')))
  for (const c of [a, b]) c.push({ type: 'leave' })
  await Promise.all([a, b].map((c) => c.wait((v) => !v.room && !v.queue)))
  for (const game of ids) {
    a.push({ type: 'join', game })
    await stranger.wait((x) => x.waiting[game] === 1)
    b.push({ type: 'join', game })
    const [left, right] = await Promise.all([a, b].map((c) => c.wait((v) => v.room?.game === game)))
    assert.equal(left.room?.id, right.room?.id)
    assert.notEqual(left.room?.me, right.room?.me)
    assert.equal(left.active[game], 2)
    const [first, second] = left.room!.me === 0 ? [a, b] : [b, a]
    if (game === 'chess') {
      first.push({ type: 'move', move: { from: 'e2', to: 'e4' } })
      await second.wait((v) => v.room?.state.kind === 'chess' && v.room.state.last === 'e2e4')
      second.push({ type: 'chat', text: 'good luck' })
      await first.wait((v) => v.room?.messages[0]?.text === 'good luck')
      second.push({ type: 'chat', text: 'good luck' })
      const blocked = await second.wait((v) => !!v.notice?.includes('already sent'))
      assert.equal(blocked.room!.messages.length, 1)
    }
    if (game === 'four') {
      first.push({ type: 'move', move: { cell: 3 } })
      await second.wait((v) => v.room?.state.kind === 'four' && v.room.state.cells[38] === 1)
    }
    if (game === 'dots') {
      first.push({ type: 'move', move: { cell: 0 } })
      await second.wait((v) => v.room?.state.kind === 'dots' && v.room.state.edges[0] === 1)
    }
    if (game === 'ships') {
      first.push({ type: 'move', move: { ready: true } })
      second.push({ type: 'move', move: { ready: true } })
      await first.wait((v) => v.room?.state.kind === 'ships' && v.room.state.ready.every(Boolean))
      first.push({ type: 'move', move: { cell: 3 } })
      const hit = await second.wait(
        (v) => v.room?.state.kind === 'ships' && !!v.room.state.shots[0][3],
      )
      const state = hit.room!.state
      assert(state.kind === 'ships')
      assert.deepEqual(state.fleets[0], [])
    }
    if (game === 'type') {
      const state = left.room!.state
      assert(state.kind === 'type')
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(0, state.start - Date.now() + 250)),
      )
      first.push({ type: 'move', move: { text: state.passage.slice(0, 3) } })
      await second.wait((v) => v.room?.state.kind === 'type' && v.room.state.progress[0] === 3)
    }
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
      const artist = first.events.at(-1)?.room?.state
      assert(artist?.kind === 'draw')
      second.push({ type: 'chat', text: artist.word })
      await second.wait((v) => v.room?.state.kind === 'draw' && !!v.room.state.reveal)
      await new Promise((resolve) => setTimeout(resolve, 4200))
      const next = await second.wait((v) => v.room?.state.turn === 1)
      const nextPrompt = next.room!.state
      assert(nextPrompt.kind === 'draw')
      assert.notEqual(artist.word, nextPrompt.word)
      assert.equal(nextPrompt.lines.length, 0)
      await first.wait(
        (v) =>
          v.room?.state.kind === 'draw' &&
          v.room.state.turn === 1 &&
          /^_+$/.test(v.room.state.word),
      )
      first.push({ type: 'move', move: { hint: true } })
      await first.wait((v) => v.room?.state.kind === 'draw' && v.room.state.hints === 1)
      first.push({ type: 'chat', text: nextPrompt.word })
      await Promise.all(
        [first, second].map((c) => c.wait((v) => v.room?.state.result?.winner === 'both')),
      )
    }
    a.push({ type: 'leave' })
    await b.wait((v) => !!v.room?.left)
    b.push({ type: 'leave' })
    await Promise.all([a, b].map((c) => c.wait((v) => !v.room && !v.queue)))
  }
  assert(stranger.events.every((v) => !v.room && !/play again|good luck/.test(JSON.stringify(v))))
  assert(!a.events.some((v) => JSON.stringify(v).includes(b.identity.key)))
  for (const c of [a, b, stranger]) c.s.close()
}
