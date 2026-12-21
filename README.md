# TwoPlayers

Pick a game, meet a stranger and chat as you play. No account, API key, database setup or third-party chat service is needed.

[Deploy to Render](https://render.com/deploy?repo=https://github.com/mridulsharma-se/TwoPlayer) · [Free service limits](https://render.com/docs/free)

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
| `npm run build` | Check types and build the Vite client |
| `npm start` | Serve the built client and multiplayer API on one port |
| `npm run reports` | Print the latest 50 reports locally on the server |

## Games

| Game | Rules |
| --- | --- |
| Chess | Standard untimed chess with legal moves, castling, en passant, promotion and automatic draws |
| Tic-Tac-Toe | Three marks across, down or diagonally |
| Connect Four | Drop colored discs into seven columns and line up four |
| Rock Paper Scissors | Simultaneous hidden choices, first to two wins |
| Draw and Guess | Draw the prompt and solve it together in chat within 90 seconds |
| Typing Race | Match the passage exactly after the countdown |
| Battleship | Shuffle a fleet of three ships on a 7×7 grid and take turns firing |
| Dots and Boxes | Complete squares on a 5×5 dot grid and earn another turn |

## How multiplayer works

React and TypeScript render the game and chat. The Node server accepts WebSockets at `/play` and validates actions and turn order. It sends each player their own view of the game. Unrelated players receive aggregate counts. Each card counts connected players in that queue and active matches. People chatting after the round remain online and drop out of the game count until both accept a rematch.

Each rematch swaps the starting player or roles. New opponent skips the previous player. A dropped connection has a 20-second grace period after the server detects it. Sessions, queues, ordinary chat and matches live in memory, so restarting the server ends current matches.

## Hosting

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

Review reports on the host using `npm run reports` and restrict access to the data volume. Reports are for operator review. There is no public admin endpoint or automatic account ban. Set an appropriate retention and removal process before accepting public traffic. The text filter covers common abuse, links and contact details, with duplicate and rate limits. It cannot catch every abusive message or moderate freehand drawings. Never share personal details in chat.
