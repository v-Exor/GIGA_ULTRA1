const board = document.getElementById("board");
const statusText = document.getElementById("status");
const modeSelect = document.getElementById("modeSelect");
const gameUI = document.getElementById("gameUI");

// Setup panels
const setupPvP = document.getElementById("setupPvP");
const setupAI = document.getElementById("setupAI");
const p1NameInput = document.getElementById("p1Name");
const p2NameInput = document.getElementById("p2Name");
const humanNameInput = document.getElementById("humanName");
const aiNameInput = document.getElementById("aiName");

let gameBoard = [];
let currentPlayer = "red"; // red always starts
let gameMode = null; // "pvp" or "ai"
let gameOver = false;
let lockInput = false; // prevents multiple moves during animation

// Name mapping by token color
let playerNames = { red: "Red", yellow: "Yellow" };
// For AI/human ownership by token color
let isHuman = { red: true, yellow: true };

// ===== Setup UI helpers =====
function showSetup(mode) {
  setupPvP.style.display = mode === "pvp" ? "grid" : "none";
  setupAI.style.display = mode === "ai" ? "grid" : "none";
}
function hideSetups() {
  setupPvP.style.display = "none";
  setupAI.style.display = "none";
}

function applySetupAndStart(mode) {
  if (mode === "pvp") {
    const p1 = (p1NameInput.value || "Player 1").trim();
    const p2 = (p2NameInput.value || "Player 2").trim();

    // 🎲 Randomize Player 1's color
    const p1Color = Math.random() < 0.5 ? "red" : "yellow";
    const p2Color = p1Color === "red" ? "yellow" : "red";

    playerNames[p1Color] = p1;
    playerNames[p2Color] = p2;
    isHuman = { red: true, yellow: true };
  } else {
    const human = (humanNameInput.value || "You").trim();
    const cpu = (aiNameInput.value || "CPU").trim();
    const humanColor = document.querySelector('input[name="humanColor"]:checked').value; // red|yellow
    const aiColor = humanColor === "red" ? "yellow" : "red";

    playerNames[humanColor] = human;
    playerNames[aiColor] = cpu;
    isHuman = { red: humanColor === "red", yellow: humanColor === "yellow" };
  }
  startGame(mode);
}


function startGame(mode) {
  gameMode = mode;
  gameOver = false;
  currentPlayer = "red";
  lockInput = false;

  // Reset board
  gameBoard = Array.from({ length: 6 }, () => Array(7).fill(""));

  // Show UI
  hideSetups();
  modeSelect.style.display = "none";
  gameUI.style.display = "block";

  createBoard();
  statusText.textContent = `${labelFor("red")}'s turn`;

  // ✅ If AI is red, let it move first
  if (gameMode === "ai" && !isHuman["red"]) {
    setTimeout(() => {
      const colPick = aiMove();
      if (colPick !== -1) handleClick(colPick);
    }, 500);
  }
}


function createBoard() {
  board.innerHTML = "";
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 7; col++) {
      const cell = document.createElement("div");
      cell.classList.add("cell");
      cell.dataset.row = row;
      cell.dataset.col = col;
      // Click handler
      cell.addEventListener("click", () => handleColumnTap(col));
      // Also support keyboard nav for accessibility
      cell.tabIndex = 0;
      cell.setAttribute("role", "button");
      cell.setAttribute("aria-label", `Column ${col + 1}`);
      cell.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") handleColumnTap(col);
      });
      board.appendChild(cell);
    }
  }
}

function handleColumnTap(col) {
  // Only allow human to move (in AI mode), or anyone in PvP
  if (gameOver || lockInput) return;
  if (gameMode === "ai" && !isHuman[currentPlayer]) return;

  handleClick(col);
}

function handleClick(col) {
  if (gameOver || lockInput) return; // block input while animating

  // Find lowest empty spot in column
  let rowToFill = -1;
  for (let row = 5; row >= 0; row--) {
    if (gameBoard[row][col] === "") {
      rowToFill = row;
      break;
    }
  }
  if (rowToFill === -1) return; // column full

  lockInput = true; // lock until animation finishes
  animateDrop(rowToFill, col, currentPlayer);
}

function animateDrop(row, col, player) {
  const boardRect = board.getBoundingClientRect();
  const firstCell = board.querySelector(`.cell[data-row="0"][data-col="${col}"]`);
  const targetCell = board.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);

  const startRect = firstCell.getBoundingClientRect();
  const endRect = targetCell.getBoundingClientRect();

  const disc = document.createElement("div");
  disc.classList.add("falling");
  disc.style.left = (startRect.left - boardRect.left) + "px";
  disc.style.top = (startRect.top - boardRect.top) + "px";
  disc.style.background = player === "red"
    ? "radial-gradient(ellipse at 30% 30%, #ff6b6b, #d90429)"
    : "radial-gradient(ellipse at 30% 30%, #fff06b, #f0c400)";

  document.querySelector(".board-wrapper").appendChild(disc);

  // Animate with bounce
  disc.animate(
    [
      { top: (startRect.top - boardRect.top) + "px" },
      { top: (endRect.top - boardRect.top) + 10 + "px" }, // overshoot
      { top: (endRect.top - boardRect.top) - 5 + "px" },  // bounce up
      { top: (endRect.top - boardRect.top) + "px" }       // settle
    ],
    { duration: 600, easing: "ease-in-out" }
  ).onfinish = () => {
    disc.remove();
    // Apply piece permanently
    gameBoard[row][col] = player;
    updateBoard();

    if (checkWin(row, col)) {
      statusText.textContent = `${labelFor(player)} Wins! 🎉`;
      gameOver = true;
      lockInput = false;
      return;
    }
    if (isFull()) {
      statusText.textContent = "It's a Draw!";
      gameOver = true;
      lockInput = false;
      return;
    }

    // Switch turn
    currentPlayer = currentPlayer === "red" ? "yellow" : "red";
    statusText.textContent = `${labelFor(currentPlayer)}'s turn`;

    lockInput = false; // unlock after move

    // AI move
    if (gameMode === "ai" && !gameOver && !isHuman[currentPlayer]) {
      setTimeout(() => {
        const colPick = aiMove();
        if (colPick !== -1) handleClick(colPick);
      }, 450);
    }
  };
}

function updateBoard() {
  const cells = board.querySelectorAll(".cell");
  cells.forEach(cell => {
    const row = cell.dataset.row;
    const col = cell.dataset.col;
    cell.classList.remove("red", "yellow");
    if (gameBoard[row][col] === "red") cell.classList.add("red");
    if (gameBoard[row][col] === "yellow") cell.classList.add("yellow");
  });
}

function checkWin(row, col) {
  const player = gameBoard[row][col];
  return (
    checkDirection(row, col, 1, 0, player) || // vertical
    checkDirection(row, col, 0, 1, player) || // horizontal
    checkDirection(row, col, 1, 1, player) || // diagonal ↘
    checkDirection(row, col, 1, -1, player)   // diagonal ↙
  );
}

function checkDirection(row, col, rowDir, colDir, player) {
  let count = 1;

  // Forward
  let r = row + rowDir;
  let c = col + colDir;
  while (r >= 0 && r < 6 && c >= 0 && c < 7 && gameBoard[r][c] === player) {
    count++;
    r += rowDir;
    c += colDir;
  }

  // Backward
  r = row - rowDir;
  c = col - colDir;
  while (r >= 0 && r < 6 && c >= 0 && c < 7 && gameBoard[r][c] === player) {
    count++;
    r -= rowDir;
    c -= colDir;
  }

  return count >= 4;
}

function isFull() {
  return gameBoard.every(row => row.every(cell => cell !== ""));
}

// AI: pick random available column (kept)
function aiMove() {
  let availableCols = [];
  for (let col = 0; col < 7; col++) {
    if (gameBoard[0][col] === "") availableCols.push(col);
  }
  if (availableCols.length === 0) return -1;
  return availableCols[Math.floor(Math.random() * availableCols.length)];
}

function restart() {
  // Restart with same mode and same setup (names/colors preserved)
  startGame(gameMode);
}

function exitGame() {
  window.location.href = "../index.html"; // back to hub
}

// ===== Helpers =====
function labelFor(token) {
  // Returns emoji + name for the token color
  const emoji = token === "red" ? "🔴" : "🟡";
  return `${emoji} ${playerNames[token] || (token === "red" ? "Red" : "Yellow")}`;
}
