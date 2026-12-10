// ============================================================================
// KryonOS Modern Neon Tetris 2D/3D (App Development Guide Compliant)
// Author: shifat100
// Package: com.shifat100.neontetris
// ============================================================================

var G = (typeof System !== "undefined" && typeof System.fillScreen === "function")
  ? System
  : (typeof Graphics !== "undefined" ? Graphics : System);

var FM = (typeof FastMath !== "undefined") ? FastMath : Math;

// ----------------------------------------------------------------------------
// 1. Colors & Neon Theme (RGB565)
// ----------------------------------------------------------------------------
function makeColor(r, g, b) {
    if (typeof G !== "undefined" && typeof G.color === "function") {
        return G.color(r, g, b);
    }
    return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3);
}

var COLOR_BG         = makeColor(10, 12, 20);
var COLOR_BEZEL      = makeColor(14, 17, 28);
var COLOR_PANEL      = makeColor(18, 22, 36);
var COLOR_PANEL_ALT  = makeColor(24, 29, 46);
var COLOR_WELL_BACK  = makeColor(14, 17, 30);
var COLOR_WELL_SIDE  = makeColor(20, 26, 44);
var COLOR_WELL_FLOOR = makeColor(26, 33, 56);
var COLOR_BORDER     = makeColor(48, 60, 92);
var COLOR_GRID_DOT   = makeColor(46, 58, 92);
var COLOR_TEXT_MUTED = makeColor(134, 146, 178);
var COLOR_TEXT_HEAD  = makeColor(242, 246, 255);
var COLOR_BTN_BG     = makeColor(24, 30, 50);
var COLOR_BTN_HI     = makeColor(48, 60, 96);
var COLOR_BTN_SHD    = makeColor(12, 16, 28);
var COLOR_BTN_BORDER = makeColor(58, 74, 114);
var COLOR_ACCENT     = makeColor(0, 215, 255);
var COLOR_MAGENTA    = makeColor(210, 80, 255);
var COLOR_GREEN      = makeColor(50, 230, 110);
var COLOR_WHITE      = makeColor(255, 255, 255);
var COLOR_YELLOW     = makeColor(255, 215, 0);
var COLOR_RED        = makeColor(255, 52, 74);
var COLOR_GHOST_IN   = makeColor(26, 33, 52);

var PIECE_COLORS = [
    0,
    makeColor(0, 235, 255),   // 1: I (Cyan)
    makeColor(255, 212, 20),  // 2: O (Gold)
    makeColor(186, 74, 255),  // 3: T (Purple)
    makeColor(52, 230, 90),   // 4: S (Green)
    makeColor(255, 60, 84),   // 5: Z (Red)
    makeColor(38, 136, 255),  // 6: J (Blue)
    makeColor(255, 144, 24)   // 7: L (Orange)
];

var PIECE_HIGHLIGHTS = [
    0,
    makeColor(168, 252, 255),
    makeColor(255, 246, 150),
    makeColor(228, 168, 255),
    makeColor(166, 255, 186),
    makeColor(255, 166, 178),
    makeColor(148, 200, 255),
    makeColor(255, 206, 128)
];

var PIECE_SHADOWS = [
    0,
    makeColor(0, 118, 142),
    makeColor(142, 108, 0),
    makeColor(94, 32, 142),
    makeColor(22, 118, 42),
    makeColor(142, 26, 38),
    makeColor(16, 66, 142),
    makeColor(142, 68, 10)
];

var TETROMINOES = {
    "I": [
        [[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]],
        [[0,0,1,0], [0,0,1,0], [0,0,1,0], [0,0,1,0]],
        [[0,0,0,0], [0,0,0,0], [1,1,1,1], [0,0,0,0]],
        [[0,1,0,0], [0,1,0,0], [0,1,0,0], [0,1,0,0]]
    ],
    "O": [
        [[2,2], [2,2]]
    ],
    "T": [
        [[0,3,0], [3,3,3], [0,0,0]],
        [[0,3,0], [0,3,3], [0,3,0]],
        [[0,0,0], [3,3,3], [0,3,0]],
        [[0,3,0], [3,3,0], [0,3,0]]
    ],
    "S": [
        [[0,4,4], [4,4,0], [0,0,0]],
        [[0,4,0], [0,4,4], [0,0,4]],
        [[0,0,0], [0,4,4], [4,4,0]],
        [[4,0,0], [4,4,0], [0,4,0]]
    ],
    "Z": [
        [[5,5,0], [0,5,5], [0,0,0]],
        [[0,0,5], [0,5,5], [0,5,0]],
        [[0,0,0], [5,5,0], [0,5,5]],
        [[0,5,0], [5,5,0], [5,0,0]]
    ],
    "J": [
        [[6,0,0], [6,6,6], [0,0,0]],
        [[0,6,6], [0,6,0], [0,6,0]],
        [[0,0,0], [6,6,6], [0,0,6]],
        [[0,6,0], [0,6,0], [6,6,0]]
    ],
    "L": [
        [[0,0,7], [7,7,7], [0,0,0]],
        [[0,7,0], [0,7,0], [0,7,7]],
        [[0,0,0], [7,7,7], [7,0,0]],
        [[7,7,0], [0,7,0], [0,7,0]]
    ]
};

var SHAPE_NAMES = ["I", "O", "T", "S", "Z", "J", "L"];
var COL_PAINT_ORDER = [0, 9, 1, 8, 2, 7, 3, 6, 4, 5];

// ----------------------------------------------------------------------------
// 2. Responsive Layout & Sliced Sprite Configuration
// ----------------------------------------------------------------------------
var SCREEN_W = 240;
var SCREEN_H = 320;
var COLS = 10;
var ROWS = 20;
var CELL = 11;
var HEADER_H = 26;
var BOARD_X = 8;
var BOARD_Y = 32;
var BOARD_W = 110;
var BOARD_H = 220;
var SLICE_H = 44;

var STATS_X = 126;
var STATS_W = 106;
var NEXT_Y = 32, NEXT_H = 58;
var SCORE_Y = 95, SCORE_H = 44;
var BEST_Y = 144, BEST_H = 44;
var LVL_Y = 193, LVL_H = 59;

var HAS_TOUCH_HUD = true;
var BTNS = [];
var EXIT_BTN = { x: 214, y: 4, w: 20, h: 18 };
var PAUSE_BTN = { x: 188, y: 4, w: 22, h: 18 };
var MODE_BTN = { x: 154, y: 4, w: 30, h: 18 };

function detectScreenSize() {
    if (typeof System !== "undefined") {
        if (typeof System.screenWidth === "function" && typeof System.screenHeight === "function") {
            var sw = System.screenWidth();
            var sh = System.screenHeight();
            if (sw >= 64 && sh >= 64) {
                SCREEN_W = sw | 0;
                SCREEN_H = sh | 0;
                return;
            }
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
        else if (typeof o.width === "function") w = o.width();
        else if (typeof o.width === "number") w = o.width;

        if (typeof o.getHeight === "function") h = o.getHeight();
        else if (typeof o.getScreenHeight === "function") h = o.getScreenHeight();
        else if (typeof o.height === "function") h = o.height();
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
    BTNS = [];

    if (SCREEN_H < 180) {
        HAS_TOUCH_HUD = false;
        HEADER_H = 20;
        CELL = Math.max(5, Math.floor((SCREEN_H - 12) / ROWS));
        BOARD_W = COLS * CELL;
        BOARD_H = ROWS * CELL;
        BOARD_X = 6;
        BOARD_Y = (SCREEN_H - BOARD_H) >> 1;
        SLICE_H = CELL * 4;

        STATS_X = BOARD_X + BOARD_W + 8;
        STATS_W = SCREEN_W - STATS_X - 6;
        EXIT_BTN = { x: SCREEN_W - 22, y: 3, w: 18, h: 15 };
        PAUSE_BTN = { x: SCREEN_W - 44, y: 3, w: 18, h: 15 };
        MODE_BTN = { x: SCREEN_W - 74, y: 3, w: 26, h: 15 };
        NEXT_Y = 22; NEXT_H = 38;
        SCORE_Y = 64; SCORE_H = 30;
        BEST_Y = 64; BEST_H = 30;
        LVL_Y = 98; LVL_H = 32;
    } else if (SCREEN_W > SCREEN_H) {
        HAS_TOUCH_HUD = true;
        HEADER_H = 24;
        CELL = Math.max(8, Math.floor((SCREEN_H - 34) / ROWS));
        BOARD_W = COLS * CELL;
        BOARD_H = ROWS * CELL;
        BOARD_X = 8;
        BOARD_Y = 30;
        SLICE_H = CELL * 4;

        EXIT_BTN = { x: SCREEN_W - 26, y: 3, w: 20, h: 18 };
        PAUSE_BTN = { x: SCREEN_W - 52, y: 3, w: 22, h: 18 };
        MODE_BTN = { x: SCREEN_W - 86, y: 3, w: 30, h: 18 };

        STATS_X = BOARD_X + BOARD_W + 8;
        STATS_W = Math.min(94, Math.floor((SCREEN_W - STATS_X - 10) * 0.46));
        NEXT_Y = 30;  NEXT_H = 50;
        SCORE_Y = 84; SCORE_H = 42;
        BEST_Y = 130; BEST_H = 42;
        LVL_Y = 176;  LVL_H = 54;

        var padX = STATS_X + STATS_W + 8;
        var padW = SCREEN_W - padX - 6;
        var halfW = Math.floor((padW - 6) / 2);
        BTNS.push({ id: "rotate", x: padX,             y: 30,  w: padW,  h: 54, accent: COLOR_MAGENTA });
        BTNS.push({ id: "left",   x: padX,             y: 90,  w: halfW, h: 68, accent: COLOR_ACCENT });
        BTNS.push({ id: "right",  x: padX + halfW + 6, y: 90,  w: halfW, h: 68, accent: COLOR_ACCENT });
        BTNS.push({ id: "soft",   x: padX,             y: 164, w: halfW, h: 66, accent: COLOR_BTN_BORDER });
        BTNS.push({ id: "hard",   x: padX + halfW + 6, y: 164, w: halfW, h: 66, accent: COLOR_YELLOW });
    } else {
        HAS_TOUCH_HUD = true;
        HEADER_H = 26;
        CELL = Math.max(8, Math.floor((SCREEN_H - 94) / ROWS));
        BOARD_W = COLS * CELL;
        BOARD_H = ROWS * CELL;
        BOARD_X = 8;
        BOARD_Y = 32;
        SLICE_H = CELL * 4;

        EXIT_BTN = { x: SCREEN_W - 26, y: 4, w: 20, h: 18 };
        PAUSE_BTN = { x: SCREEN_W - 52, y: 4, w: 22, h: 18 };
        MODE_BTN = { x: SCREEN_W - 86, y: 4, w: 30, h: 18 };

        STATS_X = BOARD_X + BOARD_W + 8;
        STATS_W = SCREEN_W - STATS_X - 8;
        NEXT_Y = 32;  NEXT_H = 58;
        SCORE_Y = 95; SCORE_H = 44;
        BEST_Y = 144; BEST_H = 44;
        LVL_Y = 193;  LVL_H = 59;

        var by = BOARD_Y + BOARD_H + 8;
        var bh = Math.min(50, SCREEN_H - by - 6);
        var gap = 5;
        var bw = Math.floor((SCREEN_W - 12 - gap * 4) / 5);
        BTNS.push({ id: "left",   x: 6,                 y: by, w: bw, h: bh, accent: COLOR_ACCENT });
        BTNS.push({ id: "right",  x: 6 + (bw + gap),     y: by, w: bw, h: bh, accent: COLOR_ACCENT });
        BTNS.push({ id: "rotate", x: 6 + (bw + gap) * 2, y: by, w: bw, h: bh, accent: COLOR_MAGENTA });
        BTNS.push({ id: "soft",   x: 6 + (bw + gap) * 3, y: by, w: bw, h: bh, accent: COLOR_BTN_BORDER });
        BTNS.push({ id: "hard",   x: 6 + (bw + gap) * 4, y: by, w: bw, h: bh, accent: COLOR_YELLOW });
    }
}

// ----------------------------------------------------------------------------
// 3. State Variables & 2D/3D Camera
// ----------------------------------------------------------------------------
var grid = [];
var currentPiece = null;
var nextPieceName = "";
var pieceX = 0;
var pieceY = 0;
var pieceRot = 0;

var score = 0;
var highScore = 0;
var lines = 0;
var level = 1;
var isNewBest = false;
var lastStatScore = -1;
var lastStatBest = -1;
var lastStatLines = -1;
var lastStatNext = "";

var gameState = "TITLE";
var shouldExit = false;
var lastDropTime = 0;
var dropInterval = 700;

var is3DMode = true;
var camTilt = 1.0;

var touchWasDown = false;
var lastTouchRepeat = 0;
var activeTouchBtn = null;
var _tbClickDown = false;

var hasBoardSprite = false;
var curSliceY = 0;
var curSliceH = 44;

function nowMs() {
    if (typeof System !== "undefined" && typeof System.millis === "function") {
        return System.millis();
    }
    return Date.now();
}

function initBoardSprite() {
    if (typeof G.createSprite === "function" && typeof G.bindSprite === "function" && typeof G.pushSprite === "function") {
        try {
            if (G.createSprite(BOARD_W, SLICE_H)) {
                hasBoardSprite = true;
                return;
            }
        } catch (e) {}
    }
    hasBoardSprite = false;
}

function releaseBoardSprite() {
    if (hasBoardSprite) {
        try { G.bindSprite(false); } catch (e) {}
        if (typeof G.deleteSprite === "function") {
            try { G.deleteSprite(); } catch (e) {}
        }
        hasBoardSprite = false;
    }
}

// ----------------------------------------------------------------------------
// 4. High Score Storage
// ----------------------------------------------------------------------------
function loadHighScore() {
    try {
        if (typeof FS !== "undefined" && FS.exists("highscore.json")) {
            var raw = FS.readTextFile("highscore.json");
            if (raw && raw.length > 0) {
                var obj = JSON.parse(raw);
                if (obj && typeof obj.highScore === "number") {
                    highScore = obj.highScore;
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
            FS.writeTextFile("highscore.json", JSON.stringify({ highScore: highScore }));
        }
    } catch (e) {}
}

// ----------------------------------------------------------------------------
// 5. Drawing Helpers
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

function bFillRect(x, y, w, h, c) {
    if (w <= 0 || h <= 0) return;
    if (y + h <= curSliceY || y >= curSliceY + curSliceH) return;
    var bx = hasBoardSprite ? x : (BOARD_X + x);
    var by = hasBoardSprite ? (y - curSliceY) : (BOARD_Y + y);
    G.fillRect(bx | 0, by | 0, w | 0, h | 0, c);
}

function bDrawRect(x, y, w, h, c) {
    if (w <= 0 || h <= 0) return;
    if (y + h <= curSliceY || y >= curSliceY + curSliceH) return;
    var bx = hasBoardSprite ? x : (BOARD_X + x);
    var by = hasBoardSprite ? (y - curSliceY) : (BOARD_Y + y);
    if (typeof G.drawRect === "function") {
        G.drawRect(bx | 0, by | 0, w | 0, h | 0, c);
    } else {
        G.drawLine(bx, by, bx + w - 1, by, c);
        G.drawLine(bx, by + h - 1, bx + w - 1, by + h - 1, c);
        G.drawLine(bx, by, bx, by + h - 1, c);
        G.drawLine(bx + w - 1, by, bx + w - 1, by + h - 1, c);
    }
}

function bDrawFastHLine(x, y, w, c) {
    if (w <= 0 || y < curSliceY || y >= curSliceY + curSliceH) return;
    if (x < 0) { w += x; x = 0; }
    if (x + w > BOARD_W) w = BOARD_W - x;
    if (w <= 0) return;
    var bx = hasBoardSprite ? x : (BOARD_X + x);
    var by = hasBoardSprite ? (y - curSliceY) : (BOARD_Y + y);
    if (typeof G.drawFastHLine === "function") G.drawFastHLine(bx | 0, by | 0, w | 0, c);
    else G.fillRect(bx | 0, by | 0, w | 0, 1, c);
}

function bDrawLine(x0, y0, x1, y1, c) {
    var iy0 = y0 | 0, iy1 = y1 | 0;
    var minY = iy0 < iy1 ? iy0 : iy1;
    var maxY = iy0 > iy1 ? iy0 : iy1;
    if (maxY < curSliceY || minY >= curSliceY + curSliceH) return;
    var ox = hasBoardSprite ? 0 : BOARD_X;
    var oy = hasBoardSprite ? -curSliceY : BOARD_Y;
    G.drawLine((x0 | 0) + ox, iy0 + oy, (x1 | 0) + ox, iy1 + oy, c);
}

function bDrawPixel(x, y, c) {
    if (x < 0 || x >= BOARD_W || y < curSliceY || y >= curSliceY + curSliceH) return;
    var bx = hasBoardSprite ? x : (BOARD_X + x);
    var by = hasBoardSprite ? (y - curSliceY) : (BOARD_Y + y);
    G.drawPixel(bx | 0, by | 0, c);
}

var _bqx = [0, 0, 0, 0];
var _bqy = [0, 0, 0, 0];

function bFillQuad(x0, y0, x1, y1, x2, y2, x3, y3, c) {
    _bqx[0] = x0; _bqy[0] = y0;
    _bqx[1] = x1; _bqy[1] = y1;
    _bqx[2] = x2; _bqy[2] = y2;
    _bqx[3] = x3; _bqy[3] = y3;

    var minY = y0, maxY = y0, i;
    for (i = 1; i < 4; i++) {
        if (_bqy[i] < minY) minY = _bqy[i];
        if (_bqy[i] > maxY) maxY = _bqy[i];
    }
    if (maxY < curSliceY || minY >= curSliceY + curSliceH) return;

    if (typeof G.fillTriangle === "function") {
        var ox = hasBoardSprite ? 0 : BOARD_X;
        var oy = hasBoardSprite ? -curSliceY : BOARD_Y;
        var px0 = (x0 | 0) + ox, py0 = (y0 | 0) + oy;
        var px1 = (x1 | 0) + ox, py1 = (y1 | 0) + oy;
        var px2 = (x2 | 0) + ox, py2 = (y2 | 0) + oy;
        var px3 = (x3 | 0) + ox, py3 = (y3 | 0) + oy;
        G.fillTriangle(px0, py0, px1, py1, px2, py2, c);
        G.fillTriangle(px0, py0, px2, py2, px3, py3, c);
        return;
    }

    var yStart = Math.max(curSliceY, Math.floor(minY));
    var yEnd = Math.min(curSliceY + curSliceH - 1, Math.ceil(maxY));
    var y, j, leftX, rightX, ix, yA, yB, lx, rx;
    for (y = yStart; y <= yEnd; y++) {
        leftX = 99999; rightX = -99999;
        for (i = 0; i < 4; i++) {
            j = (i + 1) & 3;
            yA = _bqy[i]; yB = _bqy[j];
            if ((yA <= y && yB > y) || (yB <= y && yA > y)) {
                ix = _bqx[i] + ((y - yA) * (_bqx[j] - _bqx[i])) / (yB - yA);
                if (ix < leftX) leftX = ix;
                if (ix > rightX) rightX = ix;
            }
        }
        if (leftX <= rightX) {
            lx = Math.round(leftX);
            rx = Math.round(rightX);
            bDrawFastHLine(lx, y, rx - lx + 1, c);
        }
    }
}

function drawBlock2D3D(col, row, colorIdx) {
    var px = col * CELL;
    var py = row * CELL;
    var size = CELL;
    var c = PIECE_COLORS[colorIdx];
    var hi = PIECE_HIGHLIGHTS[colorIdx];
    var sh = PIECE_SHADOWS[colorIdx];

    if (camTilt <= 0.03) {
        if (py + size <= curSliceY || py >= curSliceY + curSliceH) return;
        bFillRect(px, py, size, size, c);
        bDrawFastHLine(px, py, size - 1, hi);
        bDrawLine(px, py, px, py + size - 2, hi);
        bDrawFastHLine(px, py + size - 1, size, sh);
        bDrawLine(px + size - 1, py, px + size - 1, py + size - 1, sh);
        if (size >= 8) bFillRect(px + 2, py + 2, 2, 2, hi);
        return;
    }

    var vx = BOARD_W * 0.5;
    var vy = BOARD_H * 0.14;
    var d = 0.095 * camTilt;

    var x0 = px, y0 = py, x1 = px + size, y1 = py + size;
    var bx0 = x0 + (vx - x0) * d;
    var by0 = y0 + (vy - y0) * d;
    var bx1 = x1 + (vx - x1) * d;
    var by1 = y1 + (vy - y1) * d;

    var minY = Math.min(y0, by0);
    var maxY = Math.max(y1, by1);
    if (maxY < curSliceY || minY >= curSliceY + curSliceH) return;

    if (y0 > vy) {
        bFillQuad(x0, y0, x1, y0, bx1, by0, bx0, by0, hi);
    } else if (y1 < vy) {
        bFillQuad(x0, y1, x1, y1, bx1, by1, bx0, by1, sh);
    }

    var midX = px + size * 0.5;
    if (midX < vx - 1) {
        bFillQuad(x1, y0, bx1, by0, bx1, by1, x1, y1, sh);
    } else if (midX > vx + 1) {
        bFillQuad(x0, y0, bx0, by0, bx0, by1, x0, y1, sh);
    }

    bFillRect(px, py, size, size, c);
    bDrawFastHLine(px, py, size - 1, hi);
    bDrawLine(px, py, px, py + size - 2, hi);
    bDrawFastHLine(px, py + size - 1, size, sh);
    bDrawLine(px + size - 1, py, px + size - 1, py + size - 1, sh);
    if (size >= 8) bFillRect(px + 2, py + 2, 2, 2, hi);
}

function drawGhostBlock(col, row, colorIdx) {
    var px = col * CELL;
    var py = row * CELL;
    var size = CELL;
    var sh = PIECE_SHADOWS[colorIdx] || COLOR_BORDER;

    if (camTilt <= 0.03) {
        if (py + size <= curSliceY || py >= curSliceY + curSliceH) return;
        bDrawRect(px, py, size, size, sh);
        if (size > 5) bDrawRect(px + 2, py + 2, size - 4, size - 4, COLOR_GHOST_IN);
        return;
    }

    var vx = BOARD_W * 0.5;
    var vy = BOARD_H * 0.14;
    var d = 0.095 * camTilt;
    var x0 = px, y0 = py, x1 = px + size - 1, y1 = py + size - 1;
    var bx0 = x0 + (vx - x0) * d;
    var by0 = y0 + (vy - y0) * d;
    var bx1 = x1 + (vx - x1) * d;
    var by1 = y1 + (vy - y1) * d;

    if (Math.max(y1, by1) < curSliceY || Math.min(y0, by0) >= curSliceY + curSliceH) return;

    bDrawRect(bx0, by0, Math.max(2, bx1 - bx0 + 1), Math.max(2, by1 - by0 + 1), COLOR_GHOST_IN);
    bDrawLine(x0, y0, bx0, by0, COLOR_GHOST_IN);
    bDrawLine(x1, y0, bx1, by0, COLOR_GHOST_IN);
    bDrawLine(x0, y1, bx0, by1, COLOR_GHOST_IN);
    bDrawLine(x1, y1, bx1, by1, COLOR_GHOST_IN);
    bDrawRect(px, py, size, size, sh);
}

function drawBeveledBlockScreen(px, py, colorIdx, size) {
    var c = PIECE_COLORS[colorIdx];
    var hi = PIECE_HIGHLIGHTS[colorIdx];
    var sh = PIECE_SHADOWS[colorIdx];

    G.fillRect(px, py, size, size, c);
    if (typeof G.drawFastHLine === "function") G.drawFastHLine(px, py, size - 1, hi);
    if (typeof G.drawFastVLine === "function") G.drawFastVLine(px, py, size - 1, hi);
    if (typeof G.drawFastHLine === "function") G.drawFastHLine(px, py + size - 1, size, sh);
    if (typeof G.drawFastVLine === "function") G.drawFastVLine(px + size - 1, py, size, sh);
    G.drawPixel(px + 2, py + 2, hi);
}

// ----------------------------------------------------------------------------
// 6. Core Tetris Logic
// ----------------------------------------------------------------------------
function randShapeName() {
    if (typeof FM.randomRange === "function") {
        return SHAPE_NAMES[FM.randomRange(0, SHAPE_NAMES.length - 1) | 0];
    }
    return SHAPE_NAMES[Math.floor(FM.random() * SHAPE_NAMES.length)];
}

function resetGrid() {
    grid = [];
    for (var r = 0; r < ROWS; r++) {
        grid[r] = [];
        for (var c = 0; c < COLS; c++) {
            grid[r][c] = 0;
        }
    }
}

function checkCollision(nx, ny, nrot) {
    var shape = currentPiece.rotations[nrot % currentPiece.rotations.length];
    for (var r = 0; r < shape.length; r++) {
        for (var c = 0; c < shape[r].length; c++) {
            if (shape[r][c] !== 0) {
                var gx = nx + c;
                var gy = ny + r;
                if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
                if (gy >= 0 && grid[gy][gx] !== 0) return true;
            }
        }
    }
    return false;
}

function spawnPiece(type) {
    var name = type || randShapeName();
    var matrix = TETROMINOES[name];
    currentPiece = {
        name: name,
        rotations: matrix
    };
    pieceRot = 0;
    var shape = matrix[0];
    pieceX = Math.floor((COLS - shape[0].length) / 2);
    pieceY = 0;

    if (checkCollision(pieceX, pieceY, pieceRot)) {
        gameState = "GAMEOVER";
        if (score > highScore) {
            highScore = score;
            isNewBest = true;
            saveHighScore();
        }
        drawScene();
    }
}

function getGhostY() {
    var gy = pieceY;
    while (!checkCollision(pieceX, gy + 1, pieceRot)) {
        gy++;
    }
    return gy;
}

function clearLines() {
    var cleared = 0;
    var r, c, y, x, full;
    for (r = ROWS - 1; r >= 0; r--) {
        full = true;
        for (c = 0; c < COLS; c++) {
            if (grid[r][c] === 0) {
                full = false;
                break;
            }
        }
        if (full) {
            G.fillRect(BOARD_X, BOARD_Y + r * CELL, BOARD_W, CELL, COLOR_WHITE);
            System.delay(18);

            for (y = r; y > 0; y--) {
                for (x = 0; x < COLS; x++) {
                    grid[y][x] = grid[y - 1][x];
                }
            }
            for (x = 0; x < COLS; x++) {
                grid[0][x] = 0;
            }
            cleared++;
            r++;
        }
    }

    if (cleared > 0) {
        var pts = [0, 100, 300, 500, 800];
        score += pts[cleared] * level;
        lines += cleared;
        level = Math.floor(lines / 10) + 1;
        dropInterval = Math.max(90, 750 - (level - 1) * 55);

        if (score > highScore) {
            highScore = score;
            isNewBest = true;
            saveHighScore();
        }
    }
}

function lockPiece() {
    var shape = currentPiece.rotations[pieceRot];
    for (var r = 0; r < shape.length; r++) {
        for (var c = 0; c < shape[r].length; c++) {
            if (shape[r][c] !== 0) {
                var gy = pieceY + r;
                var gx = pieceX + c;
                if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
                    grid[gy][gx] = shape[r][c];
                }
            }
        }
    }

    clearLines();
    spawnPiece(nextPieceName);
    nextPieceName = randShapeName();
    drawScene();
}

// ----------------------------------------------------------------------------
// 7. Modern UI Layout, Header, Crisp Vector Icons & Board Rendering
// ----------------------------------------------------------------------------
function drawModeButton() {
    var bg = COLOR_BTN_BG;
    var bdr = is3DMode ? COLOR_ACCENT : COLOR_MAGENTA;
    var fg = is3DMode ? COLOR_ACCENT : COLOR_MAGENTA;
    G.fillRoundRect(MODE_BTN.x, MODE_BTN.y, MODE_BTN.w, MODE_BTN.h, 4, bg);
    G.drawRoundRect(MODE_BTN.x, MODE_BTN.y, MODE_BTN.w, MODE_BTN.h, 4, bdr);
    G.setTextColor(fg, bg);
    G.drawString(is3DMode ? "3D" : "2D", MODE_BTN.x + ((MODE_BTN.w - 12) >> 1), MODE_BTN.y + ((MODE_BTN.h - 8) >> 1), 1);
}

function drawPauseButton() {
    var isP = (gameState === "PAUSED");
    var bg = isP ? COLOR_YELLOW : COLOR_BTN_BG;
    var fg = isP ? COLOR_BG : COLOR_TEXT_HEAD;
    var bdr = isP ? COLOR_YELLOW : COLOR_BTN_BORDER;

    G.fillRoundRect(PAUSE_BTN.x, PAUSE_BTN.y, PAUSE_BTN.w, PAUSE_BTN.h, 4, bg);
    G.drawRoundRect(PAUSE_BTN.x, PAUSE_BTN.y, PAUSE_BTN.w, PAUSE_BTN.h, 4, bdr);

    var cx = PAUSE_BTN.x + (PAUSE_BTN.w >> 1);
    var cy = PAUSE_BTN.y + (PAUSE_BTN.h >> 1);
    if (isP) {
        drawTriScreen(cx - 3, cy - 4, cx - 3, cy + 4, cx + 4, cy, fg);
    } else {
        G.fillRect(cx - 4, cy - 4, 2, 8, fg);
        G.fillRect(cx + 1, cy - 4, 2, 8, fg);
    }
}

function drawCardShell(x, y, w, h, label, accentCol) {
    G.fillRoundRect(x, y, w, h, 5, COLOR_PANEL);
    G.drawRoundRect(x, y, w, h, 5, COLOR_BORDER);
    G.fillRect(x + 1, y + 5, 3, Math.max(4, h - 10), accentCol);
    G.setTextColor(COLOR_TEXT_MUTED, COLOR_PANEL);
    G.drawString(label, x + 8, y + 4, 1);
}

function drawHeader() {
    if (SCREEN_H < 180) {
        drawModeButton();
        drawPauseButton();
        G.fillRoundRect(EXIT_BTN.x, EXIT_BTN.y, EXIT_BTN.w, EXIT_BTN.h, 4, COLOR_BTN_BG);
        G.drawRoundRect(EXIT_BTN.x, EXIT_BTN.y, EXIT_BTN.w, EXIT_BTN.h, 4, COLOR_RED);
        G.setTextColor(COLOR_RED, COLOR_BTN_BG);
        G.drawString("X", EXIT_BTN.x + ((EXIT_BTN.w - 6) >> 1), EXIT_BTN.y + ((EXIT_BTN.h - 8) >> 1), 1);
        return;
    }

    G.fillRect(0, 0, SCREEN_W, HEADER_H, COLOR_PANEL);
    if (typeof G.drawFastHLine === "function") {
        G.drawFastHLine(0, HEADER_H - 1, SCREEN_W, COLOR_BORDER);
        G.drawFastHLine(8, HEADER_H - 1, 76, COLOR_ACCENT);
    } else {
        G.fillRect(0, HEADER_H - 1, SCREEN_W, 1, COLOR_BORDER);
    }

    var lx = 8, ly = 6;
    G.fillRect(lx, ly + 6, 5, 5, PIECE_COLORS[3]);
    G.fillRect(lx + 6, ly, 5, 5, PIECE_COLORS[1]);
    G.fillRect(lx + 6, ly + 6, 5, 5, PIECE_COLORS[2]);
    G.fillRect(lx + 12, ly + 6, 5, 5, PIECE_COLORS[4]);

    G.setTextColor(COLOR_TEXT_HEAD, COLOR_PANEL);
    G.drawString((SCREEN_W >= 260) ? "NEON TETRIS" : "TETRIS", 29, 6, 2);

    drawModeButton();
    drawPauseButton();

    G.fillRoundRect(EXIT_BTN.x, EXIT_BTN.y, EXIT_BTN.w, EXIT_BTN.h, 4, COLOR_BTN_BG);
    G.drawRoundRect(EXIT_BTN.x, EXIT_BTN.y, EXIT_BTN.w, EXIT_BTN.h, 4, COLOR_RED);
    var ex = EXIT_BTN.x + (EXIT_BTN.w >> 1);
    var ey = EXIT_BTN.y + (EXIT_BTN.h >> 1);
    G.drawLine(ex - 3, ey - 3, ex + 3, ey + 3, COLOR_RED);
    G.drawLine(ex + 3, ey - 3, ex - 3, ey + 3, COLOR_RED);
}

function drawMainLayout() {
    G.fillScreen(COLOR_BG);
    drawHeader();

    G.fillRoundRect(BOARD_X - 4, BOARD_Y - 4, BOARD_W + 8, BOARD_H + 8, 5, COLOR_BEZEL);
    G.drawRoundRect(BOARD_X - 2, BOARD_Y - 2, BOARD_W + 4, BOARD_H + 4, 3, COLOR_BORDER);

    var bx0 = BOARD_X - 3, by0 = BOARD_Y - 3;
    var bx1 = BOARD_X + BOARD_W + 2, by1 = BOARD_Y + BOARD_H + 2;
    G.fillRect(bx0, by0, 6, 2, COLOR_ACCENT);
    G.fillRect(bx0, by0, 2, 6, COLOR_ACCENT);
    G.fillRect(bx1 - 5, by0, 6, 2, COLOR_ACCENT);
    G.fillRect(bx1 - 1, by0, 2, 6, COLOR_ACCENT);
    G.fillRect(bx0, by1 - 1, 6, 2, COLOR_ACCENT);
    G.fillRect(bx0, by1 - 5, 2, 6, COLOR_ACCENT);
    G.fillRect(bx1 - 5, by1 - 1, 6, 2, COLOR_ACCENT);
    G.fillRect(bx1 - 1, by1 - 5, 2, 6, COLOR_ACCENT);

    drawCardShell(STATS_X, NEXT_Y, STATS_W, NEXT_H, "NEXT", COLOR_ACCENT);

    if (SCREEN_H < 180) {
        var halfSW = Math.floor((STATS_W - 4) / 2);
        drawCardShell(STATS_X, SCORE_Y, halfSW, SCORE_H, "SCORE", COLOR_YELLOW);
        drawCardShell(STATS_X + halfSW + 4, BEST_Y, halfSW, BEST_H, "BEST", COLOR_MAGENTA);
    } else {
        drawCardShell(STATS_X, SCORE_Y, STATS_W, SCORE_H, "SCORE", COLOR_YELLOW);
        drawCardShell(STATS_X, BEST_Y, STATS_W, BEST_H, "BEST", COLOR_MAGENTA);
    }

    drawCardShell(STATS_X, LVL_Y, STATS_W, LVL_H, "LEVEL", COLOR_GREEN);

    lastStatScore = -1;
    lastStatBest = -1;
    lastStatLines = -1;
    lastStatNext = "";

    drawTouchControls();
}

function drawBtnIcon(id, cx, cy, col, bgCol) {
    if (id === "left") {
        drawTriScreen(cx - 8, cy, cx + 1, cy - 7, cx + 1, cy + 7, col);
        G.fillRect(cx + 1, cy - 3, 7, 7, col);
    } else if (id === "right") {
        drawTriScreen(cx + 8, cy, cx - 1, cy - 7, cx - 1, cy + 7, col);
        G.fillRect(cx - 7, cy - 3, 7, 7, col);
    } else if (id === "soft") {
        drawTriScreen(cx, cy + 8, cx - 7, cy - 1, cx + 7, cy - 1, col);
        G.fillRect(cx - 3, cy - 7, 7, 7, col);
    } else if (id === "hard") {
        drawTriScreen(cx, cy - 1, cx - 7, cy - 8, cx + 7, cy - 8, col);
        drawTriScreen(cx, cy + 8, cx - 7, cy + 1, cx + 7, cy + 1, col);
    } else if (id === "rotate") {
        G.fillCircle(cx, cy, 8, col);
        G.fillCircle(cx, cy, 5, bgCol);
        G.fillRect(cx + 1, cy - 1, 9, 7, bgCol);
        drawTriScreen(cx + 6, cy + 2, cx + 2, cy - 4, cx + 10, cy - 4, col);
    }
}

function drawTouchControls() {
    if (!HAS_TOUCH_HUD) return;
    for (var i = 0; i < BTNS.length; i++) {
        var b = BTNS[i];
        var isDown = (activeTouchBtn === b.id);
        var bgCol = isDown ? b.accent : COLOR_BTN_BG;
        var fgCol = isDown ? COLOR_BG : COLOR_TEXT_HEAD;
        var bdrCol = isDown ? COLOR_WHITE : b.accent;

        G.fillRoundRect(b.x, b.y, b.w, b.h, 6, bgCol);
        if (!isDown) {
            if (typeof G.drawFastHLine === "function") {
                G.drawFastHLine(b.x + 4, b.y + 1, b.w - 8, COLOR_BTN_HI);
            }
            G.fillRect(b.x + 3, b.y + b.h - 3, b.w - 6, 2, COLOR_BTN_SHD);
        }
        G.drawRoundRect(b.x, b.y, b.w, b.h, 6, bdrCol);

        drawBtnIcon(b.id, b.x + (b.w >> 1), b.y + (b.h >> 1) - (isDown ? 0 : 1), fgCol, bgCol);
    }
}

function drawStats() {
    var fontVal = (SCREEN_H < 180) ? 1 : 2;
    var valOffY = (SCREEN_H < 180) ? 14 : 17;

    if (score !== lastStatScore) {
        lastStatScore = score;
        var scW = (SCREEN_H < 180) ? (Math.floor((STATS_W - 4) / 2) - 10) : (STATS_W - 12);
        G.fillRect(STATS_X + 7, SCORE_Y + valOffY, scW, 18, COLOR_PANEL);
        G.setTextColor(COLOR_YELLOW, COLOR_PANEL);
        G.drawString(String(score), STATS_X + 8, SCORE_Y + valOffY, fontVal);
    }

    if (highScore !== lastStatBest) {
        lastStatBest = highScore;
        if (SCREEN_H < 180) {
            var halfSW = Math.floor((STATS_W - 4) / 2);
            G.fillRect(STATS_X + halfSW + 10, BEST_Y + valOffY, halfSW - 12, 18, COLOR_PANEL);
            G.setTextColor(COLOR_MAGENTA, COLOR_PANEL);
            G.drawString(String(highScore), STATS_X + halfSW + 10, BEST_Y + valOffY, fontVal);
        } else {
            G.fillRect(STATS_X + 7, BEST_Y + valOffY, STATS_W - 12, 18, COLOR_PANEL);
            G.setTextColor(COLOR_MAGENTA, COLOR_PANEL);
            G.drawString(String(highScore), STATS_X + 8, BEST_Y + valOffY, fontVal);
        }
    }

    if (lines !== lastStatLines) {
        lastStatLines = lines;
        G.fillRect(STATS_X + 7, LVL_Y + valOffY, STATS_W - 12, LVL_H - valOffY - 4, COLOR_PANEL);
        G.setTextColor(COLOR_TEXT_HEAD, COLOR_PANEL);
        G.drawString(String(level) + " (" + String(lines) + "L)", STATS_X + 8, LVL_Y + valOffY, fontVal);

        if (LVL_H >= 46) {
            var barX = STATS_X + 8;
            var barY = LVL_Y + LVL_H - 12;
            var barW = STATS_W - 14;
            var prog = lines % 10;
            var fillW = Math.floor((barW - 2) * (prog / 10));
            G.fillRect(barX, barY, barW, 6, COLOR_PANEL_ALT);
            G.drawRect(barX, barY, barW, 6, COLOR_BORDER);
            if (fillW > 0) G.fillRect(barX + 1, barY + 1, fillW, 4, COLOR_GREEN);
        }
    }

    if (nextPieceName !== lastStatNext) {
        lastStatNext = nextPieceName;
        G.fillRect(STATS_X + 6, NEXT_Y + 14, STATS_W - 10, NEXT_H - 18, COLOR_PANEL);
        if (nextPieceName && TETROMINOES[nextPieceName]) {
            var nextMatrix = TETROMINOES[nextPieceName][0];
            var miniCell = (SCREEN_H < 180) ? 6 : 8;
            var boxW = nextMatrix[0].length * miniCell;
            var boxH = nextMatrix.length * miniCell;
            var offX = STATS_X + ((STATS_W - boxW) >> 1) + 2;
            var offY = NEXT_Y + 14 + (((NEXT_H - 18) - boxH) >> 1);
            for (var r = 0; r < nextMatrix.length; r++) {
                for (var c = 0; c < nextMatrix[r].length; c++) {
                    if (nextMatrix[r][c] !== 0) {
                        drawBeveledBlockScreen(offX + c * miniCell, offY + r * miniCell, nextMatrix[r][c], miniCell);
                    }
                }
            }
        }
    }
}

function renderWellBackgroundSlice() {
    if (camTilt <= 0.03) {
        bFillRect(0, 0, BOARD_W, BOARD_H, COLOR_PANEL);
        var r, c, gyDot;
        for (r = 1; r < ROWS; r++) {
            gyDot = r * CELL;
            if (gyDot < curSliceY || gyDot >= curSliceY + curSliceH) continue;
            for (c = 1; c < COLS; c++) {
                bDrawPixel(c * CELL, gyDot, COLOR_GRID_DOT);
            }
        }
        return;
    }

    var vx = BOARD_W * 0.5;
    var vy = BOARD_H * 0.14;
    var d = 0.095 * camTilt;
    var bx0 = vx * d;
    var by0 = vy * d;
    var bx1 = BOARD_W + (vx - BOARD_W) * d;
    var by1 = BOARD_H + (vy - BOARD_H) * d;

    bFillRect(0, 0, BOARD_W, BOARD_H, COLOR_WELL_BACK);
    bFillQuad(0, 0, BOARD_W, 0, bx1, by0, bx0, by0, COLOR_BEZEL);
    bFillQuad(0, 0, bx0, by0, bx0, by1, 0, BOARD_H, COLOR_WELL_SIDE);
    bFillQuad(BOARD_W, 0, bx1, by0, bx1, by1, BOARD_W, BOARD_H, COLOR_WELL_SIDE);
    bFillQuad(0, BOARD_H, bx0, by1, bx1, by1, BOARD_W, BOARD_H, COLOR_WELL_FLOOR);

    bDrawLine(0, 0, bx0, by0, COLOR_BORDER);
    bDrawLine(BOARD_W - 1, 0, bx1, by0, COLOR_BORDER);
    bDrawLine(0, BOARD_H - 1, bx0, by1, COLOR_BORDER);
    bDrawLine(BOARD_W - 1, BOARD_H - 1, bx1, by1, COLOR_BORDER);
    bDrawRect(bx0, by0, Math.max(2, bx1 - bx0), Math.max(2, by1 - by0), COLOR_BORDER);

    var r3, c3, gx, gy, bpx, bpy;
    for (r3 = 1; r3 < ROWS; r3++) {
        gy = r3 * CELL;
        bpy = gy + (vy - gy) * d;
        if (bpy < curSliceY || bpy >= curSliceY + curSliceH) continue;
        for (c3 = 1; c3 < COLS; c3++) {
            gx = c3 * CELL;
            bpx = gx + (vx - gx) * d;
            bDrawPixel(bpx, bpy, COLOR_GRID_DOT);
        }
    }
}

function drawGridRowSlice(r, shape, ghostY) {
    var ci, c, cellVal, sr, sc, gy, gx;
    for (ci = 0; ci < COLS; ci++) {
        c = COL_PAINT_ORDER[ci];
        cellVal = grid[r][c];
        if (cellVal !== 0) {
            drawBlock2D3D(c, r, cellVal);
            continue;
        }
        if (gameState === "PLAYING" && currentPiece && shape) {
            sr = r - pieceY;
            sc = c - pieceX;
            if (sr >= 0 && sr < shape.length && sc >= 0 && sc < shape[sr].length && shape[sr][sc] !== 0) {
                drawBlock2D3D(c, r, shape[sr][sc]);
                continue;
            }
            if (ghostY !== pieceY) {
                gy = r - ghostY;
                gx = c - pieceX;
                if (gy >= 0 && gy < shape.length && gx >= 0 && gx < shape[gy].length && shape[gy][gx] !== 0) {
                    drawGhostBlock(c, r, shape[gy][gx]);
                }
            }
        }
    }
}

function renderBoardSlice() {
    renderWellBackgroundSlice();

    var shape = (gameState === "PLAYING" && currentPiece) ? currentPiece.rotations[pieceRot] : null;
    var ghostY = (shape !== null) ? getGhostY() : pieceY;

    if (camTilt <= 0.03) {
        var r;
        for (r = 0; r < ROWS; r++) {
            drawGridRowSlice(r, shape, ghostY);
        }
        return;
    }

    var vyRow = Math.floor((BOARD_H * 0.14) / CELL);
    var rb;
    for (rb = ROWS - 1; rb >= vyRow; rb--) {
        drawGridRowSlice(rb, shape, ghostY);
    }
    for (rb = 0; rb < vyRow; rb++) {
        drawGridRowSlice(rb, shape, ghostY);
    }
}

function drawBoard() {
    if (hasBoardSprite) {
        for (curSliceY = 0; curSliceY < BOARD_H; curSliceY += SLICE_H) {
            curSliceH = Math.min(SLICE_H, BOARD_H - curSliceY);
            G.bindSprite(true);
            renderBoardSlice();
            G.bindSprite(false);
            G.pushSprite(BOARD_X, BOARD_Y + curSliceY);
        }
    } else {
        curSliceY = 0;
        curSliceH = BOARD_H;
        renderBoardSlice();
    }
}

function drawOverlay() {
    var mw = Math.min(SCREEN_W - 24, 204);
    var mh = Math.min(SCREEN_H - 20, 114);
    var mx = (SCREEN_W - mw) >> 1;
    var my = (SCREEN_H - mh) >> 1;
    var midX = SCREEN_W >> 1;

    if (gameState === "GAMEOVER") {
        G.fillRoundRect(mx, my, mw, mh, 8, COLOR_BEZEL);
        G.drawRoundRect(mx, my, mw, mh, 8, COLOR_RED);
        G.fillRect(mx + 10, my + 2, mw - 20, 2, COLOR_RED);

        G.setTextColor(COLOR_RED, COLOR_BEZEL);
        drawTextCentered("GAME OVER", midX, my + 12, 4);

        if (isNewBest && score > 0) {
            G.setTextColor(COLOR_YELLOW, COLOR_BEZEL);
            drawTextCentered("NEW BEST!", midX, my + 42, 1);
        }
        G.setTextColor(COLOR_TEXT_HEAD, COLOR_BEZEL);
        drawTextCentered("SCORE: " + String(score) + "  LV:" + String(level), midX, my + 56, 2);

        G.fillRoundRect(midX - 58, my + mh - 30, 116, 22, 6, COLOR_ACCENT);
        G.setTextColor(COLOR_BG, COLOR_ACCENT);
        drawTextCentered("PLAY AGAIN", midX, my + mh - 26, 2);
    } else if (gameState === "TITLE") {
        G.fillRoundRect(mx, my, mw, mh, 8, COLOR_BEZEL);
        G.drawRoundRect(mx, my, mw, mh, 8, COLOR_ACCENT);

        for (var i = 1; i <= 7; i++) {
            G.fillRect(midX - 42 + (i - 1) * 12, my + 8, 9, 4, PIECE_COLORS[i]);
        }

        G.setTextColor(COLOR_ACCENT, COLOR_BEZEL);
        drawTextCentered("NEON TETRIS", midX, my + 20, 4);

        G.setTextColor(COLOR_YELLOW, COLOR_BEZEL);
        drawTextCentered("BEST: " + String(highScore), midX, my + 50, 2);
        G.setTextColor(COLOR_TEXT_MUTED, COLOR_BEZEL);
        drawTextCentered("0/M or [3D]: Toggle 2D/3D", midX, my + 68, 1);

        G.fillRoundRect(midX - 62, my + mh - 28, 124, 21, 6, COLOR_ACCENT);
        G.setTextColor(COLOR_BG, COLOR_ACCENT);
        drawTextCentered("TAP / 5 START", midX, my + mh - 24, 2);
    } else if (gameState === "PAUSED") {
        var pw = 136, ph = 52;
        var px = (SCREEN_W - pw) >> 1;
        var py = (SCREEN_H - ph) >> 1;
        G.fillRoundRect(px, py, pw, ph, 8, COLOR_BEZEL);
        G.drawRoundRect(px, py, pw, ph, 8, COLOR_YELLOW);
        G.setTextColor(COLOR_YELLOW, COLOR_BEZEL);
        drawTextCentered("PAUSED", midX, py + 10, 2);
        G.setTextColor(COLOR_TEXT_MUTED, COLOR_BEZEL);
        drawTextCentered("Tap or P to Resume", midX, py + 32, 1);
    }
}

function drawScene() {
    drawBoard();
    drawStats();
    if (gameState !== "PLAYING") {
        drawOverlay();
    }
}

// ----------------------------------------------------------------------------
// 8. Movement Actions & Mode Toggle
// ----------------------------------------------------------------------------
function toggle2D3D() {
    is3DMode = !is3DMode;
    drawModeButton();
}

function moveLeft() {
    if (gameState !== "PLAYING") return;
    if (!checkCollision(pieceX - 1, pieceY, pieceRot)) {
        pieceX--;
        drawBoard();
    }
}

function moveRight() {
    if (gameState !== "PLAYING") return;
    if (!checkCollision(pieceX + 1, pieceY, pieceRot)) {
        pieceX++;
        drawBoard();
    }
}

function rotatePiece() {
    if (gameState !== "PLAYING" || !currentPiece) return;
    var nrot = (pieceRot + 1) % currentPiece.rotations.length;
    var kicks = [0, -1, 1, -2, 2];
    for (var i = 0; i < kicks.length; i++) {
        if (!checkCollision(pieceX + kicks[i], pieceY, nrot)) {
            pieceX += kicks[i];
            pieceRot = nrot;
            drawBoard();
            return;
        }
    }
}

function softDrop() {
    if (gameState !== "PLAYING") return false;
    if (!checkCollision(pieceX, pieceY + 1, pieceRot)) {
        pieceY++;
        score += 1;
        drawBoard();
        drawStats();
        return true;
    } else {
        lockPiece();
        return false;
    }
}

function hardDrop() {
    if (gameState !== "PLAYING") return;
    var dropCount = 0;
    while (!checkCollision(pieceX, pieceY + 1, pieceRot)) {
        pieceY++;
        dropCount++;
    }
    score += dropCount * 2;
    lockPiece();
}

function togglePause(now) {
    if (gameState === "PLAYING") {
        gameState = "PAUSED";
        drawPauseButton();
        drawOverlay();
    } else if (gameState === "PAUSED") {
        gameState = "PLAYING";
        lastDropTime = now;
        drawMainLayout();
        drawScene();
    }
}

function startNewGame() {
    resetGrid();
    score = 0;
    lines = 0;
    level = 1;
    isNewBest = false;
    dropInterval = 700;
    gameState = "PLAYING";

    nextPieceName = randShapeName();
    spawnPiece();
    lastDropTime = nowMs();

    drawMainLayout();
    drawScene();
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
        if (typeof Keyboard.isAvailable === "function" && !Keyboard.isAvailable()) {
            return "";
        }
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
        if (typeof Keyboard.read === "function") ev = Keyboard.read();
        else if (typeof Keyboard.getKey === "function") ev = Keyboard.getKey();
    } else if (typeof System !== "undefined" && typeof System.getKey === "function") {
        ev = System.getKey();
    }
    if (!ev) return "";
    if (typeof ev === "object") {
        if (ev.name) return String(ev.name);
        if (ev.key) return String(ev.key);
        if (ev.char) return String(ev.char);
        if (typeof ev.code === "number" && ev.code > 0) return String.fromCharCode(ev.code);
        return "";
    }
    return String(ev);
}

function handleInput(now) {
    var t = readTouch();
    if (!t) {
        touchWasDown = false;
        if (activeTouchBtn) {
            activeTouchBtn = null;
            drawTouchControls();
        }
    } else {
        var tx = t.x;
        var ty = t.y;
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
                togglePause(now);
                return;
            }
            if (tx >= MODE_BTN.x - 2 && tx <= MODE_BTN.x + MODE_BTN.w + 2 &&
                ty >= MODE_BTN.y - 2 && ty <= MODE_BTN.y + MODE_BTN.h + 2) {
                toggle2D3D();
                return;
            }
            if (gameState === "TITLE" || gameState === "GAMEOVER") {
                startNewGame();
                return;
            }
            if (gameState === "PAUSED") {
                togglePause(now);
                return;
            }
        }

        if (gameState === "PLAYING") {
            var hitBtn = false;
            if (HAS_TOUCH_HUD) {
                for (var i = 0; i < BTNS.length; i++) {
                    var b = BTNS[i];
                    if (tx >= b.x && tx <= b.x + b.w && ty >= b.y && ty <= b.y + b.h) {
                        hitBtn = true;
                        if (activeTouchBtn !== b.id) {
                            activeTouchBtn = b.id;
                            drawTouchControls();
                        }
                        if (b.id === "rotate" || b.id === "hard") {
                            if (isNewTap) {
                                if (b.id === "rotate") rotatePiece();
                                else hardDrop();
                            }
                        } else if (isNewTap || (now - lastTouchRepeat >= 115)) {
                            lastTouchRepeat = now;
                            if (b.id === "left") moveLeft();
                            else if (b.id === "right") moveRight();
                            else if (b.id === "soft") softDrop();
                        }
                        break;
                    }
                }
            }

            if (!hitBtn && ty >= BOARD_Y && ty <= BOARD_Y + BOARD_H && tx >= BOARD_X && tx <= BOARD_X + BOARD_W) {
                if (isNewTap || (now - lastTouchRepeat >= 130)) {
                    lastTouchRepeat = now;
                    if (ty < BOARD_Y + Math.floor(BOARD_H * 0.32)) {
                        if (isNewTap) rotatePiece();
                    } else if (ty > BOARD_Y + Math.floor(BOARD_H * 0.72)) {
                        softDrop();
                    } else if (tx < BOARD_X + (BOARD_W >> 1)) {
                        moveLeft();
                    } else {
                        moveRight();
                    }
                }
            }
        }
    }

    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d) {
            var tdx = Number(d.dx) || 0;
            var tdy = Number(d.dy) || 0;
            if (Math.abs(tdx) > Math.abs(tdy)) {
                if (tdx < 0) moveLeft();
                else if (tdx > 0) moveRight();
            } else if (tdy !== 0) {
                if (tdy < 0) rotatePiece();
                else softDrop();
            }
        }
        var tbClick = (typeof Trackball.isClicked === "function") ? !!Trackball.isClicked() : false;
        if (tbClick && !_tbClickDown) {
            if (gameState === "TITLE" || gameState === "GAMEOVER") startNewGame();
            else if (gameState === "PAUSED") togglePause(now);
            else if (gameState === "PLAYING") hardDrop();
        }
        _tbClickDown = tbClick;
    }

    var key = readKeyString();
    if (key) {
        var low = key.toLowerCase();
        if (low === "q" || low === "escape" || low === "esc" || key === "\x1b") {
            shouldExit = true;
            return;
        }
        if (key === "0" || low === "m") {
            toggle2D3D();
            return;
        }
        if (low === "p") {
            togglePause(now);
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
                togglePause(now);
            }
            return;
        }

        if (key === "4" || low === "a" || low === "left" || low === "arrowleft" || low === "key_left") {
            moveLeft();
        } else if (key === "6" || low === "d" || low === "right" || low === "arrowright" || low === "key_right") {
            moveRight();
        } else if (key === "2" || low === "w" || low === "r" || low === "up" || low === "arrowup" || low === "key_up") {
            rotatePiece();
        } else if (key === "8" || low === "s" || low === "down" || low === "arrowdown" || low === "key_down") {
            softDrop();
        } else if (key === "5" || low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " ") {
            hardDrop();
        }
    }
}

// ----------------------------------------------------------------------------
// 10. Execution & Main Game Loop
// ----------------------------------------------------------------------------
function main() {
    setupLayout();
    loadHighScore();
    initBoardSprite();
    resetGrid();

    drawMainLayout();
    drawScene();

    var frameStart, now, elapsed, waitMs, targetTilt;
    while (!shouldExit) {
        frameStart = nowMs();
        handleInput(frameStart);
        if (shouldExit) break;

        targetTilt = is3DMode ? 1.0 : 0.0;
        if (Math.abs(targetTilt - camTilt) > 0.005) {
            camTilt += (targetTilt - camTilt) * 0.25;
            if (Math.abs(targetTilt - camTilt) <= 0.02) camTilt = targetTilt;
            drawScene();
        }

        if (gameState === "PLAYING") {
            now = nowMs();
            if (now - lastDropTime >= dropInterval) {
                lastDropTime = now;
                softDrop();
            }
        }

        elapsed = nowMs() - frameStart;
        waitMs = (elapsed >= 0 && elapsed < 20) ? (20 - elapsed) : 1;
        System.delay(waitMs);
    }

    releaseBoardSprite();
    if (typeof System !== "undefined" && typeof System.exit === "function") {
        System.exit();
    }
}

main();
