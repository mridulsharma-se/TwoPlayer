import { ChevronRight, Lightbulb, Play, UserRoundPlus } from 'lucide-react'
import { botDelay, catalog, inviteDuration, type Game, type View } from './catalog'
import { collections, gamePath, guides } from './discover'
import './discover.css'

function GameLinks({ games }: { games: Game[] }) {
  return (
    <ul>
      {games.map((g) => (
        <li key={g}>
          <a href={gamePath(g)}>{catalog[g].name}</a>
        </li>
      ))}
    </ul>
  )
}

export function GameDirectory() {
  return (
    <section className="directory">
      <h2>Game guides</h2>
      <p>Learn the rules, try an opening move or share a game with a friend.</p>
      <nav aria-label="Games by category">
        {collections.map(({ title, games }) => (
          <div key={title}>
            <h3>{title}</h3>
            <GameLinks games={games} />
          </div>
        ))}
      </nav>
      <details>
        <summary>How do I play with a friend?</summary>
        <p>
          Choose Play with a friend, pick a game and send your friend the private link. Keep your
          room open while they join. Each link works once and expires after {inviteDuration / 60000}{' '}
          minutes. You can both play in your browsers without an account.
        </p>
      </details>
      <details>
        <summary>What if nobody else is waiting?</summary>
        <p>
          Pick a game to start looking for a player. You can widen your search to any game or choose
          a practice bot after {botDelay / 1000} seconds. You decide when to stop waiting.
        </p>
      </details>
      <details>
        <summary>Can I chat after the game?</summary>
        <p>
          Yes. You and your opponent get anonymous nicknames and a text chat that stays open while
          you’re both in the room. You can ask for a rematch or leave at any time.
        </p>
      </details>
    </section>
  )
}

export function GamePage({
  game,
  view,
  choose,
  invite,
}: {
  game: Game
  view?: View
  choose: (game: Game) => void
  invite: () => void
}) {
  const { name, rules } = catalog[game]
  const { intro, tipTitle, tip, question, answer } = guides[game]
  const related = collections
    .find((group) => group.games.includes(game))!
    .games.filter((g) => g !== game)
  const count = view?.active[game]
  return (
    <main className="guide">
      <nav className="guide-path" aria-label="Breadcrumb">
        <a href="/">All games</a>
        <ChevronRight size={16} />
        <span aria-current="page">{name}</span>
      </nav>
      <section className="guide-hero">
        <div className={'guide-art ' + game}>
          <img
            src={'/games/' + game + '.webp'}
            alt=""
            width="240"
            height="220"
            fetchPriority="high"
          />
        </div>
        <div>
          <div className="guide-count" data-nosnippet="">
            <span className={'dot ' + (count ? '' : 'quiet')} />
            {count === undefined
              ? 'Checking players…'
              : count + (count === 1 ? ' active player' : ' active players')}
          </div>
          <h1>Play {name} online</h1>
          <p>{intro}</p>
          <div className="guide-actions">
            <button className="primary" onClick={() => choose(game)}>
              <Play fill="currentColor" />
              {game === 'draw' ? 'Find a partner' : 'Find an opponent'}
            </button>
            <button className="secondary" disabled={!view} onClick={invite}>
              <UserRoundPlus />
              Invite a friend
            </button>
          </div>
        </div>
      </section>
      <div className="guide-copy">
        <section>
          <h2>How to play {name}</h2>
          <p>{rules}</p>
        </section>
        <section className="guide-tip">
          <h2>
            <Lightbulb size={22} />
            {tipTitle}
          </h2>
          <p>{tip}</p>
        </section>
        <section>
          <h2>{question}</h2>
          <p>{answer}</p>
        </section>
        <nav aria-label="Related games">
          <h2>More two-player games</h2>
          <GameLinks games={related} />
        </nav>
      </div>
    </main>
  )
}
