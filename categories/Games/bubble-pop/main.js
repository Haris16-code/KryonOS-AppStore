/**
 * KryonOS Bubble Pop (Match-2+ Tap & Cascade Refill)
 * Responsive | Sliced Double-Buffer | Touch + Trackball + Keyboard | ES5.1
 */

var G = (typeof System !== "undefined" && typeof System.fillScreen === "function")
  ? System
  : (typeof Graphics !== "undefined" ? Graphics : System);

var FM = (typeof FastMath !== "undefined") ? FastMath : Math;

// ============================================================
// 1. Standard RGB565 Color Constants
// ============================================================
var BLACK       = 0x0000;
var NAVY        = 0x000F;
var DARKGREEN   = 0x03E0;
var DARKGREY    = 0x7BEF;
var BLUE        = 0x001F;
var GREEN       = 0x07E0;
var CYAN        = 0x07FF;
var RED         = 0xF800;
var PURPLE      = 0x780F;
var YELLOW      = 0xFFE0;
var WHITE       = 0xFFFF;
var LIGHTGREY   = 0xC618;

var COLOR_BG     = BLACK;
var COLOR_BORDER = DARKGREY;
var COLOR_PANEL  = 0x10A2;
var COLOR_MODAL  = 0x18C3;
var COLOR_SUBTXT = 0xBDD7;

var BUBBLE_COLORS = [
    RED,    // 0: Red
    GREEN,  // 1: Green
    BLUE,   // 2: Blue
    YELLOW, // 3: Yellow
    PURPLE  // 4: Purple
];

// ============================================================
// 2. Responsive Layout & Sliced Sprite Buffer (Rule 1 & 4)
// ============================================================
var SCREEN_W = 240;
var SCREEN_H = 320;
var SLICE_H  = 30;

(function detectScreen() {
    if (typeof System !== "undefined" && typeof System.screenWidth === "function" && typeof System.screenHeight === "function") {
        var sw = System.screenWidth();
        var sh = System.screenHeight();
        if (sw >= 64 && sh >= 64) {
            SCREEN_W = sw | 0;
            SCREEN_H = sh | 0;
            return;
        }
    }
    if (typeof Display !== "undefined" && typeof Display.getWidth === "function" && typeof Display.getHeight === "function") {
        SCREEN_W = Display.getWidth() | 0;
        SCREEN_H = Display.getHeight() | 0;
    }
})();

var HEADER_H = 36;
var COLS = 8;
var ROWS = 9;
var CELL_SIZE = 26;
var BUBBLE_RADIUS = 11;
var START_X = 16;
var START_Y = 42;
var EXIT_BTN = { x: 212, y: 4, w: 22, h: 18 };

function setupResponsiveLayout() {
    var compact = (SCREEN_H < 170);
    HEADER_H = compact ? 22 : (SCREEN_W > SCREEN_H ? 32 : 36);
    var availW = SCREEN_W - 12;
    var availH = SCREEN_H - HEADER_H - 8;
    CELL_SIZE = Math.max(12, Math.min(28, Math.floor(Math.min(availW / COLS, availH / ROWS))));
    BUBBLE_RADIUS = Math.max(4, Math.floor(CELL_SIZE * 0.42));
    START_X = (SCREEN_W - (COLS * CELL_SIZE)) >> 1;
    START_Y = HEADER_H + (((SCREEN_H - HEADER_H) - (ROWS * CELL_SIZE)) >> 1);
    EXIT_BTN = { x: SCREEN_W - (compact ? 22 : 26), y: compact ? 3 : 4, w: compact ? 18 : 22, h: compact ? 16 : 18 };
}

var useBuffer = false;
var curSliceY = 0;
var curSliceH = 30;

function initBuffer() {
    var bufH = Math.min(SLICE_H, SCREEN_H);
    if (typeof G.createSprite === "function" && typeof G.bindSprite === "function" && typeof G.pushSprite === "function") {
        try {
            if (G.createSprite(SCREEN_W, bufH)) {
                useBuffer = true;
                return;
            }
        } catch (e) {}
    }
    useBuffer = false;
}

function releaseBuffer() {
    if (useBuffer) {
        try { G.bindSprite(false); } catch (e) {}
        if (typeof G.deleteSprite === "function") {
            try { G.deleteSprite(); } catch (e) {}
        }
        useBuffer = false;
    }
}

function nowMs() {
    if (typeof System !== "undefined" && typeof System.millis === "function") {
        return System.millis();
    }
    return Date.now();
}

function gFillRect(x, y, w, h, c) {
    if (w <= 0 || h <= 0) return;
    var iy = y | 0, ih = h | 0;
    if (iy + ih <= curSliceY || iy >= curSliceY + curSliceH) return;
    G.fillRect(x | 0, iy - curSliceY, w | 0, ih, c);
}

function gDrawFastHLine(x, y, w, c) {
    var iy = (y | 0) - curSliceY;
    if (w <= 0 || iy < 0 || iy >= curSliceH) return;
    if (typeof G.drawFastHLine === "function") G.drawFastHLine(x | 0, iy, w | 0, c);
    else G.fillRect(x | 0, iy, w | 0, 1, c);
}

function gFillRoundRect(x, y, w, h, r, c) {
    if (w <= 0 || h <= 0) return;
    var iy = y | 0, ih = h | 0;
    if (iy + ih <= curSliceY || iy >= curSliceY + curSliceH) return;
    if (typeof G.fillRoundRect === "function") G.fillRoundRect(x | 0, iy - curSliceY, w | 0, ih, r | 0, c);
    else G.fillRect(x | 0, iy - curSliceY, w | 0, ih, c);
}

function gDrawRoundRect(x, y, w, h, r, c) {
    if (w <= 0 || h <= 0) return;
    var iy = y | 0, ih = h | 0;
    if (iy + ih <= curSliceY || iy >= curSliceY + curSliceH) return;
    if (typeof G.drawRoundRect === "function") G.drawRoundRect(x | 0, iy - curSliceY, w | 0, ih, r | 0, c);
    else if (typeof G.drawRect === "function") G.drawRect(x | 0, iy - curSliceY, w | 0, ih, c);
}

function gDrawRect(x, y, w, h, c) {
    if (w <= 0 || h <= 0) return;
    var iy = y | 0, ih = h | 0;
    if (iy + ih <= curSliceY || iy >= curSliceY + curSliceH) return;
    if (typeof G.drawRect === "function") G.drawRect(x | 0, iy - curSliceY, w | 0, ih, c);
}

function gFillCircle(x, y, r, c) {
    r = r | 0;
    if (r <= 0) return;
    var iy = y | 0;
    if (iy + r < curSliceY || iy - r >= curSliceY + curSliceH) return;
    G.fillCircle(x | 0, iy - curSliceY, r, c);
}

function gDrawCircle(x, y, r, c) {
    r = r | 0;
    if (r <= 0) return;
    var iy = y | 0;
    if (iy + r < curSliceY || iy - r >= curSliceY + curSliceH) return;
    G.drawCircle(x | 0, iy - curSliceY, r, c);
}

function gDrawText(txt, x, y, fg, bg, font) {
    var f = font || 1;
    var ch = (f === 4) ? 26 : ((f === 2) ? 18 : 12);
    var iy = y | 0;
    if (iy + ch < curSliceY || iy >= curSliceY + curSliceH) return;
    if (typeof G.setTextColor === "function") {
        if (typeof bg === "number" && bg >= 0) G.setTextColor(fg, bg);
        else G.setTextColor(fg);
    }
    G.drawString(String(txt), x | 0, iy - curSliceY, f);
}

function drawTextCentered(txt, cx, cy, fg, bg, font) {
    var s = String(txt);
    var f = font || 1;
    var cw = (f === 4) ? 15 : ((f === 2) ? 8 : 6);
    gDrawText(s, cx - ((s.length * cw) >> 1), cy, fg, bg, f);
}

// ============================================================
// 3. Persistent High Score & Sound Helper
// ============================================================
var BEST_FILE = "bubble_best.txt";
var highScore = 0;

function loadHighScore() {
    try {
        if (typeof FS !== "undefined" && FS.exists(BEST_FILE)) {
            var raw = FS.readTextFile(BEST_FILE);
            if (raw !== null) {
                var parsed = parseInt(raw, 10);
                if (!isNaN(parsed) && parsed >= 0) highScore = parsed;
            }
        }
    } catch (e) {}
}

function saveHighScore() {
    try {
        if (typeof FS !== "undefined") FS.writeTextFile(BEST_FILE, String(highScore));
    } catch (e) {}
}

function playTone(freq, dur) {
    try {
        if (typeof Speaker !== "undefined" && typeof Speaker.playTone === "function") {
            Speaker.playTone(freq, dur, 40);
            return;
        }
        if (typeof System !== "undefined" && System.pwm && typeof System.pwm.setTone === "function") {
            System.pwm.setTone(19, freq, dur);
        }
    } catch (e) {}
}

// ============================================================
// 4. Game State & Grid Mechanics
// ============================================================
var STATE_TITLE       = 0;
var STATE_PLAYING     = 1;
var STATE_GAMEOVER    = 2;
var STATE_LEVEL_CLEAR = 3;

var gameState = STATE_TITLE;
var shouldExit = false;
var level = 1;
var score = 0;
var targetScore = 600;
var movesLeft = 22;

var cursorR = 4;
var cursorC = 3;
var showCursor = false;

var grid = [];
var animOffset = [];
var poppingEffects = [];
var scoreFloats = [];

var lastTouchTime = 0;
var TOUCH_COOLDOWN = 200;
var touchReleased = true;
var _tbClickDown = false;

function randColor() {
    if (typeof FM.randomRange === "function") {
        return FM.randomRange(0, BUBBLE_COLORS.length - 1) | 0;
    }
    return Math.floor(FM.random() * BUBBLE_COLORS.length);
}

function hasAnyValidMove() {
    for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
            var col = grid[r][c];
            if (col < 0) continue;
            if (r + 1 < ROWS && grid[r + 1][c] === col) return true;
            if (c + 1 < COLS && grid[r][c + 1] === col) return true;
        }
    }
    return false;
}

function initBoard() {
    grid = [];
    animOffset = [];
    for (var r = 0; r < ROWS; r++) {
        var row = [];
        var aRow = [];
        for (var c = 0; c < COLS; c++) {
            row.push(randColor());
            aRow.push(0);
        }
        grid.push(row);
        animOffset.push(aRow);
    }
    if (!hasAnyValidMove()) {
        grid[0][0] = grid[0][1];
    }
}

function shuffleBoard() {
    for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
            grid[r][c] = randColor();
            animOffset[r][c] = -CELL_SIZE;
        }
    }
    if (!hasAnyValidMove()) grid[0][0] = grid[0][1];
    scoreFloats.push({
        x: SCREEN_W >> 1,
        y: START_Y + ((ROWS * CELL_SIZE) >> 1),
        text: "SHUFFLE!",
        color: CYAN,
        alpha: 24
    });
}

function startLevel(lvl) {
    level = lvl;
    movesLeft = 20 + Math.min(lvl * 2, 10);
    targetScore = score + (lvl * 550);
    poppingEffects = [];
    scoreFloats = [];
    initBoard();
    gameState = STATE_PLAYING;
}

function resetGame() {
    score = 0;
    level = 1;
    startLevel(1);
}

function findConnectedCluster(startR, startC, targetColor) {
    var visited = {};
    var cluster = [];
    var queue = [{ r: startR, c: startC }];
    visited[startR + "_" + startC] = true;

    var dirs = [
        { r: -1, c: 0 },
        { r: 1,  c: 0 },
        { r: 0,  c: -1 },
        { r: 0,  c: 1 }
    ];

    var head = 0;
    while (head < queue.length) {
        var curr = queue[head++];
        cluster.push(curr);

        for (var d = 0; d < 4; d++) {
            var nr = curr.r + dirs[d].r;
            var nc = curr.c + dirs[d].c;

            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
                var key = nr + "_" + nc;
                if (!visited[key] && grid[nr][nc] === targetColor) {
                    visited[key] = true;
                    queue.push({ r: nr, c: nc });
                }
            }
        }
    }
    return cluster;
}

function refillBoard() {
    for (var c = 0; c < COLS; c++) {
        var existing = [];
        for (var r = ROWS - 1; r >= 0; r--) {
            if (grid[r][c] >= 0) {
                existing.push({ color: grid[r][c], fromR: r });
            }
        }

        var emptyCount = ROWS - existing.length;

        for (var r2 = ROWS - 1; r2 >= 0; r2--) {
            var existIdx = (ROWS - 1) - r2;
            if (existIdx < existing.length) {
                grid[r2][c] = existing[existIdx].color;
                var fellRows = r2 - existing[existIdx].fromR;
                animOffset[r2][c] = (fellRows > 0) ? -(fellRows * CELL_SIZE) : 0;
            } else {
                grid[r2][c] = randColor();
                animOffset[r2][c] = -(emptyCount * CELL_SIZE);
            }
        }
    }
}

function popCluster(cluster) {
    var color = grid[cluster[0].r][cluster[0].c];

    for (var i = 0; i < cluster.length; i++) {
        var cell = cluster[i];
        var cx = START_X + cell.c * CELL_SIZE + (CELL_SIZE >> 1);
        var cy = START_Y + cell.r * CELL_SIZE + (CELL_SIZE >> 1);

        poppingEffects.push({
            x: cx,
            y: cy,
            color: BUBBLE_COLORS[color],
            r: BUBBLE_RADIUS,
            maxR: BUBBLE_RADIUS + 7,
            alpha: 7
        });

        grid[cell.r][cell.c] = -1;
    }

    var earned = cluster.length * cluster.length * 5;
    score += earned;
    if (score > highScore) {
        highScore = score;
        saveHighScore();
    }

    var midCell = cluster[cluster.length >> 1];
    var fx = START_X + midCell.c * CELL_SIZE + (CELL_SIZE >> 1);
    var fy = START_Y + midCell.r * CELL_SIZE;
    scoreFloats.push({
        x: fx,
        y: fy,
        text: "+" + earned,
        color: (cluster.length >= 5) ? YELLOW : WHITE,
        alpha: 20
    });

    playTone(650 + Math.min(cluster.length * 60, 600), 40);

    refillBoard();
    movesLeft--;

    if (score >= targetScore) {
        gameState = STATE_LEVEL_CLEAR;
        playTone(1400, 150);
    } else if (movesLeft <= 0) {
        gameState = STATE_GAMEOVER;
        playTone(300, 250);
    } else if (!hasAnyValidMove()) {
        shuffleBoard();
    }
}

function tryPopAt(r, c) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS || grid[r][c] < 0) return;
    var targetColor = grid[r][c];
    var cluster = findConnectedCluster(r, c, targetColor);
    if (cluster.length >= 2) {
        popCluster(cluster);
    } else {
        playTone(200, 20);
    }
}

function updateAnimations() {
    var step = Math.max(2, Math.round(CELL_SIZE * 0.25));
    for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
            if (animOffset[r][c] < 0) {
                animOffset[r][c] += step;
                if (animOffset[r][c] > 0) animOffset[r][c] = 0;
            }
        }
    }

    for (var p = poppingEffects.length - 1; p >= 0; p--) {
        var pop = poppingEffects[p];
        pop.r += 1.2;
        pop.alpha--;
        if (pop.alpha <= 0 || pop.r >= pop.maxR) {
            poppingEffects.splice(p, 1);
        }
    }

    for (var s = scoreFloats.length - 1; s >= 0; s--) {
        scoreFloats[s].y -= 1;
        scoreFloats[s].alpha--;
        if (scoreFloats[s].alpha <= 0) {
            scoreFloats.splice(s, 1);
        }
    }
}

// ============================================================
// 5. Sliced Drawing Routines
// ============================================================
function drawBubble(cx, cy, color) {
    if (cy + BUBBLE_RADIUS < curSliceY || cy - BUBBLE_RADIUS >= curSliceY + curSliceH) return;
    gFillCircle(cx, cy, BUBBLE_RADIUS, color);
    gDrawCircle(cx, cy, BUBBLE_RADIUS, COLOR_BORDER);
    var hiOff = Math.max(1, Math.floor(BUBBLE_RADIUS * 0.28));
    var hiR = Math.max(1, Math.floor(BUBBLE_RADIUS * 0.2));
    gFillCircle(cx - hiOff, cy - hiOff, hiR, WHITE);
}

function renderSlice() {
    // 1. Header Panel
    if (curSliceY < HEADER_H + 2) {
        gFillRect(0, 0, SCREEN_W, HEADER_H, COLOR_PANEL);
        gDrawFastHLine(0, HEADER_H - 1, SCREEN_W, COLOR_BORDER);

        var compact = (SCREEN_H < 170);
        var f = compact ? 1 : (SCREEN_W >= 280 ? 2 : 2);
        var y1 = compact ? 3 : 4;

        gDrawText("L:" + level, 6, y1, WHITE, COLOR_PANEL, compact ? 1 : 2);
        gDrawText("S:" + score, compact ? 42 : (SCREEN_W >= 280 ? 58 : 48), y1, YELLOW, COLOR_PANEL, compact ? 1 : 2);
        gDrawText("M:" + movesLeft, compact ? 110 : (SCREEN_W >= 280 ? 150 : 134), y1, CYAN, COLOR_PANEL, compact ? 1 : 2);

        gFillRoundRect(EXIT_BTN.x, EXIT_BTN.y, EXIT_BTN.w, EXIT_BTN.h, 3, RED);
        gDrawText("X", EXIT_BTN.x + ((EXIT_BTN.w - 6) >> 1), EXIT_BTN.y + ((EXIT_BTN.h - 8) >> 1), WHITE, RED, 1);

        if (!compact) {
            var y2 = HEADER_H - 12;
            gDrawText("Target:" + targetScore, 6, y2, COLOR_SUBTXT, COLOR_PANEL, 1);
            gDrawText("Best:" + highScore, Math.floor(SCREEN_W * 0.48), y2, COLOR_SUBTXT, COLOR_PANEL, 1);
        }
    }

    var midX = SCREEN_W >> 1;

    if (gameState === STATE_TITLE) {
        var tw = Math.min(SCREEN_W - 20, 224);
        var th = Math.min(SCREEN_H - HEADER_H - 12, 136);
        var tx = (SCREEN_W - tw) >> 1;
        var ty = HEADER_H + ((SCREEN_H - HEADER_H - th) >> 1);

        gFillRoundRect(tx, ty, tw, th, 8, COLOR_MODAL);
        gDrawRoundRect(tx, ty, tw, th, 8, CYAN);

        drawTextCentered("BUBBLE POP", midX, ty + 12, YELLOW, COLOR_MODAL, (th >= 110) ? 4 : 2);
        drawTextCentered("Tap 2+ matching bubbles!", midX, ty + (th >= 110 ? 48 : 34), WHITE, COLOR_MODAL, 1);
        drawTextCentered("Best: " + highScore, midX, ty + (th >= 110 ? 64 : 48), CYAN, COLOR_MODAL, 1);

        var bw = Math.min(160, tw - 24);
        var bh = (th >= 110) ? 32 : 24;
        var by = ty + th - bh - 10;
        gFillRoundRect(midX - (bw >> 1), by, bw, bh, 6, DARKGREEN);
        drawTextCentered("START GAME", midX, by + ((bh - 14) >> 1), WHITE, DARKGREEN, (bh >= 28) ? 2 : 1);
        return;
    }

    var r, c, cx, cy;
    if (gameState === STATE_PLAYING) {
        for (r = 0; r < ROWS; r++) {
            for (c = 0; c < COLS; c++) {
                if (grid[r] && grid[r][c] >= 0) {
                    cx = START_X + c * CELL_SIZE + (CELL_SIZE >> 1);
                    cy = START_Y + r * CELL_SIZE + (CELL_SIZE >> 1) + animOffset[r][c];
                    drawBubble(cx, cy, BUBBLE_COLORS[grid[r][c]]);
                }
            }
        }

        if (showCursor) {
            gDrawRect(START_X + cursorC * CELL_SIZE + 1, START_Y + cursorR * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2, WHITE);
        }

        for (var p = 0; p < poppingEffects.length; p++) {
            var pop = poppingEffects[p];
            gDrawCircle(pop.x, pop.y, Math.floor(pop.r), pop.color);
            gDrawCircle(pop.x, pop.y, Math.floor(pop.r - 2), WHITE);
        }

        for (var s = 0; s < scoreFloats.length; s++) {
            gDrawText(scoreFloats[s].text, scoreFloats[s].x - 12, scoreFloats[s].y, scoreFloats[s].color, COLOR_BG, 2);
        }
        return;
    }

    // STATE_LEVEL_CLEAR or STATE_GAMEOVER
    for (r = 0; r < ROWS; r++) {
        for (c = 0; c < COLS; c++) {
            if (grid[r] && grid[r][c] >= 0) {
                cx = START_X + c * CELL_SIZE + (CELL_SIZE >> 1);
                cy = START_Y + r * CELL_SIZE + (CELL_SIZE >> 1);
                drawBubble(cx, cy, DARKGREY);
            }
        }
    }

    var mw = Math.min(SCREEN_W - 24, 212);
    var mh = Math.min(SCREEN_H - HEADER_H - 12, 126);
    var mx = (SCREEN_W - mw) >> 1;
    var my = HEADER_H + ((SCREEN_H - HEADER_H - mh) >> 1);
    var isWin = (gameState === STATE_LEVEL_CLEAR);

    gFillRoundRect(mx, my, mw, mh, 8, COLOR_MODAL);
    gDrawRoundRect(mx, my, mw, mh, 8, isWin ? GREEN : RED);

    drawTextCentered(isWin ? "LEVEL CLEARED!" : "GAME OVER", midX, my + 12, isWin ? GREEN : RED, COLOR_MODAL, (mw >= 200 && mh >= 110) ? 2 : 2);
    drawTextCentered("Score: " + score + "  Best: " + highScore, midX, my + (mh >= 110 ? 44 : 34), WHITE, COLOR_MODAL, 1);

    var abw = Math.min(150, mw - 24);
    var abh = (mh >= 110) ? 30 : 24;
    var aby = my + mh - abh - 10;
    gFillRoundRect(midX - (abw >> 1), aby, abw, abh, 5, BLUE);
    drawTextCentered(isWin ? "NEXT LEVEL" : "PLAY AGAIN", midX, aby + ((abh - 14) >> 1), WHITE, BLUE, (abh >= 28) ? 2 : 1);
}

function render() {
    if (useBuffer) {
        for (curSliceY = 0; curSliceY < SCREEN_H; curSliceY += SLICE_H) {
            curSliceH = Math.min(SLICE_H, SCREEN_H - curSliceY);
            G.bindSprite(true);
            G.fillScreen(COLOR_BG);
            renderSlice();
            G.bindSprite(false);
            G.pushSprite(0, curSliceY);
        }
    } else {
        curSliceY = 0;
        curSliceH = SCREEN_H;
        G.fillScreen(COLOR_BG);
        renderSlice();
    }
}

// ============================================================
// 6. Touch, Trackball & Keyboard Input Handling
// ============================================================
function readKeyString() {
    var ev = null;
    if (typeof Keyboard !== "undefined") {
        if (typeof Keyboard.isAvailable === "function" && !Keyboard.isAvailable()) return "";
        if (typeof Keyboard.getEvent === "function") {
            ev = Keyboard.getEvent();
            if (!ev) return "";
            if (typeof ev === "object") {
                if (ev.char && ev.char.length === 1) {
                    var cc = ev.char.charCodeAt(0);
                    if (cc >= 32 && cc < 127) return ev.char;
                }
                if (ev.name) return String(ev.name);
                if (ev.char && ev.char.length > 0 && ev.char.charCodeAt(0) > 0) return String(ev.char);
                if (typeof ev.code === "number" && ev.code > 0) return String.fromCharCode(ev.code);
                return "";
            }
            return String(ev);
        }
        if (typeof Keyboard.getKey === "function") ev = Keyboard.getKey();
    } else if (typeof System !== "undefined" && typeof System.getKey === "function") {
        ev = System.getKey();
    }
    if (!ev) return "";
    return (typeof ev === "object") ? String(ev.name || ev.char || ev.key || "") : String(ev);
}

function handleInputs(now) {
    // 1. Touch Input
    var touch = (typeof System !== "undefined" && typeof System.getTouch === "function") ? System.getTouch() : null;
    if (!touch || !(touch.touched || touch.pressed)) {
        touchReleased = true;
    } else if (touchReleased && (now - lastTouchTime >= TOUCH_COOLDOWN)) {
        var tx = touch.x;
        var ty = touch.y;

        if (tx >= EXIT_BTN.x - 4 && tx <= EXIT_BTN.x + EXIT_BTN.w + 6 &&
            ty >= EXIT_BTN.y - 4 && ty <= EXIT_BTN.y + EXIT_BTN.h + 6) {
            shouldExit = true;
            return;
        }

        if (gameState === STATE_TITLE) {
            touchReleased = false; lastTouchTime = now;
            resetGame();
            return;
        }
        if (gameState === STATE_LEVEL_CLEAR) {
            touchReleased = false; lastTouchTime = now;
            startLevel(level + 1);
            return;
        }
        if (gameState === STATE_GAMEOVER) {
            touchReleased = false; lastTouchTime = now;
            resetGame();
            return;
        }

        if (gameState === STATE_PLAYING) {
            if (tx >= START_X && tx < START_X + (COLS * CELL_SIZE) &&
                ty >= START_Y && ty < START_Y + (ROWS * CELL_SIZE)) {
                var c = Math.floor((tx - START_X) / CELL_SIZE);
                var r = Math.floor((ty - START_Y) / CELL_SIZE);
                showCursor = false;
                tryPopAt(r, c);
                touchReleased = false;
                lastTouchTime = now;
            }
        }
    }

    // 2. Trackball Input (LilyGO T-Deck Plus)
    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d && (d.dx !== 0 || d.dy !== 0) && gameState === STATE_PLAYING) {
            showCursor = true;
            if (d.dx !== 0) cursorC = (cursorC + (d.dx > 0 ? 1 : COLS - 1)) % COLS;
            if (d.dy !== 0) cursorR = (cursorR + (d.dy > 0 ? 1 : ROWS - 1)) % ROWS;
        }
        var tbClick = (typeof Trackball.isClicked === "function") ? !!Trackball.isClicked() : false;
        if (tbClick && !_tbClickDown) {
            if (gameState === STATE_TITLE || gameState === STATE_GAMEOVER) resetGame();
            else if (gameState === STATE_LEVEL_CLEAR) startLevel(level + 1);
            else if (gameState === STATE_PLAYING) { showCursor = true; tryPopAt(cursorR, cursorC); }
        }
        _tbClickDown = tbClick;
    }

    // 3. Keyboard Input (T-Deck / Cardputer)
    var key = readKeyString();
    if (key) {
        var low = key.toLowerCase();
        if (low === "q" || low === "escape" || low === "esc" || key === "\x1b") {
            shouldExit = true;
            return;
        }
        if (gameState === STATE_TITLE || gameState === STATE_GAMEOVER) {
            if (low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " " || key === "5") {
                resetGame();
            }
            return;
        }
        if (gameState === STATE_LEVEL_CLEAR) {
            if (low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " " || key === "5") {
                startLevel(level + 1);
            }
            return;
        }

        if (gameState === STATE_PLAYING) {
            if (key === "4" || low === "a" || low === "left" || low === "arrowleft" || low === "key_left") {
                showCursor = true; cursorC = (cursorC + COLS - 1) % COLS;
            } else if (key === "6" || low === "d" || low === "right" || low === "arrowright" || low === "key_right") {
                showCursor = true; cursorC = (cursorC + 1) % COLS;
            } else if (key === "2" || low === "w" || low === "up" || low === "arrowup" || low === "key_up") {
                showCursor = true; cursorR = (cursorR + ROWS - 1) % ROWS;
            } else if (key === "8" || low === "s" || low === "down" || low === "arrowdown" || low === "key_down") {
                showCursor = true; cursorR = (cursorR + 1) % ROWS;
            } else if (key === "5" || low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " ") {
                showCursor = true; tryPopAt(cursorR, cursorC);
            } else if (low === "r") {
                resetGame();
            }
        }
    }
}

// ============================================================
// 7. Main Loop
// ============================================================
function main() {
    setupResponsiveLayout();
    loadHighScore();
    initBuffer();
    resetGame();
    gameState = STATE_TITLE;

    var frameStart, elapsed, waitMs;
    while (!shouldExit) {
        frameStart = nowMs();
        handleInputs(frameStart);
        if (shouldExit) break;

        if (gameState === STATE_PLAYING) {
            updateAnimations();
        }

        render();

        elapsed = nowMs() - frameStart;
        waitMs = (elapsed >= 0 && elapsed < 16) ? (16 - elapsed) : 2;
        System.delay(waitMs);
    }

    releaseBuffer();
    if (typeof System !== "undefined" && typeof System.exit === "function") {
        System.exit();
    }
}

main();
