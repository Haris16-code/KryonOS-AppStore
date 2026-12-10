// ============================================================================
// KryonOS Crossy Road Pro (KryonOS v3.0 Compatible)
// Author: shifat100
// Package: com.shifat100.crossyroad
// ============================================================================

var FM = (typeof FastMath !== "undefined") ? FastMath : Math;

// ----------------------------------------------------------------------------
// 1. কালার প্যালেট (RGB565) & অপ্টিমাইজড ক্যাশড কালার
// ----------------------------------------------------------------------------
function makeColor(r, g, b) {
    if (typeof System !== "undefined" && typeof System.color === "function") {
        return System.color(r, g, b);
    }
    return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3);
}

var C_BLACK         = 0x0000;
var C_WHITE         = 0xFFFF;
var C_BG_DARK       = makeColor(12, 14, 22);
var C_PANEL_BG      = makeColor(20, 24, 38);
var C_BORDER        = makeColor(45, 55, 80);
var C_GOLD          = makeColor(255, 215, 0);
var C_CYAN          = makeColor(0, 220, 255);
var C_RED           = makeColor(255, 55, 75);
var C_TEXT_MUTED    = makeColor(160, 170, 190);

// Player colors
var C_PLY_SHADOW    = makeColor(20, 24, 30);
var C_PLY_BELLY     = makeColor(210, 215, 225);
var C_PLY_BEAK_SHD  = makeColor(200, 130, 0);
var C_PLY_WING      = makeColor(220, 225, 235);

// Terrain: Grass & Trees
var C_GRASS_TOP     = makeColor(92, 178, 58);
var C_GRASS_SIDE    = makeColor(68, 142, 42);
var C_GRASS_SPEC    = makeColor(120, 205, 80);
var C_TREE_TOP      = makeColor(38, 118, 52);
var C_TREE_SIDE     = makeColor(24, 82, 36);
var C_TREE_HIGHLIGHT= makeColor(55, 155, 75);
var C_TREE_SHADOW   = makeColor(42, 95, 34);

// Terrain: Road & Traffic
var C_ROAD_TOP      = makeColor(46, 50, 62);
var C_ROAD_SIDE     = makeColor(32, 35, 44);
var C_ROAD_LINE     = makeColor(225, 230, 240);
var C_CURB_WHITE    = makeColor(200, 205, 215);
var C_CURB_RED      = makeColor(190, 40, 50);

// Terrain: River & Logs
var C_WATER_DEEP    = makeColor(26, 105, 210);
var C_WATER_SURF    = makeColor(45, 140, 240);
var C_WATER_FOAM    = makeColor(140, 210, 255);
var C_LOG_TOP       = makeColor(142, 92, 54);
var C_LOG_SIDE      = makeColor(98, 62, 34);
var C_LOG_RING      = makeColor(178, 122, 78);
var C_LOG_BARK      = makeColor(165, 108, 62);

// Terrain: Railroad
var C_BALLAST       = makeColor(62, 58, 54);
var C_TIE_WOOD      = makeColor(88, 62, 44);
var C_RAIL_STEEL    = makeColor(185, 192, 205);
var C_RAIL_SHINE    = makeColor(240, 245, 255);
var C_TRAIN_TOP     = makeColor(230, 42, 42);
var C_TRAIN_SIDE    = makeColor(160, 24, 24);
var C_TRAIN_WIN     = makeColor(30, 36, 50);

// Vehicles
var VEHICLE_PALETTES = [
    { top: makeColor(235, 55, 65),  side: makeColor(165, 30, 42),  glass: makeColor(140, 215, 255) },
    { top: makeColor(248, 195, 28), side: makeColor(182, 138, 16), glass: makeColor(130, 200, 240) },
    { top: makeColor(42, 145, 240), side: makeColor(24, 95, 175),  glass: makeColor(175, 230, 255) },
    { top: makeColor(165, 75, 235), side: makeColor(112, 42, 168), glass: makeColor(130, 200, 240) },
    { top: makeColor(245, 120, 30), side: makeColor(175, 78, 16),  glass: makeColor(140, 215, 255) }
];

// Modern Button Styling
var C_BTN_REST      = makeColor(22, 28, 44);
var C_BTN_BORDER    = makeColor(45, 60, 92);
var C_BTN_ACTIVE    = makeColor(0, 180, 230);
var C_BTN_ICON      = makeColor(210, 225, 250);

// ----------------------------------------------------------------------------
// 2. রেসপনসিভ স্ক্রিন ও গ্রিড ডাইমেনশন
// ----------------------------------------------------------------------------
var SCREEN_W     = 240;
var SCREEN_H     = 320;
var HEADER_H     = 24;
var COLS         = 10;
var CELL_SIZE    = 24;
var VISIBLE_ROWS = 10;
var GAME_X       = 0;
var GAME_Y       = 24;
var GAME_W       = 240;
var GAME_H       = 240;
var SLICE_H      = 30;
var HAS_TOUCH_HUD = true;
var BTN_CONFIG   = [];

function detectScreenSize() {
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

function setupResponsiveLayout() {
    detectScreenSize();
    BTN_CONFIG = [];

    if (SCREEN_H < 180) {
        // Compact landscape (e.g. Cardputer 240x135) - keyboard driven
        HAS_TOUCH_HUD = false;
        HEADER_H = 20;
        COLS = 15;
        CELL_SIZE = Math.max(12, Math.floor(SCREEN_W / COLS));
        GAME_W = COLS * CELL_SIZE;
        VISIBLE_ROWS = Math.max(6, Math.floor((SCREEN_H - HEADER_H - 2) / CELL_SIZE));
        GAME_H = VISIBLE_ROWS * CELL_SIZE;
        GAME_X = (SCREEN_W - GAME_W) >> 1;
        GAME_Y = HEADER_H + ((SCREEN_H - HEADER_H - GAME_H) >> 1);
        SLICE_H = Math.min(28, GAME_H);
    } else if (SCREEN_W > SCREEN_H) {
        // Landscape (e.g. 320x240 T-Deck Plus / CYD)
        HAS_TOUCH_HUD = true;
        HEADER_H = 24;
        var availH = SCREEN_H - HEADER_H - 4;
        COLS = 10;
        CELL_SIZE = Math.min(22, Math.floor(availH / 10));
        VISIBLE_ROWS = 10;
        GAME_W = COLS * CELL_SIZE;
        GAME_H = VISIBLE_ROWS * CELL_SIZE;
        GAME_X = 2;
        GAME_Y = HEADER_H + ((SCREEN_H - HEADER_H - GAME_H) >> 1);
        SLICE_H = 30;

        // Right-side D-Pad
        var padX = GAME_X + GAME_W + 6;
        var padW = SCREEN_W - padX - 4;
        var btnW = Math.floor((padW - 4) / 2);
        var btnH = Math.min(54, Math.floor((GAME_H - 12) / 3));
        var padMidX = padX + ((padW - btnW) >> 1);
        var padTopY = GAME_Y + ((GAME_H - (btnH * 3 + 12)) >> 1);

        BTN_CONFIG.push({ id: "up",    x: padMidX,          y: padTopY,                 w: btnW, h: btnH, dir: "up" });
        BTN_CONFIG.push({ id: "left",  x: padX,             y: padTopY + btnH + 6,      w: btnW, h: btnH, dir: "left" });
        BTN_CONFIG.push({ id: "right", x: padX + btnW + 4,  y: padTopY + btnH + 6,      w: btnW, h: btnH, dir: "right" });
        BTN_CONFIG.push({ id: "down",  x: padMidX,          y: padTopY + btnH * 2 + 12, w: btnW, h: btnH, dir: "down" });
    } else {
        // Portrait (e.g. 240x320)
        HAS_TOUCH_HUD = true;
        HEADER_H = 24;
        var hudH = 50;
        COLS = 10;
        CELL_SIZE = Math.floor(SCREEN_W / COLS);
        GAME_W = COLS * CELL_SIZE;
        VISIBLE_ROWS = Math.max(8, Math.floor((SCREEN_H - HEADER_H - hudH - 2) / CELL_SIZE));
        GAME_H = VISIBLE_ROWS * CELL_SIZE;
        GAME_X = (SCREEN_W - GAME_W) >> 1;
        GAME_Y = HEADER_H;
        SLICE_H = 30;

        var pHudY = GAME_Y + GAME_H + 4;
        var pBtnH = Math.min(46, SCREEN_H - pHudY - 4);
        var gap = 6;
        var pBtnW = Math.floor((SCREEN_W - 12 - gap * 3) / 4);
        BTN_CONFIG.push({ id: "left",  x: 6,                        y: pHudY, w: pBtnW, h: pBtnH, dir: "left" });
        BTN_CONFIG.push({ id: "up",    x: 6 + (pBtnW + gap),        y: pHudY, w: pBtnW, h: pBtnH, dir: "up" });
        BTN_CONFIG.push({ id: "down",  x: 6 + (pBtnW + gap) * 2,    y: pHudY, w: pBtnW, h: pBtnH, dir: "down" });
        BTN_CONFIG.push({ id: "right", x: 6 + (pBtnW + gap) * 3,    y: pHudY, w: pBtnW, h: pBtnH, dir: "right" });
    }
}

// ----------------------------------------------------------------------------
// 3. স্টেট ভেরিয়েবলস
// ----------------------------------------------------------------------------
var playerCol       = 4;
var playerRow       = 0;
var playerX         = 0;
var isHopping       = false;
var hopStartTime    = 0;
var hopDuration     = 110;
var hopOriginX      = 0;
var hopTargetX      = 0;
var hopFromRow      = 0;

var cameraRow       = 0.0;
var score           = 0;
var highScore       = 0;
var lastShownScore  = -1;
var lastShownHi     = -1;
var gameState       = "TITLE"; // 'TITLE', 'PLAYING', 'DYING', 'GAMEOVER'
var lastDeathReason = "";
var deathStartTime  = 0;
var gameOverShownAt = 0;

var rowsPool        = [];
var lastTickTime    = 0;
var lastTouchRepeat = 0;
var touchWasDown    = false;
var activeBtnId     = null;
var idleTimerStart  = 0;
var MAX_IDLE_MS     = 16000;
var animTick        = 0;

var hasDoubleBuffer = false;
var shouldExit      = false;
var _tbClickDown    = false;

// Slice / viewport drawing offsets
var gOffX = 0;
var gOffY = 0;
var gClipMinY = 0;
var gClipMaxY = 240;

// ----------------------------------------------------------------------------
// 4. হাই-স্কোর পারসিস্টেন্স ও সিস্টেম হেল্পারস
// ----------------------------------------------------------------------------
function nowMs() {
    if (typeof System !== "undefined" && typeof System.millis === "function") {
        return System.millis();
    }
    return Date.now();
}

function loadHighScore() {
    try {
        if (typeof FS !== "undefined" && FS.exists("highscore.json")) {
            var raw = FS.readTextFile("highscore.json");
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
            FS.writeTextFile("highscore.json", JSON.stringify({ highScore: highScore }));
        }
    } catch (e) {}
}

function initSpriteBuffer() {
    var bufH = Math.min(SLICE_H, GAME_H);
    if (typeof System.createSprite === "function" && typeof System.bindSprite === "function" && typeof System.pushSprite === "function") {
        try {
            if (System.createSprite(GAME_W, bufH)) {
                hasDoubleBuffer = true;
                return;
            }
        } catch (e) {}
    }
    hasDoubleBuffer = false;
}

function releaseSpriteBuffer() {
    if (hasDoubleBuffer) {
        try { System.bindSprite(false); } catch (e) {}
        if (typeof System.deleteSprite === "function") {
            try { System.deleteSprite(); } catch (e) {}
        }
        hasDoubleBuffer = false;
    }
}

// ----------------------------------------------------------------------------
// 5. ক্লিপড ও স্লাইস-অ্যাওয়্যার গ্রাফিক্স প্রিমিটিভস
// ----------------------------------------------------------------------------
function gFillRect(x, y, w, h, c) {
    var ix = x | 0;
    var iy = y | 0;
    var iw = w | 0;
    var ih = h | 0;
    if (iw <= 0 || ih <= 0) return;
    if (iy + ih <= gClipMinY || iy >= gClipMaxY) return;
    if (ix < 0) { iw += ix; ix = 0; }
    if (ix + iw > GAME_W) iw = GAME_W - ix;
    if (iw <= 0) return;
    System.fillRect(ix + gOffX, iy + gOffY, iw, ih, c);
}

function gFillRoundRect(x, y, w, h, r, c) {
    var iy = y | 0;
    var ih = h | 0;
    if (w <= 0 || ih <= 0) return;
    if (iy + ih <= gClipMinY || iy >= gClipMaxY) return;
    if (typeof System.fillRoundRect === "function") {
        System.fillRoundRect((x | 0) + gOffX, iy + gOffY, w | 0, ih, r | 0, c);
    } else {
        gFillRect(x, y, w, h, c);
    }
}

function gDrawRoundRect(x, y, w, h, r, c) {
    var iy = y | 0;
    var ih = h | 0;
    if (w <= 0 || ih <= 0) return;
    if (iy + ih <= gClipMinY || iy >= gClipMaxY) return;
    if (typeof System.drawRoundRect === "function") {
        System.drawRoundRect((x | 0) + gOffX, iy + gOffY, w | 0, ih, r | 0, c);
    } else if (typeof System.drawRect === "function") {
        System.drawRect((x | 0) + gOffX, iy + gOffY, w | 0, ih, c);
    }
}

function gDrawFastHLine(x, y, w, c) {
    var ix = x | 0;
    var iy = y | 0;
    var iw = w | 0;
    if (iy < gClipMinY || iy >= gClipMaxY || iw <= 0) return;
    if (ix < 0) { iw += ix; ix = 0; }
    if (ix + iw > GAME_W) iw = GAME_W - ix;
    if (iw <= 0) return;
    if (typeof System.drawFastHLine === "function") {
        System.drawFastHLine(ix + gOffX, iy + gOffY, iw, c);
    } else {
        System.fillRect(ix + gOffX, iy + gOffY, iw, 1, c);
    }
}

function gDrawFastVLine(x, y, h, c) {
    var ix = x | 0;
    var iy = y | 0;
    var ih = h | 0;
    if (ix < 0 || ix >= GAME_W || ih <= 0) return;
    if (iy + ih <= gClipMinY || iy >= gClipMaxY) return;
    if (typeof System.drawFastVLine === "function") {
        System.drawFastVLine(ix + gOffX, iy + gOffY, ih, c);
    } else {
        System.fillRect(ix + gOffX, iy + gOffY, 1, ih, c);
    }
}

function gFillCircle(x, y, r, c) {
    r = r | 0;
    if (r <= 0) return;
    var iy = y | 0;
    if (iy + r < gClipMinY || iy - r >= gClipMaxY) return;
    System.fillCircle((x | 0) + gOffX, iy + gOffY, r, c);
}

function gDrawCircle(x, y, r, c) {
    r = r | 0;
    if (r <= 0) return;
    var iy = y | 0;
    if (iy + r < gClipMinY || iy - r >= gClipMaxY) return;
    System.drawCircle((x | 0) + gOffX, iy + gOffY, r, c);
}

function gDrawTextCentered(text, cx, cy, font, fg, bg) {
    var ch = (font === 4) ? 28 : ((font === 2) ? 18 : 12);
    var iy = cy | 0;
    if (iy + ch < gClipMinY || iy >= gClipMaxY) return;

    var str = String(text);
    var charW = 7;
    if (font === 1) charW = 6;
    else if (font === 2) charW = 7.5;
    else if (font === 4) charW = 15;
    var w = Math.floor(str.length * charW);
    var x = Math.floor(cx - (w / 2));

    System.setTextColor(fg, bg);
    System.drawString(str, x + gOffX, iy + gOffY, font);
}

// ----------------------------------------------------------------------------
// 6. প্রসিডিউরাল রো জেনারেশন
// ----------------------------------------------------------------------------
function createRowData(index) {
    var startCol = Math.floor(COLS / 2) - 1;
    if (index <= 3) {
        return {
            type: "grass",
            trees: (index === 0) ? [0, 1, COLS - 2, COLS - 1] : (index === 1 ? [0, COLS - 1] : [])
        };
    }

    var rand = FM.random();

    if (rand < 0.30) {
        var treeCols = [];
        for (var c = 0; c < COLS; c++) {
            if (FM.random() < 0.28 && c !== startCol && c !== startCol + 1) {
                treeCols.push(c);
            }
        }
        return { type: "grass", trees: treeCols };
    }
    else if (rand < 0.65) {
        var dir = (FM.random() < 0.5) ? 1 : -1;
        var carCount = 2;
        var spacing = Math.floor(GAME_W / carCount);
        var speed = 0.045 + FM.random() * 0.045;
        var items = [];

        for (var i = 0; i < carCount; i++) {
            var isTruck = (FM.random() < 0.3);
            items.push({
                x: i * spacing + FM.random() * 20,
                w: isTruck ? Math.min(42, Math.floor(GAME_W * 0.18)) : Math.min(26, Math.floor(GAME_W * 0.12)),
                isTruck: isTruck,
                palette: VEHICLE_PALETTES[Math.floor(FM.random() * VEHICLE_PALETTES.length)]
            });
        }
        return { type: "road", dir: dir, speed: speed, items: items };
    }
    else if (rand < 0.88) {
        var rDir = (FM.random() < 0.5) ? 1 : -1;
        var rSpeed = 0.03 + FM.random() * 0.03;
        var logItems = [];
        var logCount = 2;
        var lGap = Math.floor(GAME_W / logCount);

        for (var j = 0; j < logCount; j++) {
            logItems.push({
                x: j * lGap + FM.random() * 15,
                w: Math.floor(GAME_W * 0.23) + Math.floor(FM.random() * 20)
            });
        }
        return { type: "water", dir: rDir, speed: rSpeed, items: logItems };
    }
    else {
        var railDir = (FM.random() < 0.5) ? 1 : -1;
        var trainW = Math.min(175, Math.floor(GAME_W * 0.72));
        return {
            type: "rail",
            dir: railDir,
            trainW: trainW,
            trainTimer: 2500 + FM.random() * 3000,
            trainX: (railDir === 1) ? -(trainW + 25) : (GAME_W + 40),
            trainSpeed: 0.45,
            trainActive: false,
            warning: false
        };
    }
}

function initWorld() {
    rowsPool = [];
    for (var i = 0; i < 35; i++) {
        rowsPool.push(createRowData(i));
    }
}

function verifyRowBuffer(targetRow) {
    while (rowsPool.length <= targetRow + 15) {
        rowsPool.push(createRowData(rowsPool.length));
    }
}

// ----------------------------------------------------------------------------
// 7. গেম স্টেট হ্যান্ডলারস
// ----------------------------------------------------------------------------
function startNewGame() {
    initWorld();
    playerCol       = Math.floor(COLS / 2) - 1;
    playerRow       = 0;
    playerX         = playerCol * CELL_SIZE;
    isHopping       = false;
    cameraRow       = 0.0;
    score           = 0;
    lastShownScore  = -1;
    lastShownHi     = -1;
    gameState       = "PLAYING";
    lastTickTime    = nowMs();
    idleTimerStart  = lastTickTime;
    lastDeathReason = "";
    deathStartTime  = 0;

    drawFullUI();
}

function triggerGameOver(reason) {
    if (gameState === "PLAYING") {
        gameState = "DYING";
        deathStartTime = nowMs();
        lastDeathReason = reason;

        if (score > highScore) {
            highScore = score;
            saveHighScore();
        }
    }
}

// ----------------------------------------------------------------------------
// 8. মুভমেন্ট ও লাফের ফিজিক্স
// ----------------------------------------------------------------------------
function isTileAccessible(c, r) {
    if (c < 0 || c >= COLS || r < 0) return false;
    verifyRowBuffer(r);
    var row = rowsPool[r];
    if (row && row.type === "grass") {
        for (var i = 0; i < row.trees.length; i++) {
            if (row.trees[i] === c) return false;
        }
    }
    return true;
}

function requestHop(dc, dr) {
    if (gameState !== "PLAYING" || isHopping) return;

    var destC = playerCol + dc;
    var destR = playerRow + dr;

    if (isTileAccessible(destC, destR)) {
        isHopping = true;
        hopStartTime = nowMs();
        hopOriginX = playerX;
        hopTargetX = destC * CELL_SIZE;
        hopFromRow = playerRow;

        playerCol = destC;
        playerRow = destR;

        if (playerRow > score) {
            score = playerRow;
            if (score > highScore) {
                highScore = score;
            }
        }
        idleTimerStart = hopStartTime;
    }
}

// ----------------------------------------------------------------------------
// 9. ফিজিক্স আপডেট ও কলিশন ডিটেকশন
// ----------------------------------------------------------------------------
function updatePhysics(dt, now) {
    if (gameState === "DYING") {
        if (now - deathStartTime > 1300) {
            gameState = "GAMEOVER";
            gameOverShownAt = now;
        }
    }

    if (gameState !== "PLAYING" && gameState !== "DYING") return;

    verifyRowBuffer(playerRow);
    animTick += dt;

    var startR = Math.max(0, Math.floor(cameraRow) - 1);
    var endR = Math.min(rowsPool.length, Math.floor(cameraRow) + VISIBLE_ROWS + 2);

    for (var rIdx = startR; rIdx < endR; rIdx++) {
        var r = rowsPool[rIdx];

        if (r.type === "road" || r.type === "water") {
            for (var i = 0; i < r.items.length; i++) {
                var it = r.items[i];
                it.x += r.dir * r.speed * dt;

                if (r.dir === 1 && it.x > GAME_W + 5) {
                    it.x = -it.w;
                } else if (r.dir === -1 && it.x < -it.w) {
                    it.x = GAME_W + 5;
                }
            }
        }
        else if (r.type === "rail") {
            r.trainTimer -= dt;
            if (r.trainTimer <= 1200 && r.trainTimer > 0) {
                r.warning = (Math.floor(r.trainTimer / 120) % 2 === 0);
            } else if (r.trainTimer <= 0) {
                r.trainActive = true;
                r.warning = false;
                r.trainX += r.dir * r.trainSpeed * dt;

                if ((r.dir === 1 && r.trainX > GAME_W + 60) || (r.dir === -1 && r.trainX < -(r.trainW + 40))) {
                    r.trainActive = false;
                    r.trainTimer = 3000 + FM.random() * 3000;
                    r.trainX = (r.dir === 1) ? -(r.trainW + 25) : (GAME_W + 40);
                }
            }
        }
    }

    if (isHopping) {
        var elapsed = now - hopStartTime;
        var progress = elapsed / hopDuration;
        if (progress >= 1.0) {
            isHopping = false;
            playerX = hopTargetX;
        } else {
            playerX = hopOriginX + (hopTargetX - hopOriginX) * progress;
        }
    }

    var targetCam = Math.max(0, playerRow - 3);
    if (targetCam > cameraRow) {
        cameraRow += (targetCam - cameraRow) * 0.2;
    }

    if (gameState === "DYING") return;

    if (playerRow < Math.floor(cameraRow) - 1) {
        triggerGameOver("FELL BEHIND");
        return;
    }

    if (!isHopping) {
        var curRow = rowsPool[playerRow];
        var playerCenter = playerX + (CELL_SIZE / 2);

        if (curRow.type === "road") {
            for (var cIdx = 0; cIdx < curRow.items.length; cIdx++) {
                var car = curRow.items[cIdx];
                if (playerX + 4 < car.x + car.w && playerX + CELL_SIZE - 4 > car.x) {
                    triggerGameOver("SQUASHED BY CAR");
                    return;
                }
            }
        }
        else if (curRow.type === "water") {
            var onLog = false;
            for (var lIdx = 0; lIdx < curRow.items.length; lIdx++) {
                var log = curRow.items[lIdx];
                if (playerCenter >= log.x - 3 && playerCenter <= log.x + log.w + 3) {
                    onLog = true;
                    break;
                }
            }

            if (onLog) {
                playerX += curRow.dir * curRow.speed * dt;
                playerCol = Math.floor((playerX + CELL_SIZE / 2) / CELL_SIZE);

                if (playerX < -8 || playerX > GAME_W - CELL_SIZE + 8) {
                    triggerGameOver("DRIFTED OFF SCREEN");
                    return;
                }
            } else {
                triggerGameOver("DROWNED IN WATER");
                return;
            }
        }
        else if (curRow.type === "rail" && curRow.trainActive) {
            if (playerX + 4 < curRow.trainX + curRow.trainW && playerX + CELL_SIZE - 4 > curRow.trainX) {
                triggerGameOver("HIT BY TRAIN");
                return;
            }
        }
    }

    if (now - idleTimerStart > MAX_IDLE_MS) {
        triggerGameOver("SNATCHED BY EAGLE");
        return;
    }
}

// ----------------------------------------------------------------------------
// 10. রেন্ডারিং ইঞ্জিন
// ----------------------------------------------------------------------------
function drawPlayer(px, py, jumpOffset) {
    var pad = Math.max(1, (CELL_SIZE - 16) >> 1);
    var bx = Math.floor(px) + pad;
    var by = Math.floor(py) + pad - jumpOffset;

    if (gameState === "DYING" || gameState === "GAMEOVER") {
        if (lastDeathReason === "DROWNED IN WATER") {
            gDrawCircle(bx + 8, by + 8, 6, C_WHITE);
            gDrawCircle(bx + 8, by + 8, 10, C_CYAN);
            return;
        } else if (lastDeathReason === "SNATCHED BY EAGLE") {
            return;
        } else {
            gFillRect(bx - 2, by + 12, 20, 5, C_WHITE);
            gFillRect(bx + 5, by + 10, 6, 3, C_RED);
            return;
        }
    }

    if (jumpOffset > 0) {
        gFillRoundRect(bx + 1, Math.floor(py) + pad + 13, 14, 5, 2, C_PLY_SHADOW);
    }

    gFillRoundRect(bx, by, 16, 14, 3, C_WHITE);
    gFillRect(bx, by + 10, 16, 4, C_PLY_BELLY);
    gDrawFastHLine(bx + 2, by, 12, C_WHITE);

    gFillRoundRect(bx + 6, by - 4, 5, 4, 1, C_RED);
    gFillRect(bx + 6, by + 5, 8, 4, C_GOLD);
    gDrawFastHLine(bx + 6, by + 8, 8, C_PLY_BEAK_SHD);

    gFillRect(bx + 4, by + 4, 2, 3, C_BLACK);
    gFillRect(bx + 13, by + 4, 2, 3, C_BLACK);

    gFillRoundRect(bx - 1, by + 5, 2, 7, 1, C_PLY_WING);
    gFillRoundRect(bx + 15, by + 5, 2, 7, 1, C_PLY_WING);
}

function renderWorldSlice(now) {
    var camFloor = Math.floor(cameraRow);
    var rowBottomOffset = CELL_SIZE - 2;
    var rippleShift = Math.floor(animTick * 0.05) % 24;

    for (var i = VISIBLE_ROWS - 1; i >= 0; i--) {
        var rIdx = camFloor + i;
        var sy = GAME_H - ((i + 1) * CELL_SIZE);

        if (sy + CELL_SIZE <= gClipMinY || sy >= gClipMaxY) continue;

        if (rIdx >= rowsPool.length) {
            gFillRect(0, sy, GAME_W, CELL_SIZE, C_GRASS_TOP);
            continue;
        }

        var r = rowsPool[rIdx];

        if (r.type === "grass") {
            gFillRect(0, sy, GAME_W, rowBottomOffset, C_GRASS_TOP);
            gFillRect(0, sy + rowBottomOffset, GAME_W, 2, C_GRASS_SIDE);

            gDrawFastHLine(18, sy + 5, 6, C_GRASS_SPEC);
            gDrawFastHLine(95, sy + 12, 8, C_GRASS_SPEC);
            if (GAME_W > 195) gDrawFastHLine(185, sy + 7, 7, C_GRASS_SPEC);

            var treeW = Math.max(12, CELL_SIZE - 6);
            var treeH = Math.max(10, CELL_SIZE - 10);
            for (var t = 0; t < r.trees.length; t++) {
                var tx = r.trees[t] * CELL_SIZE + 2;
                gFillRoundRect(tx + 2, sy + treeH + 1, treeW, 6, 3, C_TREE_SHADOW);
                gFillRect(tx + (treeW >> 1) - 1, sy + treeH - 2, 4, 8, C_LOG_SIDE);
                gFillRoundRect(tx + 1, sy + 2, treeW, treeH, 3, C_TREE_TOP);
                gFillRect(tx + 1, sy + treeH - 3, treeW, 5, C_TREE_SIDE);
                gDrawFastHLine(tx + 3, sy + 3, treeW - 4, C_TREE_HIGHLIGHT);
            }
        }
        else if (r.type === "road") {
            gFillRect(0, sy, GAME_W, rowBottomOffset, C_ROAD_TOP);
            gFillRect(0, sy + rowBottomOffset, GAME_W, 2, C_ROAD_SIDE);

            for (var k = 0; k < GAME_W; k += 16) {
                gDrawFastHLine(k, sy, 8, (k % 32 === 0) ? C_CURB_RED : C_CURB_WHITE);
            }
            for (var dx = 0; dx < GAME_W; dx += 28) {
                gDrawFastHLine(dx + 6, sy + (CELL_SIZE >> 1), 12, C_ROAD_LINE);
            }

            var carH = Math.max(11, CELL_SIZE - 7);
            for (var c = 0; c < r.items.length; c++) {
                var car = r.items[c];
                var cx = Math.floor(car.x);
                var pal = car.palette;

                gFillRoundRect(cx, sy + 3, car.w, carH, 3, pal.top);
                gFillRect(cx, sy + carH - 2, car.w, 5, pal.side);

                if (car.isTruck) {
                    gDrawFastVLine(cx + 12, sy + 4, carH - 2, C_ROAD_SIDE);
                    if (car.w > 30) gDrawFastVLine(cx + 26, sy + 4, carH - 2, C_ROAD_SIDE);
                    gFillRect(cx + car.w - 10, sy + 5, 8, carH - 8, pal.glass);
                } else {
                    gFillRect(cx + 5, sy + 5, car.w - 10, carH - 9, pal.glass);
                    gFillRect(cx + 8, sy + 6, car.w - 16, carH - 11, pal.top);
                }

                var hlX = (r.dir === 1) ? (cx + car.w - 2) : cx;
                gFillRect(hlX, sy + 5, 2, 3, C_GOLD);
                gFillRect(hlX, sy + carH - 3, 2, 3, C_GOLD);

                gFillRect(cx + 3, sy + 1, 4, 2, C_BLACK);
                gFillRect(cx + car.w - 7, sy + 1, 4, 2, C_BLACK);
                gFillRect(cx + 3, sy + carH + 2, 4, 2, C_BLACK);
                gFillRect(cx + car.w - 7, sy + carH + 2, 4, 2, C_BLACK);
            }
        }
        else if (r.type === "water") {
            gFillRect(0, sy, GAME_W, CELL_SIZE, C_WATER_DEEP);

            for (var wX = -24; wX < GAME_W; wX += 36) {
                gDrawFastHLine(wX + rippleShift, sy + 6, 12, C_WATER_SURF);
                gDrawFastHLine(wX - rippleShift + 18, sy + CELL_SIZE - 7, 16, C_WATER_FOAM);
            }

            var logH = Math.max(12, CELL_SIZE - 6);
            for (var l = 0; l < r.items.length; l++) {
                var log = r.items[l];
                var lx = Math.floor(log.x);

                gFillRoundRect(lx, sy + 3, log.w, logH, 4, C_LOG_TOP);
                gFillRect(lx, sy + logH - 2, log.w, 5, C_LOG_SIDE);

                gFillCircle(lx + 4, sy + (CELL_SIZE >> 1) - 1, 4, C_LOG_RING);
                gFillCircle(lx + log.w - 5, sy + (CELL_SIZE >> 1) - 1, 4, C_LOG_RING);

                gDrawFastHLine(lx + 8, sy + 7, log.w - 16, C_LOG_SIDE);
                gDrawFastHLine(lx + 12, sy + 12, log.w - 24, C_LOG_BARK);
            }
        }
        else if (r.type === "rail") {
            gFillRect(0, sy, GAME_W, CELL_SIZE, C_BALLAST);

            for (var tie = 0; tie < GAME_W; tie += 12) {
                gFillRect(tie, sy + 2, 5, CELL_SIZE - 4, C_TIE_WOOD);
            }

            var rail1Y = sy + 5;
            var rail2Y = sy + CELL_SIZE - 8;
            gDrawFastHLine(0, rail1Y, GAME_W, C_RAIL_STEEL);
            gDrawFastHLine(0, rail1Y + 1, GAME_W, C_RAIL_SHINE);
            gDrawFastHLine(0, rail2Y, GAME_W, C_RAIL_STEEL);
            gDrawFastHLine(0, rail2Y + 1, GAME_W, C_RAIL_SHINE);

            if (r.warning) {
                gFillCircle(14, sy + (CELL_SIZE >> 1), 4, C_RED);
                gFillCircle(GAME_W - 14, sy + (CELL_SIZE >> 1), 4, C_RED);
            }

            if (r.trainActive) {
                var txPos = Math.floor(r.trainX);
                var trainH = Math.max(12, CELL_SIZE - 4);
                gFillRoundRect(txPos, sy + 2, r.trainW, trainH, 5, C_TRAIN_TOP);
                gFillRect(txPos, sy + trainH - 4, r.trainW, 6, C_TRAIN_SIDE);

                for (var wn = 14; wn < r.trainW - 12; wn += 18) {
                    gFillRect(txPos + wn, sy + 6, 11, Math.max(4, trainH - 13), C_TRAIN_WIN);
                }
            }
        }
    }

    var jumpY = 0;
    var visualRow = playerRow;
    if (isHopping) {
        var hopProgress = Math.min(1.0, (now - hopStartTime) / hopDuration);
        jumpY = Math.floor(FM.sin(hopProgress * 3.1415926) * 8);
        visualRow = hopFromRow + (playerRow - hopFromRow) * hopProgress;
    }

    var playerScreenY = GAME_H - ((visualRow - camFloor + 1) * CELL_SIZE);
    drawPlayer(playerX, playerScreenY, jumpY);
}

function renderOverlaysSlice() {
    if (gameState !== "GAMEOVER" && gameState !== "TITLE") return;

    var panelW = Math.min(GAME_W - 12, 196);
    var panelH = Math.min(GAME_H - 12, 114);
    var panelX = (GAME_W - panelW) >> 1;
    var panelY = (GAME_H - panelH) >> 1;
    var midX = GAME_W >> 1;
    var titleFont = (panelW >= 180) ? 4 : 2;
    var titleOffset = (titleFont === 4) ? 10 : 12;

    if (gameState === "GAMEOVER") {
        gFillRoundRect(panelX, panelY, panelW, panelH, 6, C_PANEL_BG);
        gDrawRoundRect(panelX, panelY, panelW, panelH, 6, C_RED);

        gDrawTextCentered("GAME OVER", midX, panelY + titleOffset, titleFont, C_RED, C_PANEL_BG);
        gDrawTextCentered(lastDeathReason, midX, panelY + 42, 1, C_TEXT_MUTED, C_PANEL_BG);
        gDrawTextCentered("SCORE: " + String(score), midX, panelY + 60, 2, C_WHITE, C_PANEL_BG);
        gDrawTextCentered("TAP TO PLAY AGAIN", midX, panelY + panelH - 26, 2, C_CYAN, C_PANEL_BG);
    }
    else if (gameState === "TITLE") {
        gFillRoundRect(panelX, panelY, panelW, panelH, 6, C_PANEL_BG);
        gDrawRoundRect(panelX, panelY, panelW, panelH, 6, C_CYAN);

        gDrawTextCentered("CROSSY ROAD", midX, panelY + titleOffset, titleFont, C_CYAN, C_PANEL_BG);
        gDrawTextCentered("BEST RECORD: " + String(highScore), midX, panelY + 48, 2, C_GOLD, C_PANEL_BG);
        gDrawTextCentered("TAP TO HOP IN", midX, panelY + panelH - 28, 2, C_WHITE, C_PANEL_BG);
    }
}

// ----------------------------------------------------------------------------
// 11. ইউজার ইন্টারফেস ও টাচ বাটন কন্ট্রোলস
// ----------------------------------------------------------------------------
function drawVectorArrow(cx, cy, dir, color) {
    if (typeof System.fillTriangle === "function") {
        if (dir === "up") {
            System.fillTriangle(cx, cy - 8, cx - 8, cy + 1, cx + 8, cy + 1, color);
            System.fillRect(cx - 3, cy + 1, 7, 8, color);
        } else if (dir === "down") {
            System.fillTriangle(cx, cy + 8, cx - 8, cy - 1, cx + 8, cy - 1, color);
            System.fillRect(cx - 3, cy - 8, 7, 8, color);
        } else if (dir === "left") {
            System.fillTriangle(cx - 8, cy, cx + 1, cy - 8, cx + 1, cy + 8, color);
            System.fillRect(cx + 1, cy - 3, 8, 7, color);
        } else if (dir === "right") {
            System.fillTriangle(cx + 8, cy, cx - 1, cy - 8, cx - 1, cy + 8, color);
            System.fillRect(cx - 8, cy - 3, 8, 7, color);
        }
    } else {
        var lbl = (dir === "up") ? "^" : ((dir === "down") ? "v" : ((dir === "left") ? "<" : ">"));
        System.setTextColor(color);
        System.drawString(lbl, cx - 4, cy - 6, 2);
    }
}

function drawFullUI() {
    System.fillScreen(C_BG_DARK);

    System.fillRect(0, 0, SCREEN_W, HEADER_H, C_PANEL_BG);
    if (typeof System.drawFastHLine === "function") {
        System.drawFastHLine(0, HEADER_H - 1, SCREEN_W, C_BORDER);
    } else {
        System.fillRect(0, HEADER_H - 1, SCREEN_W, 1, C_BORDER);
    }

    // Exit button [X]
    if (typeof System.fillRoundRect === "function") {
        System.fillRoundRect(4, 3, 22, HEADER_H - 6, 4, C_BTN_REST);
        System.drawRoundRect(4, 3, 22, HEADER_H - 6, 4, C_BORDER);
    } else {
        System.fillRect(4, 3, 22, HEADER_H - 6, C_BTN_REST);
    }
    System.setTextColor(C_TEXT_MUTED, C_BTN_REST);
    System.drawString("X", 12, (HEADER_H - 8) >> 1, 1);

    System.setTextColor(C_CYAN, C_PANEL_BG);
    System.drawString((SCREEN_W >= 260) ? "CROSSY" : "CR", 32, (HEADER_H - 14) >> 1, 2);

    lastShownScore = -1;
    lastShownHi = -1;
    updateScoreHeader();
    drawTouchButtons();
}

function updateScoreHeader() {
    if (score === lastShownScore && highScore === lastShownHi) return;
    lastShownScore = score;
    lastShownHi = highScore;

    var clearX = (SCREEN_W >= 260) ? 96 : 62;
    System.fillRect(clearX, 1, SCREEN_W - clearX - 2, HEADER_H - 3, C_PANEL_BG);

    var scrTxt = "SCR:" + String(score);
    var hiTxt = "HI:" + String(highScore);
    var hiX = SCREEN_W - (hiTxt.length * 8) - 6;
    var scrX = hiX - (scrTxt.length * 8) - 10;
    var ty = (HEADER_H - 14) >> 1;

    System.setTextColor(C_WHITE, C_PANEL_BG);
    System.drawString(scrTxt, scrX, ty, 2);

    System.setTextColor(C_GOLD, C_PANEL_BG);
    System.drawString(hiTxt, hiX, ty, 2);
}

function drawTouchButtons() {
    if (!HAS_TOUCH_HUD) return;
    for (var i = 0; i < BTN_CONFIG.length; i++) {
        var b = BTN_CONFIG[i];
        var isDown = (activeBtnId === b.id);
        var bg = isDown ? C_BTN_ACTIVE : C_BTN_REST;
        var iconColor = isDown ? C_BLACK : C_BTN_ICON;

        if (typeof System.fillRoundRect === "function") {
            System.fillRoundRect(b.x, b.y, b.w, b.h, 6, bg);
            System.drawRoundRect(b.x, b.y, b.w, b.h, 6, C_BTN_BORDER);
        } else {
            System.fillRect(b.x, b.y, b.w, b.h, bg);
        }

        drawVectorArrow(b.x + (b.w >> 1), b.y + (b.h >> 1), b.dir, iconColor);
    }
}

function renderFrame(now) {
    updateScoreHeader();

    if (hasDoubleBuffer) {
        gOffX = 0;
        for (var sy = 0; sy < GAME_H; sy += SLICE_H) {
            var sh = Math.min(SLICE_H, GAME_H - sy);
            gClipMinY = sy;
            gClipMaxY = sy + sh;
            gOffY = -sy;

            System.bindSprite(true);
            System.fillScreen(C_BG_DARK);
            renderWorldSlice(now);
            renderOverlaysSlice();
            System.bindSprite(false);
            System.pushSprite(GAME_X, GAME_Y + sy);
        }
    } else {
        gOffX = GAME_X;
        gOffY = GAME_Y;
        gClipMinY = 0;
        gClipMaxY = GAME_H;
        renderWorldSlice(now);
        renderOverlaysSlice();
    }
}

// ----------------------------------------------------------------------------
// 12. ইনপুট হ্যান্ডলার (Touch + Trackball + Keyboard)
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

        // Exit button [X]
        if (isNewTap && tx <= 30 && ty <= HEADER_H) {
            shouldExit = true;
            return;
        }

        if (gameState !== "DYING") {
            if (gameState === "TITLE") {
                if (isNewTap) startNewGame();
                return;
            }
            if (gameState === "GAMEOVER") {
                if (isNewTap && (now - gameOverShownAt > 350)) startNewGame();
                return;
            }

            if (isNewTap || (now - lastTouchRepeat >= 135)) {
                lastTouchRepeat = now;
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
                            if (btn.id === "left") requestHop(-1, 0);
                            else if (btn.id === "up") requestHop(0, 1);
                            else if (btn.id === "down") requestHop(0, -1);
                            else if (btn.id === "right") requestHop(1, 0);
                            break;
                        }
                    }
                }
                if (!hitBtn && tx >= GAME_X && tx < GAME_X + GAME_W && ty >= GAME_Y && ty < GAME_Y + GAME_H) {
                    var relY = ty - GAME_Y;
                    var relX = tx - GAME_X;
                    if (relY < GAME_H * 0.34) requestHop(0, 1);
                    else if (relY > GAME_H * 0.68) requestHop(0, -1);
                    else if (relX < GAME_W * 0.5) requestHop(-1, 0);
                    else requestHop(1, 0);
                }
            }
        }
    }

    // 2. Trackball Input (LilyGO T-Deck Plus)
    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d) {
            var tdx = Number(d.dx) || 0;
            var tdy = Number(d.dy) || 0;
            if (Math.abs(tdx) > Math.abs(tdy)) {
                requestHop(tdx > 0 ? 1 : -1, 0);
            } else if (tdy !== 0) {
                requestHop(0, tdy < 0 ? 1 : -1);
            }
        }
        var tbClick = (typeof Trackball.isClicked === "function") ? !!Trackball.isClicked() : false;
        if (tbClick && !_tbClickDown) {
            if (gameState === "TITLE") startNewGame();
            else if (gameState === "GAMEOVER" && (now - gameOverShownAt > 350)) startNewGame();
            else if (gameState === "PLAYING") requestHop(0, 1);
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
        if (gameState === "TITLE") {
            if (low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " " || key === "5") {
                startNewGame();
            }
            return;
        }
        if (gameState === "GAMEOVER") {
            if ((now - gameOverShownAt > 350) && (low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " " || key === "5")) {
                startNewGame();
            }
            return;
        }

        if (key === "2" || low === "w" || low === "up" || low === "arrowup" || low === "key_up") {
            requestHop(0, 1);
        } else if (key === "8" || low === "s" || low === "down" || low === "arrowdown" || low === "key_down") {
            requestHop(0, -1);
        } else if (key === "4" || low === "a" || low === "left" || low === "arrowleft" || low === "key_left") {
            requestHop(-1, 0);
        } else if (key === "6" || low === "d" || low === "right" || low === "arrowright" || low === "key_right") {
            requestHop(1, 0);
        } else if (key === "5" || low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " ") {
            requestHop(0, 1);
        }
    }
}

// ----------------------------------------------------------------------------
// 13. এক্সিকিউশন ও মেইন লুপ
// ----------------------------------------------------------------------------
function main() {
    setupResponsiveLayout();
    loadHighScore();
    initSpriteBuffer();
    initWorld();

    playerCol = Math.floor(COLS / 2) - 1;
    playerX = playerCol * CELL_SIZE;

    drawFullUI();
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

        updatePhysics(dt, frameStart);
        renderFrame(frameStart);

        elapsed = nowMs() - frameStart;
        waitMs = (elapsed >= 0 && elapsed < 28) ? (28 - elapsed) : 1;
        System.delay(waitMs);
    }

    releaseSpriteBuffer();
    if (typeof System !== "undefined" && typeof System.exit === "function") {
        System.exit();
    }
}

main();
