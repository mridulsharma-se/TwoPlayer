import { ids, isGame, other, reasons } from '../play/catalog.ts'
import type { Command, Counts, Game, Message, Pair, Side, State, View } from '../play/catalog.ts'
import { createGame, finishSketch, pick, play, tick, visibleState } from './games.ts'
import { botGuess, botMove, botName, botPrefix, fallbackDelay, isBot, thinkTime } from './bots.ts'
import { chooseReply, makePendingReply, type PendingReply } from './botChat.ts'

type Player = {
  device: string
  seen: number
  // Hibernating sockets stay connected without our Node heartbeat.
  managed?: boolean
  offline?: number
  queue?: Game
  flexible?: boolean
  since?: number
  room?: string
  avoid?: string
  chats: number[]
  recent: string[]
  joins: number[]
  moves: number[]
  typingUntil: number
  botAt?: number
  guessKey?: string
  guesses?: string[]
}
type Room = {
  id: string
  players: Pair<string>
  devices: Pair<string>
  names: Pair<string>
  game: Game
  state: State
  round: number
  messages: Message[]
  rematch: Pair<boolean>
  reported: Pair<boolean>
  left: boolean
  retireAt?: number
  botReply?: PendingReply
  botReplies?: string[]
  lastBotReplyAt?: number
  botRematchAt?: number
}
export type Arena = {
  botCount?: number
  botGame?: number
  waits?: Partial<Record<Game | 'any', { at: number; seconds: number }[]>>
  players: Record<string, Player>
  rooms: Record<string, Room>
  blocks: Record<string, string[]>
}
export type Report = {
  id: string
  created: number
  game: Game
  reason: string
  by: string
  target: string
  messages: Message[]
  author: Side
}
export type Effects = { notice?: string; report?: Report; block?: [string, string] }
export const empty = (botCount = 0): Arena => ({ players: {}, rooms: {}, blocks: {}, botCount })
export const grace = 20_000
export const stale = 35_000
const animals =
  'Otter Fox Panda Tiger Kiwi Duck Finch Bunny Koala Orca Gecko Seal Moose Puffin Wolf Robin Bear Bat Pup Frog'.split(
    ' ',
  )
const colors =
  'Mint Sunny Velvet Blue Peach Ruby Lime Amber Coco Violet Coral Gold Maple Plum Lucky Snow Honey Olive'.split(
    ' ',
  )
const nickname = () => pick(colors) + ' ' + pick(animals)
const online = (p: Player, now: number) => !p.offline && (p.managed || now - p.seen < stale)
const common = (a: Player, b: Player, blocks: Arena['blocks']) =>
  a.avoid !== b.device &&
  b.avoid !== a.device &&
  !blocks[a.device]?.includes(b.device) &&
  !blocks[b.device]?.includes(a.device)

export function leave(l: Arena, id: string) {
  const p = l.players[id]
  if (!p) return
  if (p.room) {
    const roomId = p.room
    const r = l.rooms[roomId]
    if (r?.players.some(isBot)) {
      // Release computer seats immediately; no disconnected bot can keep a room alive.
      for (const key of r.players) {
        if (isBot(key) && l.players[key]) delete l.players[key].room
      }
      delete l.rooms[roomId]
    } else if (r?.left) delete l.rooms[roomId]
    else if (r) r.left = true
  }
  delete p.room
  delete p.queue
  delete p.flexible
  delete p.since
  p.typingUntil = 0
}

export function sweep(l: Arena, now: number) {
  let changed = false
  for (const [id, p] of Object.entries(l.players)) {
    if (p.offline ? now - p.offline >= grace : !online(p, now)) {
      leave(l, id)
      delete l.players[id]
      changed = true
    }
  }
  for (const r of Object.values(l.rooms)) {
    if (!r.left && !r.state.result) {
      if (tick(r.state, now)) changed = true
    }
  }
  return changed
}
export function counts(l: Arena, now: number): Counts {
  const zero = () => Object.fromEntries(ids.map((k) => [k, 0])) as Record<Game, number>
  const c: Counts = { online: 0, active: zero(), waiting: zero(), practice: { online: 0, active: zero() } }
  for (const [id, p] of Object.entries(l.players)) {
    if (!online(p, now)) continue
    if (isBot(id)) {
      c.practice!.online++
      const r = p.room && l.rooms[p.room]
      if (r && !r.left && !r.state.result) c.practice!.active[r.game]++
      continue
    }
    c.online++
    if (p.queue) {
      c.active[p.queue]++
      c.waiting[p.queue]++
    } else if (p.room) {
      const r = l.rooms[p.room]
      if (r && !r.left && !r.state.result) c.active[r.game]++
    }
  }
  return c
}
export function view(l: Arena, id: string, now: number, totals = counts(l, now)): View {
  const p = l.players[id]
  const v: View = { ...totals, queue: p?.queue, now }
  if (p?.queue) {
    v.flexible = !!p.flexible
    const samples = l.waits?.[p.flexible ? 'any' : p.queue]
      ?.filter((x) => now - x.at < 1800000)
      .map((x) => x.seconds)
      .sort((a, b) => a - b)
    if (samples && samples.length >= 10) {
      const mid = Math.floor(samples.length / 2)
      v.typicalWait = Math.round((samples[mid] + samples[Math.floor((samples.length - 1) / 2)]) / 2)
    }
  }
  if (p?.room) {
    const r = l.rooms[p.room],
      me = r.players[0] === id ? 0 : 1,
      peer = l.players[r.players[other(me)]]
    const present = !r.left && !!peer && online(peer, now)
    v.room = {
      id: r.id,
      round: r.round,
      game: r.game,
      me,
      names: r.names,
      computer: isBot(r.players[other(me)]),
      present,
      left: r.left,
      messages: r.messages,
      typing: present && peer.typingUntil > now,
      rematch: r.rematch,
      reported: r.reported[me],
      state: visibleState(r.state, me),
    }
  }
  return v
}

function match(l: Arena, id: string, now: number) {
  const p = l.players[id],
    preferred = p.queue
  if (!preferred || !online(p, now)) return
  const options = Object.keys(l.players).filter((key) => {
    const b = l.players[key]
    return (
      key !== id &&
      !isBot(key) &&
      !!b.queue &&
      (b.queue === preferred || p.flexible || b.flexible) &&
      online(b, now) &&
      common(p, b, l.blocks)
    )
  })
  if (!options.length) return
  const opponent = pick(options)
  const peer = l.players[opponent]
  const game = p.flexible ? peer.queue! : preferred
  // One observation per match: the player who was already waiting.
  // Never record identities or count the arriving player's instant match.
  const earlier = (p.since ?? now) < (peer.since ?? now) ? p : peer
  if (earlier.since !== undefined && !earlier.offline) {
    const history = (l.waits ??= {})
    const key = earlier.flexible ? 'any' : earlier.queue!
    const samples = (history[key] ??= [])
    samples.push({ at: now, seconds: Math.max(0, (now - earlier.since) / 1000) })
    if (samples.length > 60) samples.shift()
  }
  pairRoom(l, id, opponent, game, now)
}

function pairRoom(l: Arena, id: string, opponent: string, game: Game, now: number) {
  const players: Pair<string> = Math.random() < 0.5 ? [id, opponent] : [opponent, id]
  const names: Pair<string> = [
    isBot(players[0]) ? botName(players[0]) : nickname(),
    isBot(players[1]) ? botName(players[1]) : nickname(),
  ]
  if (names[0] === names[1]) names[1] = 'Mochi Cat'
  const roomId = crypto.randomUUID()
  l.rooms[roomId] = {
    id: roomId,
    players,
    devices: [l.players[players[0]].device, l.players[players[1]].device],
    names,
    game,
    state: createGame(game, now, players.some(isBot)),
    round: 1,
    messages: players.flatMap((key, i) => isBot(key) ? [{ from: i as Side, text: 'hi', at: now }] : []),
    left: false,
    rematch: [false, false],
    reported: [false, false],
  }
  for (const key of players) {
    const player = l.players[key]
    delete player.queue
    delete player.since
    delete player.flexible
    delete player.avoid
    player.room = roomId
    player.recent = []
    player.typingUntil = 0
    if (isBot(key)) {
      player.botAt = now + thinkTime()
      delete player.guessKey
      delete player.guesses
    }
  }
}

function allowed(times: number[], now: number, max: number, window: number) {
  while (times.length && times[0] <= now - window) times.shift()
  if (times.length >= max) return false
  times.push(now)
  return true
}

export function clean(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 300) return ''
  const text = raw
    .normalize('NFKC')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text || text.length > 300 || /(.)\1{12,}/u.test(text)) return ''
  // No clickable links, social handles, emails or phone numbers.
  if (
    /https?:|www\.|[\w-]+\.(?:com|net|org|io|gg|me|xyz|co|ru|app|dev|in|site)\b|@\w|(?:\d[\s().+-]*){8}/i.test(
      text,
    )
  )
    return ''
  const fold = text
    .toLowerCase()
    .replace(
      /[01345@$]/g,
      (c) => ({ '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '@': 'a', $: 's' })[c]!,
    )
  if (
    /\b(?:fuck\w*|bitch\w*|asshole\w*|cunt\w*|nigg(?:a|er)s?|faggots?|porn\w*|dickpics?|sluts?|nudes?|kys|rape|sex(?:ting)?)\b/i.test(
      fold,
    )
  )
    return ''
  if (
    /kill(?:yourself|urself)|sendnudes|nigger|fuckyou|suckmy|killyou|showmeur|faggot/.test(
      fold.replace(/[^a-z]/g, ''),
    )
  )
    return ''
  return text
}

export function connect(l: Arena, id: string, device: string, now: number) {
  const p = (l.players[id] ??= {
    seen: now,
    device,
    chats: [],
    joins: [],
    recent: [],
    moves: [],
    typingUntil: 0,
  })
  p.seen = now
  const wasAway = !!p.offline
  delete p.offline
  if (wasAway && p.queue) {
    p.since = now
    match(l, id, now)
  }
  return p
}

export function act(l: Arena, id: string, cmd: Command, now: number): Effects {
  const p = l.players[id]
  if (!p || !cmd || typeof cmd !== 'object') return {}
  if (cmd.type === 'ping') return {}
  if (cmd.type === 'cancel') {
    if (p.queue || (p.room && !cmd.room)) leave(l, id)
    return {}
  }
  if (cmd.type === 'flex') {
    if (!p.queue || typeof cmd.accept !== 'boolean' || !!p.flexible === cmd.accept) return {}
    if (!allowed(p.joins, now, 12, 30000))
      return { notice: 'Too many searches. Try again in a moment.' }
    p.flexible = cmd.accept
    p.since = now
    match(l, id, now)
    return {}
  }
  if (cmd.type === 'join') {
    if (p.room || !isGame(cmd.game) || p.queue === cmd.game) return {}
    if (!allowed(p.joins, now, 12, 30000))
      return { notice: 'Too many searches. Try again in a moment.' }
    delete p.avoid
    p.queue = cmd.game
    p.since = now
    delete p.flexible
    match(l, id, now)
    return {}
  }
  if (!p.room || p.room !== cmd.room) return {}
  const r = l.rooms[p.room],
    me = r.players[0] === id ? 0 : 1,
    them = other(me),
    target = r.devices[them]
  if (cmd.type === 'leave' || cmd.type === 'next') {
    if (cmd.type === 'next' && !allowed(p.joins, now, 12, 30000))
      return { notice: 'Too many searches. Try again in a moment.' }
    leave(l, id)
    if (cmd.type === 'next') {
      p.avoid = target
      p.queue = r.game
      p.since = now
      match(l, id, now)
    }
    return {}
  }
  if (cmd.type === 'report') {
    if (r.reported[me] || !reasons.includes(cmd.reason)) return {}
    r.reported[me] = true
    return {
      notice: 'Report submitted. Thank you.',
      report: {
        id: crypto.randomUUID(),
        created: now,
        reason: cmd.reason,
        by: p.device,
        target,
        game: r.game,
        messages: r.messages.slice(-12),
        author: me,
      },
    }
  }
  if (cmd.type === 'block') {
    const list = (l.blocks[p.device] ??= [])
    if (!list.includes(target)) list.push(target)
    leave(l, id)
    return { block: [p.device, target], notice: 'Player blocked. You left the room.' }
  }
  if (r.left) return {}
  tick(r.state, now)
  if (cmd.type === 'typing') {
    p.typingUntil = now + 2200
    return {}
  }
  if (cmd.type === 'chat') {
    if (!allowed(p.chats, now, 6, 7000))
      return { notice: 'Slow down a little before sending again.' }
    const text = clean(cmd.text)
    if (!text)
      return { notice: 'Keep chat friendly. Avoid links, contact details and abusive language.' }
    const normalized = text.toLowerCase()
    const s = r.state
    const answer =
      s.kind === 'draw' &&
      !s.result &&
      !s.reveal &&
      me !== s.turn &&
      normalized.replace(/[^a-z]/g, '') === s.word
    if (!answer && p.recent.includes(normalized))
      return { notice: 'You’ve already sent that message.' }
    if (s.kind === 'draw' && !s.result && !s.reveal) {
      if (me === s.turn && normalized.replace(/[^a-z]/g, '').includes(s.word))
        return { notice: 'Keep the word secret and draw a clue!' }
      if (answer) finishSketch(s, now, true)
    }
    p.typingUntil = 0
    p.recent = [...p.recent.slice(-2), normalized]
    r.messages.push({ from: me, text, at: now })
    if (r.messages.length > 80) r.messages.shift()
    if (!isBot(id) && isBot(r.players[them]) && !answer && !r.botReply?.due &&
        (r.botReplies?.length ?? 0) < 30) {
      const reply = chooseReply(text, r.botReplies ?? [])
      // Coalesce quick messages until typing starts; do not interrupt a reply.
      if (reply && clean(reply)) r.botReply = makePendingReply(reply, now, r.lastBotReplyAt)
    }
    return {}
  }
  if (cmd.round !== r.round) return {}
  if (cmd.type === 'rematch' && r.state.result) {
    r.rematch[me] = true
    if (!isBot(id) && isBot(r.players[them])) r.botRematchAt ??= now + 4000
    if (r.rematch[them]) {
      r.round++
      delete r.botRematchAt
      r.rematch = [false, false]
      r.players.reverse()
      r.names.reverse()
      r.devices.reverse()
      r.reported.reverse()
      for (const m of r.messages) m.from = other(m.from)
      for (const key of r.players) l.players[key].recent = []
      r.state = createGame(r.game, now, r.players.some(isBot))
    }
  } else if (cmd.type === 'resign' && !r.state.result) {
    r.state.result = { winner: them, detail: r.names[me] + ' resigned.' }
  } else if (cmd.type === 'move' && !r.state.result) {
    if (!allowed(p.moves, now, 45, 1000)) return { notice: 'Too many moves. Wait a second.' }
    const s = r.state
    if (!play(s, me, cmd.move, now) && s.kind !== 'type' && s.kind !== 'draw')
      return { notice: 'That move isn’t available.' }
  }
  return {}
}


function restoreBot(l: Arena, id: string, now: number) {
  const p = connect(l, id, id, now)
  p.managed = true
  return p
}

/** Restore seats from saved human room attachments and seed the shared pool. */
export function initBots(l: Arena, now: number) {
  for (let i = 0; i < (l.botCount ?? 0); i++) {
    const id = botPrefix + i
    if (!l.players[id]) restoreBot(l, id, now)
  }
  for (const r of Object.values(l.rooms)) {
    if (r.left) continue
    for (const id of r.players) {
      if (!isBot(id)) continue
      const p = l.players[id] ?? restoreBot(l, id, now)
      p.room = r.id
      p.botAt ??= now + thinkTime()
    }
  }
}

function ambient(l: Arena, p: Player) {
  const r = p.room && l.rooms[p.room]
  return !!r && r.players.every(isBot)
}

/**
 * Advance real server-side games, not fabricated counts. Human queues get
 * first refusal; only then can a waiting visitor take an available practice
 * seat (including a seat reclaimed from a computer-versus-computer room).
 * Return human IDs whose private views actually changed.
 */
export function advanceBots(l: Arena, now: number): Set<string> {
  const affected = new Set<string>()
  if (!l.botCount && !Object.keys(l.players).some(isBot)) return affected
  initBots(l, now)
  const humans = Object.entries(l.players).filter(([id, p]) => !isBot(id) && online(p, now))
  // Do not consume background CPU while nobody is connected.
  if (!humans.length) return affected
  const bots = Object.entries(l.players).filter(([id]) => isBot(id))
  for (const [id, p] of humans) {
    if (!p.queue) continue
    // Match eligible humans before even considering a computer.
    match(l, id, now)
    if (p.room) {
      const r = l.rooms[p.room]
      for (const key of r.players) affected.add(key)
      continue
    }
    if (!p.queue || now - (p.since ?? now) < fallbackDelay || !l.botCount) continue
    const options = bots.filter(([, b]) => (!b.room || ambient(l, b)) && common(p, b, l.blocks))
    const preferred = options.filter(([, b]) => !b.room || l.rooms[b.room]?.game === p.queue)
    const choice = (preferred.length ? preferred : options)
    if (!choice.length) continue
    const [opponent, bot] = pick(choice)
    if (bot.room) leave(l, opponent)
    pairRoom(l, id, opponent, p.queue, now)
    affected.add(id)
  }

  for (const r of Object.values(l.rooms)) {
    if (r.left || !r.players.every(isBot) || !r.state.result) continue
    r.retireAt ??= now + 4000
    if (now >= r.retireAt) leave(l, r.players[0])
  }

  const free = bots.filter(([, p]) => !p.room).map(([id]) => id)
  while (free.length >= 2) {
    const game = ids[(l.botGame ?? 0) % ids.length]
    l.botGame = (l.botGame ?? 0) + 1
    pairRoom(l, free.shift()!, free.shift()!, game, now)
  }

  for (const [id, p] of bots) {
    const r = p.room && l.rooms[p.room]
    if (!r || r.left) continue
    const me: Side = r.players[0] === id ? 0 : 1
    const peer = r.players[other(me)]
    if (!isBot(peer) && (!l.players[peer] || !online(l.players[peer], now))) continue
    const ctx = { room: r.id, round: r.round }
    if (!isBot(peer)) {
      const reply = r.botReply
      if (reply && now >= reply.start) {
        if (reply.due === undefined) {
          reply.due = now + reply.duration
          p.typingUntil = reply.due
          affected.add(peer)
        } else if (now >= reply.due) {
          r.messages.push({ from: me, text: reply.text, at: now })
          if (r.messages.length > 80) r.messages.shift()
          const used = (r.botReplies ??= [])
          used.push(reply.text)
          r.lastBotReplyAt = now
          delete r.botReply
          p.typingUntil = 0
          affected.add(peer)
        }
      }
      if (r.state.result && r.rematch[other(me)] && !r.rematch[me] &&
          now >= (r.botRematchAt ?? Infinity)) {
        act(l, id, { ...ctx, type: 'rematch' }, now)
        affected.add(peer)
        continue
      }
    }
    if (r.state.result || now < (p.botAt ?? 0)) continue
    p.botAt = now + thinkTime()
    const state = visibleState(r.state, me)
    const move = botMove(state, me, now, 30 + (Number(id.slice(botPrefix.length)) % 6) * 6)
    if (move) {
      if (play(r.state, me, move, now) && !isBot(peer)) affected.add(peer)
    } else if (state.kind === 'draw' && state.turn !== me && !state.reveal && !r.botReply) {
      const key = r.id + '/' + r.round + '/' + state.turn
      if (p.guessKey !== key) {
        p.guessKey = key
        p.guesses = []
      }
      const guess = botGuess(state, me, p.guesses ?? [])
      if (guess) {
        (p.guesses ??= []).push(guess)
        act(l, id, { ...ctx, type: 'chat', text: guess }, now)
        if (!isBot(peer)) affected.add(peer)
      }
      p.botAt = now + 6500
    }
  }
  return affected
}
