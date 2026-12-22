import { useState, useEffect, useRef } from 'react'
import { Copy, Share2, Check, UserRoundPlus, LockKeyhole, RefreshCw } from 'lucide-react'
import { catalog, ids } from './catalog'
import type { Action, Invite, Game } from './catalog'
import { readLink } from './lobby'

type Send = (a: Action) => void
export function useInvitation(inRoom: boolean) {
  const [link, setLink] = useState(() =>
    typeof location === 'undefined' ? undefined : readLink(location.hash),
  )
  function clear() {
    if (location.hash.startsWith('#invite='))
      history.replaceState(null, '', location.pathname + location.search)
    setLink(undefined)
  }
  useEffect(() => {
    const check = () => setLink(readLink(location.hash))
    window.addEventListener('hashchange', check)
    return () => window.removeEventListener('hashchange', check)
  }, [])
  useEffect(() => {
    if (inRoom && link) clear()
  }, [inRoom, link])
  return { link, clear }
}
export function FriendPicker({ choose }: { choose: (game: Game) => void }) {
  return (
    <>
      <p>Choose a game to make a private link.</p>
      <div className="friend-list">
        {ids.map((game) => (
          <button key={game} className={game} onClick={() => choose(game)}>
            <img src={'/games/' + game + '.webp'} alt="" />
            {catalog[game].name}
          </button>
        ))}
      </div>
    </>
  )
}
export function FriendRoom({
  invite,
  link,
  send,
  cancel,
  online,
  offset,
}: {
  invite?: Invite
  link?: Pick<Invite, 'game' | 'code'>
  send: Send
  cancel: () => void
  online: boolean
  offset: number
}) {
  const game = (invite ?? link)!.game
  const title = catalog[game].name
  const url = invite ? location.origin + '/#invite=' + game + '.' + invite.code : ''
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const [now, setNow] = useState(Date.now)
  const remaining = invite ? Math.max(0, Math.ceil((invite.expires - now - offset) / 1000)) : 0
  useEffect(() => {
    if (!invite) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [invite?.code])
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2200)
    return () => clearTimeout(timer)
  }, [copied])
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setManual(false)
    } catch {
      input.current?.focus()
      input.current?.select()
      setManual(true)
    }
  }
  async function share() {
    try {
      await navigator.share({ title: 'TwoPlayers', text: 'Play ' + title + ' with me!', url })
    } catch (error) {
      if ((error as Error).name !== 'AbortError') void copy()
    }
  }
  return (
    <main className="waiting">
      <section className={'panel wait-card friend-room ' + game}>
        <div className="private-label row">
          <LockKeyhole size={15} />
          Private match
        </div>
        <img className="invite-art" src={'/games/' + game + '.webp'} alt="" />
        <h2>{title}</h2>
        {invite ? (
          remaining > 0 ? (
            <>
              <p>Waiting for your friend. Share this link and keep this tab open.</p>
              <input
                ref={input}
                aria-label="Private invite link"
                readOnly
                value={url}
                onFocus={(e) => e.currentTarget.select()}
              />
              <div className="row">
                <button className="primary" onClick={copy}>
                  {copied ? <Check /> : <Copy />}
                  {copied ? 'Copied!' : 'Copy link'}
                </button>
                {typeof navigator.share === 'function' && (
                  <button className="secondary" onClick={share}>
                    <Share2 />
                    Share
                  </button>
                )}
              </div>
              <small role="status">
                {manual
                  ? 'Select and copy the link above.'
                  : 'Single use · Expires in ' +
                    Math.floor(remaining / 60) +
                    ':' +
                    String(remaining % 60).padStart(2, '0')}
              </small>
            </>
          ) : (
            <>
              <p>This invite has expired.</p>
              <button
                className="primary"
                disabled={!online}
                onClick={() => send({ type: 'host', game })}
              >
                <RefreshCw />
                New link
              </button>
            </>
          )
        ) : (
          link && (
            <>
              <p>A friend invited you to play. You’ll get a nickname when you join.</p>
              <button
                className="primary"
                disabled={!online}
                onClick={() => send({ type: 'accept', ...link })}
              >
                <UserRoundPlus />
                {online ? 'Join friend' : 'Connecting…'}
              </button>
            </>
          )
        )}
        <button className="friend-back" onClick={cancel}>
          {invite ? 'Cancel invite' : 'All games'}
        </button>
      </section>
    </main>
  )
}
