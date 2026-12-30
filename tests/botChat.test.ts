import test from 'node:test'
import assert from 'node:assert/strict'
import { act, advanceBots, clean, connect, empty, view } from '../server/arena.ts'
import { chooseReply, makePendingReply, replyCount } from '../server/botChat.ts'

test('common short questions and shorthand have multiple distinct safe variants', () => {
  assert(replyCount >= 120)
  for (const input of [
    'hi', 'how r u', 'where r u from', 'what is ur name', 'are u a bot',
    'how old r u', 'boy or girl', 'wyd', 'gg', 'glhf', 'thanks', 'nice move',
    'lol', 'rematch', 'ready?', 'your turn', 'sorry', 'bye', 'do you have discord',
    'how do i play',
  ]) {
    const used: string[] = []
    let answer = chooseReply(input, used)
    while (answer) {
      assert(!used.includes(answer))
      assert.equal(clean(answer), answer)
      used.push(answer)
      answer = chooseReply(input, used)
    }
    assert(used.length >= 5, input)
  }
  assert.equal(chooseReply('Explain the Riemann hypothesis using examples', []), undefined)
  assert.equal(chooseReply('where r u from and what is your age and address', []), undefined)
  assert.equal(chooseReply('hi '.repeat(100), []), undefined)
  assert(chooseReply('are you a bot', [])?.match(/automated|computer|not a person|automatically|virtual/))
})

test('reply scheduling has a delay, a typing window, and a cooldown', () => {
  const pending = makePendingReply('a longer reply for testing', 10000, 9500)
  assert(pending.start >= 12000)
  assert(pending.duration >= 1000 && pending.duration <= 4500)
  assert.equal(pending.due, undefined)
})

test('only a matched computer answers; typing precedes chat and variants never repeat', () => {
  const l = empty(24)
  connect(l, 'a', 'device-a', 100).managed = true
  act(l, 'a', { type: 'join', game: 'tic' }, 100)
  advanceBots(l, 5100)
  const r = l.rooms[l.players.a.room!]
  const send = (text: string, now: number) => act(l, 'a', { type: 'chat', room: r.id, text }, now)
  send('where r u from', 6000)
  const first = r.botReply!
  assert(first)
  assert.equal(view(l, 'a', 6000).room?.typing, false)
  assert.equal(r.messages.length, 2)
  advanceBots(l, first.start - 1)
  assert.equal(r.messages.length, 2)
  advanceBots(l, first.start)
  assert.equal(view(l, 'a', first.start).room?.typing, true)
  assert(first.due! > first.start)
  advanceBots(l, first.due!)
  assert.equal(view(l, 'a', first.due!).room?.typing, false)
  assert.equal(r.messages.at(-1)?.text, first.text)
  send('where are you from', first.due! + 1000)
  const second = r.botReply!
  assert(second && second.text !== first.text)
  advanceBots(l, second.start)
  advanceBots(l, second.due!)
  assert.equal(r.messages.at(-1)?.text, second.text)
  send('prove primality of the following very large integer', second.due! + 3000)
  assert.equal(r.botReply, undefined)
  send('good game', second.due! + 4000)
  assert(r.botReply)
  act(l, 'a', { type: 'leave', room: r.id }, second.due! + 5000)
  advanceBots(l, second.due! + 15000)
  assert(!l.rooms[r.id])
  const h = empty(24)
  for (const id of ['a', 'b']) {
    connect(h, id, 'device-' + id, 100)
    act(h, id, { type: 'join', game: 'tic' }, 100)
  }
  const hr = h.rooms[h.players.a.room!]
  act(h, 'a', { type: 'chat', room: hr.id, text: 'hello' }, 200)
  assert.equal(hr.botReply, undefined)
})
