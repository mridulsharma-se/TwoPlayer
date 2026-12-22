import { botDelay, inviteDuration, ids, isGame, other, reasons } from '../play/catalog.ts'
import type {
  Invite,
  Command,
  Counts,
  Game,
  Message,
  Pair,
  Side,
  State,
  View,
} from '../play/catalog.ts'
import { createGame, finishSketch, pick, play, tick, visibleState } from './games.ts'

type Player = {
  device: string
  seen: number
  // Hibernating sockets stay connected without our Node heartbeat.
  managed?: boolean
  offline?: number
  queue?: Game
  flexible?: boolean
  since?: number
  botAt?: number
  invite?: Invite
  practice?: Game
  room?: string
  avoid?: string
  chats: number[]
  recent: string[]
  joins: number[]
  moves: number[]
  typingUntil: number
}
type Room = {
  privateMatch?: boolean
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
}
export type Arena = {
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
export const empty = (): Arena => ({ players: {}, rooms: {}, blocks: {} })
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
    const r = l.rooms[p.room]
    if (r.left) delete l.rooms[p.room]
    else r.left = true
  }
  delete p.room
  delete p.botAt
  delete p.invite
  delete p.practice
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
  const c: Counts = { online: 0, active: zero(), waiting: zero() }
  for (const p of Object.values(l.players)) {
    if (!online(p, now)) continue
    c.online++
    if (p.queue) {
      c.active[p.queue]++
      c.waiting[p.queue]++
    } else if (p.room) {
      const r = l.rooms[p.room]
      if (!r.left && !r.state.result) c.active[r.game]++
    }
  }
  return c
}
export function view(l: Arena, id: string, now: number, totals = counts(l, now)): View {
  const p = l.players[id]
  const v: View = { ...totals, queue: p?.queue, invite: p?.invite, practice: p?.practice, now }
  if (p?.queue) {
    v.botAt = p.botAt ?? (p.since ?? now) + botDelay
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
      privateMatch: r.privateMatch,
      round: r.round,
      game: r.game,
      me,
      names: r.names,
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
  pair(l, id, opponent, game, now, false)
}

function pair(
  l: Arena,
  id: string,
  opponent: string,
  game: Game,
  now: number,
  privateMatch: boolean,
) {
  const players: Pair<string> = Math.random() < 0.5 ? [id, opponent] : [opponent, id]
  const names: Pair<string> = [nickname(), nickname()]
  if (names[0] === names[1]) names[1] = 'Mochi Cat'
  const roomId = crypto.randomUUID()
  l.rooms[roomId] = {
    id: roomId,
    privateMatch,
    players,
    devices: [l.players[players[0]].device, l.players[players[1]].device],
    names,
    game,
    state: createGame(game, now),
    round: 1,
    messages: [],
    left: false,
    rematch: [false, false],
    reported: [false, false],
  }
  for (const key of players) {
    const player = l.players[key]
    leave(l, key)
    delete player.avoid
    player.room = roomId
    player.recent = []
    player.typingUntil = 0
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
    if (p.queue || p.invite || p.practice || (p.room && !cmd.room)) leave(l, id)
    return {}
  }
  // A real match wins any race with the practice or invitation button.
  if (cmd.type === 'practice') {
    if (!p.queue || p.room || now < (p.botAt ?? (p.since ?? now) + botDelay)) return {}
    const game = p.queue
    leave(l, id)
    p.practice = game
    return {}
  }
  if (cmd.type === 'host' || cmd.type === 'accept') {
    if (p.room || !isGame(cmd.game)) return {}
    if (!allowed(p.joins, now, 12, 30000))
      return { notice: 'Too many invitations. Try again in a moment.' }
    if (cmd.type === 'host') {
      leave(l, id)
      p.invite = { code: crypto.randomUUID(), game: cmd.game, expires: now + inviteDuration }
      return {}
    }
    const invalid = { notice: 'Invite unavailable. Ask your friend for a new link.' }
    if (typeof cmd.code !== 'string' || cmd.code.length !== 36) return invalid
    const host = Object.keys(l.players).find((key) => l.players[key].invite?.code === cmd.code)
    if (!host || host === id) return invalid
    const peer = l.players[host]
    if (
      !peer.invite ||
      peer.invite.game !== cmd.game ||
      peer.invite.expires <= now ||
      peer.room ||
      !online(peer, now) ||
      l.blocks[p.device]?.includes(peer.device) ||
      l.blocks[peer.device]?.includes(p.device)
    )
      return invalid
    pair(l, id, host, cmd.game, now, true)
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
    leave(l, id)
    delete p.avoid
    p.botAt = now + botDelay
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
      p.botAt = now + botDelay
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
    return {}
  }
  if (cmd.round !== r.round) return {}
  if (cmd.type === 'rematch' && r.state.result) {
    r.rematch[me] = true
    if (r.rematch[them]) {
      r.round++
      r.rematch = [false, false]
      r.players.reverse()
      r.names.reverse()
      r.devices.reverse()
      r.reported.reverse()
      for (const m of r.messages) m.from = other(m.from)
      for (const key of r.players) l.players[key].recent = []
      r.state = createGame(r.game, now)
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
