# 2048.io Clone (Shared Leaderboard)

2048 스타일 웹게임 + 공용 랭킹 DB API.

## Local Run

```bash
npm install
npm start
```

Open: `http://localhost:5500`

## Deployment (Render)

This repo already contains `render.yaml`.

1. Push this project to GitHub.
2. In Render, create service from repo.
3. Render auto-detects `render.yaml` and configures:
   - Build: `npm install`
   - Start: `npm start`
   - Persistent Disk mounted at `/var/data`
   - `DB_DIR=/var/data` for persistent leaderboard storage
4. Deploy and open your Render URL.

## Why persistent disk?

Leaderboard data is stored in NeDB files:
- `players.db`
- `matches.db`

Without persistent disk, redeploy/restart can wipe records.

## API

- `GET /api/health`
- `GET /api/leaderboard?limit=10`
- `POST /api/leaderboard`
  - body: `{ "score": 1234, "maxTile": 256 }`
- `GET /api/recent-games?limit=20`
