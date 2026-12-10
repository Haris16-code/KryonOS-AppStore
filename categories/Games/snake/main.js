// ============================================================================
// KryonOS Snake Xenzia Retro Edition (App Development Guide Compliant)
// Author: shifat100
// Package: com.shifat100.snake
// ============================================================================

var G = (typeof System !== "undefined" && typeof System.fillScreen === "function")
  ? System
  : (typeof Graphics !== "undefined" ? Graphics : System);

var FM = (typeof FastMath !== "undefined") ? FastMath : Math;

// ----------------------------------------------------------------------------
// 1. Color Palette (Nokia Retro LCD & Modern Frame - RGB565)
// ----------------------------------------------------------------------------
function makeColor(r, g, b) {
    if (typeof G !== "undefined" && typeof G.color === "function") {
        return G.color(r, g, b);
    }
    return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3);
}

var C_BLACK         = 0x0000;
var C_WHITE         = 0xFFFF;
var C_PANEL_BG      = makeColor(20, 24, 34);
var C_BORDER        = makeColor(45, 55, 75);
var C_GOLD          = makeColor(255, 210, 30);
var C_CYAN          = makeColor(0, 220, 255);
var C_RED           = makeColor(240, 50, 60);

// Nokia 3310/1100 Retro LCD tones
var C_LCD_BG        = makeColor(154, 178, 122);
var C_LCD_DARK      = makeColor(24, 36, 18);
var C_LCD_SHADOW    = makeColor(138, 160, 108);
var C_LCD_EYE       = makeColor(170, 195, 135);
var C_LCD_BONUS     = makeColor(45, 62, 32);

// Touch D-Pad styling
var C_BTN_REST      = makeColor(26, 32, 48);
var C_BTN_BORDER    = makeColor(52, 66, 96);
var C_BTN_ACTIVE    = makeColor(0, 180, 230);
var C_BTN_ICON      = makeColor(210, 225, 250);

// ----------------------------------------------------------------------------
// 2. Responsive Layout & Sliced Sprite Configuration
// ----------------------------------------------------------------------------
var SCREEN_W        = 240;
var SCREEN_H        = 320;
var HEADER_H        = 24;
var GRID_COLS       = 20;
var GRID_ROWS       = 20;
var CELL_SIZE       = 12;
var GAME_X          = 0;
var GAME_Y          = 24;
var GAME_W          = 240;
var GAME_H          = 240;
var SLICE_H         = 48;

var HAS_TOUCH_HUD   = true;
var BTN_CONFIG      = [];
var EXIT_BTN        = { x: 214, y: 3, w: 20, h: 18 };
var PAUSE_BTN       = { x: 188, y: 3, w: 22, h: 18 };

function detectScreenSize() {
    if (typeof System !== "undefined" && typeof System.screenWidth === "function" && typeof System.screenHeight === "function") {
        var sw = System.screenWidth();
        var sh = System.screenHeight();
        if (sw >= 64 && sh >= 64) {
            SCREEN_W = sw | 0;
            SCREEN_H = sh | 0;
            return;
        }
    }
    var objs = [];
    if (typeof Display !== "undefined") objs.push(Display);
    if (typeof Device !== "undefined") objs.push(Device);
    if (typeof System !== "undefined") objs.push(System);

    var i, o, w, h;
    for (i = 0; i < objs.length; i++) {
        o = objs[i];
        if (!o) continue;
        w = 0; h = 0;
        if (typeof o.getWidth === "function") w = o.getWidth();
        else if (typeof o.getScreenWidth === "function") w = o.getScreenWidth();
        else if (typeof o.width === "number") w = o.width;

        if (typeof o.getHeight === "function") h = o.getHeight();
        else if (typeof o.getScreenHeight === "function") h = o.getScreenHeight();
        else if (typeof o.height === "number") h = o.height;

        if (w >= 64 && h >= 64) {
            SCREEN_W = w | 0;
            SCREEN_H = h | 0;
            return;
        }
    }
}

function setupLayout() {
    detectScreenSize();
    BTN_CONFIG = [];

    if (SCREEN_H < 180) {
        // Compact landscape (e.g. Cardputer 240x135) - keyboard driven
        HAS_TOUCH_HUD = false;
        HEADER_H = 20;
        CELL_SIZE = 9;
        GRID_COLS = Math.floor((SCREEN_W - 6) / CELL_SIZE);
        GRID_ROWS = 12; // divisible by 4 -> 3 exact slices
        GAME_W = GRID_COLS * CELL_SIZE;
        GAME_H = GRID_ROWS * CELL_SIZE;
        GAME_X = (SCREEN_W - GAME_W) >> 1;
        GAME_Y = HEADER_H + ((SCREEN_H - HEADER_H - GAME_H) >> 1);
        SLICE_H = CELL_SIZE * 4;

        EXIT_BTN = { x: SCREEN_W - 22, y: 2, w: 18, h: 15 };
        PAUSE_BTN = { x: SCREEN_W - 44, y: 2, w: 18, h: 15 };
    } else if (SCREEN_W > SCREEN_H) {
        // Landscape (e.g. 320x240 T-Deck Plus / CYD)
        HAS_TOUCH_HUD = true;
        HEADER_H = 24;
        GRID_COLS = 20;
        GRID_ROWS = 20;
        CELL_SIZE = Math.max(8, Math.floor((SCREEN_H - HEADER_H - 8) / GRID_ROWS));
        GAME_W = GRID_COLS * CELL_SIZE;
        GAME_H = GRID_ROWS * CELL_SIZE;
        GAME_X = 6;
        GAME_Y = HEADER_H + ((SCREEN_H - HEADER_H - GAME_H) >> 1);
        SLICE_H = CELL_SIZE * 4;

        EXIT_BTN = { x: SCREEN_W - 26, y: 3, w: 20, h: 18 };
        PAUSE_BTN = { x: SCREEN_W - 52, y: 3, w: 22, h: 18 };

        // Right-side Cross D-Pad
        var padX = GAME_X + GAME_W + 8;
        var padW = SCREEN_W - padX - 6;
        var halfW = Math.floor((padW - 6) / 2);
        var btnH = Math.min(58, Math.floor((GAME_H - 12) / 3));
        var midBtnX = padX + ((padW - halfW) >> 1);
        var padTopY = GAME_Y + ((GAME_H - (btnH * 3 + 12)) >> 1);

        BTN_CONFIG.push({ id: "up",    x: midBtnX,          y: padTopY,                 w: halfW, h: btnH, dir: "up" });
        BTN_CONFIG.push({ id: "left",  x: padX,             y: padTopY + btnH + 6,      w: halfW, h: btnH, dir: "left" });
        BTN_CONFIG.push({ id: "right", x: padX + halfW + 6, y: padTopY + btnH + 6,      w: halfW, h: btnH, dir: "right" });
        BTN_CONFIG.push({ id: "down",  x: midBtnX,          y: padTopY + btnH * 2 + 12, w: halfW, h: btnH, dir: "down" });
    } else {
        // Portrait (e.g. 240x320)
        HAS_TOUCH_HUD = true;
        HEADER_H = 24;
        GRID_COLS = 20;
        GRID_ROWS = 20;
        var hudH = 54;
        CELL_SIZE = Math.max(8, Math.floor(Math.min(SCREEN_W, SCREEN_H - HEADER_H - hudH) / GRID_ROWS));
        GAME_W = GRID_COLS * CELL_SIZE;
        GAME_H = GRID_ROWS * CELL_SIZE;
        GAME_X = (SCREEN_W - GAME_W) >> 1;
        GAME_Y = HEADER_H;
        SLICE_H = CELL_SIZE * 4;

        EXIT_BTN = { x: SCREEN_W - 26, y: 3, w: 20, h: 18 };
        PAUSE_BTN = { x: SCREEN_W - 52, y: 3, w: 22, h: 18 };

        var by = GAME_Y + GAME_H + 5;
        var bh = Math.min(46, SCREEN_H - by - 4);
        var gap = 5;
        var bw = Math.floor((SCREEN_W - 12 - gap * 3) / 4);
        BTN_CONFIG.push({ id: "left",  x: 6,                  y: by, w: bw, h: bh, dir: "left" });
        BTN_CONFIG.push({ id: "up",    x: 6 + (bw + gap),     y: by, w: bw, h: bh, dir: "up" });
        BTN_CONFIG.push({ id: "down",  x: 6 + (bw + gap) * 2, y: by, w: bw, h: bh, dir: "down" });
        BTN_CONFIG.push({ id: "right", x: 6 + (bw + gap) * 3, y: by, w: bw, h: bh, dir: "right" });
    }
}

// ----------------------------------------------------------------------------
// 3. Game State & Memory Pools
// ----------------------------------------------------------------------------
var snake           = [];
var segPool         = [];
var dirX            = 1;
var dirY            = 0;
var dirQX           = [0, 0];
var dirQY           = [0, 0];
var dirQLen         = 0;

var food            = { x: 14, y: 10 };
var bonusFood       = null;
var foodsEatenCount = 0;

var score           = 0;
var highScore       = 0;
var lastShownScore  = -1;
var lastShownHi     = -1;
var lastBonusBarW   = -1;
var gameState       = "TITLE"; // 'TITLE', 'PLAYING', 'PAUSED', 'DYING', 'GAMEOVER'
var deathStartTime  = 0;
var gameOverShownAt = 0;

var moveTimer       = 0;
var baseStepDelay   = 145;
var currentDelay    = 145;
var lastTickTime    = 0;
var lastTouchTime   = 0;
var touchWasDown    = false;
var activeBtnId     = null;
var _tbClickDown    = false;
var shouldExit      = false;
var needsBoardDraw  = true;

var hasDoubleBuffer = false;
var curSliceY       = 0;
var curSliceH       = 48;

(function initSegPool() {
    for (var i = 0; i < 64; i++) {
        segPool.push({ x: 0, y: 0 });
    }
})();

function allocSeg(x, y) {
    var s = (segPool.length > 0) ? segPool.pop() : { x: 0, y: 0 };
    s.x = x;
    s.y = y;
    return s;
}

function nowMs() {
    if (typeof System !== "undefined" && typeof System.millis === "function") {
        return System.millis();
    }
    return Date.now();
}

function initSpriteBuffer() {
    if (typeof G.createSprite === "function" && typeof G.bindSprite === "function" && typeof G.pushSprite === "function") {
        try {
            if (G.createSprite(GAME_W, SLICE_H)) {
                hasDoubleBuffer = true;
                return;
            }
        } catch (e) {}
    }
    hasDoubleBuffer = false;
}

function releaseSpriteBuffer() {
    if (hasDoubleBuffer) {
        try { G.bindSprite(false); } catch (e) {}
        if (typeof G.deleteSprite === "function") {
            try { G.deleteSprite(); } catch (e) {}
        }
        hasDoubleBuffer = false;
    }
}

// ----------------------------------------------------------------------------
// 4. High Score Persistence
// ----------------------------------------------------------------------------
function loadHighScore() {
    try {
        if (typeof FS !== "undefined" && FS.exists("snake_highscore.json")) {
            var raw = FS.readTextFile("snake_highscore.json");
            if (raw && raw.length > 0) {
                var data = JSON.parse(raw);
                if (data && typeof data.highScore === "number") {
                    highScore = data.highScore;
                }
            }
        }
    } catch (e) {
        highScore = 0;
    }
}

function saveHighScore() {
    try {
        if (typeof FS !== "undefined") {
            FS.writeTextFile("snake_highscore.json", JSON.stringify({ highScore: highScore }));
        }
    } catch (e) {}
}

// ----------------------------------------------------------------------------
// 5. Food Spawning & Game Lifecycle
// ----------------------------------------------------------------------------
function isOccupied(x, y) {
    for (var i = 0; i < snake.length; i++) {
        if (snake[i].x === x && snake[i].y === y) return true;
    }
    if (food && food.x === x && food.y === y) return true;
    if (bonusFood && bonusFood.x === x && bonusFood.y === y) return true;
    return false;
}

function randRange(min, max) {
    if (typeof FM.randomRange === "function") {
        return FM.randomRange(min, max) | 0;
    }
    return min + Math.floor(FM.random() * (max - min + 1));
}

function spawnFood() {
    var rx = 1, ry = 1, attempts = 0;
    while (attempts < 200) {
        rx = randRange(1, GRID_COLS - 2);
        ry = randRange(1, GRID_ROWS - 2);
        if (!isOccupied(rx, ry)) break;
        attempts++;
    }
    food.x = rx;
    food.y = ry;
}

function spawnBonusBug() {
    var rx = 1, ry = 1, attempts = 0;
    while (attempts < 100) {
        rx = randRange(1, GRID_COLS - 2);
        ry = randRange(1, GRID_ROWS - 2);
        if (!isOccupied(rx, ry)) {
            bonusFood = { x: rx, y: ry, timeLeft: 8000, totalTime: 8000 };
            return;
        }
        attempts++;
    }
}

function startNewGame() {
    while (snake.length > 0) segPool.push(snake.pop());
    var sy = Math.floor(GRID_ROWS / 2);
    var sx = Math.max(4, Math.floor(GRID_COLS / 3));
    snake.push(allocSeg(sx, sy));
    snake.push(allocSeg(sx - 1, sy));
    snake.push(allocSeg(sx - 2, sy));
    snake.push(allocSeg(sx - 3, sy));

    dirX            = 1;
    dirY            = 0;
    dirQLen         = 0;
    score           = 0;
    foodsEatenCount = 0;
    bonusFood       = null;
    currentDelay    = baseStepDelay;
    moveTimer       = 0;
    deathStartTime  = 0;
    gameState       = "PLAYING";
    needsBoardDraw  = true;

    spawnFood();
    drawFullUI();
    renderFrame();
}

function triggerGameOver() {
    if (gameState === "PLAYING") {
        gameState = "DYING";
        deathStartTime = nowMs();
        needsBoardDraw = true;

        if (score > highScore) {
            highScore = score;
            saveHighScore();
        }
    }
}

function togglePause() {
    if (gameState === "PLAYING") {
        gameState = "PAUSED";
        drawPauseButton();
        needsBoardDraw = true;
        renderFrame();
    } else if (gameState === "PAUSED") {
        gameState = "PLAYING";
        lastTickTime = nowMs();
        drawFullUI();
        needsBoardDraw = true;
        renderFrame();
    }
}

// ----------------------------------------------------------------------------
// 6. 2-Slot Direction Queue & Snake Logic
// ----------------------------------------------------------------------------
function changeDirection(dx, dy) {
    if (gameState !== "PLAYING") return;
    var lx = (dirQLen > 0) ? dirQX[dirQLen - 1] : dirX;
    var ly = (dirQLen > 0) ? dirQY[dirQLen - 1] : dirY;
    if (lx + dx === 0 && ly + dy === 0) return;
    if (lx === dx && ly === dy) return;
    if (dirQLen < 2) {
        dirQX[dirQLen] = dx;
        dirQY[dirQLen] = dy;
        dirQLen++;
    }
}

function updateSnakeLogic(dt, now) {
    if (gameState === "DYING") {
        needsBoardDraw = true; // blink animation
        if (now - deathStartTime > 1200) {
            gameState = "GAMEOVER";
            gameOverShownAt = now;
        }
        return;
    }

    if (gameState !== "PLAYING") return;

    if (bonusFood) {
        bonusFood.timeLeft -= dt;
        if (bonusFood.timeLeft <= 0) {
            bonusFood = null;
            needsBoardDraw = true;
        }
    }

    moveTimer += dt;
    if (moveTimer < currentDelay) return;
    moveTimer = 0;

    if (dirQLen > 0) {
        dirX = dirQX[0];
        dirY = dirQY[0];
        dirQX[0] = dirQX[1];
        dirQY[0] = dirQY[1];
        dirQLen--;
    }

    var head = snake[0];
    var newX = head.x + dirX;
    var newY = head.y + dirY;

    if (newX < 0) newX = GRID_COLS - 1;
    else if (newX >= GRID_COLS) newX = 0;

    if (newY < 0) newY = GRID_ROWS - 1;
    else if (newY >= GRID_ROWS) newY = 0;

    var willEat = (newX === food.x && newY === food.y) || (bonusFood && newX === bonusFood.x && newY === bonusFood.y);
    var checkLimit = willEat ? snake.length : snake.length - 1;

    for (var i = 0; i < checkLimit; i++) {
        if (snake[i].x === newX && snake[i].y === newY) {
            triggerGameOver();
            return;
        }
    }

    var seg = willEat ? allocSeg(newX, newY) : snake.pop();
    seg.x = newX;
    seg.y = newY;
    snake.unshift(seg);

    if (newX === food.x && newY === food.y) {
        score += 10;
        foodsEatenCount++;
        if (currentDelay > 65) currentDelay -= 2;
        spawnFood();
        if (foodsEatenCount % 5 === 0 && !bonusFood) spawnBonusBug();
    } else if (bonusFood && newX === bonusFood.x && newY === bonusFood.y) {
        var bonusPoints = Math.max(20, Math.floor((bonusFood.timeLeft / bonusFood.totalTime) * 100));
        score += bonusPoints;
        bonusFood = null;
    }

    if (score > highScore) {
        highScore = score;
        saveHighScore();
    }
    needsBoardDraw = true;
}

// ----------------------------------------------------------------------------
// 7. Rendering Helpers & Slice-Aware Nokia LCD Board
// ----------------------------------------------------------------------------
function drawTextCentered(text, cx, cy, font) {
    var str = String(text);
    var charW = 7;
    if (font === 1) charW = 6;
    else if (font === 2) charW = 7.5;
    else if (font === 4) charW = 15;
    var w = Math.floor(str.length * charW);
    var x = Math.floor(cx - (w / 2));
    G.drawString(str, x, cy, font);
}

function drawTriScreen(x0, y0, x1, y1, x2, y2, c) {
    if (typeof G.fillTriangle === "function") {
        G.fillTriangle(x0 | 0, y0 | 0, x1 | 0, y1 | 0, x2 | 0, y2 | 0, c);
        return;
    }
    var qx = [x0, x1, x2, x2];
    var qy = [y0, y1, y2, y2];
    var minY = Math.min(y0, Math.min(y1, y2));
    var maxY = Math.max(y0, Math.max(y1, y2));
    var yStart = Math.max(0, Math.floor(minY));
    var yEnd = Math.min(SCREEN_H - 1, Math.ceil(maxY));
    var y, i, j, lx, rx, ix, yA, yB;
    for (y = yStart; y <= yEnd; y++) {
        lx = 99999; rx = -99999;
        for (i = 0; i < 4; i++) {
            j = (i + 1) & 3;
            yA = qy[i]; yB = qy[j];
            if ((yA <= y && yB > y) || (yB <= y && yA > y)) {
                ix = qx[i] + ((y - yA) * (qx[j] - qx[i])) / (yB - yA);
                if (ix < lx) lx = ix;
                if (ix > rx) rx = ix;
            }
        }
        if (lx <= rx) {
            var ilx = Math.round(lx), irx = Math.round(rx);
            if (typeof G.drawFastHLine === "function") G.drawFastHLine(ilx, y, irx - ilx + 1, c);
            else G.fillRect(ilx, y, irx - ilx + 1, 1, c);
        }
    }
}

function drawVectorArrow(cx, cy, dir, color) {
    if (dir === "up") {
        drawTriScreen(cx, cy - 8, cx - 8, cy + 1, cx + 8, cy + 1, color);
        G.fillRect(cx - 3, cy + 1, 7, 8, color);
    } else if (dir === "down") {
        drawTriScreen(cx, cy + 8, cx - 8, cy - 1, cx + 8, cy - 1, color);
        G.fillRect(cx - 3, cy - 8, 7, 8, color);
    } else if (dir === "left") {
        drawTriScreen(cx - 8, cy, cx + 1, cy - 8, cx + 1, cy + 8, color);
        G.fillRect(cx + 1, cy - 3, 8, 7, color);
    } else if (dir === "right") {
        drawTriScreen(cx + 8, cy, cx - 1, cy - 8, cx - 1, cy + 8, color);
        G.fillRect(cx - 8, cy - 3, 8, 7, color);
    }
}

function bFillRect(x, y, w, h, c) {
    if (w <= 0 || h <= 0) return;
    if (y + h <= curSliceY || y >= curSliceY + curSliceH) return;
    var bx = hasDoubleBuffer ? x : (GAME_X + x);
    var by = hasDoubleBuffer ? (y - curSliceY) : (GAME_Y + y);
    G.fillRect(bx | 0, by | 0, w | 0, h | 0, c);
}

function bFillRoundRect(x, y, w, h, r, c) {
    if (w <= 0 || h <= 0) return;
    if (y + h <= curSliceY || y >= curSliceY + curSliceH) return;
    var bx = hasDoubleBuffer ? x : (GAME_X + x);
    var by = hasDoubleBuffer ? (y - curSliceY) : (GAME_Y + y);
    if (typeof G.fillRoundRect === "function") G.fillRoundRect(bx | 0, by | 0, w | 0, h | 0, r | 0, c);
    else G.fillRect(bx | 0, by | 0, w | 0, h | 0, c);
}

function renderBoardSlice(now) {
    bFillRect(0, 0, GAME_W, GAME_H, C_LCD_BG);

    // Dotted retro outer border
    var b;
    for (b = 0; b < GAME_W; b += 6) {
        bFillRect(b, 0, 3, 1, C_LCD_SHADOW);
        bFillRect(b, GAME_H - 1, 3, 1, C_LCD_SHADOW);
    }
    for (b = 0; b < GAME_H; b += 6) {
        bFillRect(0, b, 1, 3, C_LCD_SHADOW);
        bFillRect(GAME_W - 1, b, 1, 3, C_LCD_SHADOW);
    }

    // 1. Standard Food
    var fx = food.x * CELL_SIZE;
    var fy = food.y * CELL_SIZE;
    var fPad = Math.max(1, (CELL_SIZE * 0.16) | 0);
    var fSz = CELL_SIZE - fPad * 2;
    bFillRect(fx + fPad, fy + fPad, fSz, fSz, C_LCD_DARK);
    bFillRect(fx + fPad + 2, fy + fPad + 2, Math.max(2, fSz - 4), Math.max(2, fSz - 4), C_LCD_BG);

    // 2. Bonus Bug
    if (bonusFood) {
        var bx = bonusFood.x * CELL_SIZE;
        var by = bonusFood.y * CELL_SIZE;
        var blink = (Math.floor(bonusFood.timeLeft / 120) % 2 === 0);
        if (blink) {
            bFillRect(bx + 1, by + 2, CELL_SIZE - 2, CELL_SIZE - 4, C_LCD_BONUS);
            bFillRect(bx + 2, by + 1, CELL_SIZE - 4, CELL_SIZE - 2, C_LCD_BONUS);
            bFillRect(bx, by + 1, 2, 2, C_LCD_DARK);
            bFillRect(bx + CELL_SIZE - 2, by + 1, 2, 2, C_LCD_DARK);
        }
    }

    // 3. Snake Body & Head
    var isDying = (gameState === "DYING");
    var flashHide = isDying && (Math.floor((now - deathStartTime) / 100) % 2 === 0);

    if (!flashHide) {
        var eyeOffNear = Math.max(2, (CELL_SIZE * 0.25) | 0);
        var eyeOffFar = Math.max(4, CELL_SIZE - eyeOffNear - 2);
        var inPad = Math.max(2, (CELL_SIZE * 0.33) | 0);
        var inSz = Math.max(2, CELL_SIZE - inPad * 2);

        for (var i = snake.length - 1; i >= 0; i--) {
            var seg = snake[i];
            var sx = seg.x * CELL_SIZE;
            var sy = seg.y * CELL_SIZE;
            if (sy + CELL_SIZE <= curSliceY || sy >= curSliceY + curSliceH) continue;

            if (i === 0) {
                bFillRoundRect(sx + 1, sy + 1, CELL_SIZE - 2, CELL_SIZE - 2, 2, C_LCD_DARK);
                var ex1 = sx + eyeOffNear, ey1 = sy + eyeOffNear;
                var ex2 = sx + eyeOffFar,  ey2 = sy + eyeOffNear;
                if (dirX === 1)       { ex1 = sx + eyeOffFar;  ey1 = sy + eyeOffNear; ex2 = sx + eyeOffFar;  ey2 = sy + eyeOffFar; }
                else if (dirX === -1) { ex1 = sx + eyeOffNear; ey1 = sy + eyeOffNear; ex2 = sx + eyeOffNear; ey2 = sy + eyeOffFar; }
                else if (dirY === 1)  { ex1 = sx + eyeOffNear; ey1 = sy + eyeOffFar;  ex2 = sx + eyeOffFar;  ey2 = sy + eyeOffFar; }
                bFillRect(ex1, ey1, 2, 2, C_LCD_EYE);
                bFillRect(ex2, ey2, 2, 2, C_LCD_EYE);
            } else {
                bFillRect(sx + 1, sy + 1, CELL_SIZE - 2, CELL_SIZE - 2, C_LCD_DARK);
                bFillRect(sx + inPad, sy + inPad, inSz, inSz, C_LCD_SHADOW);
            }
        }
    }
}

function drawOverlay() {
    var mw = Math.min(GAME_W - 16, 200);
    var mh = Math.min(GAME_H - 12, 122);
    var mx = GAME_X + ((GAME_W - mw) >> 1);
    var my = GAME_Y + ((GAME_H - mh) >> 1);
    var midX = GAME_X + (GAME_W >> 1);
    var titleF = (mw >= 190 && mh >= 100) ? 4 : 2;

    if (gameState === "GAMEOVER") {
        G.fillRoundRect(mx, my, mw, mh, 6, C_PANEL_BG);
        G.drawRoundRect(mx, my, mw, mh, 6, C_RED);

        G.setTextColor(C_RED, C_PANEL_BG);
        drawTextCentered("GAME OVER", midX, my + 12, titleF);

        G.setTextColor(C_WHITE, C_PANEL_BG);
        drawTextCentered("SCORE: " + String(score), midX, my + (titleF === 4 ? 46 : 34), 2);

        G.setTextColor(C_GOLD, C_PANEL_BG);
        drawTextCentered("BEST: " + String(highScore), midX, my + (titleF === 4 ? 68 : 54), 2);

        G.setTextColor(C_CYAN, C_PANEL_BG);
        drawTextCentered("TAP / 5 RETRY", midX, my + mh - 24, 2);
    } else if (gameState === "TITLE") {
        G.fillRoundRect(mx, my, mw, mh, 6, C_PANEL_BG);
        G.drawRoundRect(mx, my, mw, mh, 6, C_CYAN);

        G.setTextColor(C_CYAN, C_PANEL_BG);
        drawTextCentered("SNAKE XENZIA", midX, my + 12, titleF);

        G.setTextColor(C_WHITE, C_PANEL_BG);
        drawTextCentered("CLASSIC RETRO", midX, my + (titleF === 4 ? 46 : 34), 1);

        G.setTextColor(C_GOLD, C_PANEL_BG);
        drawTextCentered("RECORD: " + String(highScore), midX, my + (titleF === 4 ? 66 : 52), 2);

        G.setTextColor(C_GOLD, C_PANEL_BG);
        drawTextCentered("TAP / 5 START", midX, my + mh - 24, 2);
    } else if (gameState === "PAUSED") {
        var pw = 112, ph = 42;
        var px = midX - (pw >> 1);
        var py = GAME_Y + ((GAME_H - ph) >> 1);
        G.fillRoundRect(px, py, pw, ph, 6, C_PANEL_BG);
        G.drawRoundRect(px, py, pw, ph, 6, C_GOLD);
        G.setTextColor(C_GOLD, C_PANEL_BG);
        drawTextCentered("PAUSED", midX, py + 13, 2);
    }
}

// ----------------------------------------------------------------------------
// 8. UI Chrome, Header & Touch Buttons
// ----------------------------------------------------------------------------
function drawPauseButton() {
    var isP = (gameState === "PAUSED");
    var bg = isP ? C_GOLD : C_BTN_REST;
    var fg = isP ? C_BLACK : C_WHITE;
    G.fillRoundRect(PAUSE_BTN.x, PAUSE_BTN.y, PAUSE_BTN.w, PAUSE_BTN.h, 4, bg);
    G.drawRoundRect(PAUSE_BTN.x, PAUSE_BTN.y, PAUSE_BTN.w, PAUSE_BTN.h, 4, isP ? C_GOLD : C_BORDER);

    var cx = PAUSE_BTN.x + (PAUSE_BTN.w >> 1);
    var cy = PAUSE_BTN.y + (PAUSE_BTN.h >> 1);
    if (isP) {
        drawTriScreen(cx - 3, cy - 4, cx - 3, cy + 4, cx + 4, cy, fg);
    } else {
        G.fillRect(cx - 4, cy - 4, 2, 8, fg);
        G.fillRect(cx + 1, cy - 4, 2, 8, fg);
    }
}

function drawFullUI() {
    G.fillScreen(C_PANEL_BG);

    G.fillRect(0, 0, SCREEN_W, HEADER_H, C_PANEL_BG);
    if (typeof G.drawFastHLine === "function") G.drawFastHLine(0, HEADER_H - 1, SCREEN_W, C_BORDER);
    else G.fillRect(0, HEADER_H - 1, SCREEN_W, 1, C_BORDER);

    G.setTextColor(C_CYAN, C_PANEL_BG);
    G.drawString("XENZIA", 6, (HEADER_H - 14) >> 1, HEADER_H < 22 ? 1 : 2);

    drawPauseButton();
    G.fillRoundRect(EXIT_BTN.x, EXIT_BTN.y, EXIT_BTN.w, EXIT_BTN.h, 4, C_BTN_REST);
    G.drawRoundRect(EXIT_BTN.x, EXIT_BTN.y, EXIT_BTN.w, EXIT_BTN.h, 4, C_RED);
    var ex = EXIT_BTN.x + (EXIT_BTN.w >> 1);
    var ey = EXIT_BTN.y + (EXIT_BTN.h >> 1);
    G.drawLine(ex - 3, ey - 3, ex + 3, ey + 3, C_RED);
    G.drawLine(ex + 3, ey - 3, ex - 3, ey + 3, C_RED);

    lastShownScore = -1;
    lastShownHi = -1;
    lastBonusBarW = -1;
    updateScoreHeader();
    drawTouchButtons();
}

function updateScoreHeader() {
    var curBarW = bonusFood ? Math.max(0, Math.floor((bonusFood.timeLeft / bonusFood.totalTime) * 26)) : -1;
    if (score === lastShownScore && highScore === lastShownHi && curBarW === lastBonusBarW) return;
    lastShownScore = score;
    lastShownHi = highScore;
    lastBonusBarW = curBarW;

    var startX = (HEADER_H < 22) ? 46 : 62;
    var clearW = PAUSE_BTN.x - startX - 4;
    if (clearW <= 0) return;

    G.fillRect(startX, 1, clearW, HEADER_H - 3, C_PANEL_BG);

    var ty = (HEADER_H - (HEADER_H < 22 ? 8 : 14)) >> 1;
    var f = (HEADER_H < 22) ? 1 : 2;
    var sTxt = "S:" + String(score);
    var hTxt = "H:" + String(highScore);

    G.setTextColor(C_WHITE, C_PANEL_BG);
    G.drawString(sTxt, startX + 2, ty, f);

    var hX = startX + 2 + sTxt.length * (f === 2 ? 8 : 6) + 8;
    G.setTextColor(C_GOLD, C_PANEL_BG);
    G.drawString(hTxt, hX, ty, f);

    if (curBarW >= 0 && PAUSE_BTN.x - (hX + hTxt.length * 8) >= 34) {
        var bx = PAUSE_BTN.x - 32;
        var by = (HEADER_H - 8) >> 1;
        G.drawRect(bx, by, 28, 8, C_BORDER);
        if (curBarW > 0) G.fillRect(bx + 1, by + 1, curBarW, 6, C_GOLD);
    }
}

function drawTouchButtons() {
    if (!HAS_TOUCH_HUD) return;
    for (var i = 0; i < BTN_CONFIG.length; i++) {
        var b = BTN_CONFIG[i];
        var isDown = (activeBtnId === b.id);
        var bg = isDown ? C_BTN_ACTIVE : C_BTN_REST;
        var iconColor = isDown ? C_BLACK : C_BTN_ICON;

        G.fillRoundRect(b.x, b.y, b.w, b.h, 6, bg);
        G.drawRoundRect(b.x, b.y, b.w, b.h, 6, C_BTN_BORDER);

        drawVectorArrow(b.x + (b.w >> 1), b.y + (b.h >> 1), b.dir, iconColor);
    }
}

function renderFrame(now) {
    updateScoreHeader();
    if (!needsBoardDraw) return;
    needsBoardDraw = false;

    if (hasDoubleBuffer) {
        for (curSliceY = 0; curSliceY < GAME_H; curSliceY += SLICE_H) {
            curSliceH = Math.min(SLICE_H, GAME_H - curSliceY);
            G.bindSprite(true);
            renderBoardSlice(now);
            G.bindSprite(false);
            G.pushSprite(GAME_X, GAME_Y + curSliceY);
        }
    } else {
        curSliceY = 0;
        curSliceH = GAME_H;
        renderBoardSlice(now);
    }

    if (gameState !== "PLAYING" && gameState !== "DYING") {
        drawOverlay();
    }
}

// ----------------------------------------------------------------------------
// 9. Input Handling (Touch + Trackball + Keyboard)
// ----------------------------------------------------------------------------
function readTouch() {
    var t = null;
    if (typeof System !== "undefined" && typeof System.getTouch === "function") {
        t = System.getTouch();
    } else if (typeof Touch !== "undefined" && typeof Touch.getTouch === "function") {
        t = Touch.getTouch();
    } else if (typeof Input !== "undefined" && typeof Input.getTouch === "function") {
        t = Input.getTouch();
    }
    if (!t || typeof t !== "object") return null;
    var down = !!(t.touched || t.pressed || t.down || t.isTouched || t.isPressed);
    if (!down) return null;
    return { x: Number(t.x) || 0, y: Number(t.y) || 0 };
}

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

function handleInput(now) {
    // 1. Touch Input
    var touch = readTouch();
    if (!touch) {
        touchWasDown = false;
        if (activeBtnId) {
            activeBtnId = null;
            drawTouchButtons();
        }
    } else {
        var tx = touch.x;
        var ty = touch.y;
        var isNewTap = !touchWasDown;
        touchWasDown = true;

        if (isNewTap) {
            if (tx >= EXIT_BTN.x - 2 && tx <= EXIT_BTN.x + EXIT_BTN.w + 4 &&
                ty >= EXIT_BTN.y - 2 && ty <= EXIT_BTN.y + EXIT_BTN.h + 4) {
                shouldExit = true;
                return;
            }
            if (tx >= PAUSE_BTN.x - 2 && tx <= PAUSE_BTN.x + PAUSE_BTN.w + 2 &&
                ty >= PAUSE_BTN.y - 2 && ty <= PAUSE_BTN.y + PAUSE_BTN.h + 2) {
                togglePause();
                return;
            }
            if (gameState === "TITLE") {
                startNewGame();
                return;
            }
            if (gameState === "GAMEOVER") {
                if (now - gameOverShownAt > 350) startNewGame();
                return;
            }
            if (gameState === "PAUSED") {
                togglePause();
                return;
            }
        }

        if (gameState === "PLAYING" && (isNewTap || (now - lastTouchTime >= 100))) {
            lastTouchTime = now;
            var hitBtn = false;
            if (HAS_TOUCH_HUD) {
                for (var i = 0; i < BTN_CONFIG.length; i++) {
                    var btn = BTN_CONFIG[i];
                    if (tx >= btn.x && tx <= btn.x + btn.w && ty >= btn.y && ty <= btn.y + btn.h) {
                        hitBtn = true;
                        if (activeBtnId !== btn.id) {
                            activeBtnId = btn.id;
                            drawTouchButtons();
                        }
                        if (btn.id === "left")       changeDirection(-1, 0);
                        else if (btn.id === "up")    changeDirection(0, -1);
                        else if (btn.id === "down")  changeDirection(0, 1);
                        else if (btn.id === "right") changeDirection(1, 0);
                        break;
                    }
                }
            }
            if (!hitBtn && tx >= GAME_X && tx < GAME_X + GAME_W && ty >= GAME_Y && ty < GAME_Y + GAME_H) {
                var relY = ty - GAME_Y;
                var relX = tx - GAME_X;
                if (relY < GAME_H * 0.30) changeDirection(0, -1);
                else if (relY > GAME_H * 0.70) changeDirection(0, 1);
                else if (relX < GAME_W * 0.50) changeDirection(-1, 0);
                else changeDirection(1, 0);
            }
        }
    }

    // 2. Trackball Input (T-Deck Plus)
    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d) {
            var tdx = Number(d.dx) || 0;
            var tdy = Number(d.dy) || 0;
            if (Math.abs(tdx) > Math.abs(tdy)) {
                changeDirection(tdx > 0 ? 1 : -1, 0);
            } else if (tdy !== 0) {
                changeDirection(0, tdy > 0 ? 1 : -1);
            }
        }
        var tbClick = (typeof Trackball.isClicked === "function") ? !!Trackball.isClicked() : false;
        if (tbClick && !_tbClickDown) {
            if (gameState === "TITLE" || gameState === "GAMEOVER") startNewGame();
            else togglePause();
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
        if (low === "p") {
            togglePause();
            return;
        }
        if (gameState === "TITLE" || gameState === "GAMEOVER") {
            if (low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " " || key === "5") {
                startNewGame();
            }
            return;
        }
        if (gameState === "PAUSED") {
            if (low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " " || key === "5") {
                togglePause();
            }
            return;
        }

        if (key === "4" || low === "a" || low === "left" || low === "arrowleft" || low === "key_left") {
            changeDirection(-1, 0);
        } else if (key === "6" || low === "d" || low === "right" || low === "arrowright" || low === "key_right") {
            changeDirection(1, 0);
        } else if (key === "2" || low === "w" || low === "up" || low === "arrowup" || low === "key_up") {
            changeDirection(0, -1);
        } else if (key === "8" || low === "s" || low === "down" || low === "arrowdown" || low === "key_down") {
            changeDirection(0, 1);
        } else if (key === "5" || low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " ") {
            togglePause();
        } else if (low === "r" || key === "#") {
            startNewGame();
        }
    }
}

// ----------------------------------------------------------------------------
// 10. Main Entry Point
// ----------------------------------------------------------------------------
function main() {
    setupLayout();
    loadHighScore();
    initSpriteBuffer();

    var sy = Math.floor(GRID_ROWS / 2);
    var sx = Math.max(4, Math.floor(GRID_COLS / 3));
    snake.push(allocSeg(sx, sy));
    snake.push(allocSeg(sx - 1, sy));
    snake.push(allocSeg(sx - 2, sy));
    snake.push(allocSeg(sx - 3, sy));

    drawFullUI();
    needsBoardDraw = true;
    lastTickTime = nowMs();
    renderFrame(lastTickTime);

    var frameStart, dt, elapsed, waitMs;
    while (!shouldExit) {
        frameStart = nowMs();
        dt = frameStart - lastTickTime;
        if (dt < 0) dt = 0;
        if (dt > 100) dt = 100;
        lastTickTime = frameStart;

        handleInput(frameStart);
        if (shouldExit) break;

        updateSnakeLogic(dt, frameStart);
        renderFrame(frameStart);

        elapsed = nowMs() - frameStart;
        waitMs = (elapsed >= 0 && elapsed < 20) ? (20 - elapsed) : 2;
        System.delay(waitMs);
    }

    releaseSpriteBuffer();
    if (typeof System !== "undefined" && typeof System.exit === "function") {
        System.exit();
    }
}

main();
