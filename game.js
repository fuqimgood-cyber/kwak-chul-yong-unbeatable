// ===== 곽철용 오목 =====
const BOARD_SIZE = 15;
const EMPTY = 0, BLACK = 1, WHITE = 2;
const NOTIFY_API = "https://kwak-rapfi.fly.dev/api/notify";

function notifyTelegram(msg) {
    fetch(NOTIFY_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg })
    }).catch(() => {});
}

// 조롱 메시지
const TAUNT_MESSAGES = [
    { text: '"나 원래 이런 거 잘해"라고 생각하는 박준성은', sub: "노력하는 짝귀를 이길 수 없었어요", img: "images/taunt_01.webp" },
    { text: "지금 니 표정 이거겠지 ㅋㅋ", sub: "", img: "images/taunt_02.png" },
    { text: "준성아 네가 네 자신을 못 믿은 거 아닐까?", sub: "\"제가 저를 못 믿은 거 같아요\"", img: "images/taunt_03.png" },
    { text: "준성님 왜 패배하셨는지 혹시 이해가 되셨을까요 ^^?", sub: "", img: "images/taunt_04.png" },
    { text: "연속으로 패배하면 속 쓰린 법인데", sub: "잠깐 밥 좀 먹고 다시 하시죠 ㅋ?", img: "images/taunt_05.png" },
    { text: "안 되겠다", sub: "너 오늘 좀 맞자", img: "images/taunt_06.png" },
    { text: "그래도 최선을 다해 보세요", sub: "다 해 봐야죠", img: "images/taunt_07.webp" },
];

// 승리 메시지
const WIN_MESSAGES = [
    { text: "운이 좋았다", sub: "다음엔 없을걸?" },
    { text: "봐줬다", sub: "짝귀가 살살 쳤어" },
];

// ===== 게임 상태 =====
let gameState = {
    board: [],
    history: [],
    isBlackTurn: true,
    gameOver: false,
    blackCount: 0,
    whiteCount: 0,
    wins: 0,
    losses: 0,
    selectedMove: null,
};

let adminState = {
    board: [],
    history: [],
    isBlackTurn: true,
    gameOver: false,
    blackCount: 0,
    whiteCount: 0,
    wins: 0,
    losses: 0,
    recommendedMove: null,
    selectedMove: null,
    currentRound: 1,
    totalRounds: 5,
};

let stageTapCount = 0;
let stageTapTimer = null;
let isAdminMode = false;

// ===== 초기화 =====
function initBoard() {
    const board = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
        board.push(new Array(BOARD_SIZE).fill(EMPTY));
    }
    return board;
}

// ===== 입장 화면 =====
document.querySelectorAll('.check-item input').forEach(cb => {
    cb.addEventListener('change', () => {
        const all = document.querySelectorAll('.check-item input');
        const allChecked = Array.from(all).every(c => c.checked);
        document.getElementById('btn-enter').disabled = !allChecked;
    });
});

function enterGame() {
    document.getElementById('entry-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    notifyTelegram("🎮 박준성 입장! 튜토리얼 시작");
    newGame();
}

// ===== 히든 스테이지 (6번 탭) =====
document.getElementById('stage-label').addEventListener('click', () => {
    stageTapCount++;
    clearTimeout(stageTapTimer);
    stageTapTimer = setTimeout(() => { stageTapCount = 0; }, 2000);

    if (stageTapCount >= 6) {
        stageTapCount = 0;
        enterAdminMode();
    }
});

function enterAdminMode() {
    isAdminMode = true;
    document.getElementById('game-screen').classList.remove('active');
    document.getElementById('admin-screen').classList.add('active');
    notifyTelegram("🔥 히든 모드 진입! 풀파워 가동");
    adminNewGame();
}

function exitAdmin() {
    isAdminMode = false;
    document.getElementById('admin-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
}

// ===== 캔버스 그리기 =====
function setupCanvas(canvasId, containerId) {
    const canvas = document.getElementById(canvasId);
    const container = document.getElementById(containerId);
    const size = Math.min(container.clientWidth - 16, container.clientHeight - 16);
    const dpr = window.devicePixelRatio || 1;

    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    return { canvas, ctx, size };
}

function drawBoard(canvasId, containerId, state) {
    const { canvas, ctx, size } = setupCanvas(canvasId, containerId);
    const padding = size * 0.06;
    const cellSize = (size - padding * 2) / (BOARD_SIZE - 1);

    // 보드 배경
    ctx.fillStyle = '#c8a85a';
    ctx.fillRect(0, 0, size, size);

    // 격자선
    ctx.strokeStyle = '#8a7030';
    ctx.lineWidth = 1;
    for (let i = 0; i < BOARD_SIZE; i++) {
        const pos = padding + i * cellSize;
        ctx.beginPath();
        ctx.moveTo(padding, pos);
        ctx.lineTo(size - padding, pos);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pos, padding);
        ctx.lineTo(pos, size - padding);
        ctx.stroke();
    }

    // 화점 (star points)
    const starPoints = [3, 7, 11];
    ctx.fillStyle = '#8a7030';
    for (const r of starPoints) {
        for (const c of starPoints) {
            const x = padding + c * cellSize;
            const y = padding + r * cellSize;
            ctx.beginPath();
            ctx.arc(x, y, cellSize * 0.12, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 돌 그리기
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (state.board[r][c] === EMPTY) continue;
            const x = padding + c * cellSize;
            const y = padding + r * cellSize;
            const radius = cellSize * 0.42;

            if (state.board[r][c] === BLACK) {
                const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, radius * 0.1, x, y, radius);
                grad.addColorStop(0, '#555');
                grad.addColorStop(1, '#111');
                ctx.fillStyle = grad;
            } else {
                const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, radius * 0.1, x, y, radius);
                grad.addColorStop(0, '#fff');
                grad.addColorStop(1, '#ccc');
                ctx.fillStyle = grad;
            }

            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = state.board[r][c] === BLACK ? '#000' : '#aaa';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }

    // 마지막 수 표시
    if (state.history.length > 0) {
        const last = state.history[state.history.length - 1];
        const x = padding + last.col * cellSize;
        const y = padding + last.row * cellSize;
        ctx.strokeStyle = '#e94560';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, cellSize * 0.2, 0, Math.PI * 2);
        ctx.stroke();
    }

    // 빨간색 금수 표시 (흑 차례일 때)
    if (state.isBlackTurn && !state.gameOver) {
        const forbidden = getForbiddenMoves(state.board);
        for (const { row, col } of forbidden) {
            const x = padding + col * cellSize;
            const y = padding + row * cellSize;
            const r = cellSize * 0.25;
            ctx.strokeStyle = 'rgba(233, 69, 96, 0.7)';
            ctx.lineWidth = 2;
            // X 표시
            ctx.beginPath();
            ctx.moveTo(x - r, y - r);
            ctx.lineTo(x + r, y + r);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + r, y - r);
            ctx.lineTo(x - r, y + r);
            ctx.stroke();
        }
    }

    // 초록색 추천 표시 (짝귀 차례, 아직 선택 안 했을 때)
    if (state === adminState && !state.isBlackTurn && state.recommendedMove && !state.selectedMove) {
        const { row, col } = state.recommendedMove;
        const x = padding + col * cellSize;
        const y = padding + row * cellSize;
        const radius = cellSize * 0.42;
        ctx.fillStyle = 'rgba(46, 204, 113, 0.5)';
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2ecc71';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.stroke();
    }

    // 선택 표시 (클릭 후) — 반투명 바둑알 프리뷰
    if (state.selectedMove) {
        const { row, col } = state.selectedMove;
        const x = padding + col * cellSize;
        const y = padding + row * cellSize;
        const radius = cellSize * 0.42;

        if (!state.isBlackTurn) {
            // 반투명 백돌
            const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, radius * 0.1, x, y, radius);
            grad.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
            grad.addColorStop(1, 'rgba(204, 204, 204, 0.5)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(170, 170, 170, 0.5)';
            ctx.lineWidth = 1;
            ctx.stroke();
        } else {
            // 반투명 흑돌
            const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, radius * 0.1, x, y, radius);
            grad.addColorStop(0, 'rgba(85, 85, 85, 0.5)');
            grad.addColorStop(1, 'rgba(17, 17, 17, 0.5)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }

    return { padding, cellSize };
}

// ===== 클릭 처리 =====
function getClickPosition(canvas, e, padding, cellSize) {
    const rect = canvas.getBoundingClientRect();
    const touch = e.changedTouches ? e.changedTouches[0] : e.touches ? e.touches[0] : null;
    const clientX = touch ? touch.clientX : e.clientX;
    const clientY = touch ? touch.clientY : e.clientY;
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const col = Math.round((x - padding) / cellSize);
    const row = Math.round((y - padding) / cellSize);

    if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) return null;
    return { row, col };
}

// 일반 게임 클릭
let boardLayout = { padding: 0, cellSize: 0 };

function onBoardClick(e) {
    e.preventDefault();
    if (gameState.gameOver || !gameState.isBlackTurn) return;

    const canvas = document.getElementById('board');
    const pos = getClickPosition(canvas, e, boardLayout.padding, boardLayout.cellSize);
    if (!pos || gameState.board[pos.row][pos.col] !== EMPTY) return;

    // 같은 위치 두 번째 클릭 → 착수 확정
    if (gameState.selectedMove && gameState.selectedMove.row === pos.row && gameState.selectedMove.col === pos.col) {
        tutorialConfirm();
        return;
    }

    // 첫 번째 클릭 → 초록색 표시 (선택만)
    gameState.selectedMove = { row: pos.row, col: pos.col };
    document.getElementById('btn-confirm-tutorial').disabled = false;
    updateGameUI();
}

function tutorialConfirm() {
    if (!gameState.selectedMove || gameState.gameOver) return;
    const { row, col } = gameState.selectedMove;
    if (gameState.board[row][col] !== EMPTY) return;

    gameState.selectedMove = null;
    document.getElementById('btn-confirm-tutorial').disabled = true;
    placeStone(gameState, row, col, BLACK);
    gameState.isBlackTurn = false;
    updateGameUI();

    if (gameState.gameOver) return;

    document.getElementById('game-status').textContent = '짝귀 계산 중...';
    document.getElementById('btn-confirm-tutorial').disabled = true;
    getAIMove(gameState.board, false).then(move => {
        if (gameState.gameOver) return;
        if (move) {
            placeStone(gameState, move.row, move.col, WHITE);
            gameState.isBlackTurn = true;
            updateGameUI();
        }
    });
}

// 관리자 게임 클릭
let adminLayout = { padding: 0, cellSize: 0 };

function onAdminBoardClick(e) {
    e.preventDefault();
    if (adminState.gameOver) return;

    const canvas = document.getElementById('admin-board');
    const pos = getClickPosition(canvas, e, adminLayout.padding, adminLayout.cellSize);
    if (!pos || adminState.board[pos.row][pos.col] !== EMPTY) return;

    // 같은 위치 두 번째 클릭 → 착수 확정
    if (adminState.selectedMove && adminState.selectedMove.row === pos.row && adminState.selectedMove.col === pos.col) {
        if (adminState.isBlackTurn) {
            adminConfirmBlack();
        } else {
            adminConfirmWhite();
        }
        return;
    }

    // 첫 번째 클릭 → 초록색 표시 (선택만)
    adminState.selectedMove = { row: pos.row, col: pos.col };
    if (adminState.isBlackTurn) {
        document.getElementById('btn-confirm-black').disabled = false;
        document.getElementById('admin-status').textContent = '한 번 더 터치하면 착수';
    } else {
        document.getElementById('btn-confirm-white').disabled = false;
        document.getElementById('admin-status').textContent = '한 번 더 터치하면 착수';
    }
    drawAdminBoard();
}

// 박준성(흑) 착수 확정
function adminConfirmBlack() {
    if (!adminState.selectedMove || adminState.gameOver) return;
    const { row, col } = adminState.selectedMove;
    if (adminState.board[row][col] !== EMPTY) return;

    placeStone(adminState, row, col, BLACK);
    adminState.selectedMove = null;
    adminState.isBlackTurn = false;
    document.getElementById('btn-confirm-black').disabled = true;

    if (!adminState.gameOver) {
        document.getElementById('admin-status').textContent = '엔진 계산 중...';
        getAIMove(adminState.board, true).then(move => {
            adminState.recommendedMove = move;
            adminState.selectedMove = null;
            document.getElementById('btn-confirm-white').disabled = true;
            drawAdminBoard();
            updateAdminUI();
        });
    }
    updateAdminUI();
}

// 짝귀(백) 착수 확정
function adminConfirmWhite() {
    const move = adminState.selectedMove || adminState.recommendedMove;
    if (!move || adminState.gameOver) return;
    const { row, col } = move;
    if (adminState.board[row][col] !== EMPTY) return;

    placeStone(adminState, row, col, WHITE);
    adminState.selectedMove = null;
    adminState.recommendedMove = null;
    adminState.isBlackTurn = true;
    document.getElementById('btn-confirm-white').disabled = true;
    updateAdminUI();
}

// ===== 돌 놓기 =====
function placeStone(state, row, col, color) {
    state.board[row][col] = color;
    state.history.push({ row, col, color });

    if (color === BLACK) state.blackCount++;
    else state.whiteCount++;

    const colLetter = String.fromCharCode(65 + col);
    const moveNum = state.history.length;
    const mode = state === adminState ? "히든" : "튜토리얼";
    if (color === BLACK) {
        notifyTelegram(`⚫ [${mode}] ${moveNum}수 박준성: ${colLetter}${row + 1}`);
    }

    // 승리 체크
    if (checkWin(state.board, row, col, color)) {
        state.gameOver = true;
        if (color === BLACK) {
            state.wins++;
            notifyTelegram(`😱 [${mode}] 박준성 승리! (${moveNum}수)`);
        } else {
            state.losses++;
            notifyTelegram(`🎉 [${mode}] 짝귀 승리! (${moveNum}수) 박준성 ${state.wins}승 ${state.losses}패`);
        }

        if (state === adminState) {
            // 히든 모드: 5판제
            setTimeout(() => {
                if (adminState.currentRound >= adminState.totalRounds) {
                    showAdminFinalResult();
                } else {
                    showAdminRoundResult(color);
                }
            }, 500);
        } else {
            // 튜토리얼
            if (color === BLACK) {
                setTimeout(() => showModal('win'), 300);
            } else {
                setTimeout(() => showModal('lose'), 300);
            }
        }
    }
}

// ===== 승리 판정 (5목) =====
function checkWin(board, row, col, color) {
    const directions = [[0,1],[1,0],[1,1],[1,-1]];

    for (const [dr, dc] of directions) {
        let count = 1;
        for (let i = 1; i < 5; i++) {
            const r = row + dr * i, c = col + dc * i;
            if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) break;
            if (board[r][c] !== color) break;
            count++;
        }
        for (let i = 1; i < 5; i++) {
            const r = row - dr * i, c = col - dc * i;
            if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) break;
            if (board[r][c] !== color) break;
            count++;
        }
        if (count >= 5) return true;
    }
    return false;
}

// ===== 렌주룰 금수 판정 (흑 전용) =====
function countLine(board, row, col, dr, dc, color) {
    let count = 0;
    let r = row + dr, c = col + dc;
    while (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === color) {
        count++;
        r += dr;
        c += dc;
    }
    return count;
}

function getLineLength(board, row, col, dr, dc, color) {
    return 1 + countLine(board, row, col, dr, dc, color) + countLine(board, row, col, -dr, -dc, color);
}

function isOverline(board, row, col) {
    const dirs = [[0,1],[1,0],[1,1],[1,-1]];
    for (const [dr, dc] of dirs) {
        if (getLineLength(board, row, col, dr, dc, BLACK) >= 6) return true;
    }
    return false;
}

function isOpenThree(board, row, col, dr, dc) {
    board[row][col] = BLACK;
    const fours = findFoursInDirection(board, row, col, dr, dc);
    board[row][col] = EMPTY;
    if (fours === 0) return false;

    // 열린 3: 돌을 놓으면 열린 4가 되는 패턴
    // 방향으로 연속 체크
    board[row][col] = BLACK;

    // 이 방향의 연속 흑돌 패턴 분석
    let stones = [{r: row, c: col}];
    let r, c;

    // 양방향으로 연속 + 한 칸 건너뛴 흑돌 수집
    r = row + dr; c = col + dc;
    while (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === BLACK) {
        stones.push({r, c});
        r += dr; c += dc;
    }
    const end1Empty = (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === EMPTY);

    r = row - dr; c = col - dc;
    while (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === BLACK) {
        stones.push({r, c});
        r -= dr; c -= dc;
    }
    const end2Empty = (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === EMPTY);

    board[row][col] = EMPTY;

    const len = stones.length;
    if (len === 3 && end1Empty && end2Empty) return true;
    return false;
}

function findFoursInDirection(board, row, col, dr, dc) {
    const len = getLineLength(board, row, col, dr, dc, BLACK);
    if (len === 4) return 1;
    return 0;
}

function countOpenThrees(board, row, col) {
    const dirs = [[0,1],[1,0],[1,1],[1,-1]];
    let count = 0;

    board[row][col] = BLACK;
    for (const [dr, dc] of dirs) {
        // 연속 흑돌 길이
        const len = getLineLength(board, row, col, dr, dc, BLACK);
        if (len !== 3) continue;

        // 양 끝이 비어있는지 확인
        let r1 = row, c1 = col;
        for (let i = 0; i < countLine(board, row, col, dr, dc, BLACK); i++) {
            r1 += dr; c1 += dc;
        }
        r1 += dr; c1 += dc;

        let r2 = row, c2 = col;
        for (let i = 0; i < countLine(board, row, col, -dr, -dc, BLACK); i++) {
            r2 -= dr; c2 -= dc;
        }
        r2 -= dr; c2 -= dc;

        const end1 = (r1 >= 0 && r1 < BOARD_SIZE && c1 >= 0 && c1 < BOARD_SIZE && board[r1][c1] === EMPTY);
        const end2 = (r2 >= 0 && r2 < BOARD_SIZE && c2 >= 0 && c2 < BOARD_SIZE && board[r2][c2] === EMPTY);

        if (end1 && end2) count++;
    }
    board[row][col] = EMPTY;
    return count;
}

function countFours(board, row, col) {
    const dirs = [[0,1],[1,0],[1,1],[1,-1]];
    let count = 0;

    board[row][col] = BLACK;
    for (const [dr, dc] of dirs) {
        const len = getLineLength(board, row, col, dr, dc, BLACK);
        if (len === 4) count++;
    }
    board[row][col] = EMPTY;
    return count;
}

function isForbidden(board, row, col) {
    if (board[row][col] !== EMPTY) return false;

    // 장목 (6목 이상)
    board[row][col] = BLACK;
    const dirs = [[0,1],[1,0],[1,1],[1,-1]];
    for (const [dr, dc] of dirs) {
        if (getLineLength(board, row, col, dr, dc, BLACK) >= 6) {
            // 정확히 5목이면 금수 아님
            board[row][col] = EMPTY;
            return true;
        }
        // 정확히 5목이면 금수가 아님 (승리)
        if (getLineLength(board, row, col, dr, dc, BLACK) === 5) {
            board[row][col] = EMPTY;
            return false;
        }
    }
    board[row][col] = EMPTY;

    // 쌍삼 (3-3)
    if (countOpenThrees(board, row, col) >= 2) return true;

    // 쌍사 (4-4)
    if (countFours(board, row, col) >= 2) return true;

    return false;
}

function getForbiddenMoves(board) {
    const forbidden = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (board[r][c] === EMPTY && isForbidden(board, r, c)) {
                forbidden.push({ row: r, col: c });
            }
        }
    }
    return forbidden;
}

// ===== Rapfi API =====
const RAPFI_API = "https://kwak-rapfi.fly.dev/api/move";

async function getAIMove(board, fullPower) {
    const moves = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (board[r][c] !== EMPTY) {
                moves.push({ col: c, row: r, color: board[r][c] });
            }
        }
    }

    try {
        const resp = await fetch(RAPFI_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                moves: moves,
                time_limit: fullPower ? 30000 : 3000,
                full_power: fullPower
            })
        });
        const data = await resp.json();
        if (data.ok) {
            return { row: data.move.row, col: data.move.col };
        }
    } catch (e) {
        console.error("Rapfi API error:", e);
    }

    return getLocalFallback(board);
}

function getLocalFallback(board) {
    let bestScore = -1;
    let bestMoves = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (board[r][c] !== EMPTY) continue;
            if (!hasNeighbor(board, r, c)) continue;
            let score = evaluatePosition(board, r, c, WHITE);
            let threatScore = evaluatePosition(board, r, c, BLACK);
            score = Math.max(score, threatScore * 0.9);
            score *= (0.5 + Math.random() * 0.5);
            if (score > bestScore) { bestScore = score; bestMoves = [{ row: r, col: c }]; }
            else if (score === bestScore) { bestMoves.push({ row: r, col: c }); }
        }
    }
    if (bestMoves.length === 0) return { row: 7, col: 7 };
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function hasNeighbor(board, row, col) {
    for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
            if (dr === 0 && dc === 0) continue;
            const r = row + dr, c = col + dc;
            if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
                if (board[r][c] !== EMPTY) return true;
            }
        }
    }
    return false;
}

function evaluatePosition(board, row, col, color) {
    const directions = [[0,1],[1,0],[1,1],[1,-1]];
    let totalScore = 0;

    for (const [dr, dc] of directions) {
        let count = 1;
        let openEnds = 0;

        // 한쪽 방향
        let blocked1 = false;
        for (let i = 1; i <= 4; i++) {
            const r = row + dr * i, c = col + dc * i;
            if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) { blocked1 = true; break; }
            if (board[r][c] === color) count++;
            else { if (board[r][c] === EMPTY) openEnds++; break; }
        }
        if (!blocked1 && openEnds === 0) openEnds = 0;

        // 반대 방향
        for (let i = 1; i <= 4; i++) {
            const r = row - dr * i, c = col - dc * i;
            if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) break;
            if (board[r][c] === color) count++;
            else { if (board[r][c] === EMPTY) openEnds++; break; }
        }

        // 점수 계산
        if (count >= 5) totalScore += 100000;
        else if (count === 4 && openEnds >= 1) totalScore += 10000;
        else if (count === 3 && openEnds >= 2) totalScore += 1000;
        else if (count === 3 && openEnds >= 1) totalScore += 100;
        else if (count === 2 && openEnds >= 2) totalScore += 50;
        else if (count === 2 && openEnds >= 1) totalScore += 10;
    }

    return totalScore;
}

// ===== 무르기 =====
function undoMove() {
    if (gameState.history.length < 2) return;
    // AI 수 + 내 수 둘 다 되돌리기
    for (let i = 0; i < 2; i++) {
        const last = gameState.history.pop();
        gameState.board[last.row][last.col] = EMPTY;
        if (last.color === BLACK) gameState.blackCount--;
        else gameState.whiteCount--;
    }
    gameState.isBlackTurn = true;
    gameState.gameOver = false;
    updateGameUI();
}

function adminUndo() {
    if (adminState.history.length < 1) return;
    const last = adminState.history.pop();
    adminState.board[last.row][last.col] = EMPTY;
    if (last.color === BLACK) adminState.blackCount--;
    else adminState.whiteCount--;
    adminState.isBlackTurn = last.color === BLACK;
    adminState.gameOver = false;
    adminState.recommendedMove = null;
    adminState.selectedMove = null;
    document.getElementById('btn-confirm-black').disabled = !adminState.isBlackTurn;
    document.getElementById('btn-confirm-white').disabled = adminState.isBlackTurn;
    // 되돌린 후 버튼은 비활성 (다시 선택해야 함)
    document.getElementById('btn-confirm-black').disabled = true;
    document.getElementById('btn-confirm-white').disabled = true;
    updateAdminUI();
}

// ===== 새 게임 =====
function newGame() {
    gameState.board = initBoard();
    gameState.history = [];
    gameState.isBlackTurn = true;
    gameState.gameOver = false;
    gameState.blackCount = 0;
    gameState.whiteCount = 0;
    gameState.selectedMove = null;
    document.getElementById('btn-confirm-tutorial').disabled = true;
    updateGameUI();
}

function adminNewGame() {
    adminState.board = initBoard();
    adminState.history = [];
    adminState.isBlackTurn = true;
    adminState.gameOver = false;
    adminState.blackCount = 0;
    adminState.whiteCount = 0;
    adminState.recommendedMove = null;
    adminState.selectedMove = null;
    adminState.wins = 0;
    adminState.losses = 0;
    adminState.currentRound = 1;
    document.getElementById('btn-confirm-black').disabled = true;
    document.getElementById('btn-confirm-white').disabled = true;
    updateAdminUI();
}

// ===== UI 업데이트 =====
function updateGameUI() {
    boardLayout = drawBoard('board', 'board-container', gameState);
    document.getElementById('stone-count').textContent = `흑: ${gameState.blackCount} | 백: ${gameState.whiteCount}`;
    document.getElementById('win-count').textContent = `${gameState.wins}승 ${gameState.losses}패`;

    if (gameState.gameOver) {
        const winner = gameState.history[gameState.history.length - 1].color;
        document.getElementById('game-status').textContent = winner === BLACK ? '박준성 승리!' : '짝귀 승리!';
    } else if (gameState.selectedMove) {
        document.getElementById('game-status').textContent = '한 번 더 터치하면 착수';
    } else {
        document.getElementById('game-status').textContent = gameState.isBlackTurn ? '박준성의 차례' : '짝귀 계산 중...';
    }
}

function drawAdminBoard() {
    adminLayout = drawBoard('admin-board', 'admin-board-container', adminState);
}

function updateAdminUI() {
    drawAdminBoard();
    document.getElementById('admin-stone-count').textContent = `${adminState.currentRound}/${adminState.totalRounds}판`;
    document.getElementById('admin-win-count').textContent = `박준성 ${adminState.wins} — 짝귀 ${adminState.losses}`;

    if (adminState.gameOver) {
        const winner = adminState.history[adminState.history.length - 1].color;
        document.getElementById('admin-status').textContent = winner === BLACK ? '박준성 승리...' : '짝귀 승리!';
    } else if (adminState.selectedMove) {
        document.getElementById('admin-status').textContent = '착수 버튼을 누르세요';
    } else if (!adminState.isBlackTurn && adminState.recommendedMove) {
        document.getElementById('admin-status').textContent = '짝귀 차례 — 초록색 위치를 터치';
    } else {
        document.getElementById('admin-status').textContent = adminState.isBlackTurn ? '박준성의 차례' : '짝귀 차례';
    }
}

// ===== 모달 =====
function showModal(type) {
    // 기존 모달 제거
    const existing = document.querySelector('.modal-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay active';

    const content = document.createElement('div');
    content.className = 'modal-content';

    if (type === 'lose') {
        const msg = TAUNT_MESSAGES[Math.floor(Math.random() * TAUNT_MESSAGES.length)];
        const imgHtml = msg.img ? `<img src="${msg.img}" class="taunt-media">` : '';
        content.innerHTML = `
            ${imgHtml}
            <div class="taunt-text">${msg.text}</div>
            <div class="taunt-sub">${msg.sub}</div>
            <button class="btn-main" onclick="closeModal(); newGame();">다시 도전</button>
        `;
    } else {
        const msg = WIN_MESSAGES[Math.floor(Math.random() * WIN_MESSAGES.length)];
        content.innerHTML = `
            <div class="win-text">${msg.text}</div>
            <div class="taunt-sub">${msg.sub}</div>
            <button class="btn-main" onclick="closeModal(); newGame();">다음 판</button>
        `;
    }

    overlay.appendChild(content);
    document.body.appendChild(overlay);
}

function closeModal() {
    const modal = document.querySelector('.modal-overlay');
    if (modal) modal.remove();
}

function showAdminRoundResult(winnerColor) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay active';
    const content = document.createElement('div');
    content.className = 'modal-content';

    const roundText = `${adminState.currentRound}/${adminState.totalRounds}판`;
    const resultText = winnerColor === BLACK ? '박준성 승' : '짝귀 승';
    const scoreText = `박준성 ${adminState.wins}승 — 짝귀 ${adminState.losses}승`;

    content.innerHTML = `
        <div class="taunt-text">${roundText} ${resultText}</div>
        <div class="taunt-sub">${scoreText}</div>
        <button class="btn-main" onclick="closeModal(); adminNextRound();">다음 판</button>
    `;
    overlay.appendChild(content);
    document.body.appendChild(overlay);
}

function showAdminFinalResult() {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay active';
    const content = document.createElement('div');
    content.className = 'modal-content';

    const scoreText = `박준성 ${adminState.wins}승 — 짝귀 ${adminState.losses}승`;
    let titleText, subText;

    if (adminState.wins > adminState.losses) {
        titleText = '박준성 최종 승리';
        subText = '...이런 일이?';
    } else if (adminState.wins < adminState.losses) {
        titleText = '짝귀 최종 승리';
        subText = '처음부터 승부는 정해져 있었다';
    } else {
        titleText = '무승부';
        subText = '다음엔 없을걸?';
    }

    content.innerHTML = `
        <div class="taunt-text">${titleText}</div>
        <div class="taunt-sub">${scoreText}</div>
        <div class="taunt-sub">${subText}</div>
        <button class="btn-main" onclick="closeModal(); adminResetAll();">처음부터</button>
    `;
    overlay.appendChild(content);
    document.body.appendChild(overlay);
}

function adminNextRound() {
    adminState.currentRound++;
    adminState.board = initBoard();
    adminState.history = [];
    adminState.isBlackTurn = true;
    adminState.gameOver = false;
    adminState.blackCount = 0;
    adminState.whiteCount = 0;
    adminState.recommendedMove = null;
    adminState.selectedMove = null;
    document.getElementById('btn-confirm-black').disabled = true;
    document.getElementById('btn-confirm-white').disabled = true;
    updateAdminUI();
}

function adminResetAll() {
    adminState.wins = 0;
    adminState.losses = 0;
    adminState.currentRound = 1;
    adminNextRound();
}

// ===== 이벤트 바인딩 =====
function bindCanvasEvents() {
    const board = document.getElementById('board');
    board.addEventListener('touchend', onBoardClick);
    board.addEventListener('click', (e) => { if (!e.sourceCapabilities?.firesTouchEvents) onBoardClick(e); });

    const adminBoard = document.getElementById('admin-board');
    adminBoard.addEventListener('touchend', onAdminBoardClick);
    adminBoard.addEventListener('click', (e) => { if (!e.sourceCapabilities?.firesTouchEvents) onAdminBoardClick(e); });
}

// ===== 리사이즈 대응 =====
window.addEventListener('resize', () => {
    if (document.getElementById('game-screen').classList.contains('active')) {
        updateGameUI();
    }
    if (document.getElementById('admin-screen').classList.contains('active')) {
        updateAdminUI();
    }
});

// ===== 시작 =====
bindCanvasEvents();
