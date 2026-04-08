import { fetchLegalMoves, fetchState, postMove, resetGame } from "./api.js";
import { ChessClock } from "./clock.js";
import { FILES, INITIAL_TIME_SECONDS, RANKS_WHITE_BOTTOM, pieceArtwork, pieceTitles } from "./constants.js";

const boardEl = document.getElementById("board");
const historyEl = document.getElementById("history");
const capturedWhiteEl = document.getElementById("captured-white");
const capturedBlackEl = document.getElementById("captured-black");
const turnPillEl = document.getElementById("turn-pill");
const statePillEl = document.getElementById("state-pill");
const bannerEl = document.getElementById("banner");
const resetBtn = document.getElementById("reset");
const flipBoardBtn = document.getElementById("flip-board");
const whiteClockEl = document.getElementById("white-clock");
const blackClockEl = document.getElementById("black-clock");
const whiteClockWrapEl = document.getElementById("clock-white-wrap");
const blackClockWrapEl = document.getElementById("clock-black-wrap");

let gameState = null;
let selectedSquare = null;
let legalTargets = new Set();
let orientation = "white";
let moveHistory = [];
let capturedByWhite = [];
let capturedByBlack = [];

const clock = new ChessClock(INITIAL_TIME_SECONDS);

function rankOrder() {
  return orientation === "white" ? RANKS_WHITE_BOTTOM : [...RANKS_WHITE_BOTTOM].reverse();
}

function fileOrder() {
  return orientation === "white" ? FILES : [...FILES].reverse();
}

function pieceMap(state) {
  const map = new Map();
  for (const piece of state.pieces) {
    map.set(piece.square, piece);
  }
  return map;
}

function getPieceAt(square) {
  return gameState?.pieces.find((piece) => piece.square === square) || null;
}

function getKingSquare(color) {
  const king = gameState?.pieces.find((piece) => piece.color === color && piece.piece === "king");
  return king ? king.square : null;
}

function clearSelection() {
  selectedSquare = null;
  legalTargets = new Set();
}

function buildBoard() {
  boardEl.innerHTML = "";
  const ranks = rankOrder();
  const files = fileOrder();

  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const square = `${files[col]}${ranks[row]}`;
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = `square ${(row + col) % 2 === 0 ? "light" : "dark"}`;
      tile.dataset.square = square;
      tile.addEventListener("click", () => onSquareClick(square));
      boardEl.appendChild(tile);
    }
  }
}

function renderCapturedPieces() {
  capturedWhiteEl.innerHTML = "";
  capturedBlackEl.innerHTML = "";

  for (const piece of capturedByWhite) {
    const img = document.createElement("img");
    img.src = pieceArtwork[piece.color][piece.piece];
    img.alt = pieceTitles[piece.color][piece.piece];
    capturedWhiteEl.appendChild(img);
  }

  for (const piece of capturedByBlack) {
    const img = document.createElement("img");
    img.src = pieceArtwork[piece.color][piece.piece];
    img.alt = pieceTitles[piece.color][piece.piece];
    capturedBlackEl.appendChild(img);
  }
}

function renderHistory() {
  historyEl.innerHTML = "";
  for (const entry of moveHistory) {
    const li = document.createElement("li");
    li.textContent = entry;
    historyEl.appendChild(li);
  }
  historyEl.scrollTop = historyEl.scrollHeight;
}

function renderStatus() {
  if (!gameState) {
    return;
  }

  const turn = `${gameState.turn[0].toUpperCase()}${gameState.turn.slice(1)}`;
  const status = `${gameState.status[0].toUpperCase()}${gameState.status.slice(1)}`;

  turnPillEl.textContent = `Turn: ${turn}`;
  statePillEl.textContent = `State: ${status}`;

  bannerEl.classList.remove("attention");
  bannerEl.textContent = "";

  if (clock.timeoutWinner) {
    bannerEl.classList.add("attention");
    bannerEl.textContent = `${clock.timeoutWinner[0].toUpperCase()}${clock.timeoutWinner.slice(1)} wins on time.`;
    return;
  }

  if (gameState.status === "checkmate") {
    bannerEl.classList.add("attention");
    bannerEl.textContent = `Checkmate. ${gameState.turn === "white" ? "Black" : "White"} wins.`;
  } else if (gameState.status === "stalemate") {
    bannerEl.classList.add("attention");
    bannerEl.textContent = "Stalemate.";
  } else if (gameState.check) {
    bannerEl.classList.add("attention");
    bannerEl.textContent = `${turn} is in check.`;
  }
}

function renderClocks() {
  whiteClockEl.textContent = clock.format("white");
  blackClockEl.textContent = clock.format("black");

  const active = clock.started && gameState?.status === "ongoing" && !clock.timeoutWinner;
  whiteClockWrapEl.classList.toggle("active", active && gameState?.turn === "white");
  blackClockWrapEl.classList.toggle("active", active && gameState?.turn === "black");
  whiteClockWrapEl.classList.toggle("expired", clock.remaining.white <= 0);
  blackClockWrapEl.classList.toggle("expired", clock.remaining.black <= 0);
}

function createCapturedGhost(capturedPiece) {
  const captureTile = boardEl.querySelector(`[data-square="${capturedPiece.square}"]`);
  if (!captureTile) {
    return null;
  }

  const boardRect = boardEl.getBoundingClientRect();
  const captureRect = captureTile.getBoundingClientRect();

  const ghost = document.createElement("img");
  ghost.className = `captured-ghost piece-${capturedPiece.color}`;
  ghost.src = pieceArtwork[capturedPiece.color][capturedPiece.piece];
  ghost.alt = "";
  ghost.style.left = `${captureRect.left - boardRect.left}px`;
  ghost.style.top = `${captureRect.top - boardRect.top}px`;
  ghost.style.width = `${captureRect.width}px`;
  ghost.style.height = `${captureRect.height}px`;
  boardEl.appendChild(ghost);
  return ghost;
}

function createImpactBurst(square) {
  const tile = boardEl.querySelector(`[data-square="${square}"]`);
  if (!tile) {
    return null;
  }

  const boardRect = boardEl.getBoundingClientRect();
  const tileRect = tile.getBoundingClientRect();
  const burst = document.createElement("div");
  burst.className = "impact-burst";
  burst.style.left = `${tileRect.left - boardRect.left}px`;
  burst.style.top = `${tileRect.top - boardRect.top}px`;
  burst.style.width = `${tileRect.width}px`;
  burst.style.height = `${tileRect.height}px`;
  boardEl.appendChild(burst);
  return burst;
}

function flashIllegalSquare(square) {
  const tile = boardEl.querySelector(`[data-square="${square}"]`);
  if (!tile) {
    return;
  }
  tile.classList.remove("illegal-flash");
  void tile.offsetWidth;
  tile.classList.add("illegal-flash");
}

function animateMove(fromSquare, toSquare, capturedPiece) {
  const fromTile = boardEl.querySelector(`[data-square="${fromSquare}"]`);
  const toTile = boardEl.querySelector(`[data-square="${toSquare}"]`);
  const pieceEl = toTile ? toTile.querySelector(".piece") : null;
  if (!fromTile || !toTile || !pieceEl) {
    return;
  }

  const fromRect = fromTile.getBoundingClientRect();
  const toRect = toTile.getBoundingClientRect();
  const dx = fromRect.left - toRect.left;
  const dy = fromRect.top - toRect.top;

  const ghost = capturedPiece ? createCapturedGhost(capturedPiece) : null;

  if (ghost) {
    const dirX = Math.sign(toRect.left - fromRect.left);
    const dirY = Math.sign(toRect.top - fromRect.top);
    const kickX = (dirX === 0 ? 0.95 : dirX * 1.2) * toRect.width * 1.1;
    const kickY = (dirY === 0 ? -0.35 : dirY * 0.9) * toRect.height * 1.05;
    ghost.style.setProperty("--kick-1-x", `${kickX * 0.34}px`);
    ghost.style.setProperty("--kick-1-y", `${kickY * 0.15 - 34}px`);
    ghost.style.setProperty("--kick-2-x", `${kickX * 0.75}px`);
    ghost.style.setProperty("--kick-2-y", `${kickY * 0.56 - 16}px`);
    ghost.style.setProperty("--kick-3-x", `${kickX}px`);
    ghost.style.setProperty("--kick-3-y", `${kickY + 22}px`);
  }

  pieceEl.style.transition = "none";
  pieceEl.style.transform = `translate(${dx}px, ${dy}px)`;

  requestAnimationFrame(() => {
    if (!ghost) {
      pieceEl.style.transition = "transform 280ms cubic-bezier(0.2, 0.75, 0.25, 1)";
      pieceEl.style.transform = "translate(0, 0)";
      return;
    }

    const windupMs = 260;
    const strikeMs = 360;
    const settleMs = 130;
    const impactDelayMs = 455;
    const windupX = dx * 1.36;
    const windupY = dy * 1.36;

    pieceEl.style.transition = `transform ${windupMs}ms cubic-bezier(0.2, 0.7, 0.28, 1)`;
    pieceEl.style.transform = `translate(${windupX}px, ${windupY}px) scale(0.85)`;

    setTimeout(() => {
      pieceEl.style.transition = `transform ${strikeMs}ms cubic-bezier(0.08, 0.9, 0.2, 1)`;
      pieceEl.style.transform = "translate(0, 0) scale(1.2)";
    }, windupMs);

    setTimeout(() => {
      pieceEl.style.transition = `transform ${settleMs}ms ease-out`;
      pieceEl.style.transform = "translate(0, 0) scale(1)";
    }, windupMs + strikeMs);

    const burst = createImpactBurst(toSquare);

    setTimeout(() => {
      ghost.classList.add("knockout");
    }, impactDelayMs);

    setTimeout(() => {
      burst?.remove();
    }, impactDelayMs + 520);

    setTimeout(() => {
      ghost.remove();
    }, impactDelayMs + 1080);
  });
}

function renderBoard(animation = null) {
  if (!gameState) {
    return;
  }

  const pieces = pieceMap(gameState);
  for (const tile of boardEl.children) {
    const square = tile.dataset.square;
    const piece = pieces.get(square);
    tile.innerHTML = "";

    if (piece) {
      const pieceEl = document.createElement("img");
      pieceEl.className = `piece piece-${piece.color}`;
      pieceEl.src = pieceArtwork[piece.color][piece.piece];
      pieceEl.alt = pieceTitles[piece.color][piece.piece];
      pieceEl.title = pieceTitles[piece.color][piece.piece];
      tile.appendChild(pieceEl);
    }

    tile.classList.toggle("selected", selectedSquare === square);
    tile.classList.toggle("legal-target", legalTargets.has(square));
    tile.classList.toggle("capture-target", legalTargets.has(square) && Boolean(piece) && piece.color !== gameState.turn);
  }

  if (animation) {
    animateMove(animation.from, animation.to, animation.capturedPiece || null);
  }
}

function moveNotation(from, to, captured, promotion, nextState) {
  const captureMark = captured ? "x" : "-";
  const promotionMark = promotion ? `=${promotion.toUpperCase()}` : "";
  const suffix = nextState.status === "checkmate" ? "#" : nextState.check ? "+" : "";
  return `${from}${captureMark}${to}${promotionMark}${suffix}`;
}

async function chooseLegalTargets(square) {
  const result = await fetchLegalMoves(square);
  return new Set(result.targets);
}

function promotionChoice(fromPiece, toSquare) {
  if (!fromPiece || fromPiece.piece !== "pawn") {
    return null;
  }
  if ((fromPiece.color === "white" && toSquare[1] !== "8") || (fromPiece.color === "black" && toSquare[1] !== "1")) {
    return null;
  }
  const answer = prompt("Promote to (q, r, b, n)", "q");
  if (answer === null || answer.trim() === "") {
    return "q";
  }
  return answer.trim().toLowerCase();
}

async function onSquareClick(square) {
  if (!gameState || clock.timeoutWinner) {
    return;
  }

  const clickedPiece = getPieceAt(square);

  if (!selectedSquare) {
    if (clickedPiece && clickedPiece.color === gameState.turn && gameState.status === "ongoing") {
      selectedSquare = square;
      legalTargets = await chooseLegalTargets(square);
      renderBoard();
    }
    return;
  }

  if (selectedSquare === square) {
    clearSelection();
    renderBoard();
    return;
  }

  if (clickedPiece && clickedPiece.color === gameState.turn) {
    selectedSquare = square;
    legalTargets = await chooseLegalTargets(square);
    renderBoard();
    return;
  }

  const from = selectedSquare;
  const sourcePiece = getPieceAt(from);
  const targetBeforeMove = getPieceAt(square);
  const promotion = promotionChoice(sourcePiece, square);

  try {
    const previousTurn = gameState.turn;
    const nextState = await postMove({ from, to: square, promotion });
    const capturedPiece =
      targetBeforeMove && targetBeforeMove.color !== previousTurn ? targetBeforeMove : null;

    moveHistory.push(moveNotation(from, square, Boolean(capturedPiece), promotion, nextState));
    if (capturedPiece) {
      if (previousTurn === "white") {
        capturedByWhite.push(capturedPiece);
      } else {
        capturedByBlack.push(capturedPiece);
      }
    }

    gameState = nextState;
    clock.startWhenWhiteMoves(previousTurn, nextState.turn);
    clearSelection();
    renderBoard({ from, to: square, capturedPiece });
    renderCapturedPieces();
    renderHistory();
    renderStatus();
    clock.run(() => gameState, () => {
      renderClocks();
      renderStatus();
    });
  } catch {
    const flashSquare = gameState.check ? getKingSquare(gameState.turn) || selectedSquare : selectedSquare;
    flashIllegalSquare(flashSquare);
  }
}

function resetSessionState() {
  moveHistory = [];
  capturedByWhite = [];
  capturedByBlack = [];
  clearSelection();
  clock.reset();
}

async function reloadGame() {
  gameState = await fetchState();
  clock.hydrateFromState(gameState);
  renderBoard();
  renderCapturedPieces();
  renderHistory();
  renderStatus();
  clock.run(() => gameState, () => {
    renderClocks();
    renderStatus();
  });
}

resetBtn.addEventListener("click", async () => {
  await resetGame();
  resetSessionState();
  await reloadGame();
});

flipBoardBtn.addEventListener("click", () => {
  orientation = orientation === "white" ? "black" : "white";
  buildBoard();
  renderBoard();
});

buildBoard();
reloadGame().catch((error) => {
  bannerEl.classList.add("attention");
  bannerEl.textContent = error.message;
});
