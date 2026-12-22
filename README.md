# TwoPlayers

Play 16 games with strangers or invite a friend to a private match. No account, API key, database setup or third-party chat service is needed.

## Deploy to Cloudflare

Use **Cloudflare Workers** for the entire app. The Worker serves the frontend, accepts same-origin WebSockets at `/play` and sends them to one SQLite-backed Durable Object. The first deployment creates the object namespace through the migration in `wrangler.jsonc`. There is no separate database, API key or `.env` file to set up.

### From the existing GitHub repository

1. Open [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) and select **Create application → GitHub**. Choose the Workers deployment flow. Uploading only the static files would leave matchmaking offline.
2. Select `mridulsharma-se/TwoPlayer` and use the settings below.
3. Select **Save and Deploy**. Open the resulting `workers.dev` URL in two tabs or on two devices. Select the same game in both. Check that both players see the same moves and chat. The health endpoint at `/health` returns `ok`.

| Setting | Value |
| --- | --- |
| Worker name | `twoplayer` (must match `wrangler.jsonc`) |
| Production branch | `feat/arcade-refresh` for this release |
| Root directory | Repository root |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Node version | 24, set in `.node-version` |

Git integration can deploy future pushes automatically. See [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) for settings. If you want a separate copy of this repository in another account, use [Deploy to Cloudflare](https://deploy.workers.cloudflare.com/?url=https://github.com/mridulsharma-se/TwoPlayer).

### From a terminal

From the project root with Node 24 installed, run the following commands. The last command publishes the Worker to the Cloudflare account you select.

```sh
npm ci
npx wrangler login
npm run deploy
```

### Google Search

The build renders the homepage and a public page for each game as HTML. For example, [Chess](https://twoplayer.online/games/chess/) has a guide, matchmaking and a private invite button. Opening a page does not put anyone into a match. Private invitations use URL fragments and stay out of the sitemap.

1. After deployment, open [the sitemap](https://twoplayer.online/sitemap.xml) and check that its pages load on the custom domain.
2. Verify the twoplayer.online property in [Google Search Console](https://search.google.com/search-console). Under **Sitemaps**, submit the sitemap URL once.
3. Use **URL inspection** to test the live homepage and a game page. Track indexing in **Pages** and search queries and clicks in **Performance**.

The production hostname is set in `scripts/prerender.tsx`. For new games add a stable slug, guide and category in `play/discover.ts`. Rebuild to refresh the links, metadata, redirects, robots.txt and sitemap. Keep redirects for any previously published URLs if a slug changes.

### Cloudflare operation and limits

The `LOBBY` binding routes all games to `GameLobby` with the name `main`. This keeps opponents in one matchmaking pool. Keep the class name, binding and migration on subsequent deployments. Reports and blocks persist in the object's SQLite storage. A deploy or runtime restart can disconnect active games.

The app uses the WebSocket Hibernation API. The server saves small room snapshots in socket attachments and keeps an oversized drawing or long chat in temporary object storage until room cleanup. A new instance removes leftover snapshots for rooms without live connections. Ordinary moves do not require a separate database write. Presence changes are batched for spectators.

The default `MAX_CONNECTIONS` of 500 in `wrangler.jsonc` counts open tabs including visitors on the homepage. This is an application limit. Measure actual capacity before raising it. Check [Worker quotas](https://developers.cloudflare.com/workers/platform/pricing/) and [Durable Object quotas](https://developers.cloudflare.com/durable-objects/platform/pricing/) before a launch. Watch requests, duration and storage writes, especially for Typing Race and Draw and Guess. Exhausting a daily quota can interrupt multiplayer.

## Run locally

Use Node 24.2 or a later 24.x release. On a fresh checkout run

```sh
git clone https://github.com/mridulsharma-se/TwoPlayer.git
cd TwoPlayer
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) in two tabs. Choose the same game in both. Each tab gets a session, and blocks apply across tabs in the same browser profile. Use separate profiles to test blocking. The server builds the client before starting with `npm run dev`. Rerun it after edits.

| Command | Purpose |
| --- | --- |
| `npm run check` | Type-check the client, server and tests |
| `npm test` | Run rules, lifecycle and WebSocket tests using temporary databases |
| `npm run dev:cloudflare` | Build and serve locally with Wrangler, normally at http://localhost:8787 |
| `npm run test:cloudflare` | Check public HTML, search metadata, redirects and the Worker with local WebSocket clients and isolated storage |
| `npm run deploy:check` | Validate the production bundle and bindings locally without publishing |
| `npm run build` | Check types, build the Vite client and render public pages |
| `npm start` | Serve the built client and multiplayer API on one port |
| `npm run reports` | Print the latest 50 reports locally on the server |

## Games

| Game | Rules |
| --- | --- |
| Chess | Standard untimed chess with legal moves, castling, en passant, promotion and automatic draws |
| Tic-Tac-Toe | Three marks across, down or diagonally |
| Connect Four | Drop colored discs into seven columns and line up four |
| Rock Paper Scissors | Simultaneous hidden choices, first to two wins |
| Draw and Guess | Take turns drawing and guessing two words in 60 seconds each. Solve both to win. Letter hints reduce your shared score. |
| Typing Race | Match the passage exactly after the countdown |
| Battleship | Shuffle a fleet of three ships on a 7×7 grid and take turns firing |
| Dots and Boxes | Complete squares on a 5×5 dot grid and earn another turn |
| Five in a Row | Place stones on a 9×9 board and connect five in any direction |
| Guess the Animal | Use clues and elimination to find three mystery animals |
| Memory Match | Find the most pairs on a 4×4 grid. Matches grant another turn |
| Triple Match | Race to find three identical tiles, first to five sets |
| Checkers | English draughts with mandatory captures, multi-jumps and kings |
| Mancala | Six pits per side, captures, extra turns and a final sweep |
| Word Duel | Take turns picking letters and score across three secret words |
| Sliding Race | Solve an identical 3×3 puzzle on separate boards |

## How multiplayer works

React and TypeScript render the game and chat. The Worker and Node server share the same game rules and validate actions and turn order. Each player receives their own view over the `/play` WebSocket. Unrelated players receive aggregate counts. Each card counts connected players in that queue and active matches. People chatting after the round remain online and drop out of the game count until both accept a rematch.

Each rematch swaps the starting player or roles. New opponent skips the previous player. A dropped connection has a 20-second grace period after the server detects it. Public matchmaking always pairs two people.

**Top picks** shows Chess, Draw and Guess, Tic-Tac-Toe and Connect Four while all queues and games are empty. **Popular now** replaces it with up to four occupied games in descending order of human activity. A larger queue breaks ties. The other games remain available below.

**Play with a friend** creates a single-use link for the selected game. The host can also switch from public matchmaking via **Invite a friend**. Keep the host tab open. The link expires after 15 minutes and is invalidated by cancellation, a successful join or the loss of the host session. Anyone with the link can try to claim the seat. The invite code stays in the URL fragment and is only sent to the lobby on explicit acceptance. Both players keep chat, block, report and rematch controls.

**Play with bot** becomes available after 10 seconds without a public match. The player can keep waiting. Choosing practice leaves the queue and loads a local opponent on demand. A real match that has already formed takes priority. All 16 games have practice support. Draw and Guess uses simple shape recognition for your outline and a small set of bot drawings. Practice has no chat and resets on reload. The human still counts as connected, while practice contributes nothing to public game counts, wait estimates or local match stats.

To check all three flows, use two browsers. Join the same game in both, then try a fresh friend link. Finally leave one browser in the queue for 10 seconds, choose practice and return using **Find a player**.

## Alternative Node hosting

[Deploy to Render](https://render.com/deploy?repo=https://github.com/mridulsharma-se/TwoPlayer) · [Free service limits](https://render.com/docs/free)

Run **one instance** behind HTTPS with WebSocket upgrades enabled. Use a Node web service or Docker. Static-only hosting cannot serve live rooms. The health endpoint is `GET /health`. Keep the WebSocket idle timeout above the ten-second heartbeat. To scale beyond one instance, first move the matchmaking and room coordinator into shared infrastructure.

The Render blueprint uses a free web service, builds and tests on deploy, and leaves automatic redeployment off. Free web services can sleep. Their local files are ephemeral, so SQLite reports and blocks can disappear on restart, redeploy or sleep. Use persistent storage before relying on moderation history.

### Docker with a persistent moderation volume

```sh
docker build -t twoplayers .
docker run --rm -p 3000:3000 -v twoplayers-data:/app/data twoplayers
```

The container runs as a non-root user. For a host directory, ensure it is writable by the container user. Keep the database outside the public web root.

| Optional environment variable | Default | Purpose |
| --- | --- | --- |
| PORT | 3000 | HTTP and WebSocket port |
| HOST | 0.0.0.0 | Listen address |
| PUBLIC_ORIGIN | Same host | Exact allowed browser origin including scheme and port, with no trailing slash |
| TRUST_PROXY | 0 | Set to 1 only behind a trusted proxy that appends the real peer address to X-Forwarded-For |
| DATA_DIR | data | Directory for moderation.sqlite |
| MAX_CONNECTIONS | 500 | Connection cap per process, adjust after load testing |

## Moderation and privacy

The browser holds random session and device keys. The server hashes them and uses a fresh alias for each room. A room has a rolling history of up to 80 messages. Reporting saves the category, pseudonymous keys, game, timestamp and up to 12 messages. Blocks close the room and prevent future matches in either direction for those browser keys. Clearing storage or changing browsers can reset this protection.

On Cloudflare, open **Durable Objects → GameLobby → [Data Studio](https://developers.cloudflare.com/durable-objects/observability/data-studio/)**, choose the object by name `main`, and inspect the `reports` table. For the Node server, use `npm run reports` and restrict access to the data volume.

Reports are for operator review. There is no public admin endpoint or automatic account ban. Set an appropriate retention and removal process before accepting public traffic. The text filter covers common abuse, links and contact details, with duplicate and rate limits. It cannot catch every abusive message or moderate freehand drawings. Never share personal details in chat.

## Matchmaking and local stats

Players can opt into **Accept any game** from the waiting screen. They stay counted once under their original game until matched. A fixed choice always takes priority over the flexible player's preference. Turning the option off restores the original filter. Blocks and previous-opponent exclusions apply to either mode. Pixel Catch and randomized prompts run locally and stop when a room opens.

Typical wait is the median of up to 60 recent completed searches, using the earlier player's wait in each match. It appears only with at least 10 samples in the last 30 minutes for that game or the flexible queue. It excludes cancelled searches and is an estimate, not a countdown. Samples live in memory and reset on lobby restart or hibernation.

My stats uses local storage on this browser. Each new public room counts as an encounter, even if the same stranger returns in a later room. Completed rounds count towards favourite game and win rate. A shared Draw and Guess win counts for both players. A non-win ends a streak. Time counts while the tab is visible and both players are connected in an unfinished game. The last 64 random room IDs and round counters prevent duplicate results on reconnect. Stats contain no messages or opponent names.
