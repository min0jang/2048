const express = require("express");
const cors = require("cors");
const path = require("path");
const Datastore = require("nedb-promises");

const app = express();
const PORT = process.env.PORT || 5500;
const DB_DIR = process.env.DB_DIR || __dirname;

const playersDb = Datastore.create({
  filename: path.join(DB_DIR, "players.db"),
  autoload: true
});

const matchesDb = Datastore.create({
  filename: path.join(DB_DIR, "matches.db"),
  autoload: true
});

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

function normalizeName(name) {
  if (typeof name !== "string") return "";
  const trimmed = name.trim().slice(0, 16);
  return trimmed;
}

function normalizePositiveInt(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.floor(num);
}

function normalizeLimit(raw, fallback = 20, max = 100) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(Math.floor(parsed), max);
}

async function initIndexes() {
  await playersDb.ensureIndex({ fieldName: "name", unique: true });
  await playersDb.ensureIndex({ fieldName: "bestScore" });
  await matchesDb.ensureIndex({ fieldName: "createdAt" });
}

function generateAnonymousName() {
  const animals = ["여우", "호랑이", "고양이", "늑대", "수달", "독수리", "토끼", "판다"];
  const moods = ["빠른", "강한", "영리한", "행운의", "날카로운", "용감한", "차분한", "빛나는"];
  const animal = animals[Math.floor(Math.random() * animals.length)];
  const mood = moods[Math.floor(Math.random() * moods.length)];
  const code = String(Math.floor(1000 + Math.random() * 9000));
  return `익명-${mood}${animal}${code}`;
}

app.get("/api/leaderboard", async (req, res) => {
  try {
    const limit = normalizeLimit(req.query.limit, 20, 100);
    const top = await matchesDb
      .find({})
      .sort({ score: -1, maxTile: -1, createdAt: 1 })
      .limit(limit)
      .exec();
    res.json({ ok: true, leaderboard: top });
  } catch (error) {
    res.status(500).json({ ok: false, message: "랭킹 조회 실패" });
  }
});

app.post("/api/leaderboard", async (req, res) => {
  try {
    const score = normalizePositiveInt(req.body?.score, -1);
    const maxTile = normalizePositiveInt(req.body?.maxTile, 0);
    const normalizedName = normalizeName(req.body?.name);
    const name = normalizedName && normalizedName !== "익명" ? normalizedName : generateAnonymousName();

    if (score < 0) {
      return res.status(400).json({ ok: false, message: "유효하지 않은 점수" });
    }

    const now = Date.now();
    const gameDoc = {
      name,
      score,
      maxTile,
      createdAt: now
    };
    await matchesDb.insert(gameDoc);

    const existing = await playersDb.findOne({ name });
    if (!existing) {
      await playersDb.insert({
        name,
        bestScore: score,
        bestMaxTile: maxTile,
        lastScore: score,
        lastMaxTile: maxTile,
        playCount: 1,
        createdAt: now,
        updatedAt: now
      });
    } else {
      await playersDb.update(
        { _id: existing._id },
        {
          $set: {
            bestScore: Math.max(existing.bestScore || 0, score),
            bestMaxTile: Math.max(existing.bestMaxTile || 0, maxTile),
            lastScore: score,
            lastMaxTile: maxTile,
            updatedAt: now
          },
          $inc: { playCount: 1 }
        }
      );
    }

    return res.json({
      ok: true,
      message: "점수 저장 완료",
      entry: {
        name,
        score,
        maxTile,
        createdAt: now
      }
    });
  } catch (error) {
    return res.status(500).json({ ok: false, message: "점수 저장 실패" });
  }
});

app.get("/api/recent-games", async (req, res) => {
  try {
    const limit = normalizeLimit(req.query.limit, 20, 100);
    const recentGames = await matchesDb
      .find({})
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
    res.json({ ok: true, recentGames });
  } catch (error) {
    res.status(500).json({ ok: false, message: "최근 기록 조회 실패" });
  }
});

app.get("/api/players/:name", async (req, res) => {
  try {
    const name = normalizeName(req.params.name);
    const player = await playersDb.findOne({ name });
    if (!player) {
      return res.status(404).json({ ok: false, message: "플레이어 없음" });
    }

    return res.json({
      ok: true,
      player: {
        name: player.name,
        bestScore: player.bestScore,
        bestMaxTile: player.bestMaxTile,
        lastScore: player.lastScore,
        lastMaxTile: player.lastMaxTile,
        playCount: player.playCount,
        createdAt: player.createdAt,
        updatedAt: player.updatedAt
      }
    });
  } catch (error) {
    return res.status(500).json({ ok: false, message: "플레이어 조회 실패" });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "2048-io-db-api" });
});

initIndexes()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`2048.io server running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Failed to initialize DB indexes:", error);
    process.exit(1);
});
