import assert from 'node:assert/strict'
import test from 'node:test'
import { act, connect, counts, empty, view } from '../server/arena.ts'
import { createGame, play, visibleState } from '../server/games.ts'
import { ids, inviteDuration } from '../play/catalog.ts'
import { readLink, topGames } from '../play/lobby.ts'
import { botMove, slideHint } from '../play/bot.ts'
import { recognize, nextStroke } from '../play/sketchBot.ts'
import { steps, store, correct, slideMoves } from '../play/classics.ts'
import { collections, gamePath } from '../play/discover.ts'
import type { Game, State } from '../play/catalog.ts'

test('Every playable game has one guide link and a unique public path', () => {
  assert.deepEqual(collections.flatMap((group) => group.games).sort(), [...ids].sort())
  assert.equal(new Set(ids.map(gamePath)).size, ids.length)
  assert.equal(gamePath('chess'), '/games/chess/')
  assert.equal(gamePath('tic'), '/games/tic-tac-toe/')
})

function setup() {
  const lobby = empty()
  for (const id of ['a', 'b', 'c']) connect(lobby, id, 'device-' + id, 100)
  return lobby
}
test('Top picks switch to up to four occupied games, by human count and queue size', () => {
  const l = setup()
  const totals = counts(l, 100)
  assert.deepEqual(topGames(totals), ['chess', 'draw', 'tic', 'four'])
  totals.active.slide = 1
  assert.deepEqual(topGames(totals), ['slide'])
  Object.assign(totals.active, { chess: 2, word: 8, mancala: 2, ships: 4, draw: 3 })
  totals.waiting.mancala = 2
  assert.deepEqual(topGames(totals), ['word', 'ships', 'draw', 'mancala'])
})

test('Public queue grants optional practice at ten seconds, only while still unmatched', () => {
  const l = setup()
  act(l, 'a', { type: 'practice' }, 100)
  assert.equal(l.players.a.practice, undefined)
  act(l, 'a', { type: 'join', game: 'five' }, 100)
  act(l, 'a', { type: 'flex', accept: true }, 7100)
  act(l, 'a', { type: 'practice' }, 10099)
  assert.equal(view(l, 'a', 10099).queue, 'five')
  assert.equal(view(l, 'a', 10101).botAt, 10100)
  act(l, 'a', { type: 'practice' }, 10101)
  assert.equal(view(l, 'a', 10101).practice, 'five')
  assert.equal(counts(l, 10101).waiting.five, 0)
  assert.equal(counts(l, 10101).active.five, 0)
  assert.equal(counts(l, 10101).online, 3)
  act(l, 'a', { type: 'join', game: 'five' }, 10102)
  assert(!l.players.a.practice)
  act(l, 'b', { type: 'join', game: 'five' }, 20102)
  act(l, 'a', { type: 'practice' }, 20103)
  act(l, 'a', { type: 'host', game: 'five' }, 20104)
  assert(l.players.a.room && !l.players.a.practice && !l.players.a.invite)
  assert.equal(counts(l, 20104).active.five, 2)
})
test('Friend links are private, single use, game-specific and respect blocks and expiry', () => {
  const l = setup()
  act(l, 'a', { type: 'join', game: 'word' }, 100)
  act(l, 'a', { type: 'host', game: 'word' }, 101)
  const invite = view(l, 'a', 101).invite!
  assert.equal(counts(l, 101).waiting.word, 0)
  assert.equal(invite.expires, 101 + inviteDuration)
  assert.equal(view(l, 'b', 102).invite, undefined)
  const link = readLink('#invite=word.' + invite.code)!
  assert.deepEqual(link, { game: 'word', code: invite.code })
  assert(!readLink('#invite=__proto__.' + invite.code))
  assert(!readLink('#invite=word.bad'))
  const cmd = { type: 'accept' as const, ...link }
  assert(act(l, 'a', cmd, 102).notice)
  assert(act(l, 'b', { ...cmd, game: 'five' }, 102).notice)
  l.blocks['device-a'] = ['device-b']
  assert(act(l, 'b', cmd, 102).notice)
  delete l.blocks['device-a']
  l.players.a.offline = 102
  assert(act(l, 'b', cmd, 103).notice)
  connect(l, 'a', 'device-a', 104)
  act(l, 'c', { type: 'join', game: 'word' }, 105)
  assert(!l.players.c.room)
  act(l, 'b', cmd, 106)
  assert(view(l, 'b', 106).room?.privateMatch)
  assert.equal(l.players.a.room, l.players.b.room)
  assert.equal(view(l, 'a', 106).invite, undefined)
  assert(act(l, 'c', cmd, 107).notice)
  assert.equal(l.players.c.queue, 'word')
  const fresh = setup()
  act(fresh, 'a', { type: 'host', game: 'word' }, 100)
  const late = { ...cmd, code: fresh.players.a.invite!.code }
  fresh.players.a.managed = true
  assert(act(fresh, 'b', late, 100 + inviteDuration).notice)
  act(fresh, 'a', { type: 'cancel' }, 101)
  assert(!fresh.players.a.invite)
})
test('Five in a Row checks diagonals, occupied points, boundaries and blocking', () => {
  const s = createGame('five', 0)
  assert(s.kind === 'five')
  for (const i of [0, 2, 10, 4, 20, 5, 30]) assert(play(s, s.turn, { cell: i }, 0))
  assert(!play(s, 1, { cell: 81 }, 1))
  assert(!play(s, 1, { cell: 0 }, 1))
  assert.deepEqual(botMove(s, 1), { cell: 40 })
  assert(play(s, 1, { cell: 8 }, 1))
  assert(play(s, 0, { cell: 40 }, 1))
  assert.equal(s.result?.winner, 0)
  assert.equal(s.win?.length, 5)
  const b = createGame('five', 0)
  for (const i of [5, 54, 6, 56, 7, 58, 8, 60, 9]) assert(play(b, b.turn, { cell: i }, 0))
  assert(!b.result)
})
test('Memory protects face-down cards and permits a fresh pick after a miss', () => {
  const s = createGame('memory', 0)
  assert(s.kind === 'memory')
  s.deck = Array.from({ length: 16 }, (_, i) => i % 8)
  function deck() {
    const v = visibleState(s, 1)
    assert(v.kind === 'memory')
    return v.deck
  }
  assert(deck().every((i) => i === -1))
  assert(play(s, 0, { cell: 0 }, 0))
  assert(!play(s, 0, { cell: 0 }, 0))
  assert(play(s, 0, { cell: 1 }, 0))
  assert.deepEqual(deck().slice(0, 2), [0, 1])
  assert.equal(s.turn, 1)
  assert(play(s, 1, { cell: 1 }, 0))
  assert.equal(deck()[0], -1)
  assert(play(s, 1, { cell: 9 }, 0))
  assert(!play(s, 1, { cell: 9 }, 0))
  for (const i of [0, 2, 3, 4, 5, 6, 7]) {
    assert(play(s, 1, { cell: i }, 0))
    assert(play(s, 1, { cell: i + 8 }, 0))
  }
  assert.equal(s.result?.winner, 1)
})
test('Animal reveals clues incrementally and never sends the hidden index', () => {
  const s = createGame('animal', 0)
  assert(s.kind === 'animal')
  const v = visibleState(s, 0)
  assert(v.kind === 'animal' && v.answer === -1)
  const miss = (s.answer + 1) % 12
  assert(play(s, 0, { cell: miss }, 0))
  assert(!play(s, 1, { cell: miss }, 0))
  assert.equal(s.clues.length, 2)
  for (let i = 0; i < 5; i++) assert(play(s, s.turn, { cell: s.answer }, i))
  assert.equal(new Set(s.solved).size, 5)
  assert.equal(s.result?.winner, 1)
})
test('Triple rejects repeated indices and stale simultaneous submissions', () => {
  const s = createGame('triple', 0)
  assert(s.kind === 'triple')
  assert(!play(s, 1, { stage: 0, trio: [0, 0, 0] }, 0))
  assert(!play(s, 1, { stage: 0, trio: [0, 1, 100] }, 0))
  for (let i = 0; i < 5; i++) {
    const move = botMove(s, 0)!
    assert(play(s, 1, move, 0))
    assert(!play(s, 0, move, 0))
  }
  assert.equal(s.result?.winner, 1)
})
test('Checkers forces jumps and chains, crowns on arrival and ends on no moves', () => {
  const s = createGame('checkers', 0)
  assert(s.kind === 'checkers')
  assert.equal(steps(s, 0).length, 7)
  s.pieces.fill(0)
  s.pieces[33] = 1
  s.pieces[26] = s.pieces[12] = 2
  assert(!play(s, 0, { checker: 33, landing: 24 }, 1))
  assert(play(s, 0, { checker: 33, landing: 19 }, 1))
  assert.equal(s.chain, 19)
  assert.equal(s.turn, 0)
  assert(play(s, 0, { checker: 19, landing: 5 }, 2))
  assert.equal(s.pieces[5], 3)
  assert.equal(s.result?.winner, 0)
})
test('Mancala extra turns, captures, final sweep and stone conservation', () => {
  const s = createGame('mancala', 0)
  assert(s.kind === 'mancala')
  assert(!play(s, 0, { cell: 8 }, 0))
  assert(play(s, 0, { cell: 2 }, 0))
  assert.equal(s.turn, 0)
  s.pits = [0, 1, 0, 0, 0, 0, 20, 1, 0, 0, 4, 0, 0, 22]
  assert(play(s, 0, { cell: 1 }, 0))
  assert.equal(s.pits[store(0)], 25)
  assert.equal(s.pits[store(1)], 23)
  assert.equal(s.result?.winner, 0)
  assert.equal(
    s.pits.reduce((a, b) => a + b),
    48,
  )
})
test('Word Duel hides untouched letters, scores repetitions and finishes after three words', () => {
  const s = createGame('word', 0)
  assert(s.kind === 'word')
  s.word = 'PUPPY'
  assert(play(s, 0, { cell: 15 }, 0))
  assert(!play(s, 1, { cell: 15 }, 1))
  const v = visibleState(s, 1)
  assert(v.kind === 'word' && v.word === 'P_PP_')
  assert.equal(s.scores[0], 3)
  for (let i = 0; i < 80 && !s.result; i++) {
    const cell = Array.from(s.word, (c) => c.charCodeAt(0) - 65).find(
      (n) => !s.guesses.includes(n),
    )!
    assert(play(s, s.turn, { cell }, i))
  }
  assert.equal(s.previous.length, 3)
  assert(s.result)
})
test('Sliding Race boards are identical, independently solvable and time gated', () => {
  for (let n = 0; n < 40; n++) {
    const s = createGame('slide', 0)
    assert(s.kind === 'slide')
    const initial = s.boards[0].slice()
    assert.deepEqual(s.boards[1], initial)
    assert(!play(s, 0, { cell: slideMoves(initial)[0] }, 2999))
    for (let i = 0; i < 20 && !s.result; i++) {
      const cell = slideHint(s.boards[1])
      assert(cell !== undefined)
      assert(play(s, 1, { cell }, 3000 + i))
    }
    assert.equal(s.result?.winner, 1)
    assert.equal(correct(s.boards[1]), 8)
    assert.deepEqual(s.boards[0], initial)
  }
})
test('Practice bot has a legal response for each board, using only its seat and visible clues', () => {
  function response(game: Game, s: State) {
    const m = botMove(visibleState(s, 1), 150000)
    assert(m, game)
    assert(play(s, 1, m, 150000), game)
  }
  for (const game of ids) {
    const s = createGame(game, 0)
    if (s.kind === 'draw') {
      assert.equal(
        recognize([{ ink: 1, size: 6, points: [20, 20, 100, 20, 100, 100, 20, 100, 20, 20] }]),
        'square',
      )
      assert.equal(
        recognize([{ ink: 1, size: 6, points: [100, 20, 180, 150, 20, 150, 100, 20] }]),
        'triangle',
      )
      assert.equal(recognize([]), undefined)
      assert(nextStroke('house', 0))
      continue
    }
    if (game === 'chess') assert(play(s, 0, { from: 'e2', to: 'e4' }, 1))
    else if (game === 'checkers') assert(play(s, 0, { checker: 40, landing: 33 }, 1))
    else s.turn = 1
    response(game, s)
  }
})
