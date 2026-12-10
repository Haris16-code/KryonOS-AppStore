/**
 * KryonOS Bubble Shooter (Responsive, Sliced Buffer, 2D/3D & Multi-Input)
 * ES5.1 Duktape Compatible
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
var DARKNAVY    = 0x10A2;
var MODAL_BG    = 0x18C3;
var DARKGREY    = 0x7BEF;
var LIGHTGREY   = 0xC618;
var BLUE        = 0x001F;
var GREEN       = 0x07E0;
var CYAN        = 0x07FF;
var RED         = 0xF800;
var MAGENTA     = 0xF81F;
var YELLOW      = 0xFFE0;
var WHITE       = 0xFFFF;
var ORANGE      = 0xFD20;

var COLOR_BG     = BLACK;
var COLOR_BORDER = DARKGREY;
var COLOR_DANGER = RED;

var BUBBLE_COLORS = [
    RED,        // 0: Red
    GREEN,      // 1: Green
    0x239F,     // 2: Bright Blue
    YELLOW,     // 3: Yellow
    MAGENTA,    // 4: Magenta
    CYAN        // 5: Cyan
];

var BUBBLE_DARK = [
    0x8800,
    0x03E0,
    0x0190,
    0x8400,
    0x8010,
    0x03EF
];

var BUBBLE_LIGHT = [
    0xFB6D,
    0x7FF0,
    0x7D9F,
    0xFFF0,
    0xFCBF,
    0x9FFF
];

// ============================================================
// 2. Display & Responsive Layout Configuration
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

var TOP_Y = 26;
var BUBBLE_RADIUS = 10;
var BUBBLE_DIAMETER = 20;
var ROW_HEIGHT = 17;
var EVEN_COLS = 11;
var LEFT_WALL = 10;
var RIGHT_WALL = 230;
var SHOOTER_X = 120;
var SHOOTER_Y = 290;
var DANGER_Y = 256;
var GRID_ROWS = 12;

function computeResponsiveGrid() {
    var compact = (SCREEN_H < 170);
    TOP_Y = compact ? 20 : 26;
    BUBBLE_RADIUS = compact ? 5 : ((SCREEN_W > SCREEN_H) ? 8 : 10);
    BUBBLE_DIAMETER = BUBBLE_RADIUS * 2;
    ROW_HEIGHT = Math.max(8, Math.round(BUBBLE_RADIUS * 1.732));

    var maxColsFit = Math.floor((SCREEN_W - 16) / BUBBLE_DIAMETER);
    EVEN_COLS = Math.max(9, Math.min((SCREEN_W > SCREEN_H) ? 15 : 19, maxColsFit));
    if ((EVEN_COLS % 2) === 0) EVEN_COLS--;

    var playW = EVEN_COLS * BUBBLE_DIAMETER;
    LEFT_WALL = (SCREEN_W - playW) >> 1;
    RIGHT_WALL = LEFT_WALL + playW;

    SHOOTER_X = SCREEN_W >> 1;
    SHOOTER_Y = SCREEN_H - (compact ? 14 : 28);
    DANGER_Y = SHOOTER_Y - (compact ? 18 : 34);
    GRID_ROWS = Math.max(7, Math.floor((DANGER_Y - TOP_Y - BUBBLE_RADIUS) / ROW_HEIGHT) + 1);
}

// ============================================================
// 3. Sliced Double-Buffering (Rule 4) & Persistence
// ============================================================
var useBuffer = false;
var curSliceY = 0;
var curSliceH = 30;

function nowMs() {
    if (typeof System !== "undefined" && typeof System.millis === "function") {
        return System.millis();
    }
    return Date.now();
}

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
            Speaker.playTone(freq, dur);
        } else if (typeof System !== "undefined" && System.pwm && typeof System.pwm.setTone === "function") {
            System.pwm.setTone(19, freq, dur);
        }
    } catch (e) {}
}

// Slice-aware drawing wrappers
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

function gDrawFastVLine(x, y, h, c) {
    if (h <= 0) return;
    var iy = y | 0, ih = h | 0;
    if (iy + ih <= curSliceY || iy >= curSliceY + curSliceH) return;
    if (typeof G.drawFastVLine === "function") G.drawFastVLine(x | 0, iy - curSliceY, ih, c);
    else G.fillRect(x | 0, iy - curSliceY, 1, ih, c);
}

function gDrawLine(x0, y0, x1, y1, c) {
    var iy0 = y0 | 0, iy1 = y1 | 0;
    var minY = iy0 < iy1 ? iy0 : iy1;
    var maxY = iy0 > iy1 ? iy0 : iy1;
    if (maxY < curSliceY || minY >= curSliceY + curSliceH) return;
    G.drawLine(x0 | 0, iy0 - curSliceY, x1 | 0, iy1 - curSliceY, c);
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

function gDrawTextCentered(txt, cx, cy, fg, bg, font) {
    var s = String(txt);
    var f = font || 2;
    var cw = (f === 4) ? 14 : ((f === 2) ? 8 : 6);
    gDrawText(s, cx - ((s.length * cw) >> 1), cy, fg, bg, f);
}

// ============================================================
// 4. Game State & Animation Queues
// ============================================================
var STATE_TITLE = 0;
var STATE_PLAYING = 1;
var STATE_PAUSED = 2;
var STATE_GAMEOVER = 3;
var STATE_VICTORY = 4;

var gameState = STATE_TITLE;
var shouldExit = false;
var is3DMode = true;

var score = 0;
var shotsFired = 0;
var missesUntilDrop = 5;
var currentMisses = 0;
var ceilingDropCount = 0;

var grid = [];
var currentBubbleColor = 0;
var nextBubbleColor = 0;

var bullet = { active: false, x: 0, y: 0, vx: 0, vy: 0, color: 0 };
var cannonAngle = -1.5707963;

var poppingBubbles = [];
var fallingBubbles = [];
var particles = [];

var isAimingTouch = false;
var touchDownX = 0, touchDownY = 0;
var lastTouch = false;
var _tbClickDown = false;
var aimInputDir = 0;

// ============================================================
// 5. Hex Grid & Gameplay Mechanics
// ============================================================
function getCols(r) {
    return ((r + ceilingDropCount) % 2 === 0) ? EVEN_COLS : (EVEN_COLS - 1);
}

function initGrid(startingRows) {
    grid = [];
    ceilingDropCount = 0;
    for (var r = 0; r < GRID_ROWS; r++) {
        var cols = getCols(r);
        var row = [];
        for (var c = 0; c < cols; c++) {
            if (r < startingRows) {
                row.push(Math.floor(FM.random() * BUBBLE_COLORS.length));
            } else {
                row.push(-1);
            }
        }
        grid.push(row);
    }
}

function getCellPos(r, c) {
    var isOdd = ((r + ceilingDropCount) % 2 !== 0);
    var startX = isOdd ? (LEFT_WALL + BUBBLE_RADIUS * 2) : (LEFT_WALL + BUBBLE_RADIUS);
    return {
        x: startX + c * BUBBLE_DIAMETER,
        y: TOP_Y + BUBBLE_RADIUS + r * ROW_HEIGHT
    };
}

function getHexNeighbors(r, c) {
    var isOdd = ((r + ceilingDropCount) % 2 !== 0);
    var neighbors = [
        { r: r, c: c - 1 },
        { r: r, c: c + 1 }
    ];

    if (isOdd) {
        neighbors.push({ r: r - 1, c: c });
        neighbors.push({ r: r - 1, c: c + 1 });
        neighbors.push({ r: r + 1, c: c });
        neighbors.push({ r: r + 1, c: c + 1 });
    } else {
        neighbors.push({ r: r - 1, c: c - 1 });
        neighbors.push({ r: r - 1, c: c });
        neighbors.push({ r: r + 1, c: c - 1 });
        neighbors.push({ r: r + 1, c: c });
    }

    var valid = [];
    for (var i = 0; i < neighbors.length; i++) {
        var nr = neighbors[i].r;
        var nc = neighbors[i].c;
        if (nr >= 0 && nr < GRID_ROWS) {
            var maxCols = getCols(nr);
            if (nc >= 0 && nc < maxCols) {
                valid.push({ r: nr, c: nc });
            }
        }
    }
    return valid;
}

function getRandomActiveColor() {
    var available = [];
    for (var r = 0; r < GRID_ROWS; r++) {
        var cols = getCols(r);
        for (var c = 0; c < cols; c++) {
            if (grid[r] && grid[r][c] >= 0) {
                var clr = grid[r][c];
                if (available.indexOf(clr) === -1) available.push(clr);
            }
        }
    }
    if (available.length === 0) {
        return Math.floor(FM.random() * BUBBLE_COLORS.length);
    }
    return available[Math.floor(FM.random() * available.length)];
}

function nextTurnBubble() {
    currentBubbleColor = nextBubbleColor;
    nextBubbleColor = getRandomActiveColor();
}

function addScore(pts) {
    score += pts;
    if (score > highScore) {
        highScore = score;
        saveHighScore();
    }
}

function resetGame() {
    score = 0;
    shotsFired = 0;
    currentMisses = 0;
    particles = [];
    poppingBubbles = [];
    fallingBubbles = [];
    bullet.active = false;
    cannonAngle = -1.5707963;
    initGrid(Math.min(4, Math.floor(GRID_ROWS * 0.38)));
    nextBubbleColor = getRandomActiveColor();
    nextTurnBubble();
    gameState = STATE_PLAYING;
}

function spawnScorePopup(x, y, txt, color) {
    if (particles.length >= 12) particles.shift();
    particles.push({ x: x, y: y, text: txt, color: color, alpha: 24 });
}

function triggerBubblePop(x, y, colorIdx) {
    poppingBubbles.push({
        x: x,
        y: y,
        color: BUBBLE_COLORS[colorIdx],
        radius: BUBBLE_RADIUS,
        maxRadius: BUBBLE_RADIUS + 7,
        alpha: 8,
        sparks: [
            { x: x, y: y, vx: -2.0, vy: -1.5 },
            { x: x, y: y, vx:  2.0, vy: -1.5 },
            { x: x, y: y, vx: -1.5, vy:  2.0 },
            { x: x, y: y, vx:  1.5, vy:  2.0 },
            { x: x, y: y, vx:  0.0, vy: -2.5 },
            { x: x, y: y, vx:  0.0, vy:  2.5 }
        ]
    });
    playTone(1200, 30);
}

function triggerBubbleFall(x, y, colorIdx) {
    fallingBubbles.push({
        x: x,
        y: y,
        colorIdx: colorIdx,
        vx: (FM.random() - 0.5) * 2.4,
        vy: -1.8 - FM.random() * 1.4,
        gravity: 0.45
    });
}

function updateAnimations(stepScale) {
    for (var p = poppingBubbles.length - 1; p >= 0; p--) {
        var pop = poppingBubbles[p];
        pop.radius += 0.8 * stepScale;
        pop.alpha -= stepScale;
        for (var s = 0; s < pop.sparks.length; s++) {
            pop.sparks[s].x += pop.sparks[s].vx * stepScale;
            pop.sparks[s].y += pop.sparks[s].vy * stepScale;
        }
        if (pop.alpha <= 0 || pop.radius >= pop.maxRadius) {
            poppingBubbles.splice(p, 1);
        }
    }

    for (var f = fallingBubbles.length - 1; f >= 0; f--) {
        var b = fallingBubbles[f];
        b.x += b.vx * stepScale;
        b.y += b.vy * stepScale;
        b.vy += b.gravity * stepScale;

        if (b.y > SCREEN_H + 15) {
            fallingBubbles.splice(f, 1);
            addScore(20);
        }
    }

    for (var i = particles.length - 1; i >= 0; i--) {
        particles[i].y -= 0.9 * stepScale;
        particles[i].alpha -= stepScale;
        if (particles[i].alpha <= 0) {
            particles.splice(i, 1);
        }
    }
}

function findCluster(startR, startC, targetColor) {
    var visited = {};
    var cluster = [];
    var queue = [{ r: startR, c: startC }];
    visited[startR + "_" + startC] = true;

    while (queue.length > 0) {
        var curr = queue.shift();
        cluster.push(curr);

        var nbrs = getHexNeighbors(curr.r, curr.c);
        for (var i = 0; i < nbrs.length; i++) {
            var n = nbrs[i];
            var key = n.r + "_" + n.c;
            if (!visited[key] && grid[n.r] && grid[n.r][n.c] === targetColor) {
                visited[key] = true;
                queue.push(n);
            }
        }
    }
    return cluster;
}

function removeFloatingBubbles() {
    var connected = {};
    var queue = [];

    var topCols = getCols(0);
    for (var c = 0; c < topCols; c++) {
        if (grid[0] && grid[0][c] >= 0) {
            connected["0_" + c] = true;
            queue.push({ r: 0, c: c });
        }
    }

    while (queue.length > 0) {
        var curr = queue.shift();
        var nbrs = getHexNeighbors(curr.r, curr.c);
        for (var i = 0; i < nbrs.length; i++) {
            var n = nbrs[i];
            var key = n.r + "_" + n.c;
            if (!connected[key] && grid[n.r] && grid[n.r][n.c] >= 0) {
                connected[key] = true;
                queue.push(n);
            }
        }
    }

    var dropped = 0;
    for (var r = 0; r < GRID_ROWS; r++) {
        var cols = getCols(r);
        for (var col = 0; col < cols; col++) {
            if (grid[r] && grid[r][col] >= 0 && !connected[r + "_" + col]) {
                var pos = getCellPos(r, col);
                triggerBubbleFall(pos.x, pos.y, grid[r][col]);
                grid[r][col] = -1;
                dropped++;
            }
        }
    }
    if (dropped > 0) {
        spawnScorePopup(SHOOTER_X, DANGER_Y - 24, "+" + (dropped * 20), CYAN);
    }
}

function dropCeiling() {
    ceilingDropCount++;

    var topCols = getCols(0);
    var newTopRow = [];
    for (var c = 0; c < topCols; c++) {
        newTopRow.push(Math.floor(FM.random() * BUBBLE_COLORS.length));
    }

    var newGrid = [newTopRow];
    for (var r = 0; r < GRID_ROWS - 1; r++) {
        var targetCols = getCols(r + 1);
        var oldRow = grid[r];
        var shiftedRow = [];
        for (var i = 0; i < targetCols; i++) {
            shiftedRow.push((i < oldRow.length && oldRow[i] >= 0) ? oldRow[i] : -1);
        }
        newGrid.push(shiftedRow);
    }
    grid = newGrid;

    playTone(450, 60);
    checkGameOver();
}

function checkGameOver() {
    var remaining = 0;
    for (var r = 0; r < GRID_ROWS; r++) {
        var cols = getCols(r);
        for (var c = 0; c < cols; c++) {
            if (grid[r] && grid[r][c] >= 0) {
                remaining++;
                var pos = getCellPos(r, c);
                if (r >= GRID_ROWS - 1 || (pos.y + BUBBLE_RADIUS >= DANGER_Y)) {
                    gameState = STATE_GAMEOVER;
                    saveHighScore();
                    playTone(300, 200);
                    return;
                }
            }
        }
    }

    if (remaining === 0) {
        addScore(1000);
        gameState = STATE_VICTORY;
        playTone(1500, 150);
    }
}

function snapBulletToGrid() {
    var bestDist = 999999;
    var bestR = -1;
    var bestC = -1;

    for (var r = 0; r < GRID_ROWS; r++) {
        var cols = getCols(r);
        for (var c = 0; c < cols; c++) {
            if (grid[r] && grid[r][c] === -1) {
                var pos = getCellPos(r, c);
                var dx = bullet.x - pos.x;
                var dy = bullet.y - pos.y;
                var d2 = dx * dx + dy * dy;

                var hasAnchor = (r === 0);
                if (!hasAnchor) {
                    var nbrs = getHexNeighbors(r, c);
                    for (var n = 0; n < nbrs.length; n++) {
                        if (grid[nbrs[n].r] && grid[nbrs[n].r][nbrs[n].c] >= 0) {
                            hasAnchor = true;
                            break;
                        }
                    }
                }

                if (hasAnchor && d2 < bestDist) {
                    bestDist = d2;
                    bestR = r;
                    bestC = c;
                }
            }
        }
    }

    if (bestR !== -1 && bestC !== -1) {
        grid[bestR][bestC] = bullet.color;
        bullet.active = false;

        var cluster = findCluster(bestR, bestC, bullet.color);
        if (cluster.length >= 3) {
            var popSumX = 0, popSumY = 0;
            for (var i = 0; i < cluster.length; i++) {
                var cell = cluster[i];
                var p = getCellPos(cell.r, cell.c);
                popSumX += p.x;
                popSumY += p.y;
                triggerBubblePop(p.x, p.y, grid[cell.r][cell.c]);
                grid[cell.r][cell.c] = -1;
            }
            var pts = cluster.length * 10;
            addScore(pts);
            spawnScorePopup(popSumX / cluster.length, popSumY / cluster.length, "+" + pts, YELLOW);
            removeFloatingBubbles();
        } else {
            currentMisses++;
            if (currentMisses >= missesUntilDrop) {
                currentMisses = 0;
                dropCeiling();
            }
            playTone(600, 20);
        }

        checkGameOver();
        nextTurnBubble();
    } else {
        bullet.active = false;
        nextTurnBubble();
    }
}

function stepBullet(stepScale) {
    if (!bullet.active) return;

    bullet.x += bullet.vx * stepScale;
    bullet.y += bullet.vy * stepScale;

    if (bullet.x - BUBBLE_RADIUS <= LEFT_WALL) {
        bullet.x = LEFT_WALL + BUBBLE_RADIUS;
        bullet.vx = -bullet.vx;
        playTone(700, 15);
    } else if (bullet.x + BUBBLE_RADIUS >= RIGHT_WALL) {
        bullet.x = RIGHT_WALL - BUBBLE_RADIUS;
        bullet.vx = -bullet.vx;
        playTone(700, 15);
    }

    if (bullet.y - BUBBLE_RADIUS <= TOP_Y) {
        snapBulletToGrid();
        return;
    }

    var hitDistSq = (BUBBLE_DIAMETER - 2) * (BUBBLE_DIAMETER - 2);
    for (var r = 0; r < GRID_ROWS; r++) {
        var cols = getCols(r);
        for (var c = 0; c < cols; c++) {
            if (grid[r] && grid[r][c] >= 0) {
                var pos = getCellPos(r, c);
                var dx = bullet.x - pos.x;
                var dy = bullet.y - pos.y;
                if (dx * dx + dy * dy <= hitDistSq) {
                    snapBulletToGrid();
                    return;
                }
            }
        }
    }
}

function fireCurrentBubble() {
    if (gameState !== STATE_PLAYING || bullet.active) return;
    var speed = (SCREEN_H < 170) ? 4.5 : ((SCREEN_W > SCREEN_H) ? 6.5 : 7.5);
    bullet.x = SHOOTER_X;
    bullet.y = SHOOTER_Y;
    bullet.vx = FM.cos(cannonAngle) * speed;
    bullet.vy = FM.sin(cannonAngle) * speed;
    bullet.color = currentBubbleColor;
    bullet.active = true;
    shotsFired++;
    playTone(850, 25);
}

// ============================================================
// 6. 2D / 3D Sliced Rendering
// ============================================================
function drawBubble(cx, cy, colorIdx) {
    if (cy + BUBBLE_RADIUS < curSliceY || cy - BUBBLE_RADIUS >= curSliceY + curSliceH) return;
    var c = BUBBLE_COLORS[colorIdx];
    if (!is3DMode) {
        gFillCircle(cx, cy, BUBBLE_RADIUS, c);
        gDrawCircle(cx, cy, BUBBLE_RADIUS, COLOR_BORDER);
        if (BUBBLE_RADIUS >= 6) gFillCircle(cx - 2, cy - 2, 2, WHITE);
        return;
    }

    // 3D Glass Sphere Shading
    var r = BUBBLE_RADIUS;
    gFillCircle(cx, cy, r, BUBBLE_DARK[colorIdx]);
    gFillCircle(cx - 1, cy - 1, Math.max(2, Math.round(r * 0.85)), c);
    if (r >= 6) {
        gFillCircle(cx - Math.round(r * 0.25), cy - Math.round(r * 0.25), Math.max(2, Math.round(r * 0.48)), BUBBLE_LIGHT[colorIdx]);
        gFillCircle(cx - Math.round(r * 0.35), cy - Math.round(r * 0.35), Math.max(1, Math.round(r * 0.2)), WHITE);
    }
}

function drawGridSlice() {
    for (var r = 0; r < GRID_ROWS; r++) {
        var posY = TOP_Y + BUBBLE_RADIUS + r * ROW_HEIGHT;
        if (posY + BUBBLE_RADIUS < curSliceY || posY - BUBBLE_RADIUS >= curSliceY + curSliceH) continue;
        var cols = getCols(r);
        for (var c = 0; c < cols; c++) {
            if (grid[r] && grid[r][c] >= 0 && grid[r][c] < BUBBLE_COLORS.length) {
                var pos = getCellPos(r, c);
                drawBubble(pos.x, pos.y, grid[r][c]);
            }
        }
    }
}

function drawAimGuideSlice() {
    var dx = FM.cos(cannonAngle);
    var dy = FM.sin(cannonAngle);
    var x0 = SHOOTER_X;
    var y0 = SHOOTER_Y;
    var x1 = x0 + dx * 120;
    var y1 = y0 + dy * 120;

    // Wall-bounce reflection preview
    if (x1 < LEFT_WALL + BUBBLE_RADIUS) {
        var tL = (LEFT_WALL + BUBBLE_RADIUS - x0) / dx;
        var hitY = y0 + dy * tL;
        gDrawLine(x0, y0, LEFT_WALL + BUBBLE_RADIUS, hitY, DARKGREY);
        gDrawLine(LEFT_WALL + BUBBLE_RADIUS, hitY, LEFT_WALL + BUBBLE_RADIUS - dx * (120 - tL) * 0.6, hitY + dy * (120 - tL) * 0.6, DARKGREY);
    } else if (x1 > RIGHT_WALL - BUBBLE_RADIUS) {
        var tR = (RIGHT_WALL - BUBBLE_RADIUS - x0) / dx;
        var hitY2 = y0 + dy * tR;
        gDrawLine(x0, y0, RIGHT_WALL - BUBBLE_RADIUS, hitY2, DARKGREY);
        gDrawLine(RIGHT_WALL - BUBBLE_RADIUS, hitY2, RIGHT_WALL - BUBBLE_RADIUS - dx * (120 - tR) * 0.6, hitY2 + dy * (120 - tR) * 0.6, DARKGREY);
    } else {
        gDrawLine(x0, y0, x1, y1, DARKGREY);
    }
}

function renderSlice() {
    var compact = (SCREEN_H < 170);
    var hdrH = TOP_Y - 2;

    // 1. Top Header Bar
    if (curSliceY < hdrH + 2) {
        gFillRect(0, 0, SCREEN_W, hdrH, DARKNAVY);
        gDrawFastHLine(0, hdrH, SCREEN_W, COLOR_BORDER);

        var ty = (hdrH - (compact ? 8 : 14)) >> 1;
        var f = compact ? 1 : 2;
        gDrawText("S:" + score, 6, ty, WHITE, DARKNAVY, f);
        gDrawText("B:" + highScore, (SCREEN_W >= 280) ? 94 : 78, ty, YELLOW, DARKNAVY, f);

        var btnH = hdrH - 6;
        var exX = SCREEN_W - 26;
        var pX = exX - 26;
        var mX = pX - 32;

        gFillRoundRect(mX, 3, 28, btnH, 3, is3DMode ? CYAN : DARKGREY);
        gDrawText(is3DMode ? "3D" : "2D", mX + 8, (hdrH - 8) >> 1, is3DMode ? BLACK : WHITE, is3DMode ? CYAN : DARKGREY, 1);

        var pBg = (gameState === STATE_PAUSED) ? YELLOW : 0x2967;
        gFillRoundRect(pX, 3, 22, btnH, 3, pBg);
        gDrawText(gameState === STATE_PAUSED ? ">" : "II", pX + 6, (hdrH - 8) >> 1, gameState === STATE_PAUSED ? BLACK : WHITE, pBg, 1);

        gFillRoundRect(exX, 3, 22, btnH, 3, RED);
        gDrawText("X", exX + 8, (hdrH - 8) >> 1, WHITE, RED, 1);
    }

    // 2. Arena Walls & Danger Line
    gDrawFastVLine(LEFT_WALL - 1, TOP_Y, SCREEN_H - TOP_Y, COLOR_BORDER);
    gDrawFastVLine(RIGHT_WALL + 1, TOP_Y, SCREEN_H - TOP_Y, COLOR_BORDER);
    gDrawFastHLine(LEFT_WALL, DANGER_Y, RIGHT_WALL - LEFT_WALL, COLOR_DANGER);

    if (gameState === STATE_TITLE) {
        var midX = SCREEN_W >> 1;
        var midY = TOP_Y + ((SCREEN_H - TOP_Y) >> 1);
        gDrawTextCentered("BUBBLE SHOOTER", midX, midY - (compact ? 36 : 52), YELLOW, COLOR_BG, compact ? 2 : 4);
        gDrawTextCentered("KryonOS Edition", midX, midY - (compact ? 14 : 18), CYAN, COLOR_BG, 2);

        var stW = Math.min(SCREEN_W - 40, 170);
        var stH = compact ? 24 : 34;
        var stX = midX - (stW >> 1);
        var stY = midY + (compact ? 8 : 14);
        gFillRoundRect(stX, stY, stW, stH, 6, DARKGREEN);
        gDrawTextCentered("TAP / 5 START", midX, stY + ((stH - 14) >> 1), WHITE, DARKGREEN, 2);
        return;
    }

    // 3. Active Gameplay
    drawGridSlice();

    if (gameState === STATE_PLAYING || gameState === STATE_PAUSED) {
        // Ceiling drop warning dots
        var warnX = LEFT_WALL + 6;
        for (var w = 0; w < (missesUntilDrop - currentMisses); w++) {
            gFillCircle(warnX, DANGER_Y + 7, 2, YELLOW);
            warnX += 8;
        }

        drawAimGuideSlice();

        // Next Bubble Preview
        var nextX = LEFT_WALL + BUBBLE_RADIUS + 8;
        if (!compact) gDrawText("NEXT", nextX - 12, SHOOTER_Y - BUBBLE_RADIUS - 12, DARKGREY, COLOR_BG, 1);
        drawBubble(nextX, SHOOTER_Y, nextBubbleColor);

        // Shooter Cannon Base & Loaded Bubble
        gDrawCircle(SHOOTER_X, SHOOTER_Y, BUBBLE_RADIUS + 4, COLOR_BORDER);
        if (!bullet.active) {
            drawBubble(SHOOTER_X, SHOOTER_Y, currentBubbleColor);
        } else {
            drawBubble(Math.floor(bullet.x), Math.floor(bullet.y), bullet.color);
        }

        for (var f = 0; f < fallingBubbles.length; f++) {
            drawBubble(Math.floor(fallingBubbles[f].x), Math.floor(fallingBubbles[f].y), fallingBubbles[f].colorIdx);
        }

        for (var p = 0; p < poppingBubbles.length; p++) {
            var pop = poppingBubbles[p];
            gDrawCircle(Math.floor(pop.x), Math.floor(pop.y), Math.floor(pop.radius), pop.color);
            for (var s = 0; s < pop.sparks.length; s++) {
                gFillCircle(Math.floor(pop.sparks[s].x), Math.floor(pop.sparks[s].y), 2, pop.color);
            }
        }

        for (var pt = 0; pt < particles.length; pt++) {
            gDrawText(particles[pt].text, Math.floor(particles[pt].x - 10), Math.floor(particles[pt].y), particles[pt].color, -1, 1);
        }
    }

    if (gameState === STATE_PAUSED) {
        var pw = 116, ph = 38;
        var px = (SCREEN_W - pw) >> 1;
        var py = (SCREEN_H - ph) >> 1;
        gFillRoundRect(px, py, pw, ph, 6, MODAL_BG);
        gDrawRoundRect(px, py, pw, ph, 6, YELLOW);
        gDrawTextCentered("PAUSED", SCREEN_W >> 1, py + 11, YELLOW, MODAL_BG, 2);
    } else if (gameState === STATE_GAMEOVER || gameState === STATE_VICTORY) {
        var mw = Math.min(SCREEN_W - 24, 210);
        var mh = Math.min(SCREEN_H - TOP_Y - 12, 106);
        var mx = (SCREEN_W - mw) >> 1;
        var my = TOP_Y + ((SCREEN_H - TOP_Y - mh) >> 1);
        var isVic = (gameState === STATE_VICTORY);

        gFillRoundRect(mx, my, mw, mh, 8, MODAL_BG);
        gDrawRoundRect(mx, my, mw, mh, 8, isVic ? GREEN : RED);

        gDrawTextCentered(isVic ? "LEVEL CLEARED!" : "GAME OVER", SCREEN_W >> 1, my + 12, isVic ? GREEN : RED, MODAL_BG, 2);
        gDrawTextCentered("Score: " + score + "  Best: " + highScore, SCREEN_W >> 1, my + 38, WHITE, MODAL_BG, 1);

        var pbW = 126, pbH = 26;
        var pbX = (SCREEN_W - pbW) >> 1;
        var pbY = my + mh - pbH - 10;
        gFillRoundRect(pbX, pbY, pbW, pbH, 5, BLUE);
        gDrawTextCentered("PLAY AGAIN", SCREEN_W >> 1, pbY + 6, WHITE, BLUE, 2);
    }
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
// 7. Touch (Drag-to-Aim + Release-to-Fire), Trackball & Keyboard
// ============================================================
function updateCannonAimToPoint(tx, ty) {
    var dx = tx - SHOOTER_X;
    var dy = ty - SHOOTER_Y;
    if (dy > -12) dy = -12;
    var angle = FM.atan2(dy, dx);
    if (angle < -2.88) angle = -2.88;
    if (angle > -0.26) angle = -0.26;
    cannonAngle = angle;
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

function handleInputs(dt) {
    // 1. Touch
    var t = (typeof System !== "undefined" && typeof System.getTouch === "function") ? System.getTouch() : null;
    var down = !!(t && (t.touched || t.pressed));

    if (down) {
        var tx = t.x;
        var ty = t.y;
        var isNewTap = !lastTouch;

        if (isNewTap) {
            if (ty <= TOP_Y + 2) {
                var exX = SCREEN_W - 26;
                var pX = exX - 26;
                var mX = pX - 32;
                if (tx >= exX - 4) { shouldExit = true; lastTouch = true; return; }
                if (tx >= pX - 2 && tx < exX) {
                    if (gameState === STATE_PLAYING) gameState = STATE_PAUSED;
                    else if (gameState === STATE_PAUSED) gameState = STATE_PLAYING;
                    lastTouch = true;
                    return;
                }
                if (tx >= mX - 2 && tx < pX) {
                    is3DMode = !is3DMode;
                    lastTouch = true;
                    return;
                }
            }

            if (gameState === STATE_TITLE || gameState === STATE_GAMEOVER || gameState === STATE_VICTORY) {
                resetGame();
                lastTouch = true;
                return;
            }
            if (gameState === STATE_PAUSED) {
                gameState = STATE_PLAYING;
                lastTouch = true;
                return;
            }

            if (gameState === STATE_PLAYING && ty > TOP_Y && ty < SHOOTER_Y) {
                isAimingTouch = true;
                touchDownX = tx;
                touchDownY = ty;
                updateCannonAimToPoint(tx, ty);
            }
        } else if (isAimingTouch && gameState === STATE_PLAYING) {
            if (ty > TOP_Y && ty < SHOOTER_Y + 10) {
                updateCannonAimToPoint(tx, ty);
            }
        }
    } else if (lastTouch && isAimingTouch) {
        isAimingTouch = false;
        if (gameState === STATE_PLAYING && !bullet.active) {
            fireCurrentBubble();
        }
    }
    lastTouch = down;

    // 2. Trackball
    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d && d.dx !== 0 && gameState === STATE_PLAYING) {
            cannonAngle = Math.max(-2.88, Math.min(-0.26, cannonAngle + d.dx * 0.08));
        }
        var tbClick = (typeof Trackball.isClicked === "function") ? !!Trackball.isClicked() : false;
        if (tbClick && !_tbClickDown) {
            if (gameState === STATE_TITLE || gameState === STATE_GAMEOVER || gameState === STATE_VICTORY) resetGame();
            else if (gameState === STATE_PAUSED) gameState = STATE_PLAYING;
            else fireCurrentBubble();
        }
        _tbClickDown = tbClick;
    }

    // 3. Keyboard
    var key = readKeyString();
    aimInputDir = 0;
    if (key) {
        var low = key.toLowerCase();
        if (low === "q" || low === "escape" || low === "esc" || key === "\x1b") {
            shouldExit = true;
            return;
        }
        if (low === "0" || low === "m") {
            is3DMode = !is3DMode;
            return;
        }
        if (low === "p") {
            if (gameState === STATE_PLAYING) gameState = STATE_PAUSED;
            else if (gameState === STATE_PAUSED) gameState = STATE_PLAYING;
            return;
        }
        if (low === "a" || low === "left" || low === "arrowleft" || key === "4") {
            aimInputDir = -1;
        } else if (low === "d" || low === "right" || low === "arrowright" || key === "6") {
            aimInputDir = 1;
        } else if (low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " " || key === "5" || low === "w" || low === "up" || low === "arrowup" || key === "2") {
            if (gameState === STATE_TITLE || gameState === STATE_GAMEOVER || gameState === STATE_VICTORY) resetGame();
            else if (gameState === STATE_PAUSED) gameState = STATE_PLAYING;
            else fireCurrentBubble();
        }
    }
    if (aimInputDir !== 0 && gameState === STATE_PLAYING) {
        cannonAngle = Math.max(-2.88, Math.min(-0.26, cannonAngle + aimInputDir * 1.9 * Math.max(0.03, dt)));
    }
}

// ============================================================
// 8. Main Loop
// ============================================================
function main() {
    computeResponsiveGrid();
    loadHighScore();
    initBuffer();
    resetGame();
    gameState = STATE_TITLE;

    var prevTime = nowMs();
    var now, dt, stepScale, frameTime;

    while (!shouldExit) {
        now = nowMs();
        dt = (now - prevTime) * 0.001;
        prevTime = now;
        if (dt < 0) dt = 0;
        if (dt > 0.06) dt = 0.06;
        stepScale = dt * 60;

        handleInputs(dt);
        if (shouldExit) break;

        if (gameState === STATE_PLAYING) {
            if (bullet.active) {
                stepBullet(stepScale * 0.5);
                if (bullet.active) stepBullet(stepScale * 0.5);
            }
            updateAnimations(stepScale);
        }

        render();

        frameTime = nowMs() - now;
        System.delay((frameTime >= 0 && frameTime < 16) ? (16 - frameTime) : 2);
    }

    releaseBuffer();
    if (typeof System !== "undefined" && typeof System.exit === "function") {
        System.exit();
    }
}

main();
