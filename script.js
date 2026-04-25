const SIZE = 4;
const boardEl = document.getElementById("game-board");
const bgEl = document.getElementById("grid-background");
const tilesEl = document.getElementById("tiles-layer");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const overlayEl = document.getElementById("overlay");
const overlayMessageEl = document.getElementById("overlay-message");
const overlaySubmessageEl = document.getElementById("overlay-submessage");
const newGameBtn = document.getElementById("new-game-btn");
const retryBtn = document.getElementById("retry-btn");
const keepGoingBtn = document.getElementById("keep-going-btn");
const leaderboardListEl = document.getElementById("leaderboard-list");

let board = [];
let score = 0;
let best = Number(localStorage.getItem("best-score-2048-io") || 0);
let gameOver = false;
let won = false;
let keepGoing = false;
let submittedScore = false;

const API_BASE =
  window.location.protocol === "file:" ? "http://localhost:5500" : window.location.origin;

function initBackground() {
  bgEl.innerHTML = "";
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const cell = document.createElement("div");
    cell.className = "cell";
    bgEl.appendChild(cell);
  }
}

function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => 0));
}

function getEmptyCells() {
  const empty = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] === 0) empty.push([r, c]);
    }
  }
  return empty;
}

function addRandomTile() {
  const empty = getEmptyCells();
  if (!empty.length) return false;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  board[r][c] = Math.random() < 0.9 ? 2 : 4;
  return true;
}

function render() {
  const gap = 12;
  const tileSize = (tilesEl.clientWidth - gap * (SIZE - 1)) / SIZE;
  tilesEl.innerHTML = "";

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const value = board[r][c];
      if (!value) continue;

      const tile = document.createElement("div");
      tile.className = `tile tile-${value}`;
      if (value > 2048) tile.className = "tile tile-super";
      tile.textContent = value;
      tile.style.transform = `translate(${c * (tileSize + gap)}px, ${r * (tileSize + gap)}px)`;
      tile.style.width = `${tileSize}px`;
      tile.style.height = `${tileSize}px`;
      tilesEl.appendChild(tile);
    }
  }

  scoreEl.textContent = String(score);
  bestEl.textContent = String(best);
}

function getMaxTile() {
  let max = 0;
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] > max) max = board[r][c];
    }
  }
  return max;
}

async function fetchLeaderboard() {
  if (!leaderboardListEl) return;
  try {
    const response = await fetch(`${API_BASE}/api/leaderboard`);
    if (!response.ok) throw new Error("failed");
    const data = await response.json();
    const top = (data.leaderboard || []).slice(0, 10);
    leaderboardListEl.innerHTML = "";

    if (!top.length) {
      const li = document.createElement("li");
      li.textContent = "아직 기록이 없습니다.";
      leaderboardListEl.appendChild(li);
      return;
    }

    top.forEach((entry) => {
      const li = document.createElement("li");
      li.textContent = `${entry.name} - ${entry.score}점 (최대 ${entry.maxTile})`;
      leaderboardListEl.appendChild(li);
    });
  } catch (error) {
    leaderboardListEl.innerHTML = "";
    const li = document.createElement("li");
    li.textContent = "랭킹 서버 연결 실패";
    leaderboardListEl.appendChild(li);
  }
}

async function submitScore() {
  if (submittedScore || !gameOver) return;
  submittedScore = true;
  try {
    const response = await fetch(`${API_BASE}/api/leaderboard`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        score,
        maxTile: getMaxTile()
      })
    });
    if (!response.ok) throw new Error("save failed");
    const data = await response.json();
    const savedName = data?.entry?.name;
    if (savedName) {
      showOverlay("게임 오버!", false, `${savedName}로 랭킹에 등록됐습니다.`);
    }
  } catch (error) {
    showOverlay("게임 오버!", false, "랭킹 저장 실패 (서버 연결 확인 필요)");
  } finally {
    fetchLeaderboard();
  }
}

function showOverlay(message, showKeepGoing, submessage = "") {
  overlayEl.classList.remove("hidden");
  overlayMessageEl.textContent = message;
  if (overlaySubmessageEl) {
    if (submessage) {
      overlaySubmessageEl.textContent = submessage;
      overlaySubmessageEl.classList.remove("hidden");
    } else {
      overlaySubmessageEl.textContent = "";
      overlaySubmessageEl.classList.add("hidden");
    }
  }
  keepGoingBtn.classList.toggle("hidden", !showKeepGoing);
}

function hideOverlay() {
  overlayEl.classList.add("hidden");
}

function slideAndMerge(line) {
  const compact = line.filter((n) => n !== 0);
  const merged = [];
  let gained = 0;

  for (let i = 0; i < compact.length; i += 1) {
    if (compact[i] !== 0 && compact[i] === compact[i + 1]) {
      const v = compact[i] * 2;
      merged.push(v);
      gained += v;
      i += 1;
    } else {
      merged.push(compact[i]);
    }
  }

  while (merged.length < SIZE) merged.push(0);
  return { line: merged, gained };
}

function reverse(arr) {
  return [...arr].reverse();
}

function getColumn(idx) {
  return board.map((row) => row[idx]);
}

function setColumn(idx, col) {
  for (let r = 0; r < SIZE; r += 1) board[r][idx] = col[r];
}

function has2048() {
  return board.some((row) => row.some((n) => n >= 2048));
}

function canMove() {
  if (getEmptyCells().length > 0) return true;

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const v = board[r][c];
      if ((r < SIZE - 1 && board[r + 1][c] === v) || (c < SIZE - 1 && board[r][c + 1] === v)) {
        return true;
      }
    }
  }
  return false;
}

function move(direction) {
  if (gameOver) return;
  let moved = false;
  let gainedTotal = 0;

  if (direction === "left") {
    for (let r = 0; r < SIZE; r += 1) {
      const current = board[r];
      const { line, gained } = slideAndMerge(current);
      if (line.join(",") !== current.join(",")) moved = true;
      board[r] = line;
      gainedTotal += gained;
    }
  }

  if (direction === "right") {
    for (let r = 0; r < SIZE; r += 1) {
      const current = board[r];
      const reversed = reverse(current);
      const { line, gained } = slideAndMerge(reversed);
      const next = reverse(line);
      if (next.join(",") !== current.join(",")) moved = true;
      board[r] = next;
      gainedTotal += gained;
    }
  }

  if (direction === "up") {
    for (let c = 0; c < SIZE; c += 1) {
      const current = getColumn(c);
      const { line, gained } = slideAndMerge(current);
      if (line.join(",") !== current.join(",")) moved = true;
      setColumn(c, line);
      gainedTotal += gained;
    }
  }

  if (direction === "down") {
    for (let c = 0; c < SIZE; c += 1) {
      const current = getColumn(c);
      const reversed = reverse(current);
      const { line, gained } = slideAndMerge(reversed);
      const next = reverse(line);
      if (next.join(",") !== current.join(",")) moved = true;
      setColumn(c, next);
      gainedTotal += gained;
    }
  }

  if (!moved) return;

  score += gainedTotal;
  if (score > best) {
    best = score;
    localStorage.setItem("best-score-2048-io", String(best));
  }

  addRandomTile();
  render();

  if (!won && has2048()) {
    won = true;
    showOverlay("승리!", true);
    return;
  }

  if (!canMove()) {
    gameOver = true;
    showOverlay("게임 오버!", false);
    submitScore();
  }
}

function startGame() {
  board = createEmptyBoard();
  score = 0;
  gameOver = false;
  won = false;
  keepGoing = false;
  submittedScore = false;
  hideOverlay();
  addRandomTile();
  addRandomTile();
  render();
}

document.addEventListener("keydown", (e) => {
  if (overlayEl && !overlayEl.classList.contains("hidden") && !keepGoing) {
    return;
  }

  if (e.key === "ArrowLeft") move("left");
  if (e.key === "ArrowRight") move("right");
  if (e.key === "ArrowUp") move("up");
  if (e.key === "ArrowDown") move("down");
});

let touchStartX = 0;
let touchStartY = 0;

boardEl.addEventListener(
  "touchstart",
  (e) => {
    const touch = e.changedTouches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  },
  { passive: true }
);

boardEl.addEventListener(
  "touchend",
  (e) => {
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const threshold = 20;

    if (Math.max(absX, absY) < threshold) return;

    if (absX > absY) {
      move(dx > 0 ? "right" : "left");
    } else {
      move(dy > 0 ? "down" : "up");
    }
  },
  { passive: true }
);

newGameBtn.addEventListener("click", startGame);
retryBtn.addEventListener("click", startGame);
keepGoingBtn.addEventListener("click", () => {
  keepGoing = true;
  hideOverlay();
});

window.addEventListener("resize", render);

initBackground();
startGame();
fetchLeaderboard();
setInterval(fetchLeaderboard, 5000);
