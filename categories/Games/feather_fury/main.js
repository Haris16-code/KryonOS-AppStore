// Feather Fury v2.0 for KryonOS v3.0.0 (API Level 3)
// Infinite Levels + Progress Save (FS) + Fort Intro Pan + 2D & 3D Modes + Upgraded Graphics
// Pure ES5.1 (Duktape compatible) | 240x320 CYD, 320x240 T-Deck Plus, 240x135 Cardputer

var SW = System.screenWidth();
var SH = System.screenHeight();
var IS_LANDSCAPE = (SW > SH);
var IS_TINY = (SH < 180);

// Sliced Double Buffer Setup
var SLICE_H = IS_TINY ? 27 : (IS_LANDSCAPE ? 30 : 32);
var SLICES = Math.ceil(SH / SLICE_H);
var USE_SPRITE = System.createSprite(SW, SLICE_H);

var HAS_KBD = (typeof Keyboard !== "undefined");
var HAS_TB = (typeof Trackball !== "undefined");
var HAS_SPK = (typeof Speaker !== "undefined");
var HAS_FS = (typeof FS !== "undefined");

// --- RGB565 Palette ---
var C_SKY_TOP   = System.color(48, 138, 224);
var C_SKY_MID   = System.color(102, 184, 240);
var C_SKY_BOT   = System.color(172, 224, 250);
var C_SUN       = System.color(255, 232, 110);
var C_SUN_GLOW  = System.color(255, 244, 175);
var C_CLOUD     = System.color(246, 250, 255);
var C_CLOUD_SH  = System.color(208, 224, 240);
var C_MTN_FAR   = System.color(92, 152, 172);
var C_HILL_FAR  = System.color(86, 172, 104);
var C_HILL_NEAR = System.color(62, 146, 78);
var C_GRASS     = System.color(84, 182, 52);
var C_GRASS_DK  = System.color(58, 136, 36);
var C_DIRT      = System.color(116, 74, 42);
var C_DIRT_DK   = System.color(84, 52, 28);
var C_BAR       = System.color(24, 28, 36);
var C_CARD      = System.color(36, 40, 52);
var C_WHITE     = System.color(255, 255, 255);
var C_BLACK     = System.color(16, 18, 22);
var C_GOLD      = System.color(250, 204, 48);
var C_ORANGE    = System.color(240, 128, 32);
var C_RED       = System.color(222, 38, 38);
var C_RED_DK    = System.color(156, 22, 22);
var C_YELLOW    = System.color(250, 214, 40);
var C_YELLOW_DK = System.color(198, 154, 16);
var C_BOMB      = System.color(44, 46, 56);
var C_BOMB_LT   = System.color(82, 86, 102);
var C_PIG       = System.color(118, 206, 62);
var C_PIG_LT    = System.color(168, 236, 106);
var C_PIG_DK    = System.color(72, 145, 34);
var C_GLASS     = System.color(136, 218, 244);
var C_GLASS_LT  = System.color(210, 246, 255);
var C_GLASS_DK  = System.color(76, 166, 204);
var C_WOOD      = System.color(188, 122, 56);
var C_WOOD_LT   = System.color(214, 152, 84);
var C_WOOD_DK   = System.color(126, 76, 28);
var C_STONE     = System.color(140, 148, 162);
var C_STONE_LT  = System.color(178, 186, 198);
var C_STONE_DK  = System.color(92, 98, 112);
var C_TNT       = System.color(206, 48, 36);
var C_SLING     = System.color(116, 66, 28);
var C_SLING_DK  = System.color(74, 40, 16);
var C_BAND      = System.color(44, 22, 10);
var C_GRAY      = System.color(175, 182, 195);

// --- Audio ---
var soundEnabled = true;
function playSfx(kind) {
    if (!soundEnabled || !HAS_SPK) return;
    try {
        if (kind === "stretch") Speaker.playTone(180, 18, 35);
        else if (kind === "launch") Speaker.playMelody([{ f: 240, d: 45 }, { f: 420, d: 65 }]);
        else if (kind === "ability") Speaker.playMelody([{ f: 520, d: 45 }, { f: 780, d: 65 }]);
        else if (kind === "wood") Speaker.playTone(150, 45, 55);
        else if (kind === "glass") Speaker.playTone(960, 40, 50);
        else if (kind === "stone") Speaker.playTone(105, 55, 65);
        else if (kind === "boom") Speaker.playMelody([{ f: 140, d: 65 }, { f: 90, d: 90 }, { f: 60, d: 110 }]);
        else if (kind === "pig") Speaker.playMelody([{ f: 440, d: 45 }, { f: 680, d: 65 }]);
        else if (kind === "win") Speaker.playMelody([{ f: 523, d: 80 }, { f: 659, d: 80 }, { f: 784, d: 100 }, { f: 1046, d: 180 }]);
        else if (kind === "lose") Speaker.playMelody([{ f: 330, d: 100 }, { f: 262, d: 120 }, { f: 196, d: 180 }]);
        else if (kind === "click") Speaker.playBeep("click");
    } catch (e) {}
}

// ============================================================================
// FASTMATH 3D CALIBRATION (For Switchable 3D Mode)
// ============================================================================
var S_z = FastMath.mat4Identity();
S_z[10] = -1;

var FM = { zNearSign: 1, rxSign: 1, rySign: 1, rzSign: 1, colMul: true, frontCrossSign: -1 };
function calibrateFastMath() {
    var id = FastMath.mat4Identity();
    var pZ = FastMath.transformVertices([{ x: 1, y: 0, z: 1 }, { x: 1, y: 0, z: -1 }], id, 240, 240, 200, 5.0);
    FM.zNearSign = (pZ[0].px >= pZ[1].px) ? 1 : -1;

    var pRx = FastMath.transformVertices([{ x: 0, y: 1, z: 0 }], FastMath.mat4Rotate(id, 0.5, 0, 0), 240, 240, 200, 5.0);
    FM.rxSign = (pRx[0].z > 0) ? 1 : -1;
    var pRy = FastMath.transformVertices([{ x: 0, y: 0, z: 1 }], FastMath.mat4Rotate(id, 0, 0.5, 0), 240, 240, 200, 5.0);
    FM.rySign = (pRy[0].x > 0) ? 1 : -1;
    var pRz = FastMath.transformVertices([{ x: 1, y: 0, z: 0 }], FastMath.mat4Rotate(id, 0, 0, 0.5), 240, 240, 200, 5.0);
    FM.rzSign = (pRz[0].y > 0) ? 1 : -1;

    var rx90 = FastMath.mat4Rotate(id, FM.rxSign * FastMath.HALF_PI, 0, 0);
    var ry90 = FastMath.mat4Rotate(id, 0, FM.rySign * FastMath.HALF_PI, 0);
    var pMul = FastMath.transformVertices([{ x: 1, y: 0, z: 0 }], FastMath.mat4Multiply(rx90, ry90), 240, 240, 200, 5.0);
    FM.colMul = (Math.abs(pMul[0].y) > 0.5);

    var projBase = (FM.zNearSign === -1) ? S_z : id;
    var pQ = FastMath.transformVertices(
        [{ x: -0.5, y: -0.5, z: 1.5 }, { x: 0.5, y: -0.5, z: 1.5 }, { x: 0.5, y: 0.5, z: 1.5 }],
        projBase, 240, 240, 200, 5.0
    );
    var cross = (pQ[1].px - pQ[0].px) * (pQ[2].py - pQ[0].py) - (pQ[1].py - pQ[0].py) * (pQ[2].px - pQ[0].px);
    FM.frontCrossSign = (cross >= 0) ? 1 : -1;
}
calibrateFastMath();

function matMul(a, b) {
    return FM.colMul ? FastMath.mat4Multiply(a, b) : FastMath.mat4Multiply(b, a);
}
function matRotAxis(axis, angle) {
    var id = FastMath.mat4Identity();
    if (axis === "x") return FastMath.mat4Rotate(id, angle * FM.rxSign, 0, 0);
    if (axis === "y") return FastMath.mat4Rotate(id, 0, angle * FM.rySign, 0);
    return FastMath.mat4Rotate(id, 0, 0, angle * FM.rzSign);
}

var CAM_3D_MAT = matMul(matRotAxis("x", 0.24), matRotAxis("y", -0.22));
var PROJ_3D_MAT = (FM.zNearSign === -1) ? matMul(S_z, CAM_3D_MAT) : CAM_3D_MAT;

// ============================================================================
// WORLD & VIEWPORT SCALING
// ============================================================================
var TOP_H = IS_TINY ? 18 : 24;
var WORLD_W = 470;
var WORLD_H = 216;
var GROUND_Y = 190;
var SLING_X = 68;
var SLING_Y = GROUND_Y - 36;
var MAX_PULL = 42;
var GRAVITY = 280;

var VIEW_H = SH - TOP_H;
var SCALE = VIEW_H / WORLD_H;
if (!IS_LANDSCAPE && SCALE > 1.12) SCALE = 1.12;
var VIS_WORLD_W = SW / SCALE;
var MAX_CAM_X = Math.max(0, WORLD_W - VIS_WORLD_W);
var WORLD_OFF_Y = TOP_H + Math.max(0, Math.floor((VIEW_H - WORLD_H * SCALE) / 2));

var UNIT_3D = 24.0;
var DIST_3D = 10.5;
var SCALE_3D = Math.round(SCALE * UNIT_3D * DIST_3D);

function wxToSx(wx) { return Math.floor((wx - camX) * SCALE); }
function wyToSy(wy) { return WORLD_OFF_Y + Math.floor(wy * SCALE); }
function scLen(v)   { return Math.max(1, Math.round(v * SCALE)); }
function sxToWx(sx) { return camX + (sx / SCALE); }
function syToWy(sy) { return (sy - WORLD_OFF_Y) / SCALE; }

// ============================================================================
// PROGRESS SAVE SYSTEM (App Sandbox FS)
// ============================================================================
var SAVE_PATH = "featherfury_save.json";
var saveData = {
    maxLevel: 1,
    selLevel: 1,
    totalScore: 0,
    stars: {},
    is3D: false
};

function loadProgress() {
    if (!HAS_FS) return;
    try {
        if (FS.exists(SAVE_PATH)) {
            var raw = FS.readTextFile(SAVE_PATH);
            if (raw && raw.length > 2) {
                var obj = JSON.parse(raw);
                if (obj) {
                    if (obj.maxLevel >= 1) saveData.maxLevel = obj.maxLevel;
                    if (obj.selLevel >= 1) saveData.selLevel = Math.min(obj.selLevel, saveData.maxLevel);
                    if (obj.totalScore >= 0) saveData.totalScore = obj.totalScore;
                    if (obj.stars) saveData.stars = obj.stars;
                    if (typeof obj.is3D === "boolean") saveData.is3D = obj.is3D;
                }
            }
        }
    } catch (e) {}
}

function writeProgress() {
    if (!HAS_FS) return;
    try {
        // Keep stars compact if player plays 100+ levels
        var keys = [];
        for (var k in saveData.stars) {
            if (saveData.stars.hasOwnProperty(k)) keys.push(parseInt(k, 10));
        }
        if (keys.length > 60) {
            keys.sort(function(a, b) { return a - b; });
            for (var i = 0; i < keys.length - 60; i++) {
                delete saveData.stars["" + keys[i]];
            }
        }
        FS.writeTextFile(SAVE_PATH, JSON.stringify(saveData));
    } catch (e) {}
}

loadProgress();

// ============================================================================
// GAME STATE & INFINITE PROGRESSIVE LEVEL GENERATOR
// ============================================================================
var BIRD_RED = 0, BIRD_YELLOW = 1, BIRD_BOMB = 2;
var MAT_GLASS = 0, MAT_WOOD = 1, MAT_STONE = 2, MAT_TNT = 3;
var PIG_NORMAL = 0, PIG_HELMET = 1, PIG_KING = 2;

var appMode = "TITLE"; // "TITLE" | "PLAY" | "RESULT"
var curLevel = saveData.selLevel; // 1-based infinite level!
var is3DMode = saveData.is3D;     // Default false (2D), saved & toggleable anytime
var score = 0;

var blocks = [];
var pigs = [];
var birdQueue = [];
var activeBird = null;
var particles = [];
var popups = [];
var trailPts = [];

var camX = 0;
var targetCamX = 0;
var lookAtFort = false;
var shakeTicks = 0;

var phase = "INTRO"; // "INTRO" | "AIM" | "FLY" | "SETTLE" | "DONE"
var introTimer = 0;
var settleTimer = 0;
var aimPullX = 0;
var aimPullY = 0;
var kbAimAng = -0.60;
var kbAimPow = 0.85;
var isDraggingAim = false;
var grabStartX = 0, grabStartY = 0, grabDirect = false;
var appRunning = true;

// Deterministic Seeded PRNG for consistent infinite levels
var rngState = 1;
function seedRng(lvl) {
    rngState = (lvl * 1664525 + 1013904223) >>> 0;
    if (rngState === 0) rngState = 123456789;
}
function nextRand() {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296.0;
}

function addBlock(cx, bottomY, w, h, mat, hpScale) {
    var baseHp = (mat === MAT_GLASS) ? 18 : (mat === MAT_WOOD ? 38 : (mat === MAT_STONE ? 80 : 10));
    var hp = (mat === MAT_TNT) ? 10 : Math.round(baseHp * (hpScale || 1.0));
    blocks.push({
        x: cx - w * 0.5, y: bottomY - h, w: w, h: h,
        vx: 0, vy: 0, hp: hp, maxHp: hp, mat: mat
    });
}

function addPig(cx, bottomY, kind, hpScale) {
    var r = (kind === PIG_KING) ? 14 : (kind === PIG_HELMET ? 11 : 9);
    var baseHp = (kind === PIG_KING) ? 56 : (kind === PIG_HELMET ? 36 : 16);
    var hp = Math.round(baseHp * (hpScale || 1.0));
    pigs.push({
        x: cx, y: bottomY - r, r: r,
        vx: 0, vy: 0, hp: hp, maxHp: hp, kind: kind, blink: 0
    });
}

function loadLevel(lvlNum) {
    curLevel = lvlNum;
    saveData.selLevel = lvlNum;
    blocks = [];
    pigs = [];
    particles = [];
    popups = [];
    trailPts = [];
    score = 0;

    // Start camera at Enemy Fort for the Intro Scout Phase!
    camX = MAX_CAM_X;
    targetCamX = MAX_CAM_X;
    lookAtFort = false;
    shakeTicks = 0;
    phase = "INTRO";
    introTimer = 1.65;
    settleTimer = 0;
    aimPullX = 0;
    aimPullY = 0;
    kbAimAng = -0.58;
    kbAimPow = 0.86;
    isDraggingAim = false;

    if (lvlNum === 1) {
        birdQueue = [BIRD_RED, BIRD_RED, BIRD_YELLOW];
        addBlock(290, GROUND_Y, 10, 42, MAT_WOOD, 1.0);
        addBlock(340, GROUND_Y, 10, 42, MAT_WOOD, 1.0);
        addBlock(315, GROUND_Y - 42, 68, 9, MAT_WOOD, 1.0);
        addPig(315, GROUND_Y, PIG_NORMAL, 1.0);
        addBlock(297, GROUND_Y - 51, 9, 26, MAT_GLASS, 1.0);
        addBlock(333, GROUND_Y - 51, 9, 26, MAT_GLASS, 1.0);
        addBlock(315, GROUND_Y - 77, 50, 8, MAT_WOOD, 1.0);
        addPig(315, GROUND_Y - 51, PIG_NORMAL, 1.0);
    } else if (lvlNum === 2) {
        birdQueue = [BIRD_YELLOW, BIRD_RED, BIRD_YELLOW, BIRD_RED];
        addBlock(268, GROUND_Y, 9, 38, MAT_GLASS, 1.0);
        addBlock(308, GROUND_Y, 9, 38, MAT_GLASS, 1.0);
        addBlock(288, GROUND_Y - 38, 56, 8, MAT_WOOD, 1.0);
        addPig(288, GROUND_Y, PIG_NORMAL, 1.0);

        addBlock(338, GROUND_Y, 10, 46, MAT_WOOD, 1.0);
        addBlock(388, GROUND_Y, 10, 46, MAT_WOOD, 1.0);
        addBlock(363, GROUND_Y - 46, 66, 9, MAT_WOOD, 1.0);
        addPig(363, GROUND_Y, PIG_HELMET, 1.0);

        addBlock(345, GROUND_Y - 55, 9, 28, MAT_GLASS, 1.0);
        addBlock(381, GROUND_Y - 55, 9, 28, MAT_GLASS, 1.0);
        addBlock(363, GROUND_Y - 83, 52, 8, MAT_GLASS, 1.0);
        addPig(363, GROUND_Y - 55, PIG_NORMAL, 1.0);
    } else if (lvlNum === 3) {
        birdQueue = [BIRD_RED, BIRD_YELLOW, BIRD_BOMB];
        addBlock(275, GROUND_Y, 11, 44, MAT_WOOD, 1.0);
        addBlock(325, GROUND_Y, 11, 44, MAT_WOOD, 1.0);
        addBlock(375, GROUND_Y, 11, 44, MAT_WOOD, 1.0);
        addBlock(300, GROUND_Y - 44, 62, 9, MAT_WOOD, 1.0);
        addBlock(350, GROUND_Y - 44, 62, 9, MAT_WOOD, 1.0);
        addBlock(300, GROUND_Y, 18, 18, MAT_TNT, 1.0);
        addPig(350, GROUND_Y, PIG_NORMAL, 1.0);
        addPig(300, GROUND_Y - 53, PIG_HELMET, 1.0);
        addBlock(335, GROUND_Y - 53, 9, 30, MAT_GLASS, 1.0);
        addBlock(370, GROUND_Y - 53, 9, 30, MAT_GLASS, 1.0);
        addBlock(352, GROUND_Y - 83, 50, 8, MAT_WOOD, 1.0);
        addPig(352, GROUND_Y - 53, PIG_NORMAL, 1.0);
    } else {
        // Infinite Procedural Progressive Fortress (Level 4 .. Infinity)
        seedRng(lvlNum);
        var hpScale = 1.0 + Math.min(1.2, (lvlNum - 4) * 0.06);
        var numTowers = (lvlNum < 7) ? 2 : (lvlNum < 14 ? 3 : 4);
        var spanW = 198;
        var slotW = spanW / numTowers;
        var startX = 246;
        var stoneChance = Math.min(0.68, 0.18 + (lvlNum - 3) * 0.05);
        var glassChance = Math.max(0.12, 0.34 - (lvlNum - 3) * 0.02);
        var hasBoss = (lvlNum % 3 === 0) || (lvlNum >= 8 && lvlNum % 2 === 0);
        var tntPlaced = false;
        var pigCount = 0;

        function pickMat(isShield) {
            var r = nextRand();
            if (isShield && r < stoneChance + 0.15) return MAT_STONE;
            if (r < stoneChance) return MAT_STONE;
            if (r < stoneChance + glassChance) return MAT_GLASS;
            return MAT_WOOD;
        }

        for (var ti = 0; ti < numTowers; ti++) {
            var cx = Math.round(startX + (ti + 0.5) * slotW);
            var bayW = Math.min(48, Math.floor(slotW * 0.72));
            var beamW = bayW + 14;
            var stories = 1 + Math.floor(nextRand() * 2) + ((lvlNum >= 6 && ti === Math.floor(numTowers / 2)) ? 1 : 0);
            if (lvlNum >= 12 && stories < 3) stories = 2 + Math.floor(nextRand() * 2);
            if (stories > 3) stories = 3;

            var curY = GROUND_Y;
            for (var st = 0; st < stories; st++) {
                var pH = (st === 0) ? (38 + Math.floor(nextRand() * 10)) : (26 + Math.floor(nextRand() * 8));
                var pW = (lvlNum >= 7 && st === 0) ? 11 : 9;
                var mL = pickMat(ti === 0 && st === 0);
                var mR = pickMat(false);
                var mRoof = pickMat(st === stories - 1 && lvlNum >= 6);

                addBlock(cx - bayW * 0.5, curY, pW, pH, mL, hpScale);
                addBlock(cx + bayW * 0.5, curY, pW, pH, mR, hpScale);
                addBlock(cx, curY - pH, beamW, 8, mRoof, hpScale);

                // Place Pig, King Boss, or TNT inside the story bay
                if (hasBoss && ti === Math.floor(numTowers / 2) && st === 0) {
                    addPig(cx, curY, PIG_KING, hpScale);
                    pigCount++;
                } else if (!tntPlaced && st === 0 && nextRand() < 0.55) {
                    addBlock(cx, curY, 17, 17, MAT_TNT, 1.0);
                    tntPlaced = true;
                } else if (st < stories - 1 || nextRand() < 0.78) {
                    var pk = (nextRand() < Math.min(0.65, 0.20 + lvlNum * 0.04)) ? PIG_HELMET : PIG_NORMAL;
                    addPig(cx, curY, pk, hpScale);
                    pigCount++;
                }
                curY -= (pH + 8);
            }

            // Optional roof lookout pig or spire
            if (nextRand() < 0.45 && pigCount < numTowers * 2 + 1) {
                addPig(cx, curY, (lvlNum >= 8 && nextRand() < 0.4) ? PIG_HELMET : PIG_NORMAL, hpScale);
                pigCount++;
            } else if (lvlNum >= 5 && nextRand() < 0.5) {
                addBlock(cx, curY, 14, 16, pickMat(false), hpScale);
            }
        }

        // Guarantee at least 2 pigs
        if (pigCount === 0) addPig(startX + spanW * 0.5, GROUND_Y, PIG_KING, hpScale);

        // Build progressive bird squad (3..5 birds)
        var bCnt = (lvlNum < 6) ? 3 : (lvlNum < 12 ? 4 : 5);
        birdQueue = [];
        for (var bi = 0; bi < bCnt; bi++) {
            var mod = (bi + lvlNum) % 3;
            if (stoneChance > 0.38 && bi === 1) birdQueue.push(BIRD_BOMB);
            else birdQueue.push(mod === 0 ? BIRD_RED : (mod === 1 ? BIRD_YELLOW : BIRD_BOMB));
        }
    }

    // Prepare first bird on slingshot (hidden/idle until INTRO finishes)
    var firstType = birdQueue.shift();
    activeBird = {
        type: firstType, x: SLING_X, y: SLING_Y,
        vx: 0, vy: 0, r: (firstType === BIRD_BOMB) ? 9 : 8,
        usedAbility: false, bombTimer: -1, lifeAfterHit: -1
    };
}

function spawnNextBird() {
    if (birdQueue.length === 0) {
        activeBird = null;
        return false;
    }
    var bType = birdQueue.shift();
    activeBird = {
        type: bType, x: SLING_X, y: SLING_Y,
        vx: 0, vy: 0, r: (bType === BIRD_BOMB) ? 9 : 8,
        usedAbility: false, bombTimer: -1, lifeAfterHit: -1
    };
    phase = "AIM";
    aimPullX = 0;
    aimPullY = 0;
    return true;
}

// ============================================================================
// PARTICLES, POPUPS & EXPLOSIONS
// ============================================================================
function spawnDebris(cx, cy, col, count, speed) {
    for (var i = 0; i < count; i++) {
        if (particles.length >= 42) particles.shift();
        var ang = FastMath.random() * FastMath.TWO_PI;
        var spd = (0.4 + FastMath.random() * 0.8) * speed;
        particles.push({
            x: cx, y: cy,
            vx: FastMath.cos(ang) * spd,
            vy: FastMath.sin(ang) * spd - 40,
            sz: 2 + Math.floor(FastMath.random() * 3),
            col: col, life: 0, maxLife: 0.45 + FastMath.random() * 0.35, ring: false
        });
    }
}

function spawnShockwave(cx, cy, col) {
    if (particles.length >= 42) particles.shift();
    particles.push({ x: cx, y: cy, vx: 0, vy: 0, sz: 4, col: col, life: 0, maxLife: 0.38, ring: true });
}

function addPopup(wx, wy, txt, col) {
    if (popups.length >= 8) popups.shift();
    popups.push({ x: wx, y: wy, txt: txt, col: col, life: 0, maxLife: 0.95 });
}

function triggerExplosion(ex, ey, radius, power) {
    shakeTicks = 12;
    playSfx("boom");
    spawnShockwave(ex, ey, C_ORANGE);
    spawnDebris(ex, ey, C_YELLOW, 10, 140);
    spawnDebris(ex, ey, C_RED, 8, 120);

    var i, dx, dy, dist, falloff;
    for (i = blocks.length - 1; i >= 0; i--) {
        var b = blocks[i];
        dx = (b.x + b.w * 0.5) - ex;
        dy = (b.y + b.h * 0.5) - ey;
        dist = FastMath.hypot(dx, dy);
        if (dist < radius) {
            falloff = 1.0 - (dist / radius);
            var dmg = power * falloff;
            if (dist > 1) {
                b.vx += (dx / dist) * 190 * falloff;
                b.vy += ((dy / dist) * 190 - 90) * falloff;
            }
            damageBlock(i, dmg);
        }
    }
    for (i = pigs.length - 1; i >= 0; i--) {
        var p = pigs[i];
        dx = p.x - ex;
        dy = p.y - ey;
        dist = FastMath.hypot(dx, dy);
        if (dist < radius) {
            falloff = 1.0 - (dist / radius);
            if (dist > 1) {
                p.vx += (dx / dist) * 170 * falloff;
                p.vy += ((dy / dist) * 170 - 80) * falloff;
            }
            damagePig(i, power * 1.15 * falloff);
        }
    }
}

function damageBlock(idx, dmg) {
    var b = blocks[idx];
    if (!b) return;
    b.hp -= dmg;
    if (b.hp <= 0) {
        var cx = b.x + b.w * 0.5, cy = b.y + b.h * 0.5;
        var mat = b.mat;
        blocks.splice(idx, 1);
        if (mat === MAT_TNT) {
            score += 1000;
            addPopup(cx, cy - 8, "+1000", C_ORANGE);
            triggerExplosion(cx, cy, 80, 100);
        } else {
            var pts = (mat === MAT_STONE) ? 800 : 500;
            score += pts;
            addPopup(cx, cy - 6, "+" + pts, C_WHITE);
            var col = (mat === MAT_GLASS) ? C_GLASS : (mat === MAT_WOOD ? C_WOOD : C_STONE);
            spawnDebris(cx, cy, col, 7, 90);
            playSfx(mat === MAT_GLASS ? "glass" : (mat === MAT_STONE ? "stone" : "wood"));
        }
    }
}

function damagePig(idx, dmg) {
    var p = pigs[idx];
    if (!p) return;
    p.hp -= dmg;
    if (p.hp <= 0) {
        var px = p.x, py = p.y;
        pigs.splice(idx, 1);
        score += 5000;
        addPopup(px, py - 10, "+5000", C_GOLD);
        spawnDebris(px, py, C_CLOUD, 8, 70);
        spawnDebris(px, py, C_PIG, 5, 65);
        playSfx("pig");
    }
}

// ============================================================================
// LAUNCH & PHYSICS UPDATE
// ============================================================================
function launchBird() {
    if (!activeBird || phase !== "AIM") return;
    var dx, dy;
    if (isDraggingAim) {
        dx = -aimPullX;
        dy = -aimPullY;
    } else {
        var pull = MAX_PULL * kbAimPow;
        dx = FastMath.cos(kbAimAng) * pull;
        dy = FastMath.sin(kbAimAng) * pull;
    }
    if (FastMath.hypot(dx, dy) < 8) return;

    activeBird.x = SLING_X - dx * 0.6;
    activeBird.y = SLING_Y - dy * 0.6;
    activeBird.vx = dx * 8.5;
    activeBird.vy = dy * 8.5;
    trailPts = [];
    phase = "FLY";
    lookAtFort = false;
    playSfx("launch");
}

function useBirdAbility() {
    if (!activeBird || phase !== "FLY" || activeBird.usedAbility) return;
    activeBird.usedAbility = true;

    if (activeBird.type === BIRD_RED) {
        activeBird.vx *= 1.25;
        activeBird.vy -= 35;
        spawnDebris(activeBird.x, activeBird.y, C_RED, 5, 60);
        playSfx("ability");
    } else if (activeBird.type === BIRD_YELLOW) {
        activeBird.vx *= 1.85;
        activeBird.vy *= 0.45;
        spawnDebris(activeBird.x, activeBird.y, C_YELLOW, 8, 95);
        playSfx("ability");
    } else if (activeBird.type === BIRD_BOMB) {
        triggerExplosion(activeBird.x, activeBird.y, 84, 110);
        activeBird = null;
        phase = "SETTLE";
        settleTimer = 1.0;
    }
}

function stepPhysics(dt) {
    var i, j, b, p;

    // 0. Intro Fort Preview Phase -> transition to AIM
    if (phase === "INTRO") {
        introTimer -= dt;
        if (introTimer <= 0) {
            phase = "AIM";
        }
    }

    // 1. Active Bird flight & collisions
    if (activeBird && phase === "FLY") {
        activeBird.vy += GRAVITY * dt;
        activeBird.x += activeBird.vx * dt;
        activeBird.y += activeBird.vy * dt;

        if (trailPts.length === 0 || FastMath.hypot(activeBird.x - trailPts[trailPts.length-1].x, activeBird.y - trailPts[trailPts.length-1].y) > 12) {
            if (trailPts.length >= 24) trailPts.shift();
            trailPts.push({ x: activeBird.x, y: activeBird.y });
        }

        if (activeBird.y + activeBird.r >= GROUND_Y) {
            activeBird.y = GROUND_Y - activeBird.r;
            if (Math.abs(activeBird.vy) > 45) {
                activeBird.vy = -activeBird.vy * 0.42;
                activeBird.vx *= 0.72;
                spawnDebris(activeBird.x, GROUND_Y - 2, C_GRASS, 3, 45);
            } else {
                activeBird.vy = 0;
                activeBird.vx *= 0.85;
            }
            if (activeBird.lifeAfterHit < 0) activeBird.lifeAfterHit = 1.1;
        }

        for (i = blocks.length - 1; i >= 0; i--) {
            if (!activeBird) break;
            b = blocks[i];
            var nearX = FastMath.clamp(activeBird.x, b.x, b.x + b.w);
            var nearY = FastMath.clamp(activeBird.y, b.y, b.y + b.h);
            var dx = activeBird.x - nearX, dy = activeBird.y - nearY;
            var d2 = dx * dx + dy * dy;
            if (d2 < activeBird.r * activeBird.r) {
                var spd = FastMath.hypot(activeBird.vx, activeBird.vy);
                var mult = 1.0;
                if (activeBird.type === BIRD_YELLOW && b.mat === MAT_WOOD) mult = 2.0;
                if (activeBird.type === BIRD_BOMB && b.mat === MAT_STONE) mult = 1.5;

                b.vx += activeBird.vx * 0.42;
                b.vy += activeBird.vy * 0.25;

                var dmg = (spd * 0.22) * mult;
                var destroyed = (b.hp <= dmg);
                damageBlock(i, dmg);

                if (!destroyed) {
                    var dist = FastMath.sqrt(d2) || 1;
                    var nx = dx / dist, ny = dy / dist;
                    activeBird.x = nearX + nx * activeBird.r;
                    activeBird.y = nearY + ny * activeBird.r;
                    var vn = activeBird.vx * nx + activeBird.vy * ny;
                    if (vn < 0) {
                        activeBird.vx -= 1.35 * vn * nx;
                        activeBird.vy -= 1.35 * vn * ny;
                        activeBird.vx *= 0.7;
                        activeBird.vy *= 0.7;
                    }
                } else {
                    activeBird.vx *= 0.78;
                    activeBird.vy *= 0.78;
                }

                if (activeBird && activeBird.type === BIRD_BOMB && activeBird.bombTimer < 0) activeBird.bombTimer = 0.75;
                if (activeBird && activeBird.lifeAfterHit < 0) activeBird.lifeAfterHit = 1.6;
            }
        }

        for (i = pigs.length - 1; i >= 0; i--) {
            if (!activeBird) break;
            p = pigs[i];
            var pdx = activeBird.x - p.x, pdy = activeBird.y - p.y;
            var sumR = activeBird.r + p.r;
            if (pdx * pdx + pdy * pdy < sumR * sumR) {
                var pspd = FastMath.hypot(activeBird.vx, activeBird.vy);
                p.vx += activeBird.vx * 0.4;
                p.vy += activeBird.vy * 0.3;
                damagePig(i, Math.max(12, pspd * 0.35));
                activeBird.vx *= 0.7;
                activeBird.vy *= 0.7;
                if (activeBird.lifeAfterHit < 0) activeBird.lifeAfterHit = 1.2;
            }
        }

        if (activeBird && activeBird.bombTimer > 0) {
            activeBird.bombTimer -= dt;
            if (activeBird.bombTimer <= 0) {
                triggerExplosion(activeBird.x, activeBird.y, 84, 110);
                activeBird = null;
                phase = "SETTLE";
                settleTimer = 1.0;
            }
        }
        if (activeBird) {
            if (activeBird.lifeAfterHit > 0) activeBird.lifeAfterHit -= dt;
            var bSpd = FastMath.hypot(activeBird.vx, activeBird.vy);
            if (activeBird.x > WORLD_W + 40 || activeBird.x < -30 ||
                (activeBird.lifeAfterHit <= 0 && activeBird.lifeAfterHit > -0.5) ||
                (bSpd < 14 && activeBird.y + activeBird.r >= GROUND_Y - 2 && activeBird.bombTimer < 0)) {
                spawnDebris(activeBird.x, activeBird.y, C_CLOUD, 5, 45);
                activeBird = null;
                phase = "SETTLE";
                settleTimer = 1.1;
            }
        }
    }

    // 2. Blocks physics & stack support
    for (i = blocks.length - 1; i >= 0; i--) {
        b = blocks[i];
        b.vy += GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.y + b.h >= GROUND_Y) {
            var imp = Math.abs(b.vy);
            b.y = GROUND_Y - b.h;
            if (imp > 115) damageBlock(i, (imp - 105) * 0.16);
            if (!blocks[i]) continue;
            b.vy = 0;
            b.vx *= 0.80;
            if (Math.abs(b.vx) < 4) b.vx = 0;
        }
    }

    for (i = 0; i < blocks.length; i++) {
        var topB = blocks[i];
        for (j = 0; j < blocks.length; j++) {
            if (i === j) continue;
            var botB = blocks[j];
            if (topB.x + topB.w > botB.x + 1 && topB.x < botB.x + botB.w - 1) {
                var prevBot = topB.y + topB.h - topB.vy * dt;
                if (prevBot <= botB.y + 6 && topB.y + topB.h >= botB.y && topB.vy >= 0) {
                    var relV = topB.vy - botB.vy;
                    topB.y = botB.y - topB.h;
                    if (relV > 110) {
                        damageBlock(i, (relV - 100) * 0.14);
                        damageBlock(j, (relV - 100) * 0.14);
                    }
                    topB.vy = botB.vy;
                    topB.vx *= 0.84;

                    var tcx = topB.x + topB.w * 0.5;
                    if (tcx < botB.x) topB.vx -= 45 * dt;
                    else if (tcx > botB.x + botB.w) topB.vx += 45 * dt;
                }
            }
            if (topB.y + topB.h > botB.y + 3 && topB.y < botB.y + botB.h - 3) {
                if (topB.x + topB.w > botB.x && topB.x < botB.x + botB.w) {
                    var push = (topB.x + topB.w * 0.5 < botB.x + botB.w * 0.5) ? -1 : 1;
                    var ov = (push < 0) ? (topB.x + topB.w - botB.x) : (botB.x + botB.w - topB.x);
                    if (ov < 14) {
                        topB.x += push * ov * 0.5;
                        botB.x -= push * ov * 0.5;
                        var avgVx = (topB.vx + botB.vx) * 0.5;
                        topB.vx = avgVx + push * 18;
                        botB.vx = avgVx - push * 18;
                    }
                }
            }
        }
    }

    // 3. Pigs physics & crush damage
    for (i = pigs.length - 1; i >= 0; i--) {
        p = pigs[i];
        if (p.blink > 0) p.blink--;
        else if (FastMath.random() < 0.01) p.blink = 4;

        p.vy += GRAVITY * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.y + p.r >= GROUND_Y) {
            var pImp = Math.abs(p.vy);
            p.y = GROUND_Y - p.r;
            if (pImp > 95) damagePig(i, (pImp - 85) * 0.25);
            if (!pigs[i]) continue;
            p.vy = 0;
            p.vx *= 0.80;
        }

        for (j = 0; j < blocks.length; j++) {
            b = blocks[j];
            var nx = FastMath.clamp(p.x, b.x, b.x + b.w);
            var ny = FastMath.clamp(p.y, b.y, b.y + b.h);
            var pdx2 = p.x - nx, pdy2 = p.y - ny;
            var d2p = pdx2 * pdx2 + pdy2 * pdy2;
            if (d2p < p.r * p.r) {
                var rvx = p.vx - b.vx, rvy = p.vy - b.vy;
                var relSpd = FastMath.hypot(rvx, rvy);
                if (relSpd > 68) {
                    damagePig(i, (relSpd - 60) * 0.28);
                    if (!pigs[i]) break;
                }
                if (p.y < b.y && Math.abs(pdx2) < p.r) {
                    p.y = b.y - p.r;
                    p.vy = b.vy;
                    p.vx *= 0.82;
                } else {
                    var dp = FastMath.sqrt(d2p) || 1;
                    p.x = nx + (pdx2 / dp) * p.r;
                    p.y = ny + (pdy2 / dp) * p.r;
                    p.vx += b.vx * 0.4;
                }
            }
        }
        if (pigs[i] && (pigs[i].x < -10 || pigs[i].x > WORLD_W + 30)) damagePig(i, 999);
    }

    // 4. Particles & Popups
    for (i = particles.length - 1; i >= 0; i--) {
        var pt = particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
            particles.splice(i, 1);
        } else if (!pt.ring) {
            pt.vy += GRAVITY * 0.7 * dt;
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
        }
    }
    for (i = popups.length - 1; i >= 0; i--) {
        popups[i].life += dt;
        popups[i].y -= 18 * dt;
        if (popups[i].life >= popups[i].maxLife) popups.splice(i, 1);
    }

    // 5. Win / Loss & Save Progress
    if (pigs.length === 0 && phase !== "DONE" && phase !== "INTRO") {
        var bonus = birdQueue.length * 10000 + (activeBird ? 10000 : 0);
        if (bonus > 0) {
            score += bonus;
            addPopup(SLING_X + 30, SLING_Y - 25, "BONUS +" + bonus, C_GOLD);
        }
        var stars = (score >= 22000) ? 3 : (score >= 13000 ? 2 : 1);
        var key = "" + curLevel;
        if (!saveData.stars[key] || stars > saveData.stars[key]) saveData.stars[key] = stars;
        saveData.totalScore += score;
        if (curLevel + 1 > saveData.maxLevel) saveData.maxLevel = curLevel + 1;
        saveData.selLevel = curLevel + 1;
        writeProgress();

        phase = "DONE";
        appMode = "RESULT";
        playSfx("win");
    } else if (phase === "SETTLE") {
        settleTimer -= dt;
        if (settleTimer <= 0) {
            if (!spawnNextBird()) {
                phase = "DONE";
                appMode = "RESULT";
                playSfx("lose");
            }
        }
    }

    // 6. Camera Tracking
    if (phase === "INTRO") {
        targetCamX = MAX_CAM_X;
    } else if (phase === "FLY" && activeBird) {
        targetCamX = FastMath.clamp(activeBird.x - VIS_WORLD_W * 0.36, 0, MAX_CAM_X);
    } else if (phase === "SETTLE") {
        targetCamX = MAX_CAM_X;
    } else if (lookAtFort) {
        targetCamX = MAX_CAM_X;
    } else {
        targetCamX = 0;
    }
    camX += (targetCamX - camX) * 0.14;
    if (shakeTicks > 0) shakeTicks--;
}

// ============================================================================
// UPGRADED 2D & 3D GRAPHICS RENDERER
// ============================================================================
function drawBackdrop(gSy, shX, shY, sliceY, sliceEnd) {
    // 3-band Sky Gradient
    if (sliceY < gSy) {
        var s1 = TOP_H + Math.floor((gSy - TOP_H) * 0.32);
        var s2 = TOP_H + Math.floor((gSy - TOP_H) * 0.68);
        if (sliceY < s1) System.fillRect(0, 0, SW, s1 - sliceY, C_SKY_TOP);
        if (gSy > s1 && sliceY < s2) System.fillRect(0, Math.max(0, s1 - sliceY), SW, Math.min(gSy, s2) - Math.max(sliceY, s1), C_SKY_MID);
        if (gSy > s2) System.fillRect(0, Math.max(0, s2 - sliceY), SW, gSy - Math.max(sliceY, s2), C_SKY_BOT);
    }

    // Sun + Soft Glow
    var sunX = Math.floor(SW * 0.82 - camX * 0.08 * SCALE);
    var sunY = TOP_H + scLen(24);
    var sunR = scLen(14);
    if (sunY + sunR + 6 >= sliceY && sunY - sunR - 6 < sliceEnd && sunX + sunR + 6 > 0 && sunX - sunR - 6 < SW) {
        System.fillCircle(sunX, sunY - sliceY, sunR + 4, C_SUN_GLOW);
        System.fillCircle(sunX, sunY - sliceY, sunR, C_SUN);
    }

    // Parallax Shaded Clouds
    var clY = wyToSy(34) + shY;
    if (clY + 18 >= sliceY && clY - 14 < sliceEnd) {
        for (var ci = 0; ci < 5; ci++) {
            var clX = Math.floor((50 + ci * 110 - camX * 0.22) * SCALE) + shX;
            if (clX + 34 < 0 || clX - 34 > SW) continue;
            System.fillCircle(clX, clY + 2 - sliceY, scLen(11), C_CLOUD_SH);
            System.fillCircle(clX + scLen(11), clY - sliceY, scLen(9), C_CLOUD_SH);
            System.fillCircle(clX, clY - sliceY, scLen(10), C_CLOUD);
            System.fillCircle(clX + scLen(10), clY - 2 - sliceY, scLen(8), C_CLOUD);
            System.fillCircle(clX - scLen(10), clY + 1 - sliceY, scLen(7), C_CLOUD);
        }
    }

    // Distant Mountain Peaks (Triangle Silhouettes)
    for (var mi = 0; mi < 4; mi++) {
        var mx = Math.floor((80 + mi * 140 - camX * 0.30) * SCALE) + shX;
        var mw = scLen(70), mh = scLen(55);
        if (gSy >= sliceY && gSy - mh < sliceEnd && mx + mw > 0 && mx - mw < SW) {
            System.fillTriangle(mx, gSy - mh - sliceY, mx - mw, gSy - sliceY, mx + mw, gSy - sliceY, C_MTN_FAR);
        }
    }

    // Rolling Green Hills
    for (var hi = 0; hi < 5; hi++) {
        var hlX = Math.floor((30 + hi * 118 - camX * 0.48) * SCALE) + shX;
        var hlR = scLen(38);
        if (gSy - hlR < sliceEnd && gSy >= sliceY && hlX + hlR > 0 && hlX - hlR < SW) {
            System.fillCircle(hlX, gSy - sliceY, hlR, (hi & 1) ? C_HILL_FAR : C_HILL_NEAR);
        }
    }
}

function drawBird2D(wx, wy, r, bType, sliceY, sliceEnd) {
    var sy = wyToSy(wy);
    var sr = scLen(r);
    if (sy + sr + 6 < sliceY || sy - sr - 6 >= sliceEnd) return;
    var sx = wxToSx(wx);
    var y = sy - sliceY;

    if (bType === BIRD_RED) {
        System.drawLine(sx - sr, y, sx - sr - 4, y - 3, C_BLACK);
        System.drawLine(sx - sr, y + 1, sx - sr - 4, y + 2, C_BLACK);
        System.fillCircle(sx, y, sr, C_RED);
        System.drawCircle(sx, y, sr, C_RED_DK);
        System.fillTriangle(sx - 2, y - sr, sx - 5, y - sr - 4, sx + 1, y - sr + 1, C_RED);
        System.fillCircle(sx + 1, y + Math.floor(sr * 0.42), Math.max(2, Math.floor(sr * 0.46)), C_WHITE);
        System.fillCircle(sx + Math.floor(sr * 0.35), y - 1, Math.max(2, Math.floor(sr * 0.28)), C_WHITE);
        System.drawPixel(sx + Math.floor(sr * 0.45), y - 1, C_BLACK);
        System.drawLine(sx, y - Math.floor(sr * 0.45), sx + Math.floor(sr * 0.72), y - Math.floor(sr * 0.18), C_BLACK);
        System.fillTriangle(sx + sr - 1, y, sx + sr + Math.max(3, Math.floor(sr * 0.55)), y + 2, sx + sr - 1, y + 4, C_ORANGE);
    } else if (bType === BIRD_YELLOW) {
        var h = Math.floor(sr * 1.12);
        System.fillTriangle(sx, y - h, sx - sr, y + h - 1, sx + sr, y + h - 1, C_YELLOW);
        System.drawTriangle(sx, y - h, sx - sr, y + h - 1, sx + sr, y + h - 1, C_YELLOW_DK);
        System.fillCircle(sx + Math.floor(sr * 0.25), y, Math.max(2, Math.floor(sr * 0.25)), C_WHITE);
        System.drawPixel(sx + Math.floor(sr * 0.35), y, C_BLACK);
        System.drawLine(sx - 1, y - 3, sx + Math.floor(sr * 0.6), y - 1, C_BLACK);
        System.fillTriangle(sx + sr - 2, y + 1, sx + sr + 4, y + 3, sx + sr - 2, y + 5, C_ORANGE);
    } else {
        System.fillCircle(sx, y, sr, C_BOMB);
        System.drawCircle(sx, y, sr, C_BLACK);
        System.fillCircle(sx - Math.floor(sr * 0.3), y - Math.floor(sr * 0.3), Math.max(1, Math.floor(sr * 0.22)), C_BOMB_LT);
        System.drawLine(sx, y - sr, sx + 2, y - sr - 4, C_WOOD);
        System.fillCircle(sx + 2, y - sr - 4, 2, (Math.floor(System.millis() / 80) & 1) ? C_ORANGE : C_YELLOW);
        System.fillCircle(sx + Math.floor(sr * 0.35), y - 1, Math.max(2, Math.floor(sr * 0.26)), C_WHITE);
        System.drawPixel(sx + Math.floor(sr * 0.45), y - 1, C_BLACK);
        System.drawLine(sx, y - Math.floor(sr * 0.45), sx + Math.floor(sr * 0.72), y - Math.floor(sr * 0.18), C_RED);
        System.fillTriangle(sx + sr - 1, y + 1, sx + sr + 4, y + 3, sx + sr - 1, y + 5, C_ORANGE);
    }
}

function drawPigFace2D(sx, sy, sr, p, sliceY, sliceEnd) {
    if (sy + sr + 6 < sliceY || sy - sr - 10 >= sliceEnd) return;
    var y = sy - sliceY;

    if (p.kind === PIG_HELMET) {
        System.fillRoundRect(sx - sr, y - sr - 1, sr * 2 + 1, Math.max(3, Math.floor(sr * 0.78)), 3, C_STONE);
        System.drawRoundRect(sx - sr, y - sr - 1, sr * 2 + 1, Math.max(3, Math.floor(sr * 0.78)), 3, C_STONE_DK);
        System.drawFastHLine(sx - sr + 2, y - sr + 1, sr * 2 - 3, C_STONE_LT);
    } else if (p.kind === PIG_KING) {
        var cw = Math.max(4, Math.floor(sr * 0.72));
        System.fillRect(sx - cw, y - sr - 4, cw * 2, 5, C_GOLD);
        System.fillTriangle(sx - cw, y - sr - 4, sx - Math.floor(cw * 0.5), y - sr - 8, sx, y - sr - 4, C_GOLD);
        System.fillTriangle(sx, y - sr - 4, sx + Math.floor(cw * 0.5), y - sr - 8, sx + cw, y - sr - 4, C_GOLD);
        System.drawPixel(sx, y - sr - 3, C_RED);
    }

    if (p.blink === 0) {
        var er = Math.max(2, Math.floor(sr * 0.26));
        System.fillCircle(sx - Math.floor(sr * 0.45), y - 2, er, C_WHITE);
        System.fillCircle(sx + Math.floor(sr * 0.45), y - 2, er, C_WHITE);
        System.drawPixel(sx - Math.floor(sr * 0.45), y - 2, C_BLACK);
        System.drawPixel(sx + Math.floor(sr * 0.45), y - 2, C_BLACK);
        // Bruised/worried brows if damaged
        if (p.hp < p.maxHp * 0.55) {
            System.drawLine(sx - Math.floor(sr * 0.6), y - 5, sx - 2, y - 3, C_BLACK);
            System.drawLine(sx + Math.floor(sr * 0.6), y - 5, sx + 2, y - 3, C_BLACK);
        }
    }
    var snW = Math.max(4, Math.floor(sr * 0.78));
    var snH = Math.max(3, Math.floor(sr * 0.55));
    System.fillRoundRect(sx - Math.floor(snW / 2), y - 1, snW, snH, 2, C_PIG_LT);
    System.drawPixel(sx - 1, y + 1, C_PIG_DK);
    System.drawPixel(sx + 1, y + 1, C_PIG_DK);
}

function drawPig2D(p, sliceY, sliceEnd) {
    var sy = wyToSy(p.y);
    var sr = scLen(p.r);
    if (sy + sr + 6 < sliceY || sy - sr - 10 >= sliceEnd) return;
    var sx = wxToSx(p.x);
    var y = sy - sliceY;

    System.fillCircle(sx - Math.floor(sr * 0.7), y - Math.floor(sr * 0.7), Math.max(2, Math.floor(sr * 0.26)), C_PIG);
    System.fillCircle(sx + Math.floor(sr * 0.7), y - Math.floor(sr * 0.7), Math.max(2, Math.floor(sr * 0.26)), C_PIG);
    System.fillCircle(sx, y, sr, C_PIG);
    System.drawCircle(sx, y, sr, C_PIG_DK);
    drawPigFace2D(sx, sy, sr, p, sliceY, sliceEnd);
}

// --- 3D Scene Builder (For 3D Mode) ---
var drawTris3D = [];
var drawLines3D = [];
var overlay2DList = []; // { kind, sx, sy, sr, obj }

function build3DScene(shX, shY) {
    drawTris3D.length = 0;
    drawLines3D.length = 0;
    overlay2DList.length = 0;

    var camCX = camX + VIS_WORLD_W * 0.5;
    var camCY = GROUND_Y - 66;
    var vpCX = Math.floor(SW / 2) + shX;
    var vpCY = WORLD_OFF_Y + Math.floor((WORLD_H * SCALE - 66 * SCALE) / 2) + shY;
    var offX = vpCX - Math.floor(SW / 2);
    var offY = vpCY - Math.floor(SH / 2);

    function to3DX(wx) { return (wx - camCX) / UNIT_3D; }
    function to3DY(wy) { return (camCY - wy) / UNIT_3D; }
    function to3DZ(wz) { return wz / UNIT_3D; }

    var flatV = [];
    var boxes = [];

    function pushBox3D(wx0, wy0, wx1, wy1, wz0, wz1, cFront, cSide, cTop, tag, tagObj) {
        var x0 = to3DX(wx0), x1 = to3DX(wx1);
        var y0 = to3DY(wy1), y1 = to3DY(wy0); // y1 > y0 (up)
        var z0 = to3DZ(wz0), z1 = to3DZ(wz1);
        var vIdx = Math.floor(flatV.length / 3);
        flatV.push(x0, y0, z1,  x1, y0, z1,  x1, y1, z1,  x0, y1, z1);
        flatV.push(x0, y0, z0,  x1, y0, z0,  x1, y1, z0,  x0, y1, z0);
        boxes.push({
            vIdx: vIdx, cx: (x0 + x1) * 0.5, cy: (y0 + y1) * 0.5, cz: (z0 + z1) * 0.5,
            cF: cFront, cS: cSide, cT: cTop, tag: tag, obj: tagObj
        });
    }

    // 1. 3D Ground Platform Slab
    pushBox3D(-20, GROUND_Y, WORLD_W + 20, GROUND_Y + 26, -24, 24, C_DIRT, C_DIRT_DK, C_GRASS, 0, null);

    // 2. 3D Blocks
    var i, b;
    for (i = 0; i < blocks.length; i++) {
        b = blocks[i];
        var cf = (b.mat === MAT_GLASS) ? C_GLASS : (b.mat === MAT_WOOD ? C_WOOD : (b.mat === MAT_STONE ? C_STONE : C_TNT));
        var cs = (b.mat === MAT_GLASS) ? C_GLASS_DK : (b.mat === MAT_WOOD ? C_WOOD_DK : (b.mat === MAT_STONE ? C_STONE_DK : C_RED_DK));
        var ct = (b.mat === MAT_GLASS) ? C_GLASS_LT : (b.mat === MAT_WOOD ? C_WOOD_LT : (b.mat === MAT_STONE ? C_STONE_LT : C_ORANGE));
        pushBox3D(b.x, b.y, b.x + b.w, b.y + b.h, -11, 11, cf, cs, ct, 1, b);
    }

    // 3. 3D Pigs (faceted 3D green blocks + 2D face overlay)
    for (i = 0; i < pigs.length; i++) {
        var p = pigs[i];
        pushBox3D(p.x - p.r*0.9, p.y - p.r*0.9, p.x + p.r*0.9, p.y + p.r*0.9, -p.r*0.9, p.r*0.9, C_PIG, C_PIG_DK, C_PIG_LT, 2, p);
    }

    // 4. 3D Waiting Birds & Active Bird
    for (i = 0; i < birdQueue.length; i++) {
        var wbx = SLING_X - 22 - i * 16, wby = GROUND_Y - 7;
        var wbt = birdQueue[i];
        var wcf = (wbt === BIRD_RED) ? C_RED : (wbt === BIRD_YELLOW ? C_YELLOW : C_BOMB);
        var wcs = (wbt === BIRD_RED) ? C_RED_DK : (wbt === BIRD_YELLOW ? C_YELLOW_DK : C_BLACK);
        pushBox3D(wbx - 6, wby - 6, wbx + 6, wby + 6, -6, 6, wcf, wcs, wcf, 3, { type: wbt, r: 7 });
    }
    if (activeBird) {
        var abx = (phase === "AIM" || phase === "INTRO") ? (SLING_X + (isDraggingAim ? aimPullX : (phase === "AIM" ? -FastMath.cos(kbAimAng)*MAX_PULL*kbAimPow*0.6 : 0))) : activeBird.x;
        var aby = (phase === "AIM" || phase === "INTRO") ? (SLING_Y + (isDraggingAim ? aimPullY : (phase === "AIM" ? -FastMath.sin(kbAimAng)*MAX_PULL*kbAimPow*0.6 : 0))) : activeBird.y;
        var abr = activeBird.r * 0.9;
        var acf = (activeBird.type === BIRD_RED) ? C_RED : (activeBird.type === BIRD_YELLOW ? C_YELLOW : C_BOMB);
        var acs = (activeBird.type === BIRD_RED) ? C_RED_DK : (activeBird.type === BIRD_YELLOW ? C_YELLOW_DK : C_BLACK);
        pushBox3D(abx - abr, aby - abr, abx + abr, aby + abr, -abr, abr, acf, acs, acf, 3, activeBird);
    }

    // 5. 3D Slingshot Post
    pushBox3D(SLING_X - 3, SLING_Y + 12, SLING_X + 3, GROUND_Y, -3, 3, C_SLING, C_SLING_DK, C_SLING, 0, null);
    pushBox3D(SLING_X - 7, SLING_Y, SLING_X - 2, SLING_Y + 14, -7, -2, C_SLING, C_SLING_DK, C_SLING, 0, null);
    pushBox3D(SLING_X + 2, SLING_Y, SLING_X + 7, SLING_Y + 14, 2, 7, C_SLING, C_SLING_DK, C_SLING, 0, null);

    // Transform box centers for Painter's sort
    var centers = [];
    for (i = 0; i < boxes.length; i++) {
        centers.push({ x: boxes[i].cx, y: boxes[i].cy, z: boxes[i].cz, idx: i });
    }
    var tCen = FastMath.transformVertices(centers, PROJ_3D_MAT, SW, SH, SCALE_3D, DIST_3D);
    for (i = 0; i < boxes.length; i++) boxes[i].depth = tCen[i].z * FM.zNearSign;
    boxes.sort(function(a, b) {
        // Keep Ground slab drawn first
        if (a.tag === 0 && a.obj === null && b.tag !== 0) return -1;
        if (b.tag === 0 && b.obj === null && a.tag !== 0) return 1;
        return a.depth - b.depth;
    });

    var proj = FastMath.transformVertices(flatV, PROJ_3D_MAT, SW, SH, SCALE_3D, DIST_3D);

    function pTri3D(x0, y0, x1, y1, x2, y2, col) {
        var mn = y0 < y1 ? (y0 < y2 ? y0 : y2) : (y1 < y2 ? y1 : y2);
        var mx = y0 > y1 ? (y0 > y2 ? y0 : y2) : (y1 > y2 ? y1 : y2);
        drawTris3D.push({ x0: x0, y0: y0, x1: x1, y1: y1, x2: x2, y2: y2, minY: mn, maxY: mx, col: col });
    }
    function pQuad3D(p0, p1, p2, p3, col) {
        var x0 = proj[p0*2]+offX, y0 = proj[p0*2+1]+offY;
        var x1 = proj[p1*2]+offX, y1 = proj[p1*2+1]+offY;
        var x2 = proj[p2*2]+offX, y2 = proj[p2*2+1]+offY;
        var x3 = proj[p3*2]+offX, y3 = proj[p3*2+1]+offY;
        var crs = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
        if (crs * FM.frontCrossSign <= 0) return;
        pTri3D(x0, y0, x1, y1, x2, y2, col);
        pTri3D(x0, y0, x2, y2, x3, y3, col);
    }

    for (i = 0; i < boxes.length; i++) {
        var bx = boxes[i], v = bx.vIdx;
        pQuad3D(v+0, v+1, v+2, v+3, bx.cF); // Front (+Z)
        pQuad3D(v+1, v+5, v+6, v+2, bx.cS); // Right (+X)
        pQuad3D(v+4, v+0, v+3, v+7, bx.cS); // Left (-X)
        pQuad3D(v+3, v+2, v+6, v+7, bx.cT); // Top (+Y)

        if (bx.tag === 2 || bx.tag === 3) {
            var fcx = Math.floor((proj[v*2] + proj[(v+2)*2]) * 0.5) + offX;
            var fcy = Math.floor((proj[v*2+1] + proj[(v+2)*2+1]) * 0.5) + offY;
            var fsr = Math.max(4, Math.floor(Math.abs(proj[(v+1)*2] - proj[v*2]) * 0.52));
            overlay2DList.push({ tag: bx.tag, sx: fcx, sy: fcy, sr: fsr, obj: bx.obj });
        } else if (bx.tag === 1 && bx.obj && bx.obj.mat === MAT_TNT) {
            var tcx = Math.floor((proj[v*2] + proj[(v+2)*2]) * 0.5) + offX;
            var tcy = Math.floor((proj[v*2+1] + proj[(v+2)*2+1]) * 0.5) + offY;
            overlay2DList.push({ tag: 4, sx: tcx, sy: tcy, sr: 8, obj: bx.obj });
        }
    }
}

var uiBtns = [];
function buildUIButtons() {
    uiBtns = [];
    if (appMode === "TITLE") {
        var bw = IS_TINY ? 116 : 150, bh = IS_TINY ? 26 : 34;
        var cx = Math.floor(SW / 2);
        var by = IS_TINY ? 68 : (IS_LANDSCAPE ? 126 : 162);
        // Play / Continue Button
        uiBtns.push({ x: cx - Math.floor(bw / 2), y: by, w: bw, h: bh, label: "PLAY LVL " + curLevel, bg: C_GRASS, fg: C_WHITE, act: "START_CUR" });
        // Level < and > steppers
        uiBtns.push({ x: cx - Math.floor(bw / 2) - 34, y: by, w: 28, h: bh, label: "<", bg: C_BAR, fg: C_GOLD, act: "PREV_SEL" });
        uiBtns.push({ x: cx + Math.floor(bw / 2) + 6,  y: by, w: 28, h: bh, label: ">", bg: C_BAR, fg: C_GOLD, act: "NEXT_SEL" });

        // 2D/3D + Reset Progress pills below Play
        var y2 = by + bh + (IS_TINY ? 6 : 10);
        uiBtns.push({ x: cx - 72, y: y2, w: 68, h: 22, label: is3DMode ? "MODE:3D" : "MODE:2D", bg: is3DMode ? C_GOLD : C_CARD, fg: is3DMode ? C_BLACK : C_WHITE, act: "TOGGLE_3D" });
        uiBtns.push({ x: cx + 4,  y: y2, w: 68, h: 22, label: "RST SAVE", bg: C_CARD, fg: C_ORANGE, act: "RESET_SAVE" });
        return;
    }

    if (appMode === "RESULT") {
        var rbw = 82, rbh = 26;
        var ry = IS_TINY ? (SH - 34) : Math.floor(SH * 0.68);
        var rx1 = Math.floor(SW / 2) - rbw - 6;
        var rx2 = Math.floor(SW / 2) + 6;
        uiBtns.push({ x: rx1, y: ry, w: rbw, h: rbh, label: "RETRY", bg: C_ORANGE, fg: C_WHITE, act: "RETRY" });
        if (pigs.length === 0) {
            uiBtns.push({ x: rx2, y: ry, w: rbw, h: rbh, label: "LVL " + (curLevel + 1) + " >", bg: C_GRASS, fg: C_WHITE, act: "NEXT_LVL" });
        } else {
            uiBtns.push({ x: rx2, y: ry, w: rbw, h: rbh, label: "MENU", bg: C_BAR, fg: C_GOLD, act: "GO_TITLE" });
        }
        return;
    }

    // PLAY Top-Left Controls (kept strictly x < 195 so OS exit corner x>=200,y<=40 is free!)
    var bh2 = TOP_H - 4;
    uiBtns.push({ x: 3,   y: 2, w: 32, h: bh2, label: "LVL", bg: C_CARD, fg: C_GOLD, act: "GO_TITLE" });
    uiBtns.push({ x: 37,  y: 2, w: 30, h: bh2, label: "RST", bg: C_CARD, fg: C_ORANGE, act: "RETRY" });
    uiBtns.push({ x: 69,  y: 2, w: 36, h: bh2, label: lookAtFort ? "AIM" : "LOOK", bg: lookAtFort ? C_GOLD : C_CARD, fg: lookAtFort ? C_BLACK : C_WHITE, act: "TOGGLE_LOOK" });
    uiBtns.push({ x: 107, y: 2, w: 26, h: bh2, label: is3DMode ? "3D" : "2D", bg: is3DMode ? C_GOLD : C_CARD, fg: is3DMode ? C_BLACK : C_WHITE, act: "TOGGLE_3D" });
}

function drawSlice(sliceY, sliceEnd) {
    var i;

    if (appMode === "TITLE") {
        var gY = IS_TINY ? 108 : Math.floor(SH * 0.78);
        if (sliceY < gY) {
            var s1 = Math.floor(gY * 0.45);
            if (sliceY < s1) System.fillRect(0, 0, SW, s1 - sliceY, C_SKY_TOP);
            if (gY > s1) System.fillRect(0, Math.max(0, s1 - sliceY), SW, gY - Math.max(sliceY, s1), C_SKY_BOT);
        }
        if (gY < sliceEnd) {
            System.fillRect(0, gY - sliceY, SW, 6, C_GRASS);
            System.fillRect(0, gY + 6 - sliceY, SW, SH - gY, C_DIRT);
        }

        var ty = IS_TINY ? 8 : 26;
        if (ty + 52 >= sliceY && ty < sliceEnd) {
            System.setTextColor(C_RED_DK, C_SKY_TOP);
            System.drawString("FEATHER FURY", Math.floor(SW / 2) - 70, ty - sliceY, 2);
            System.setTextColor(C_BLACK, C_SKY_BOT);
            var stCnt = saveData.stars["" + curLevel] || 0;
            var subT = "Unlocked: " + saveData.maxLevel + " | Stars: " + stCnt + "/3";
            System.drawString(subT, Math.floor(SW / 2) - Math.floor(subT.length * 3), ty + 24 - sliceY, 1);
            var totT = "Total Score: " + saveData.totalScore;
            System.drawString(totT, Math.floor(SW / 2) - Math.floor(totT.length * 3), ty + 36 - sliceY, 1);
        }

        var showY = IS_TINY ? 54 : (ty + 74);
        if (showY + 14 >= sliceY && showY - 14 < sliceEnd) {
            var cx1 = Math.floor(SW / 2) - 24, cx2 = Math.floor(SW / 2) + 24;
            System.fillCircle(cx1, showY - sliceY, 10, C_RED);
            System.fillTriangle(cx1 + 9, showY - sliceY, cx1 + 15, showY + 2 - sliceY, cx1 + 9, showY + 4 - sliceY, C_ORANGE);
            System.fillCircle(cx2, showY - sliceY, 10, C_PIG);
            System.fillRoundRect(cx2 - 4, showY - 1 - sliceY, 8, 5, 2, C_PIG_LT);
        }

        for (i = 0; i < uiBtns.length; i++) {
            var b = uiBtns[i];
            if (b.y + b.h >= sliceY && b.y < sliceEnd) {
                System.fillRoundRect(b.x, b.y - sliceY, b.w, b.h, 5, b.bg);
                System.drawRoundRect(b.x, b.y - sliceY, b.w, b.h, 5, C_GOLD);
                System.setTextColor(b.fg, b.bg);
                var lx = b.x + Math.max(2, Math.floor((b.w - b.label.length * 6) / 2));
                var ly = b.y + Math.floor((b.h - 8) / 2);
                System.drawString(b.label, lx, ly - sliceY, 1);
            }
        }
        return;
    }

    // --- PLAY & RESULT ---
    var shX = (shakeTicks > 0) ? ((shakeTicks & 1) ? -3 : 3) : 0;
    var shY = (shakeTicks > 0) ? ((shakeTicks & 2) ? -2 : 2) : 0;
    var gSy = wyToSy(GROUND_Y) + shY;

    drawBackdrop(gSy, shX, shY, sliceY, sliceEnd);

    if (is3DMode) {
        // 3D Perspective Render Pass
        for (i = 0; i < drawTris3D.length; i++) {
            var tr = drawTris3D[i];
            if (tr.maxY >= sliceY && tr.minY < sliceEnd) {
                System.fillTriangle(tr.x0, tr.y0 - sliceY, tr.x1, tr.y1 - sliceY, tr.x2, tr.y2 - sliceY, tr.col);
            }
        }
        // Project crisp face details (eyes, beak, snout, TNT) onto 3D boxes
        for (i = 0; i < overlay2DList.length; i++) {
            var ov = overlay2DList[i];
            if (ov.sy + ov.sr + 4 < sliceY || ov.sy - ov.sr - 8 >= sliceEnd) continue;
            if (ov.tag === 2) {
                drawPigFace2D(ov.sx, ov.sy, ov.sr, ov.obj, sliceY, sliceEnd);
            } else if (ov.tag === 3) {
                // Simple bird eyes + beak on 3D cube character
                var oy = ov.sy - sliceY;
                System.fillCircle(ov.sx + Math.floor(ov.sr * 0.3), oy - 1, 2, C_WHITE);
                System.drawPixel(ov.sx + Math.floor(ov.sr * 0.35), oy - 1, C_BLACK);
                System.fillTriangle(ov.sx + ov.sr - 1, oy, ov.sx + ov.sr + 4, oy + 2, ov.sx + ov.sr - 1, oy + 4, C_ORANGE);
            } else if (ov.tag === 4) {
                System.setTextColor(C_WHITE, C_TNT);
                System.drawString("TNT", ov.sx - 8, ov.sy - 4 - sliceY, 1);
            }
        }
    } else {
        // 2D Upgraded Graphic Pass
        if (gSy < sliceEnd && gSy + 65 >= sliceY) {
            var grH = Math.max(3, scLen(6));
            System.fillRect(0, gSy - sliceY, SW, grH, C_GRASS);
            System.drawFastHLine(0, gSy - sliceY, SW, C_GRASS_DK);
            System.fillRect(0, gSy + grH - sliceY, SW, SH - gSy, C_DIRT);
            System.drawFastHLine(0, gSy + grH - sliceY, SW, C_DIRT_DK);
            // Textured grass tufts & pebbles
            for (var gi = 0; gi < 8; gi++) {
                var gx = Math.floor((20 + gi * 62 - camX) * SCALE) + shX;
                if (gx > 0 && gx < SW) System.fillRect(gx, gSy + grH + 6 - sliceY, 3, 2, C_DIRT_DK);
            }
        }

        for (i = 0; i < birdQueue.length; i++) {
            drawBird2D(SLING_X - 22 - i * 16, GROUND_Y - 7, 7, birdQueue[i], sliceY, sliceEnd);
        }

        var slX = wxToSx(SLING_X) + shX, slY = wyToSy(SLING_Y) + shY, slBot = gSy;
        var slW = Math.max(3, scLen(5));
        if (slY - 12 < sliceEnd && slBot >= sliceY && slX + 20 > 0 && slX - 20 < SW) {
            System.drawLine(slX, slY + scLen(12) - sliceY, slX + scLen(5), slY - sliceY, C_SLING_DK);
            System.fillRect(slX - Math.floor(slW / 2), slY + scLen(12) - sliceY, slW, slBot - (slY + scLen(12)), C_SLING);
            if (phase === "AIM" && activeBird) {
                var bxA = wxToSx(SLING_X + (isDraggingAim ? aimPullX : -FastMath.cos(kbAimAng)*MAX_PULL*kbAimPow*0.6)) + shX;
                var byA = wyToSy(SLING_Y + (isDraggingAim ? aimPullY : -FastMath.sin(kbAimAng)*MAX_PULL*kbAimPow*0.6)) + shY;
                System.drawLine(slX + scLen(5), slY - sliceY, bxA, byA - sliceY, C_BAND);
            }
        }

        for (i = 0; i < blocks.length; i++) {
            var b = blocks[i];
            var bsx = wxToSx(b.x) + shX, bsy = wyToSy(b.y) + shY;
            var bsw = scLen(b.w), bsh = scLen(b.h);
            if (bsy + bsh < sliceY || bsy >= sliceEnd || bsx + bsw < 0 || bsx >= SW) continue;

            var bCol = (b.mat === MAT_GLASS) ? C_GLASS : (b.mat === MAT_WOOD ? C_WOOD : (b.mat === MAT_STONE ? C_STONE : C_TNT));
            var bEdg = (b.mat === MAT_GLASS) ? C_GLASS_DK : (b.mat === MAT_WOOD ? C_WOOD_DK : (b.mat === MAT_STONE ? C_STONE_DK : C_RED_DK));
            var bHi  = (b.mat === MAT_GLASS) ? C_GLASS_LT : (b.mat === MAT_WOOD ? C_WOOD_LT : (b.mat === MAT_STONE ? C_STONE_LT : C_ORANGE));
            System.fillRect(bsx, bsy - sliceY, bsw, bsh, bCol);
            System.drawFastHLine(bsx + 1, bsy + 1 - sliceY, Math.max(1, bsw - 2), bHi);
            System.drawRect(bsx, bsy - sliceY, bsw, bsh, bEdg);

            if (b.mat === MAT_GLASS && bsw >= 6 && bsh >= 6) {
                System.drawLine(bsx + 2, bsy + 2 - sliceY, bsx + Math.min(bsw - 2, 7), bsy + Math.min(bsh - 2, 7) - sliceY, C_GLASS_LT);
            } else if (b.mat === MAT_WOOD && bsw > 14) {
                System.drawFastHLine(bsx + 3, bsy + Math.floor(bsh / 2) - sliceY, bsw - 6, C_WOOD_DK);
            } else if (b.mat === MAT_STONE && bsh > 16) {
                System.drawFastHLine(bsx + 1, bsy + Math.floor(bsh / 2) - sliceY, bsw - 2, C_STONE_DK);
            } else if (b.mat === MAT_TNT && bsw >= 10 && bsh >= 10) {
                System.setTextColor(C_WHITE, C_TNT);
                System.drawString("TNT", bsx + 1, bsy + Math.floor(bsh / 2) - 4 - sliceY, 1);
            }
            if (b.hp < b.maxHp * 0.55) {
                System.drawLine(bsx + 1, bsy + 1 - sliceY, bsx + bsw - 2, bsy + bsh - 2 - sliceY, C_BLACK);
            }
        }

        for (i = 0; i < pigs.length; i++) {
            drawPig2D(pigs[i], sliceY, sliceEnd);
        }

        if (activeBird) {
            var abx = (phase === "AIM" || phase === "INTRO") ? (SLING_X + (isDraggingAim ? aimPullX : (phase === "AIM" ? -FastMath.cos(kbAimAng)*MAX_PULL*kbAimPow*0.6 : 0))) : activeBird.x;
            var aby = (phase === "AIM" || phase === "INTRO") ? (SLING_Y + (isDraggingAim ? aimPullY : (phase === "AIM" ? -FastMath.sin(kbAimAng)*MAX_PULL*kbAimPow*0.6 : 0))) : activeBird.y;
            drawBird2D(abx, aby, activeBird.r, activeBird.type, sliceY, sliceEnd);
        }

        if (slY - 12 < sliceEnd && slBot >= sliceY && slX + 20 > 0 && slX - 20 < SW) {
            System.drawLine(slX, slY + scLen(12) - sliceY, slX - scLen(5), slY + scLen(2) - sliceY, C_SLING);
            if (phase === "AIM" && activeBird) {
                var bxF = wxToSx(SLING_X + (isDraggingAim ? aimPullX : -FastMath.cos(kbAimAng)*MAX_PULL*kbAimPow*0.6)) + shX;
                var byF = wyToSy(SLING_Y + (isDraggingAim ? aimPullY : -FastMath.sin(kbAimAng)*MAX_PULL*kbAimPow*0.6)) + shY;
                System.drawLine(slX - scLen(5), slY + scLen(2) - sliceY, bxF, byF - sliceY, C_BAND);
            }
        }
    }

    // Shared Trajectory Preview, Trail, Particles, Popups
    if (phase === "AIM" && activeBird) {
        var dxP, dyP;
        if (isDraggingAim) { dxP = -aimPullX; dyP = -aimPullY; }
        else {
            var pLen = MAX_PULL * kbAimPow;
            dxP = FastMath.cos(kbAimAng) * pLen;
            dyP = FastMath.sin(kbAimAng) * pLen;
        }
        var pvx = dxP * 8.5, pvy = dyP * 8.5;
        var sx0 = SLING_X - dxP * 0.6, sy0 = SLING_Y - dyP * 0.6;
        for (var ti = 1; ti <= 10; ti++) {
            var tt = ti * 0.11;
            var txW = sx0 + pvx * tt;
            var tyW = sy0 + pvy * tt + 0.5 * GRAVITY * tt * tt;
            if (tyW > GROUND_Y) break;
            var dsx = wxToSx(txW) + shX, dsy = wyToSy(tyW) + shY;
            if (dsy + 3 >= sliceY && dsy - 3 < sliceEnd && dsx >= 0 && dsx < SW) {
                System.fillCircle(dsx, dsy - sliceY, (ti <= 6) ? 2 : 1, C_WHITE);
            }
        }
    }

    for (i = 0; i < trailPts.length; i++) {
        var trX = wxToSx(trailPts[i].x) + shX, trY = wyToSy(trailPts[i].y) + shY;
        if (trY + 2 >= sliceY && trY - 2 < sliceEnd && trX >= 0 && trX < SW) {
            System.fillCircle(trX, trY - sliceY, 1, C_WHITE);
        }
    }

    for (i = 0; i < particles.length; i++) {
        var pt = particles[i];
        var px = wxToSx(pt.x) + shX, py = wyToSy(pt.y) + shY;
        if (pt.ring) {
            var rr = scLen(10 + (pt.life / pt.maxLife) * 65);
            if (py + rr >= sliceY && py - rr < sliceEnd) System.drawCircle(px, py - sliceY, rr, pt.col);
        } else if (py + 4 >= sliceY && py - 4 < sliceEnd && px >= -4 && px < SW + 4) {
            System.fillRect(px, py - sliceY, pt.sz, pt.sz, pt.col);
        }
    }

    for (i = 0; i < popups.length; i++) {
        var pp = popups[i];
        var ppx = wxToSx(pp.x) + shX, ppy = wyToSy(pp.y) + shY;
        if (ppy + 10 >= sliceY && ppy < sliceEnd && ppx >= 0 && ppx < SW - 20) {
            System.setTextColor(pp.col, C_SKY_BOT);
            System.drawString(pp.txt, ppx, ppy - sliceY, 1);
        }
    }

    // Intro Banner while scouting Enemy Fort!
    if (phase === "INTRO") {
        var ibW = 148, ibH = 26;
        var ibX = Math.floor((SW - ibW) / 2), ibY = TOP_H + 8;
        if (ibY + ibH >= sliceY && ibY < sliceEnd) {
            System.fillRoundRect(ibX, ibY - sliceY, ibW, ibH, 6, C_BAR);
            System.drawRoundRect(ibX, ibY - sliceY, ibW, ibH, 6, C_GOLD);
            System.setTextColor(C_GOLD, C_BAR);
            var itxt = "LVL " + curLevel + " - ENEMY FORT";
            System.drawString(itxt, ibX + Math.floor((ibW - itxt.length * 6) / 2), ibY + 9 - sliceY, 1);
        }
    }

    // Top HUD Bar
    if (sliceY < TOP_H) {
        System.fillRect(0, 0 - sliceY, SW, TOP_H - 1, C_BAR);
        System.drawFastHLine(0, TOP_H - 1 - sliceY, SW, C_ORANGE);
        System.setTextColor(C_WHITE, C_BAR);
        var hudTxt = "L" + curLevel + " " + score;
        System.drawString(hudTxt, 136, (IS_TINY ? 5 : 7) - sliceY, 1);
    }

    for (i = 0; i < uiBtns.length; i++) {
        var btn = uiBtns[i];
        if (appMode === "PLAY" && btn.y + btn.h >= sliceY && btn.y < sliceEnd) {
            System.fillRoundRect(btn.x, btn.y - sliceY, btn.w, btn.h, 3, btn.bg);
            System.drawRoundRect(btn.x, btn.y - sliceY, btn.w, btn.h, 3, C_GOLD);
            System.setTextColor(btn.fg, btn.bg);
            System.drawString(btn.label, btn.x + Math.max(2, Math.floor((btn.w - btn.label.length * 6) / 2)), btn.y + Math.floor((btn.h - 8) / 2) - sliceY, 1);
        }
    }

    // Result Card
    if (appMode === "RESULT") {
        var cw = Math.min(200, SW - 24), ch = IS_TINY ? 88 : 112;
        var cx = Math.floor((SW - cw) / 2), cy = Math.floor((SH - ch) / 2) - 8;
        if (cy + ch >= sliceY && cy < sliceEnd) {
            var won = (pigs.length === 0);
            System.fillRoundRect(cx, cy - sliceY, cw, ch, 8, C_BAR);
            System.drawRoundRect(cx, cy - sliceY, cw, ch, 8, won ? C_GOLD : C_RED);
            System.setTextColor(won ? C_GOLD : C_RED, C_BAR);
            var hdr = won ? ("LVL " + curLevel + " CLEARED!") : "TRY AGAIN!";
            System.drawString(hdr, cx + Math.floor((cw - hdr.length * 12) / 2), cy + 10 - sliceY, 2);
            System.setTextColor(C_WHITE, C_BAR);
            var scT = "Score: " + score;
            System.drawString(scT, cx + Math.floor((cw - scT.length * 6) / 2), cy + 38 - sliceY, 1);
            if (won) {
                var stars = saveData.stars["" + curLevel] || 1;
                var sTxt = "";
                for (var stI = 0; stI < 3; stI++) sTxt += (stI < stars) ? "* " : ". ";
                System.setTextColor(C_GOLD, C_BAR);
                System.drawString(sTxt, cx + Math.floor(cw / 2) - 24, cy + 54 - sliceY, 2);
            }
        }
        for (i = 0; i < uiBtns.length; i++) {
            var rb = uiBtns[i];
            if (rb.y + rb.h >= sliceY && rb.y < sliceEnd) {
                System.fillRoundRect(rb.x, rb.y - sliceY, rb.w, rb.h, 5, rb.bg);
                System.drawRoundRect(rb.x, rb.y - sliceY, rb.w, rb.h, 5, C_WHITE);
                System.setTextColor(rb.fg, rb.bg);
                System.drawString(rb.label, rb.x + Math.floor((rb.w - rb.label.length * 6) / 2), rb.y + Math.floor((rb.h - 8) / 2) - sliceY, 1);
            }
        }
    }
}

function renderFrame() {
    buildUIButtons();
    if (appMode !== "TITLE" && is3DMode) {
        var shX = (shakeTicks > 0) ? ((shakeTicks & 1) ? -3 : 3) : 0;
        var shY = (shakeTicks > 0) ? ((shakeTicks & 2) ? -2 : 2) : 0;
        build3DScene(shX, shY);
    }

    if (USE_SPRITE) {
        for (var s = 0; s < SLICES; s++) {
            var sliceY = s * SLICE_H;
            System.bindSprite(true);
            drawSlice(sliceY, sliceY + SLICE_H);
            System.bindSprite(false);
            System.pushSprite(0, sliceY);
        }
    } else {
        drawSlice(0, SH);
    }
}

// ============================================================================
// INPUT HANDLING (Touch + Keyboard + Trackball)
// ============================================================================
function handleButtonAction(btn) {
    if (btn.act === "START_CUR") {
        appMode = "PLAY";
        loadLevel(curLevel);
        playSfx("click");
    } else if (btn.act === "PREV_SEL") {
        curLevel = (curLevel > 1) ? (curLevel - 1) : saveData.maxLevel;
        playSfx("click");
    } else if (btn.act === "NEXT_SEL") {
        curLevel = (curLevel < saveData.maxLevel) ? (curLevel + 1) : 1;
        playSfx("click");
    } else if (btn.act === "TOGGLE_3D") {
        is3DMode = !is3DMode;
        saveData.is3D = is3DMode;
        writeProgress();
        playSfx("click");
    } else if (btn.act === "RESET_SAVE") {
        saveData.maxLevel = 1;
        saveData.selLevel = 1;
        saveData.totalScore = 0;
        saveData.stars = {};
        curLevel = 1;
        writeProgress();
        playSfx("click");
    } else if (btn.act === "RETRY") {
        appMode = "PLAY";
        loadLevel(curLevel);
        playSfx("click");
    } else if (btn.act === "NEXT_LVL") {
        appMode = "PLAY";
        loadLevel(curLevel + 1);
        playSfx("click");
    } else if (btn.act === "GO_TITLE") {
        appMode = "TITLE";
        playSfx("click");
    } else if (btn.act === "TOGGLE_LOOK") {
        if (phase === "AIM") { lookAtFort = !lookAtFort; playSfx("click"); }
    }
}

var wasTouched = false;
var lastStretchBeep = 0;

function processTouch() {
    var t = System.getTouch();
    if (t && t.touched) {
        if (!wasTouched) {
            wasTouched = true;
            for (var i = 0; i < uiBtns.length; i++) {
                var b = uiBtns[i];
                if (t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h) {
                    handleButtonAction(b);
                    return;
                }
            }

            if (appMode === "PLAY") {
                if (phase === "INTRO") {
                    // Tap anywhere during fort preview to jump to aiming
                    phase = "AIM";
                    playSfx("click");
                } else if (phase === "FLY") {
                    useBirdAbility();
                } else if (phase === "AIM" && activeBird && t.y > TOP_H) {
                    var wx = sxToWx(t.x), wy = syToWy(t.y);
                    isDraggingAim = true;
                    grabStartX = wx;
                    grabStartY = wy;
                    grabDirect = (FastMath.hypot(wx - SLING_X, wy - SLING_Y) < 42);
                    lookAtFort = false;
                }
            }
        } else if (isDraggingAim && appMode === "PLAY" && phase === "AIM") {
            var wx2 = sxToWx(t.x), wy2 = syToWy(t.y);
            var pdx = grabDirect ? (wx2 - SLING_X) : (wx2 - grabStartX);
            var pdy = grabDirect ? (wy2 - SLING_Y) : (wy2 - grabStartY);
            var len = FastMath.hypot(pdx, pdy);
            if (len > MAX_PULL) {
                pdx = (pdx / len) * MAX_PULL;
                pdy = (pdy / len) * MAX_PULL;
            }
            aimPullX = pdx;
            aimPullY = pdy;
            if (len > 10 && System.millis() - lastStretchBeep > 180) {
                lastStretchBeep = System.millis();
                playSfx("stretch");
            }
        }
    } else if (wasTouched) {
        wasTouched = false;
        if (isDraggingAim) {
            if (FastMath.hypot(aimPullX, aimPullY) > 10) {
                launchBird();
            } else {
                aimPullX = 0; aimPullY = 0;
            }
            isDraggingAim = false;
        }
    }
}

function processTrackball() {
    if (!HAS_TB) return;
    var d = Trackball.getDelta();
    if (d && (d.dx !== 0 || d.dy !== 0)) {
        if (appMode === "TITLE") {
            if (d.dx > 2) curLevel = (curLevel < saveData.maxLevel) ? (curLevel + 1) : 1;
            else if (d.dx < -2) curLevel = (curLevel > 1) ? (curLevel - 1) : saveData.maxLevel;
        } else if (appMode === "PLAY" && phase === "AIM") {
            kbAimAng = FastMath.clamp(kbAimAng + d.dy * 0.02, -1.35, -0.08);
            kbAimPow = FastMath.clamp(kbAimPow - d.dx * 0.015, 0.30, 1.00);
        }
    }
    if (Trackball.isClicked()) {
        if (appMode === "TITLE") {
            appMode = "PLAY"; loadLevel(curLevel); playSfx("click");
        } else if (appMode === "PLAY") {
            if (phase === "INTRO") { phase = "AIM"; playSfx("click"); }
            else if (phase === "AIM") launchBird();
            else if (phase === "FLY") useBirdAbility();
        } else if (appMode === "RESULT") {
            appMode = "PLAY";
            loadLevel(pigs.length === 0 ? (curLevel + 1) : curLevel);
            playSfx("click");
        }
    }
}

function processKeyboard() {
    if (!HAS_KBD) return;
    while (true) {
        var ev = Keyboard.getEvent();
        if (!ev) break;
        var nm = ev.name || "", ch = ev.char || "";

        if (nm === "ESC" || ch === "\x1b" || ch === "m" || ch === "M") {
            if (appMode === "TITLE") { appRunning = false; return; }
            appMode = "TITLE";
            playSfx("click");
            continue;
        }

        if (ch === "0" || ch === "v" || ch === "V") {
            if (appMode === "TITLE" || appMode === "PLAY") {
                is3DMode = !is3DMode;
                saveData.is3D = is3DMode;
                writeProgress();
                playSfx("click");
                continue;
            }
        }

        if (appMode === "TITLE") {
            if (nm === "LEFT" || ch === "a") curLevel = (curLevel > 1) ? (curLevel - 1) : saveData.maxLevel;
            else if (nm === "RIGHT" || ch === "d") curLevel = (curLevel < saveData.maxLevel) ? (curLevel + 1) : 1;
            else if (nm === "ENTER" || ch === "\n" || nm === "SPACE" || ch === " ") {
                appMode = "PLAY"; loadLevel(curLevel); playSfx("click");
            }
            continue;
        }

        if (appMode === "RESULT") {
            if (nm === "ENTER" || ch === "\n" || nm === "SPACE" || ch === " ") {
                appMode = "PLAY";
                loadLevel(pigs.length === 0 ? (curLevel + 1) : curLevel);
                playSfx("click");
            } else if (ch === "r" || ch === "R") {
                appMode = "PLAY"; loadLevel(curLevel); playSfx("click");
            }
            continue;
        }

        if (ch === "r" || ch === "R") { loadLevel(curLevel); playSfx("click"); }
        else if (ch === "l" || ch === "L") { if (phase === "AIM") { lookAtFort = !lookAtFort; playSfx("click"); } }
        else if (phase === "INTRO" && (nm === "ENTER" || ch === "\n" || nm === "SPACE" || ch === " ")) {
            phase = "AIM"; playSfx("click");
        } else if (phase === "AIM") {
            if (nm === "UP" || ch === "w") kbAimAng = FastMath.clamp(kbAimAng - 0.06, -1.35, -0.08);
            else if (nm === "DOWN" || ch === "s") kbAimAng = FastMath.clamp(kbAimAng + 0.06, -1.35, -0.08);
            else if (nm === "LEFT" || ch === "a") kbAimPow = FastMath.clamp(kbAimPow + 0.06, 0.30, 1.00);
            else if (nm === "RIGHT" || ch === "d") kbAimPow = FastMath.clamp(kbAimPow - 0.06, 0.30, 1.00);
            else if (nm === "ENTER" || ch === "\n" || nm === "SPACE" || ch === " ") launchBird();
        } else if (phase === "FLY") {
            if (nm === "ENTER" || ch === "\n" || nm === "SPACE" || ch === " ") useBirdAbility();
        }
    }
}

// ============================================================================
// MAIN LOOP
// ============================================================================
var lastMs = System.millis();

while (appRunning) {
    var nowMs = System.millis();
    var dt = (nowMs - lastMs) / 1000.0;
    lastMs = nowMs;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0.01) dt = 0.016;

    processTouch();
    processTrackball();
    processKeyboard();
    if (!appRunning) break;

    if (appMode === "PLAY") {
        stepPhysics(dt);
    }

    renderFrame();
    System.delay(16);
}

if (USE_SPRITE) {
    System.deleteSprite();
}