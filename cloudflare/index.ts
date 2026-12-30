import { DurableObject } from 'cloudflare:workers'
import { sessionPattern } from '../play/catalog.ts'
import type { Command } from '../play/catalog.ts'
import { act, advanceBots, connect, counts, empty, grace, initBots, sweep, view } from '../server/arena.ts'
import { botCount } from '../server/bots.ts'
import { encoder, partner, saveModeration } from '../server/transport.ts'
import { Sessions } from './sessions.ts'

interface Env {
  LOBBY: DurableObjectNamespace<GameLobby>
  MAX_CONNECTIONS: string
  BOT_PLAYERS?: string
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/health')
      return new Response('ok', { headers: { 'Cache-Control': 'no-store' } })
    if (url.pathname !== '/play' || url.search) return new Response('Not found', { status: 404 })
    if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response('Expected WebSocket', { status: 426 })
    if (request.headers.get('Origin') !== url.origin)
      return new Response('Forbidden', { status: 403 })

    // All eight queues share one coordinator, regardless of the visitor's edge.
    return env.LOBBY.getByName('main').fetch(request)
  },
} satisfies ExportedHandler<Env>

async function digest(value: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}

type Client = { id: string; start: number; events: number; handshake?: number }

export class GameLobby extends DurableObject<Env> {
  private readonly arena = empty(botCount(this.env.BOT_PLAYERS))
  private readonly sockets = new Map<string, WebSocket>()
  private readonly clients = new WeakMap<WebSocket, Client>()
  private readonly rates = new Map<string, { start: number; count: number }>()
  private readonly encode = encoder<WebSocket>()
  private readonly sessions: Sessions
  private totals = counts(this.arena, Date.now())
  private broadcast?: number
  private nextDeadline = Infinity
  private timer?: number

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    const sql = ctx.storage.sql
    sql.exec(
      'CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, created INTEGER, entry TEXT)',
    )
    sql.exec(
      'CREATE TABLE IF NOT EXISTS blocks (owner TEXT, target TEXT, PRIMARY KEY(owner, target))',
    )
    this.sessions = new Sessions(ctx.storage.kv)
    for (const ws of ctx.getWebSockets()) {
      const id = this.sessions.restore(ws, this.arena)
      if (!id) {
        ws.close(1012, 'Reconnect')
        continue
      }
      this.loadBlocks(this.arena.players[id].device)
      this.clients.set(ws, { id, start: Date.now(), events: 0 })
      this.sockets.set(id, ws)
    }
    initBots(this.arena, Date.now())
    this.sessions.clean(this.arena)
    this.totals = counts(this.arena, Date.now())
    if (this.sockets.size && this.arena.botCount) this.at(Date.now() + 1000)
  }

  private loadBlocks(device: string) {
    if (this.arena.blocks[device]) return
    const rows = this.ctx.storage.sql.exec<{ target: string }>(
      'SELECT target FROM blocks WHERE owner = ?',
      device,
    )
    this.arena.blocks[device] = Array.from(rows, (row) => row.target)
  }

  fetch(request: Request) {
    const now = Date.now()
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local'
    for (const [key, rate] of this.rates) {
      if (now - rate.start >= 60_000) this.rates.delete(key)
      else break
    }
    const rate = this.rates.get(ip) ?? { start: now, count: 0 }
    this.rates.set(ip, rate)
    if (++rate.count > 90) return new Response('Try again later', { status: 429 })
    if (this.ctx.getWebSockets().length >= Number(this.env.MAX_CONNECTIONS))
      return new Response('Lobby full', { status: 503 })

    const [client, ws] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(ws)
    const handshake = setTimeout(() => ws.close(1008, 'Missing identity'), 7000)
    this.clients.set(ws, { id: '', start: now, events: 0, handshake })
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    const client = this.clients.get(ws)
    if (!client || ws.readyState !== WebSocket.OPEN) return
    if (typeof data !== 'string') return ws.close(1003, 'Expected text')
    if (data.length > 8192 || new TextEncoder().encode(data).length > 8192)
      return ws.close(1009, 'Message too large')
    const now = Date.now()
    if (now - client.start >= 1000) {
      client.start = now
      client.events = 0
    }
    if (++client.events > 65) return ws.close(1008, 'Slow down')
    let msg
    try {
      msg = JSON.parse(data)
    } catch {
      return ws.close(1003, 'Invalid JSON')
    }
    const l = this.arena
    if (!client.id) {
      if (
        typeof msg?.key !== 'string' ||
        !sessionPattern.test(msg.key) ||
        typeof msg.device !== 'string' ||
        !sessionPattern.test(msg.device)
      )
        return ws.close(1008, 'Invalid identity')
      await this.ctx.blockConcurrencyWhile(async () => {
        const [id, device] = await Promise.all([digest(msg.key), digest(msg.device)])
        if (ws.readyState !== WebSocket.OPEN) return
        clearTimeout(client.handshake ?? null)
        const old = this.sockets.get(id)
        if (old) {
          this.clients.delete(old)
          old.serializeAttachment(null)
          old.close(4001, 'Session opened elsewhere')
        }
        client.id = id
        this.sockets.set(id, ws)
        this.loadBlocks(device)
        const p = connect(l, id, device, now)
        p.managed = true
        const changed = advanceBots(l, now)
        this.update([id, partner(l, id), ...changed], now)
      })
      return
    }
    const id = client.id
    if (this.sockets.get(id) !== ws) return
    const previous = partner(l, id)
    const effect = act(l, id, msg as Command, now)
    const sql = this.ctx.storage.sql
    saveModeration(
      l,
      id,
      effect,
      (key, created, entry) => sql.exec('INSERT INTO reports VALUES(?,?,?)', key, created, entry),
      (owner, target) => sql.exec('INSERT OR IGNORE INTO blocks VALUES(?,?)', owner, target),
    )
    this.update([id, previous, partner(l, id)], now, effect.notice)
  }

  webSocketClose(ws: WebSocket) {
    this.detach(ws)
    ws.close()
  }

  webSocketError(ws: WebSocket) {
    this.detach(ws)
    ws.close(1011, 'Connection lost')
  }

  private detach(ws: WebSocket) {
    const client = this.clients.get(ws)
    if (!client) return
    clearTimeout(client.handshake ?? null)
    this.clients.delete(ws)
    const { id } = client
    if (!id || this.sockets.get(id) !== ws) return
    this.sockets.delete(id)
    const now = Date.now()
    const p = this.arena.players[id]
    p.offline = now
    p.typingUntil = 0
    this.at(now + grace)
    this.update([partner(this.arena, id)], now)
  }

  private send(ws: WebSocket, payload: string) {
    if (ws.readyState !== WebSocket.OPEN) return
    if (ws.bufferedAmount > 750_000) ws.close(1013, 'Reconnect')
    else ws.send(payload)
  }

  private update(targets: (string | undefined)[], now: number, notice?: string) {
    const l = this.arena
    const totals = counts(l, now)
    if (this.sockets.size && l.botCount) this.at(now + 1000)
    // A burst of joins should cause one counts-only update for bystanders.
    if (!this.broadcast && JSON.stringify(totals) !== JSON.stringify(this.totals)) {
      this.broadcast = setTimeout(() => {
        this.broadcast = undefined
        const payload = JSON.stringify({ counts: this.totals })
        for (const ws of this.sockets.values()) this.send(ws, payload)
      }, 150)
    }
    this.totals = totals
    const affected = new Set(targets.filter((id): id is string => !!id))
    for (const id of affected) {
      const ws = this.sockets.get(id)
      if (!ws) continue
      const screen = view(l, id, now, totals)
      if (id === targets[0]) screen.notice = notice
      this.send(ws, this.encode(ws, screen))
      const p = l.players[id]
      if (p.typingUntil > now) this.at(p.typingUntil)
      const s = screen.room?.state
      if (s?.kind === 'draw' && !screen.room?.left && !s.result) this.at(s.until)
    }
    if (affected.size) this.sessions.schedule(l, this.sockets, affected)
  }

  // No heartbeat loop. A single one-shot timer handles the closest typing,
  // disconnect or drawing deadline. Quiet queues and board games can hibernate.
  private at(deadline: number) {
    if (deadline >= this.nextDeadline) return
    clearTimeout(this.timer ?? null)
    this.nextDeadline = deadline
    this.timer = setTimeout(() => this.expire(), Math.max(0, deadline - Date.now()))
  }

  private expire() {
    const now = Date.now()
    this.nextDeadline = Infinity
    const l = this.arena
    const affected = new Set<string>()
    for (const [id, p] of Object.entries(l.players)) {
      if (p.offline) {
        if (p.offline + grace > now) this.at(p.offline + grace)
        else {
          const peer = partner(l, id)
          if (peer) affected.add(peer)
        }
      }
      if (p.typingUntil) {
        if (p.typingUntil > now) this.at(p.typingUntil)
        else {
          p.typingUntil = 0
          affected.add(id)
          const peer = partner(l, id)
          if (peer) affected.add(peer)
        }
      }
    }
    for (const r of Object.values(l.rooms)) {
      if (!r.left && r.state.kind === 'draw' && !r.state.result) {
        if (r.state.until > now) this.at(r.state.until)
        else for (const id of r.players) affected.add(id)
      }
    }
    const changed = sweep(l, now)
    if (changed) {
      const current = new Set(Object.values(l.players).map((p) => p.device))
      for (const device in l.blocks) if (!current.has(device)) delete l.blocks[device]
    }
    for (const id of advanceBots(l, now)) affected.add(id)
    if (changed || affected.size || (this.sockets.size && l.botCount))
      this.update([...affected], now)

  }
}
