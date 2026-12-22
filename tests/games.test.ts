import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, fleet, play, tick, visibleState } from '../server/games.ts'
import { act, connect, counts, empty, grace, sweep, view } from '../server/arena.ts'
import { ids, other, reasons } from '../play/catalog.ts'
import type { Game, Move, State } from '../play/catalog.ts'

function room(game: Game = 'tic') {
  const lobby = empty()
  for (const id of ['a', 'b']) {
    connect(lobby, id, 'device-' + id, 100)
    act(lobby, id, { type: 'join', game }, 100)
  }
  const r = Object.values(lobby.rooms)[0]
  return { lobby, r, ctx: { room: r.id, round: 1 } }
}
const move = (s: State, m: Move) => assert.equal(play(s, s.turn, m, 500), true)

test('All game queues are separate, private and count current participants', () => {
  const l = empty()
  for (const g of ids) {
    connect(l, g, g, 100)
    act(l, g, { type: 'join', game: g }, 100)
  }
  assert.equal(Object.keys(l.rooms).length, 0)
  assert.equal(counts(l, 101).online, ids.length)
  for (const g of ids) {
    assert.equal(counts(l, 101).waiting[g], 1)
    connect(l, g + '2', g + '2', 102)
    act(l, g + '2', { type: 'join', game: g }, 102)
    assert.equal(counts(l, 102).active[g], 2)
    assert.equal(counts(l, 102).waiting[g], 0)
    assert.equal(view(l, g, 102).room?.id, view(l, g + '2', 102).room?.id)
    assert.equal(view(l, g, 102).room?.state.kind, g)
  }
  assert.equal(new Set(ids.map((g) => view(l, g, 102).room?.id)).size, ids.length)
  act(l, 'tic', { type: 'chat', room: l.players.chess.room, text: 'wrong room' }, 103)
  assert.equal(view(l, 'chess', 104).room?.messages.length, 0)
  assert.equal(view(l, 'tic', 104).room?.messages.length, 0)
  assert(!JSON.stringify(view(l, 'tic', 104)).includes('devices'))
})

test('Tic-Tac-Toe rejects out-of-turn and occupied squares and ends on a diagonal or draw', () => {
  const s = createGame('tic', 0)
  assert(!play(s, 1, { cell: 0 }, 0))
  move(s, { cell: 0 })
  assert(!play(s, 1, { cell: 0 }, 0))
  for (const cell of [1, 4, 2, 8]) move(s, { cell })
  assert.equal(s.result?.winner, 0)
  assert(!play(s, 1, { cell: 5 }, 0))
  const draw = createGame('tic', 0)
  for (const cell of [0, 1, 2, 4, 3, 5, 7, 6, 8]) move(draw, { cell })
  assert.equal(draw.result?.winner, 'tie')
})

test('Connect Four respects gravity, full columns, disallows row wrap and finds four diagonally', () => {
  const s = createGame('four', 0)
  assert(s.kind === 'four')
  for (const cell of [0, 0, 0, 0, 0, 0]) move(s, { cell })
  assert(!play(s, 0, { cell: 0 }, 10))
  assert.equal(s.cells[35], 1)
  const diag = createGame('four', 0)
  for (const cell of [0, 1, 1, 2, 3, 2, 2, 3, 6, 3, 3]) move(diag, { cell })
  assert.equal(diag.result?.winner, 0)
  const vertical = createGame('four', 0)
  for (const cell of [1, 2, 1, 2, 1, 2, 1]) move(vertical, { cell })
  assert.equal(vertical.result?.winner, 0)
  const horizontal = createGame('four', 0)
  for (const cell of [0, 0, 1, 1, 2, 2, 3]) move(horizontal, { cell })
  assert.equal(horizontal.result?.winner, 0)
  const edge = createGame('four', 0)
  assert(edge.kind === 'four')
  for (const cell of [33, 34, 35]) edge.cells[cell] = 1
  move(edge, { cell: 1 })
  assert(!edge.result)
})

test('Chess validates movement, checkmate, draws, en passant and promotion', () => {
  const s = createGame('chess', 0)
  assert(!play(s, 0, { from: 'e2', to: 'e5' }, 0))
  for (const [from, to] of [
    ['f2', 'f3'],
    ['e7', 'e5'],
    ['g2', 'g4'],
    ['d8', 'h4'],
  ])
    move(s, { from, to })
  assert.equal(s.result?.winner, 1)
  const rep = createGame('chess', 0)
  for (let i = 0; i < 2; i++)
    for (const [from, to] of [
      ['g1', 'f3'],
      ['g8', 'f6'],
      ['f3', 'g1'],
      ['f6', 'g8'],
    ])
      move(rep, { from, to })
  assert.equal(rep.result?.detail, 'Threefold repetition.')
  const p = createGame('chess', 0)
  assert(p.kind === 'chess')
  p.fen = '7k/P7/8/8/8/8/8/7K w - - 0 1'
  move(p, { from: 'a7', to: 'a8', promotion: 'r' })
  assert.match(p.fen, /^R/)
  const ep = createGame('chess', 0)
  assert(ep.kind === 'chess')
  for (const [from, to] of [
    ['e2', 'e4'],
    ['a7', 'a6'],
    ['e4', 'e5'],
    ['d7', 'd5'],
    ['e5', 'd6'],
  ])
    move(ep, { from, to })
  assert(ep.fen.includes('p2P4/8'))
})

test('Rock Paper Scissors hides simultaneous choices, replays ties and ends at two wins', () => {
  const s = createGame('rps', 0)
  assert(s.kind === 'rps')
  assert(play(s, 0, { choice: 2 }, 1))
  const v = visibleState(s, 1)
  assert(v.kind === 'rps')
  assert.deepEqual(v.picks, [-1, null])
  assert(!play(s, 0, { choice: 1 }, 2))
  assert(play(s, 1, { choice: 2 }, 2))
  assert.deepEqual(s.scores, [0, 0])
  for (const [a, b] of [
    [0, 2],
    [1, 2],
    [1, 0],
  ]) {
    assert(play(s, 1, { choice: b }, 3))
    assert(play(s, 0, { choice: a }, 3))
  }
  assert.equal(s.result?.winner, 0)
  assert.deepEqual(s.scores, [2, 1])
})

test('Dots and Boxes scores two boxes with one shared edge and retains the turn', () => {
  const s = createGame('dots', 0)
  assert(s.kind === 'dots')
  for (const cell of [0, 1, 4, 5, 20, 22, 21]) move(s, { cell })
  assert.deepEqual(s.scores, [2, 0])
  assert.equal(s.turn, 0)
  assert(!play(s, 0, { cell: 21 }, 0))
  for (let cell = 0; cell < 40; cell++) if (!s.edges[cell]) move(s, { cell })
  assert(s.result)
  assert.equal(s.scores[0] + s.scores[1], 16)
})

test('Battleship uses disjoint straight ships, protects unhit positions, rejects repeated shots', () => {
  for (let n = 0; n < 70; n++) {
    const f = fleet()
    assert.equal(new Set(f.flat()).size, 9)
    for (const ship of f) {
      assert(ship.every((c) => c >= 0 && c < 49))
      assert(
        ship.every((x) => x % 7 === ship[0] % 7) ||
          ship.every((x) => Math.floor(x / 7) === Math.floor(ship[0] / 7)),
      )
    }
  }
  const s = createGame('ships', 0)
  assert(s.kind === 'ships')
  assert(play(s, 0, { shuffle: true }, 0))
  assert(play(s, 0, { ready: true }, 0))
  assert(!play(s, 0, { shuffle: true }, 0))
  assert(!play(s, 0, { cell: 0 }, 0))
  assert(play(s, 1, { ready: true }, 0))
  const secret = visibleState(s, 0)
  assert(secret.kind === 'ships')
  assert.deepEqual(secret.fleets[1], [])
  const targets = s.fleets[1].flat()
  for (const [i, cell] of targets.entries()) {
    if (i) assert(!play(s, 0, { cell: targets[0] }, 1))
    move(s, { cell })
    if (!s.result) move(s, { cell: i })
  }
  assert.equal(s.result?.winner, 0)
})

test('Draw and Guess hides the prompt, checks stroke bounds, and handles a correct guess and timeout', () => {
  const { lobby: l, r, ctx } = room('draw'),
    s = r.state
  assert(s.kind === 'draw')
  const hidden = visibleState(s, 1)
  assert(hidden.kind === 'draw')
  assert.equal(hidden.word, '_'.repeat(s.word.length))
  const line = { ink: 0, size: 3, points: [1, 1, 20, 20] }
  assert(!play(s, 1, { line }, 110))
  assert(!play(s, 0, { line: { ...line, points: [1, 2, 600, 361] } }, 110))
  assert(play(s, 0, { line }, 110))
  assert.equal(s.lines.length, 1)
  assert(play(s, 0, { undo: true }, 111))
  assert.equal(s.lines.length, 0)
  assert(act(l, r.players[0], { ...ctx, type: 'chat', text: s.word }, 200).notice)
  act(l, r.players[1], { ...ctx, type: 'chat', text: s.word.toUpperCase() + '!' }, 210)
  assert.equal(s.reveal, true)
  assert.equal(s.points, 160)
  const word = s.word
  assert(!play(s, 0, { line }, 211))
  assert(sweep(l, s.until))
  assert.equal(s.turn, 1)
  assert.notEqual(s.word, word)
  assert(!play(s, 0, { line }, 5000))
  assert(play(s, 1, { line }, 5000))
  assert(!play(s, 1, { hint: true }, 5000))
  assert(play(s, 0, { hint: true }, 5000))
  const clue = visibleState(s, 0)
  assert(clue.kind === 'draw')
  assert.equal(clue.word, s.word[0] + '_'.repeat(s.word.length - 1))
  assert(!play(s, 1, { swapWord: true }, 5000))
  act(l, r.players[0], { ...ctx, type: 'chat', text: s.word }, 5210)
  assert.equal(s.result?.winner, 'both')
  assert.equal(s.points, 299)
  const timeout = createGame('draw', 10)
  assert(timeout.kind === 'draw')
  const initial = timeout.word
  assert(play(timeout, 0, { swapWord: true }, 20))
  assert.notEqual(initial, timeout.word)
  assert(!play(timeout, 0, { swapWord: true }, 30))
  tick(timeout, 60010)
  assert(timeout.reveal)
  tick(timeout, 64010)
  assert.equal(timeout.turn, 1)
  tick(timeout, 124010)
  assert.equal(timeout.result?.winner, 'none')
  assert.equal(timeout.points, 0)
})

test('Typing Race uses server time and measures only the exact prefix', () => {
  const s = createGame('type', 0)
  assert(s.kind === 'type')
  assert(!play(s, 1, { text: 'x' }, s.start - 1))
  assert(!play(s, 1, { text: s.passage }, s.start + 10))
  assert(play(s, 1, { text: s.passage.slice(0, 6) + '?' }, s.start + 2500))
  assert.equal(s.progress[1], 6)
  assert(play(s, 1, { text: s.passage }, s.start + 19000))
  assert.equal(s.result?.winner, 1)
  assert(!play(s, 0, { text: s.passage }, s.start + 20000))
})

test('Chat survives game end and role swap, stale moves fail and next excludes the previous opponent', () => {
  const { lobby: l, r, ctx } = room()
  act(l, 'a', { ...ctx, type: 'resign' }, 200)
  assert.equal(counts(l, 201).active.tic, 0)
  act(l, 'a', { ...ctx, type: 'chat', text: 'one more?' }, 210)
  act(l, 'a', { ...ctx, type: 'rematch' }, 211)
  assert.equal(r.round, 1)
  const before = view(l, 'a', 211).room!.me
  act(l, 'b', { ...ctx, type: 'rematch' }, 212)
  assert.equal(r.round, 2)
  const a = view(l, 'a', 213).room!
  assert.equal(a.me, other(before))
  assert.equal(a.messages[0].from, a.me)
  act(l, r.players[0], { ...ctx, type: 'move', move: { cell: 2 } }, 214)
  assert(r.state.kind === 'tic' && !r.state.cells.some(Boolean))
  act(l, 'a', { ...ctx, type: 'next' }, 220)
  assert(view(l, 'b', 221).room?.left)
  act(l, 'b', { ...ctx, type: 'next' }, 222)
  assert.equal(counts(l, 223).waiting.tic, 2)
  connect(l, 'c', 'new', 224)
  act(l, 'c', { type: 'join', game: 'tic' }, 225)
  assert(view(l, 'c', 225).room)
  assert.equal(counts(l, 226).waiting.tic, 1)
})

test('Text moderation, spam throttling, report evidence and two-way block across sessions', () => {
  const { lobby: l, r, ctx } = room()
  for (const text of ['hi', 'hi', 'www.example.com', '1324567890', 's e n d n u d e s', 'ok'])
    act(l, 'a', { ...ctx, type: 'chat', text }, 1000)
  assert.equal(r.messages.length, 2)
  assert.match(act(l, 'a', { ...ctx, type: 'chat', text: 'seven' }, 1100).notice!, /Slow/)
  const report = act(l, 'b', { ...ctx, type: 'report', reason: reasons[0] }, 1500).report!
  assert.equal(report.target, 'device-a')
  assert.equal(report.messages.length, 2)
  assert(!act(l, 'b', { ...ctx, type: 'report', reason: reasons[0] }, 1501).report)
  act(l, 'b', { ...ctx, type: 'block' }, 1600)
  act(l, 'a', { ...ctx, type: 'leave' }, 1601)
  connect(l, 'd', 'device-b', 1602)
  act(l, 'd', { type: 'join', game: 'tic' }, 1602)
  act(l, 'a', { type: 'join', game: 'tic' }, 1602)
  assert.equal(counts(l, 1602).waiting.tic, 2)
})

test('Reconnect restores a seat during grace, then expires and removes abandoned rooms', () => {
  const { lobby: l, r } = room()
  l.players.a.offline = 120
  assert(!view(l, 'b', 121).room?.present)
  assert.equal(counts(l, 121).active.tic, 1)
  connect(l, 'a', 'device-a', 220)
  assert.equal(view(l, 'a', 222).room?.id, r.id)
  l.players.a.offline = 230
  sweep(l, 230 + grace)
  assert(view(l, 'b', 230 + grace).room?.left)
  sweep(l, 39000)
  assert.equal(Object.keys(l.rooms).length, 0)
  assert.equal(Object.keys(l.players).length, 0)
})

test('Accept any game is reversible and respects blocks and game preferences', () => {
  const l = empty()
  for (const id of ['a', 'b', 'c']) connect(l, id, id, 100)
  act(l, 'a', { type: 'join', game: 'tic' }, 100)
  act(l, 'a', { type: 'flex', accept: true }, 101)
  act(l, 'a', { type: 'flex', accept: false }, 102)
  act(l, 'b', { type: 'join', game: 'chess' }, 103)
  assert.equal(view(l, 'a', 103).room, undefined)
  l.blocks.b = ['a']
  act(l, 'a', { type: 'flex', accept: true }, 104)
  assert.equal(view(l, 'a', 104).flexible, true)
  assert.equal(counts(l, 104).waiting.tic, 1)
  act(l, 'c', { type: 'join', game: 'dots' }, 105)
  assert.equal(view(l, 'a', 105).room?.game, 'dots')
  assert.equal(view(l, 'b', 105).queue, 'chess')
  assert.equal(counts(l, 105).active.dots, 2)
  assert.equal(counts(l, 105).waiting.tic, 0)
})

test('Wait estimate uses a recent per-queue median, stays hidden below ten samples and expires', () => {
  const l = empty()
  for (let i = 0; i < 10; i++) {
    const a = 'a' + i,
      b = 'b' + i
    connect(l, a, a, 100)
    act(l, a, { type: 'join', game: 'tic' }, 100)
    assert.equal(view(l, a, 100).typicalWait, undefined)
    const t = i === 9 ? 30100 : 8100
    connect(l, b, b, t)
    act(l, b, { type: 'join', game: 'tic' }, t)
  }
  connect(l, 'last', 'last', 30200)
  act(l, 'last', { type: 'join', game: 'tic' }, 30200)
  assert.equal(view(l, 'last', 30200).typicalWait, 8)
  assert.equal(view(l, 'last', 2000000).typicalWait, undefined)
  act(l, 'last', { type: 'flex', accept: true }, 30201)
  assert.equal(view(l, 'last', 30201).typicalWait, undefined)
})
