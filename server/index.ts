import { fileURLToPath } from 'node:url'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { mkdirSync, statSync, createReadStream } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { WebSocketServer, WebSocket } from 'ws'
import { act, connect, counts, empty, sweep, view } from './arena.ts'
import { encoder, partner, saveModeration } from './transport.ts'
import { sessionPattern } from '../play/catalog.ts'
import type { Command, View } from '../play/catalog.ts'

const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
}

export function createApp(dataDir = process.env.DATA_DIR || 'data', root = resolve('dist')) {
  mkdirSync(dataDir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(resolve(dataDir, 'moderation.sqlite'))
  db.exec(
    'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, created INTEGER, entry TEXT); CREATE TABLE IF NOT EXISTS blocks (owner TEXT, target TEXT, PRIMARY KEY(owner,target))',
  )
  const addReport = db.prepare('INSERT INTO reports VALUES(?,?,?)')
  const addBlock = db.prepare('INSERT OR IGNORE INTO blocks VALUES(?,?)')
  const l = empty()
  for (const rec of db.prepare('SELECT * FROM blocks').all()) {
    const list = (l.blocks[String(rec.owner)] ??= [])
    list.push(String(rec.target))
  }
  const http = createServer((req, res) => {
    const end = (status: number, msg: string) => {
      res.writeHead(status)
      res.end(msg)
    }
    if (!['GET', 'HEAD'].includes(req.method || '')) return end(405, 'Method not allowed')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; connect-src 'self' wss: ws:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    )
    const path = req.url?.split('?')[0] || '/'
    if (path === '/health') {
      res.setHeader('X-Robots-Tag', 'noindex')
      return end(200, 'ok')
    }
    if (!/^\/[\w./-]*$/.test(path) || path.includes('..')) return end(400, 'Invalid path')
    const canonical = path
      .replace(/^((?:\/games\/[a-z0-9-]+)?\/)index\.html$/, '$1')
      .replace(/^(\/games\/[a-z0-9-]+)$/, '$1/')
    const f = resolve(root, '.' + canonical + (canonical.endsWith('/') ? 'index.html' : ''))
    if (!f.startsWith(root + sep) || !statSync(f, { throwIfNoEntry: false })?.isFile())
      return end(404, 'Not found')
    if (path !== canonical) {
      res.setHeader('Location', canonical + (req.url?.slice(path.length) ?? ''))
      return end(308, 'Redirecting')
    }
    res.setHeader(
      'Cache-Control',
      path.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache',
    )
    res.setHeader('Content-Type', mime[extname(f)] || 'application/octet-stream')
    if (req.method === 'HEAD') return res.end()
    createReadStream(f)
      .on('error', () => res.destroy())
      .pipe(res)
  })
  const ws = new WebSocketServer({ noServer: true, maxPayload: 8192, perMessageDeflate: false })
  const clients = new Map<string, WebSocket>()
  const rates = new Map<string, { start: number; count: number }>()
  const hash = (s: string) => createHash('sha256').update(s).digest('hex')
  http.on('upgrade', (req, socket, head) => {
    const origin = req.headers.origin
    const host = req.headers.host
    const ip =
      (process.env.TRUST_PROXY === '1'
        ? req.headers['x-forwarded-for']?.toString().split(',').pop()?.trim()
        : null) ||
      req.socket.remoteAddress ||
      'local'
    const now = Date.now()
    let rate = rates.get(ip)
    if (!rate || now - rate.start > 60_000) {
      rate = { start: now, count: 0 }
      rates.set(ip, rate)
    }
    if (
      req.url !== '/play' ||
      !origin ||
      !host ||
      !(process.env.PUBLIC_ORIGIN
        ? origin === process.env.PUBLIC_ORIGIN
        : ['https://' + host, 'http://' + host].includes(origin)) ||
      ++rate.count > 90 ||
      ws.clients.size >= Number(process.env.MAX_CONNECTIONS || 500)
    ) {
      socket.destroy()
      return
    }
    ws.handleUpgrade(req, socket, head, (s) => ws.emit('connection', s, req))
  })

  let lastTotals = ''
  const encode = encoder<WebSocket>()
  function deliver(socket: WebSocket, screen: View) {
    if (socket.readyState !== WebSocket.OPEN) return
    if (socket.bufferedAmount > 750_000) {
      socket.terminate()
      return
    }
    socket.send(encode(socket, screen))
  }
  function push(target?: string, notice?: string, peer?: string, all = false) {
    const now = Date.now(),
      totals = counts(l, now),
      serialized = JSON.stringify(totals)
    const changed = serialized !== lastTotals
    lastTotals = serialized
    const recipients = all || changed ? clients.keys() : new Set([target, peer])
    for (const id of recipients) {
      if (!id) continue
      const sock = clients.get(id)
      if (!sock) continue
      if (all || id === target || id === peer)
        deliver(sock, { ...view(l, id, now, totals), notice: id === target ? notice : undefined })
      else if (sock.readyState === WebSocket.OPEN) sock.send(JSON.stringify({ counts: totals }))
    }
  }

  ws.on('connection', (socket) => {
    let id = '',
      windowStart = Date.now(),
      events = 0
    const timeout = setTimeout(() => {
      if (!id) socket.terminate()
    }, 7000)
    socket.on('error', () => socket.terminate())
    socket.on('pong', () => {
      if (l.players[id]) l.players[id].seen = Date.now()
    })
    socket.on('message', (bytes, binary) => {
      const now = Date.now()
      if (now - windowStart >= 1000) {
        windowStart = now
        events = 0
      }
      if (binary || ++events > 65) return socket.close(1008, 'Slow down')
      let message
      try {
        message = JSON.parse(bytes.toString())
      } catch {
        return socket.close(1003)
      }
      if (!id) {
        if (
          typeof message?.key !== 'string' ||
          !sessionPattern.test(message.key) ||
          typeof message?.device !== 'string' ||
          !sessionPattern.test(message.device)
        )
          return socket.close(1008)
        id = hash(message.key)
        const old = clients.get(id)
        if (old) old.close(4001, 'Session opened elsewhere')
        clients.set(id, socket)
        connect(l, id, hash(message.device), now)
        push(id, undefined, partner(l, id))
        return
      }
      if (clients.get(id) !== socket || !l.players[id]) return
      l.players[id].seen = now
      const peer = partner(l, id)
      const effect = act(l, id, message as Command, now)
      saveModeration(
        l,
        id,
        effect,
        (key, created, entry) => addReport.run(key, created, entry),
        (owner, target) => addBlock.run(owner, target),
      )
      const current = partner(l, id)
      push(id, effect.notice, current || peer)
      if (peer && current && peer !== current) push(peer)
    })
    socket.on('close', () => {
      clearTimeout(timeout)
      if (clients.get(id) !== socket) return
      clients.delete(id)
      if (l.players[id]) l.players[id].offline = Date.now()
      push(undefined, undefined, partner(l, id))
    })
  })
  let beat = 0
  const interval = setInterval(() => {
    const now = Date.now()
    if (++beat % 10 === 0) {
      for (const s of clients.values()) s.ping()
      for (const [ip, r] of rates) if (now - r.start > 60000) rates.delete(ip)
    }
    for (const [key, socket] of clients) {
      const player = l.players[key]
      if (!player || now - player.seen > 30000) {
        socket.terminate()
        continue
      }
      if (player.typingUntil && player.typingUntil <= now) {
        player.typingUntil = 0
        const room = player.room && l.rooms[player.room]
        if (room && !room.left) push(room.players.find((x) => x !== key))
      }
    }
    if (sweep(l, now)) push(undefined, undefined, undefined, true)
  }, 1000)
  function stop() {
    clearInterval(interval)
    for (const socket of ws.clients) socket.terminate()
    ws.close()
    http.close()
    db.close()
  }
  return { http, stop }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = createApp()
  const port = Number(process.env.PORT || 3000)
  app.http.listen(port, process.env.HOST || '0.0.0.0', () =>
    console.log('TwoPlayers listening on port ' + port),
  )
  process.once('SIGTERM', app.stop)
  process.once('SIGINT', app.stop)
}
