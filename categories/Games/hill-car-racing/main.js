// Hill Car Racing for KryonOS (ES5 / Duktape compatible)
// Connected Rope/Chain Suspension Bridges + Rotated Car & Accurate Obstacles
// Supports 240x135, 240x320, 320x240

var SW = System.screenWidth();
var SH = System.screenHeight();
var IS_TINY = (SH <= 160);

// Sliced Double-Buffering
var SLICE_H = 15;
var SLICES = Math.ceil(SH / SLICE_H);
var useSprite = System.createSprite(SW, SLICE_H);

// RGB565 Sunset & Game Palette
var C_SKY_TOP   = 0xFD44;
var C_SKY_MID   = 0xFE68;
var C_SKY_LOW   = 0xFF30;
var C_HILL_BG   = 0xDB42;
var C_SUN_HALO  = 0xFFF2;
var C_WHITE     = 0xFFFF;
var C_BLACK     = 0x0000;
var C_CAR_BODY  = 0x3186;
var C_CAR_CAB   = 0x528A;
var C_TERRAIN   = 0x0000;
var C_BRIDGE    = 0x7261;
var C_PROP      = 0x6B4D;
var C_PILLAR    = 0x528A;
var C_VBLOCK    = 0x4A49;
var C_FLAG_RED  = 0xE8E4;
var C_GREEN     = 0x2589;
var C_BLUE      = 0x24BF;
var C_GOLD      = 0xFEA0;
var C_GREY      = 0x7BEF;
var C_HUD_BG    = 0x18E3;

var SAVE_FILE = "hillcar_save.json";

var LEVELS = [
    { startX: -10.0, startY: 1.0, layout: "------T------.--------FO---" },
    { startX: -10.0, startY: 1.0, layout: "--------^----^-----.---F-O---" },
    { startX: -10.0, startY: 1.0, layout: "------^---!---!---.._-----F--O-------" },
    { startX: -10.0, startY: 1.0, layout: "-----^^----!------!----!-------M---:------_-----FO-----" },
    { startX: -10.0, startY: 1.0, layout: "------!!---!---^^^-----.---~~~~~~~~~-=_---------F--O----" },
    { startX: -10.0, startY: 1.0, layout: "----V----!---^-----F---" },
    { startX: -10.0, startY: 1.0, layout: "----=__---.---~-~-~--~--~~~_---F--" },
    { startX: -10.0, startY: 1.0, layout: "---^---=_~~~~~~-^---O!-------^---=_~~~~~~-^---O!--F--" },
    { startX: -10.0, startY: 5.0, layout: "---^_--!---T------^_--!---T------^_--!---FO---" },
    { startX: -10.0, startY: 1.0, layout: "---:~~~V----=___--T--!--!--^---^--F--" },
    { startX: -15.0, startY: 3.0, layout: "---V---=---T------V---=---T------~~~~~~~~~~~---=---T------V---=---T------V---=---F---" },
    { startX: -10.0, startY: 6.0, layout: "---M~-=~-^T.:!O_T------M~-=~-^T.:!O_T------M~-=~-^T.:!O_T------M~-=~-^T.:!O_F---" },
    { startX: -10.0, startY: 2.0, layout: "---^M---------^M!!~~V~~---=....--^F---" },
    { startX: -10.0, startY: 1.0, layout: "---^--!--^--!--^--~~~~~~~~~~~--!!-:--T---F-O---" },
    { startX: -10.0, startY: 1.0, layout: "~~~~~~~~~-=_=~~~~~~~~V~~~~~~.OOF--" },
    { startX: -10.0, startY: 1.0, layout: "---=----T.--V--=_~~~~~~~~~~~~~~~~~~~~~~~~~~~~o~~~~~~~~~~~~~~~~V------F------" },
    { startX: -10.0, startY: 1.0, layout: "-----^--T--_--------------^^-------~~!!!~~~~~~~~~-------OF---O--" },
    { startX: -10.0, startY: 1.0, layout: "---!~~v~~~~~~~-=___----^^^!-M--!~~^-----V--=__~~~~--FO--" },
    { startX: -10.0, startY: 1.0, layout: "---^-~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~V~~~~M~~~~~~~~~~~~~~~V--------------~~~~~~~~~~~M--M~~~~~~~~~~~~~~~~~~~~T~~~~~~~~~~~~~~~~~-=____~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~O~~~~~~~~~~~~~~T---:------:---:----T-----F-----" },
    { startX: -10.0, startY: 1.0, layout: "-------~~~~~~~----T--T--T--T--T--T--T---T--~~~~~~~~~~~~~~~~~~~~~~~~~~~-=:--.--.--_------------------------------------=_____F-O-_______" },
    { startX: -10.0, startY: 1.0, layout: "---O_~~~~-T--T--T--=__-----^^^-_---!--!---^---~~~~~~~-----V---.---.----.---_------FO----" },
    { startX: -10.0, startY: 2.0, layout: "--!--TT--M--M--M--M-----T--T--T-TT-----O--------_------O----_----~~~~~~~~~~~~~~~~O~~~~~_~~~~M~~~~~M~~~~------F--OOO---" },
    { startX: -10.0, startY: 1.0, layout: "~~M~~~~~~~~O~~.~--_------~~~~~~.~~~~~.~~~~.~~~--=__-------_----=---=----__-----V----M----O-----_~~~~~~.~~~~~.~~~~~~~~~~~~.~~~~~~~~~.~~~~~~~~~~~~~~F----" },
    { startX: -10.0, startY: 1.0, layout: "~~~-=----M--M~~M~~~~M~~~~V----O-------_------:---:- ---:--:-:-:-_--T--T--T--T--T--V--V--V--V--V--O--_--O--_--O--_--O--_--O--_--O--_---~~~~~~~~F-TT----" },
    { startX: -10.0, startY: 1.0, layout: "--M--M--M--M--M--M----V----V--.--.--.-_--~~~~~---~~~~--~~--~~-~T~~~T~~~T~~O--_--OO_----M--M--M--M--M--M----V----V--.--.--.-_--~~~~~---~~~~--~~--~~-~T~~~T~~---F-----" },
    { startX: -10.0, startY: 1.0, layout: "----:----:----:----:--_---=__---T---T---T--T--T---T--T-----V--.-.-.-.-.-.-.-._--~~~.~~.~~~~.~~~-~~~-=~~~~~~M~~~~~~~M~~~~~~~~~~~~~~~~~~~~~~O~~~~~~~~O~~~~_-------T----F-O-O----" },
    { startX: -10.0, startY: 1.0, layout: "---^~~!!:----T--T^^^---~~~~M~~~~~~!_---O----O---O--_---!T----V---.-.-.-.-.-.-.-.-.-.-.-.-..-_-----~~~~~~~~~~~~~~~~~~~~~~~~~----F-----" },
    { startX: -10.0, startY: 1.0, layout: "~~~~~~M~~~~~~V~~~~~~~~~~M~~~~~O~~~_~~~~~~-=__~~~~~V~~~~~~.~~......~~~_~~:~:~:~_~~~~~~~~~_~~~~~~~O~~~~O~~~O~~~_~~~~~F~~~~~~" },
    { startX: -10.0, startY: 1.0, layout: "~~~~~^^~M~~~~~~V~~~~!!~~~!~~~M~~^~~~O~~~_~~~^^~~~-=__~~~T~~V~~!~~~~.~~......~~~-=__~~:~:~:~_~~~^~~~~~~_~~~~!~~~O~~~~O~~~O~~~_~~~!~~F~~~~~~" },
    { startX: -10.0, startY: 1.0, layout: "-------:---:----:----:-----:----:--O---_---.-.-.-.-.-.-.-.-.-.-.-.-.-.-.-.-_----_~~~~V~~~~M-----F" },
    { startX: -10.0, startY: 1.0, layout: "~~~~~.~~V--------:---:--_----T---T----=__--O~~~~~~_----~~~~~M~~~^^---!---~~~~!----V----M--M--M--!---~~~~~~O~~~~~~_~~~~~~--O--_----F" }
];

var TILE_W = 5.0;
var TILE_H = 4.0;
var SPEEDS = [0.5, 0.75, 1.0, 1.5, 2.0, 3.0];

var G = {
    state: "menu",
    levelIdx: 0,
    highestUnlocked: 0,
    menuCursor: 0,
    menuScroll: 0,
    speedIdx: 2,
    scale: IS_TINY ? 12 : 18,
    camX: 0,
    camY: 2,
    msgTimer: 0,
    inGas: false,
    inRev: false,
    inTiltL: false,
    inTiltR: false
};

var SEGS = [];
var BRIDGES = [];  // Connected rope chains: { minX, maxX, nodes: [{x,y,vx,vy,rx,ry,pinned}] }
var SEESAWS = [];  // Seesaw planks: { cx, cy, halfW, ang, vang }
var PROPS = [];
var GOAL_X = 100;
var GOAL_Y = 0;
var MIN_WORLD_Y = -20;

var CAR = {
    x: -10, y: 1,
    vx: 0, vy: 0,
    ang: 0, w: 0,
    wheelRot: 0,
    backComp: 0,
    frontComp: 0
};

var POLY_NODES = [];
var CAR_SX = [0, 0, 0, 0, 0, 0];
var CAR_SY = [0, 0, 0, 0, 0, 0];
var BOX_SX = [0, 0, 0, 0];
var BOX_SY = [0, 0, 0, 0];
var WIN_SX = [0, 0, 0, 0];
var WIN_SY = [0, 0, 0, 0];

// --- Persistence ---
function loadProgress() {
    try {
        if (typeof FS !== "undefined" && FS && typeof FS.exists === "function" && FS.exists(SAVE_FILE)) {
            if (typeof FS.readTextFile === "function") {
                var raw = FS.readTextFile(SAVE_FILE);
                if (raw) {
                    var p = JSON.parse(raw);
                    if (typeof p.maxLvl === "number") {
                        G.highestUnlocked = Math.max(0, Math.min(LEVELS.length - 1, p.maxLvl));
                    }
                }
            }
        }
    } catch (e) {}
}

function saveProgress() {
    if (G.levelIdx > G.highestUnlocked) G.highestUnlocked = G.levelIdx;
    try {
        if (typeof FS !== "undefined" && FS && typeof FS.writeTextFile === "function") {
            FS.writeTextFile(SAVE_FILE, JSON.stringify({ maxLvl: G.highestUnlocked }));
        }
    } catch (e) {}
}

// --- Level Builder ---
function addSeg(x1, y1, x2, y2) {
    SEGS.push({ x1: x1, y1: y1, x2: x2, y2: y2 });
    if (y1 < MIN_WORLD_Y) MIN_WORLD_Y = y1;
    if (y2 < MIN_WORLD_Y) MIN_WORLD_Y = y2;
}

function addProp(kind, x, y, halfW, halfH, r, mass) {
    PROPS.push({
        kind: kind, x: x, y: y, vx: 0, vy: 0,
        halfW: halfW, halfH: halfH, r: r,
        ang: 0, vang: 0, mass: mass
    });
}

function loadLevel(idx) {
    G.levelIdx = idx;
    G.state = "playing";
    G.msgTimer = 0;

    SEGS = [];
    BRIDGES = [];
    SEESAWS = [];
    PROPS = [];
    MIN_WORLD_Y = 0;

    var lv = LEVELS[idx];
    var layout = lv.layout;
    var cx = -2 * TILE_W;
    var cy = 0.0;
    GOAL_X = 9999;

    addSeg(cx - 2 * TILE_W, cy, cx, cy);

    var curBridge = null;

    function closeBridge() {
        if (curBridge) {
            var last = curBridge.nodes[curBridge.nodes.length - 1];
            last.pinned = true;
            curBridge.maxX = last.x;
            BRIDGES.push(curBridge);
            curBridge = null;
        }
    }

    for (var i = 0; i < layout.length; i++) {
        var ch = layout.charAt(i);
        var nx = cx + TILE_W;
        if (ch !== "~") closeBridge();

        if (ch === "-") {
            addSeg(cx, cy, nx, cy);
            cx = nx;
        } else if (ch === "^") {
            var nyUp = cy + TILE_H;
            addSeg(cx, cy, nx, nyUp);
            cx = nx; cy = nyUp;
        } else if (ch === "!") {
            var nyDn = cy - TILE_H;
            addSeg(cx, cy, nx, nyDn);
            cx = nx; cy = nyDn;
        } else if (ch === "M") {
            var mx = cx + TILE_W * 0.5, my = cy + TILE_H * 0.5;
            addSeg(cx, cy, mx, my);
            addSeg(mx, my, nx, cy);
            cx = nx;
        } else if (ch === "v" || ch === "V") {
            addSeg(cx, cy, cx, cy - TILE_H);
            addSeg(cx, cy - TILE_H, nx, cy - TILE_H);
            addSeg(nx, cy - TILE_H, nx, cy);
            addProp("vblock", cx - 2.6, cy + 1.85, 2.25, 1.85, 1.85, 3.5);
            cx = nx;
        } else if (ch === "=") {
            SEESAWS.push({ cx: cx + TILE_W * 0.5, cy: cy, halfW: TILE_W / 1.5, ang: 0.14, vang: 0 });
            cx = nx;
        } else if (ch === "~") {
            if (!curBridge) {
                curBridge = {
                    minX: cx,
                    maxX: nx,
                    nodes: [{ x: cx, y: cy, vx: 0, vy: 0, rx: cx, ry: cy, pinned: true }]
                };
            }
            curBridge.nodes.push({ x: nx, y: cy, vx: 0, vy: 0, rx: nx, ry: cy, pinned: false });
            cx = nx;
        } else if (ch === ".") {
            addProp("box", cx + TILE_W * 0.5, cy + 0.5, 0.5, 0.5, 0.5, 0.8);
            addSeg(cx, cy, nx, cy);
            cx = nx;
        } else if (ch === ":") {
            addProp("box", cx + TILE_W * 0.5, cy + 0.5, 0.5, 0.5, 0.5, 0.8);
            addProp("box", cx + TILE_W * 0.5, cy + 1.5, 0.5, 0.5, 0.5, 0.8);
            addSeg(cx, cy, nx, cy);
            cx = nx;
        } else if (ch === "O" || ch === "o") {
            addProp("ball", cx + TILE_W * 0.5, cy + 1.0, 1.0, 1.0, 1.0, 1.6);
            addSeg(cx, cy, nx, cy);
            cx = nx;
        } else if (ch === "T") {
            addProp("pillar", cx + TILE_W * 0.5, cy + 2.0, 0.25, 2.0, 0.25, 1.5);
            addSeg(cx, cy, nx, cy);
            cx = nx;
        } else if (ch === "_") {
            cx += 3.0;
        } else if (ch === "F") {
            GOAL_X = cx;
            GOAL_Y = cy;
            addSeg(cx, cy, nx, cy);
            cx = nx;
        } else {
            cx = nx;
        }
    }
    closeBridge();
    if (GOAL_X === 9999) { GOAL_X = cx - 5; GOAL_Y = cy; }

    CAR.x = lv.startX;
    CAR.y = lv.startY;
    CAR.vx = 0;
    CAR.vy = 0;
    CAR.ang = 0;
    CAR.w = 0;
    CAR.wheelRot = 0;
    CAR.backComp = 0;
    CAR.frontComp = 0;

    G.camX = CAR.x + 2.5;
    G.camY = CAR.y + 1.5;
}

// --- Physics Helpers ---
function clamp(v, mn, mx) {
    return v < mn ? mn : (v > mx ? mx : v);
}

function testSegHit(wx, wy, rad, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var len2 = dx * dx + dy * dy;
    if (len2 < 0.0001) return null;
    var t = clamp(((wx - x1) * dx + (wy - y1) * dy) / len2, 0, 1);
    var px = x1 + t * dx, py = y1 + t * dy;
    var vx = wx - px, vy = wy - py;
    var d2 = vx * vx + vy * vy;
    if (d2 < rad * rad && d2 > 0.000001) {
        var d = Math.sqrt(d2);
        return { pen: rad - d, nx: vx / d, ny: vy / d, t: t };
    }
    return null;
}

function getStaticGroundHit(wx, wy, rad, applyWeight) {
    var bestPen = 0, bestNx = 0, bestNy = 1;
    var hitBridge = null, hitNodeIdx = 0, hitT = 0;
    var hitSeesaw = null, hitRel = 0;

    // 1. Static Terrain
    for (var i = 0; i < SEGS.length; i++) {
        var s = SEGS[i];
        var minX = (s.x1 < s.x2 ? s.x1 : s.x2) - rad - 0.3;
        var maxX = (s.x1 > s.x2 ? s.x1 : s.x2) + rad + 0.3;
        if (wx < minX || wx > maxX) continue;
        var h = testSegHit(wx, wy, rad, s.x1, s.y1, s.x2, s.y2);
        if (h && h.ny > -0.35 && h.pen > bestPen) {
            bestPen = h.pen; bestNx = h.nx; bestNy = h.ny;
        }
    }

    // 2. Connected Rope Bridges (~)
    for (var b = 0; b < BRIDGES.length; b++) {
        var br = BRIDGES[b];
        if (wx < br.minX - rad - 0.5 || wx > br.maxX + rad + 0.5) continue;
        var nodes = br.nodes;
        for (var n = 0; n < nodes.length - 1; n++) {
            var nA = nodes[n], nB = nodes[n + 1];
            var bMinX = (nA.x < nB.x ? nA.x : nB.x) - rad - 0.2;
            var bMaxX = (nA.x > nB.x ? nA.x : nB.x) + rad + 0.2;
            if (wx < bMinX || wx > bMaxX) continue;
            var hb = testSegHit(wx, wy, rad, nA.x, nA.y, nB.x, nB.y);
            if (hb && hb.ny > -0.25 && hb.pen > bestPen) {
                bestPen = hb.pen; bestNx = hb.nx; bestNy = hb.ny;
                hitBridge = br; hitNodeIdx = n; hitT = hb.t;
                hitSeesaw = null;
            }
        }
    }

    // 3. Seesaws (=)
    for (var j = 0; j < SEESAWS.length; j++) {
        var p = SEESAWS[j];
        if (Math.abs(wx - p.cx) > p.halfW + rad + 0.5) continue;
        var ca = Math.cos(p.ang), sa = Math.sin(p.ang);
        var x1 = p.cx - ca * p.halfW, y1 = p.cy - sa * p.halfW;
        var x2 = p.cx + ca * p.halfW, y2 = p.cy + sa * p.halfW;
        var hs = testSegHit(wx, wy, rad, x1, y1, x2, y2);
        if (hs && hs.ny > 0 && hs.pen > bestPen) {
            bestPen = hs.pen; bestNx = hs.nx; bestNy = hs.ny;
            hitSeesaw = p; hitRel = wx - p.cx;
            hitBridge = null;
        }
    }

    // Transfer downward weight smoothly into rope nodes or seesaw
    if (applyWeight > 0) {
        if (hitBridge) {
            var bNodes = hitBridge.nodes;
            var na = bNodes[hitNodeIdx];
            var nb = bNodes[hitNodeIdx + 1];
            var push = bestPen * 0.45 * applyWeight;
            if (!na.pinned) { na.vy -= push * (1.0 - hitT); na.y -= bestPen * 0.22 * (1.0 - hitT); }
            if (!nb.pinned) { nb.vy -= push * hitT;         nb.y -= bestPen * 0.22 * hitT; }
        } else if (hitSeesaw) {
            hitSeesaw.vang -= hitRel * 0.25 * applyWeight;
        }
    }

    return { pen: bestPen, nx: bestNx, ny: bestNy };
}

function getWheelFullHit(wx, wy, rad) {
    var best = getStaticGroundHit(wx, wy, rad, 1.0);

    for (var k = 0; k < PROPS.length; k++) {
        var pr = PROPS[k];
        if (Math.abs(wx - pr.x) > pr.halfW + pr.halfH + rad + 0.5) continue;

        if (pr.kind === "ball") {
            var dx = wx - pr.x, dy = wy - pr.y;
            var d2 = dx * dx + dy * dy;
            var minR = pr.r + rad;
            if (d2 < minR * minR && d2 > 0.00001) {
                var d = Math.sqrt(d2);
                var pen = minR - d;
                if (pen > best.pen && dy > -0.2) {
                    best.pen = pen; best.nx = dx / d; best.ny = dy / d;
                }
            }
        } else {
            var ca = Math.cos(pr.ang), sa = Math.sin(pr.ang);
            var rx = wx - pr.x, ry = wy - pr.y;
            var lx =  rx * ca + ry * sa;
            var ly = -rx * sa + ry * ca;
            var cx = clamp(lx, -pr.halfW, pr.halfW);
            var cy = clamp(ly, -pr.halfH, pr.halfH);
            var dlx = lx - cx, dly = ly - cy;
            var d2o = dlx * dlx + dly * dly;
            if (d2o < rad * rad && d2o > 0.00001) {
                var doDist = Math.sqrt(d2o);
                var penO = rad - doDist;
                var lnx = dlx / doDist, lny = dly / doDist;
                var wnx = lnx * ca - lny * sa;
                var wny = lnx * sa + lny * ca;
                if (wny > -0.25 && penO > best.pen) {
                    best.pen = penO; best.nx = wnx; best.ny = wny;
                }
            }
        }
    }
    return best;
}

function resolvePropTerrain(pr) {
    if (pr.kind === "ball") {
        var bHit = getStaticGroundHit(pr.x, pr.y, pr.r, 0.3);
        if (bHit.pen > 0) {
            pr.x += bHit.nx * bHit.pen;
            pr.y += bHit.ny * bHit.pen;
            var vn = pr.vx * bHit.nx + pr.vy * bHit.ny;
            if (vn < 0) {
                pr.vx -= bHit.nx * vn * 1.15;
                pr.vy -= bHit.ny * vn * 1.15;
            }
            pr.vx += bHit.nx * 0.12;
            pr.vang = -pr.vx / pr.r;
        }
        return;
    }

    var ca = Math.cos(pr.ang), sa = Math.sin(pr.ang);
    var cxs = [-pr.halfW, pr.halfW, pr.halfW, -pr.halfW];
    var cys = [-pr.halfH, -pr.halfH, pr.halfH, pr.halfH];
    var cornerR = 0.06;

    for (var c = 0; c < 4; c++) {
        var wpx = pr.x + cxs[c] * ca - cys[c] * sa;
        var wpy = pr.y + cxs[c] * sa + cys[c] * ca;
        var hit = getStaticGroundHit(wpx, wpy, cornerR, 0.25);
        if (hit.pen > 0) {
            pr.x += hit.nx * hit.pen;
            pr.y += hit.ny * hit.pen;
            var rx = wpx - pr.x, ry = wpy - pr.y;
            var vpx = pr.vx - pr.vang * ry;
            var vpy = pr.vy + pr.vang * rx;
            var vnC = vpx * hit.nx + vpy * hit.ny;
            if (vnC < 0) {
                pr.vx -= hit.nx * vnC;
                pr.vy -= hit.ny * vnC;
                pr.vang += (rx * hit.ny - ry * hit.nx) * (-vnC) * 0.45;
            }
            pr.vx *= 0.88;
        }
    }
}

// Simulate Connected Rope Bridges (Catenary sag + shared-node distance constraints)
function stepBridges(dt) {
    for (var b = 0; b < BRIDGES.length; b++) {
        var br = BRIDGES[b];
        if (CAR.x < br.minX - 25 || CAR.x > br.maxX + 25) continue;
        var nodes = br.nodes;
        var count = nodes.length;

        // 1. Gravity + gentle spring back toward rest sag
        for (var i = 1; i < count - 1; i++) {
            var nd = nodes[i];
            nd.vy -= 2.2 * dt; // Natural slight rope sag
            nd.vy += (nd.ry - nd.y) * 5.0 * dt;
            nd.vx += (nd.rx - nd.x) * 8.0 * dt;
            nd.vx *= 0.82;
            nd.vy *= 0.84;
            nd.x += nd.vx * dt;
            nd.y += nd.vy * dt;
            nd.y = clamp(nd.y, nd.ry - 2.8, nd.ry + 0.35);
        }

        // 2. Rope tension & segment length constraints (keeps nodes pulled smoothly into a curve)
        for (var it = 0; it < 3; it++) {
            for (var s = 0; s < count - 1; s++) {
                var a = nodes[s], c = nodes[s + 1];
                var dx = c.x - a.x, dy = c.y - a.y;
                var d = Math.sqrt(dx * dx + dy * dy);
                if (d < 0.001) continue;
                var diff = (d - TILE_W) / d;
                if (!a.pinned && !c.pinned) {
                    a.x += dx * 0.4 * diff;
                    a.y += dy * 0.4 * diff;
                    c.x -= dx * 0.4 * diff;
                    c.y -= dy * 0.4 * diff;
                } else if (!a.pinned) {
                    a.x += dx * 0.7 * diff;
                    a.y += dy * 0.7 * diff;
                } else if (!c.pinned) {
                    c.x -= dx * 0.7 * diff;
                    c.y -= dy * 0.7 * diff;
                }
            }
            // Smooth vertical neighbor coupling (rope curve continuity)
            for (var m = 1; m < count - 1; m++) {
                var avgY = (nodes[m - 1].y + nodes[m + 1].y) * 0.5;
                nodes[m].y = nodes[m].y * 0.78 + avgY * 0.22;
            }
        }
    }
}

function stepPhysics(dt) {
    if (G.state !== "playing") return;

    // 1. Update Car motion
    CAR.vy -= 10.5 * dt;
    if (G.inTiltL) CAR.w += 7.5 * dt;
    if (G.inTiltR) CAR.w -= 7.5 * dt;
    CAR.w *= 0.96;

    CAR.x += CAR.vx * dt;
    CAR.y += CAR.vy * dt;
    CAR.ang += CAR.w * dt;

    var ca = Math.cos(CAR.ang), sa = Math.sin(CAR.ang);
    var wheelR = 0.42;
    var wheels = [
        { lx: -1.0, ly: -0.65, drive: true },
        { lx:  1.0, ly: -0.60, drive: false }
    ];

    var groundedCount = 0;
    CAR.backComp = 0;
    CAR.frontComp = 0;

    for (var i = 0; i < 2; i++) {
        var wh = wheels[i];
        var wx = CAR.x + wh.lx * ca - wh.ly * sa;
        var wy = CAR.y + wh.lx * sa + wh.ly * ca;
        var hit = getWheelFullHit(wx, wy, wheelR);
        if (hit.pen > 0) {
            groundedCount++;
            if (i === 0) CAR.backComp = Math.min(0.32, hit.pen);
            else CAR.frontComp = Math.min(0.32, hit.pen);

            CAR.x += hit.nx * hit.pen * 0.72;
            CAR.y += hit.ny * hit.pen * 0.72;

            var rx = wx - CAR.x, ry = wy - CAR.y;
            var vpx = CAR.vx - CAR.w * ry;
            var vpy = CAR.vy + CAR.w * rx;
            var vn = vpx * hit.nx + vpy * hit.ny;

            if (vn < 0) {
                var jn = -vn * 1.05;
                CAR.vx += hit.nx * jn;
                CAR.vy += hit.ny * jn;
                CAR.w += (rx * hit.ny - ry * hit.nx) * jn * 0.36;
            }

            var tx = hit.ny, ty = -hit.nx;
            var vt = vpx * tx + vpy * ty;
            var driveAccel = G.inGas ? 22.0 : (G.inRev ? -18.0 : 0);

            if (driveAccel !== 0) {
                var mul = wh.drive ? 1.0 : 0.45;
                CAR.vx += tx * driveAccel * mul * dt;
                CAR.vy += ty * driveAccel * mul * dt;
                CAR.wheelRot += (G.inGas ? 1 : -1) * 14 * dt;
            } else {
                CAR.vx -= tx * vt * 1.2 * dt;
                CAR.vy -= ty * vt * 1.2 * dt;
                CAR.wheelRot += vt * dt * 1.8;
            }
        }
    }

    if (groundedCount === 0) {
        if (G.inGas) CAR.wheelRot += 10 * dt;
        else if (G.inRev) CAR.wheelRot -= 10 * dt;
    }

    var spd2 = CAR.vx * CAR.vx + CAR.vy * CAR.vy;
    if (spd2 > 480) {
        var inv = 21.9 / Math.sqrt(spd2);
        CAR.vx *= inv;
        CAR.vy *= inv;
    }

    var roofPts = [{ lx: -1.0, ly: 0.75 }, { lx: 0.2, ly: 0.75 }];
    for (var r = 0; r < 2; r++) {
        var rpx = CAR.x + roofPts[r].lx * ca - roofPts[r].ly * sa;
        var rpy = CAR.y + roofPts[r].lx * sa + roofPts[r].ly * ca;
        var rHit = getStaticGroundHit(rpx, rpy, 0.22, 0);
        if (rHit.pen > 0) {
            CAR.x += rHit.nx * rHit.pen;
            CAR.y += rHit.ny * rHit.pen;
            CAR.vx *= 0.6;
            CAR.vy *= 0.4;
        }
    }

    // 2. Step Connected Rope Bridges & Seesaws
    stepBridges(dt);
    for (var p = 0; p < SEESAWS.length; p++) {
        var sw = SEESAWS[p];
        if (Math.abs(sw.cx - CAR.x) > 30) continue;
        sw.ang = clamp(sw.ang + sw.vang * dt, -0.22, 0.22);
        sw.vang *= 0.90;
    }

    // 3. Step Dynamic Props
    for (var k = 0; k < PROPS.length; k++) {
        var pr = PROPS[k];
        if (Math.abs(pr.x - CAR.x) > 24) continue;

        pr.vy -= 10.0 * dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.ang += pr.vang * dt;
        pr.vx *= 0.96;
        pr.vang *= 0.93;

        if (pr.kind === "pillar") {
            if (Math.abs(pr.ang) > 0.06 && Math.abs(pr.ang) < 1.50) {
                pr.vang += (pr.ang > 0 ? 4.5 : -4.5) * dt;
            }
            pr.ang = clamp(pr.ang, -1.57, 1.57);
        }

        resolvePropTerrain(pr);

        var bumperPts = [
            { x: CAR.x + 1.35 * ca, y: CAR.y + 1.35 * sa, rad: 0.55 },
            { x: CAR.x - 1.35 * ca, y: CAR.y - 1.35 * sa, rad: 0.55 },
            { x: CAR.x, y: CAR.y + 0.15, rad: 0.85 }
        ];
        for (var bp = 0; bp < 3; bp++) {
            var bpt = bumperPts[bp];
            if (pr.kind === "ball") {
                var dxB = pr.x - bpt.x, dyB = pr.y - bpt.y;
                var d2B = dxB * dxB + dyB * dyB;
                var minDB = pr.r + bpt.rad;
                if (d2B < minDB * minDB && d2B > 0.0001) {
                    var dB = Math.sqrt(d2B);
                    var penB = minDB - dB;
                    var nxB = dxB / dB, nyB = dyB / dB;
                    pr.x += nxB * penB * 0.7;
                    pr.y += nyB * penB * 0.7;
                    CAR.x -= nxB * penB * 0.3;
                    CAR.y -= nyB * penB * 0.3;
                    var impB = (CAR.vx - pr.vx) * nxB + (CAR.vy - pr.vy) * nyB;
                    if (impB > 0) {
                        pr.vx += nxB * impB * 0.9;
                        pr.vy += nyB * impB * 0.5 + 0.4;
                        CAR.vx -= nxB * impB * 0.25;
                    }
                }
            } else {
                var pca = Math.cos(pr.ang), psa = Math.sin(pr.ang);
                var rxP = bpt.x - pr.x, ryP = bpt.y - pr.y;
                var lxP =  rxP * pca + ryP * psa;
                var lyP = -rxP * psa + ryP * pca;
                var clx = clamp(lxP, -pr.halfW, pr.halfW);
                var cly = clamp(lyP, -pr.halfH, pr.halfH);
                var dlxP = lxP - clx, dlyP = lyP - cly;
                var d2P = dlxP * dlxP + dlyP * dlyP;
                if (d2P < bpt.rad * bpt.rad && d2P > 0.00001) {
                    var dP = Math.sqrt(d2P);
                    var penP = bpt.rad - dP;
                    var lnxP = dlxP / dP, lnyP = dlyP / dP;
                    var wnxP = lnxP * pca - lnyP * psa;
                    var wnyP = lnxP * psa + lnyP * pca;
                    var ratio = 1.0 / (1.0 + pr.mass * 0.4);
                    pr.x -= wnxP * penP * ratio;
                    pr.y -= wnyP * penP * ratio;
                    CAR.x += wnxP * penP * (1.0 - ratio);
                    CAR.y += wnyP * penP * (1.0 - ratio);

                    var rvx = CAR.vx - pr.vx, rvy = CAR.vy - pr.vy;
                    var impP = -(rvx * wnxP + rvy * wnyP);
                    if (impP > 0) {
                        pr.vx -= wnxP * impP * ratio * 1.1;
                        pr.vy -= wnyP * impP * ratio * 0.5;
                        var hitOffset = bpt.y - pr.y;
                        pr.vang -= wnxP * impP * (pr.kind === "pillar" ? 1.8 : 0.7) * (hitOffset > 0 ? 1 : 0.4);
                        CAR.vx += wnxP * impP * (1.0 - ratio) * 0.65;
                        CAR.vy += wnyP * impP * (1.0 - ratio) * 0.4;
                    }
                }
            }
        }
    }

    // 4. Prop-vs-Prop stacking
    for (var a = 0; a < PROPS.length; a++) {
        var pa = PROPS[a];
        if (Math.abs(pa.x - CAR.x) > 24) continue;
        for (var b = a + 1; b < PROPS.length; b++) {
            var pb = PROPS[b];
            if (Math.abs(pa.x - pb.x) > 5 || Math.abs(pa.y - pb.y) > 5) continue;
            var dxAB = pb.x - pa.x, dyAB = pb.y - pa.y;
            var sumW = (pa.kind === "ball" ? pa.r : pa.halfW) + (pb.kind === "ball" ? pb.r : pb.halfW);
            var sumH = (pa.kind === "ball" ? pa.r : pa.halfH) + (pb.kind === "ball" ? pb.r : pb.halfH);
            var ox = sumW - Math.abs(dxAB);
            var oy = sumH - Math.abs(dyAB);
            if (ox > 0 && oy > 0) {
                if (oy < ox) {
                    var sy = (dyAB >= 0) ? 1 : -1;
                    pa.y -= sy * oy * 0.5;
                    pb.y += sy * oy * 0.5;
                    if (sy > 0 && pb.vy < 0) pb.vy = 0;
                    if (sy < 0 && pa.vy < 0) pa.vy = 0;
                } else {
                    var sx = (dxAB >= 0) ? 1 : -1;
                    pa.x -= sx * ox * 0.5;
                    pb.x += sx * ox * 0.5;
                    var avgVx = (pa.vx + pb.vx) * 0.5;
                    pa.vx = avgVx; pb.vx = avgVx;
                }
            }
        }
    }

    // 5. Flip / Fall / Finish
    if (CAR.y < MIN_WORLD_Y - 12 || CAR.y < -20 || Math.abs(CAR.ang) > Math.PI * 0.7) {
        loadLevel(G.levelIdx);
        return;
    }

    if (CAR.x >= GOAL_X) {
        if (G.levelIdx >= LEVELS.length - 1) {
            G.state = "win";
            G.msgTimer = 120;
            saveProgress();
        } else {
            G.state = "complete";
            G.msgTimer = 70;
            saveProgress();
        }
    }

    var targetX = CAR.x + (CAR.vx > 1 ? 3.5 : (CAR.vx < -1 ? -3.5 : 1.5));
    var targetY = CAR.y + 1.8;
    var smooth = Math.min(0.10 * SPEEDS[G.speedIdx], 1.0);
    G.camX += (targetX - G.camX) * smooth;
    G.camY += (targetY - G.camY) * smooth;
}

// --- World-to-Screen Projection & Polygon Fill ---
function toSX(wx) {
    return Math.round(SW * 0.5 + (wx - G.camX) * G.scale);
}

function toSY(wy) {
    return Math.round(SH * 0.5 - (wy - G.camY) * G.scale);
}

function drawBoxOutline(x, y, w, h, color) {
    System.fillRect(x, y, w, 1, color);
    System.fillRect(x, y + h - 1, w, 1, color);
    System.fillRect(x, y, 1, h, color);
    System.fillRect(x + w - 1, y, 1, h, color);
}

function drawThickLine(x0, y0, x1, y1, color) {
    System.drawLine(x0, y0, x1, y1, color);
    System.drawLine(x0, y0 + 1, x1, y1 + 1, color);
    System.drawLine(x0 + 1, y0, x1 + 1, y1, color);
}

function fillPoly(xs, ys, count, color) {
    var minY = ys[0], maxY = ys[0];
    for (var i = 1; i < count; i++) {
        if (ys[i] < minY) minY = ys[i];
        if (ys[i] > maxY) maxY = ys[i];
    }
    if (useSprite) {
        if (minY < 0) minY = 0;
        if (maxY >= SLICE_H) maxY = SLICE_H - 1;
    }
    for (var y = minY; y <= maxY; y++) {
        POLY_NODES.length = 0;
        var j = count - 1;
        for (var k = 0; k < count; k++) {
            var yk = ys[k], yj = ys[j];
            if ((yk < y && yj >= y) || (yj < y && yk >= y)) {
                POLY_NODES.push(Math.round(xs[k] + (y - yk) / (yj - yk) * (xs[j] - xs[k])));
            }
            j = k;
        }
        for (var a = 1; a < POLY_NODES.length; a++) {
            var key = POLY_NODES[a], b = a - 1;
            while (b >= 0 && POLY_NODES[b] > key) { POLY_NODES[b + 1] = POLY_NODES[b]; b--; }
            POLY_NODES[b + 1] = key;
        }
        for (var p = 0; p + 1 < POLY_NODES.length; p += 2) {
            System.drawLine(POLY_NODES[p], y, POLY_NODES[p + 1], y, color);
        }
    }
}

function drawRotatedBox(cx, cy, halfW, halfH, ang, fillCol, lineCol, oy) {
    var ca = Math.cos(ang), sa = Math.sin(ang);
    var lx = [-halfW, halfW, halfW, -halfW];
    var ly = [-halfH, -halfH, halfH, halfH];
    for (var i = 0; i < 4; i++) {
        BOX_SX[i] = toSX(cx + lx[i] * ca - ly[i] * sa);
        BOX_SY[i] = toSY(cy + lx[i] * sa + ly[i] * ca) + oy;
    }
    fillPoly(BOX_SX, BOX_SY, 4, fillCol);
    for (var e = 0; e < 4; e++) {
        var ne = (e + 1) % 4;
        System.drawLine(BOX_SX[e], BOX_SY[e], BOX_SX[ne], BOX_SY[ne], lineCol);
    }
}

// --- Sunset Sky Background ---
function drawSunsetBg(oy) {
    var h1 = Math.floor(SH * 0.35);
    var h2 = Math.floor(SH * 0.65);
    var h3 = Math.floor(SH * 0.80);

    System.fillRect(0, oy, SW, h1, C_SKY_TOP);
    System.fillRect(0, h1 + oy, SW, h2 - h1, C_SKY_MID);
    System.fillRect(0, h2 + oy, SW, h3 - h2, C_SKY_LOW);
    System.fillRect(0, h3 + oy, SW, SH - h3, C_HILL_BG);

    var sunX = Math.floor(SW * 0.34);
    var sunY = Math.floor(SH * 0.32);
    var sunR = IS_TINY ? 12 : 18;
    System.fillCircle(sunX, sunY + oy, sunR + 6, C_SUN_HALO);
    System.fillCircle(sunX, sunY + oy, sunR, C_WHITE);
}

// --- Render Game Scene ---
var CAR_LX = [-1.5, 1.5, 1.5, 0.1, -1.1, -1.5];
var CAR_LY = [-0.4, -0.4, 0.05, 0.85, 0.85, 0.2];
var WIN_LX = [-0.85, 0.05, 0.75, -0.85];
var WIN_LY = [0.22, 0.22, 0.22, 0.68];

function drawGameScene(oy) {
    drawSunsetBg(oy);

    var minVisX = G.camX - (SW / G.scale) * 0.65 - 6;
    var maxVisX = G.camX + (SW / G.scale) * 0.65 + 6;

    // 1. Static Terrain
    for (var i = 0; i < SEGS.length; i++) {
        var s = SEGS[i];
        if (s.x2 < minVisX || s.x1 > maxVisX) continue;
        drawThickLine(toSX(s.x1), toSY(s.y1) + oy, toSX(s.x2), toSY(s.y2) + oy, C_TERRAIN);
    }

    // 2. Connected Rope Bridges (~) with shared joint pins
    for (var b = 0; b < BRIDGES.length; b++) {
        var br = BRIDGES[b];
        if (br.maxX < minVisX || br.minX > maxVisX) continue;
        var nodes = br.nodes;
        for (var n = 0; n < nodes.length - 1; n++) {
            var nA = nodes[n], nB = nodes[n + 1];
            var xA = toSX(nA.x), yA = toSY(nA.y) + oy;
            var xB = toSX(nB.x), yB = toSY(nB.y) + oy;
            drawThickLine(xA, yA, xB, yB, C_BRIDGE);
            System.fillCircle(xA, yA, 2, C_BLACK);
        }
        var lastN = nodes[nodes.length - 1];
        System.fillCircle(toSX(lastN.x), toSY(lastN.y) + oy, 2, C_BLACK);
    }

    // 3. Seesaws (=)
    for (var p = 0; p < SEESAWS.length; p++) {
        var sw = SEESAWS[p];
        if (sw.cx + sw.halfW < minVisX || sw.cx - sw.halfW > maxVisX) continue;
        var ca = Math.cos(sw.ang), sa = Math.sin(sw.ang);
        var x1 = sw.cx - ca * sw.halfW, y1 = sw.cy - sa * sw.halfW;
        var x2 = sw.cx + ca * sw.halfW, y2 = sw.cy + sa * sw.halfW;
        drawThickLine(toSX(x1), toSY(y1) + oy, toSX(x2), toSY(y2) + oy, C_BRIDGE);
        System.fillCircle(toSX(sw.cx), toSY(sw.cy) + oy, 3, C_CAR_BODY);
    }

    // 4. Finish Flag
    if (GOAL_X >= minVisX && GOAL_X <= maxVisX) {
        var fx = toSX(GOAL_X);
        var fy = toSY(GOAL_Y) + oy;
        var fh = Math.round(3.2 * G.scale);
        System.fillRect(fx - 1, fy - fh, 2, fh, C_BLACK);
        System.fillRect(fx + 1, fy - fh, Math.round(1.1 * G.scale), Math.round(0.7 * G.scale), C_FLAG_RED);
    }

    // 5. Dynamic Props
    for (var k = 0; k < PROPS.length; k++) {
        var pr = PROPS[k];
        if (pr.x + 4 < minVisX || pr.x - 4 > maxVisX) continue;
        if (pr.kind === "ball") {
            var px = toSX(pr.x), py = toSY(pr.y) + oy;
            var br2 = Math.max(3, Math.round(pr.r * G.scale));
            System.fillCircle(px, py, br2, C_PROP);
            System.drawCircle(px, py, br2, C_BLACK);
            System.drawLine(px, py, px + Math.round(Math.cos(pr.ang) * (br2 - 1)), py + Math.round(Math.sin(pr.ang) * (br2 - 1)), C_BLACK);
        } else {
            var col = (pr.kind === "pillar") ? C_PILLAR : ((pr.kind === "vblock") ? C_VBLOCK : C_PROP);
            drawRotatedBox(pr.x, pr.y, pr.halfW, pr.halfH, pr.ang, col, C_BLACK, oy);
        }
    }

    // 6. Car Chassis & Wheels
    var cca = Math.cos(CAR.ang), csa = Math.sin(CAR.ang);
    for (var v = 0; v < 6; v++) {
        CAR_SX[v] = toSX(CAR.x + CAR_LX[v] * cca - CAR_LY[v] * csa);
        CAR_SY[v] = toSY(CAR.y + CAR_LX[v] * csa + CAR_LY[v] * cca) + oy;
    }
    fillPoly(CAR_SX, CAR_SY, 6, C_CAR_BODY);

    for (var wv = 0; wv < 4; wv++) {
        WIN_SX[wv] = toSX(CAR.x + WIN_LX[wv] * cca - WIN_LY[wv] * csa);
        WIN_SY[wv] = toSY(CAR.y + WIN_LX[wv] * csa + WIN_LY[wv] * cca) + oy;
    }
    fillPoly(WIN_SX, WIN_SY, 4, C_SKY_MID);

    for (var e = 0; e < 6; e++) {
        var ne = (e + 1) % 6;
        drawThickLine(CAR_SX[e], CAR_SY[e], CAR_SX[ne], CAR_SY[ne], C_BLACK);
    }

    var wOffs = [
        { lx: -1.0, ly: -0.65 + CAR.backComp },
        { lx:  1.0, ly: -0.60 + CAR.frontComp }
    ];
    var wrPx = Math.max(4, Math.round(0.42 * G.scale));
    for (var w = 0; w < 2; w++) {
        var wwx = CAR.x + wOffs[w].lx * cca - wOffs[w].ly * csa;
        var wwy = CAR.y + wOffs[w].lx * csa + wOffs[w].ly * cca;
        var wsx = toSX(wwx), wsy = toSY(wwy) + oy;
        System.fillCircle(wsx, wsy, wrPx, C_BLACK);
        System.drawCircle(wsx, wsy, wrPx, C_CAR_CAB);
        System.drawLine(wsx, wsy, wsx + Math.round(Math.cos(CAR.wheelRot) * (wrPx - 1)), wsy + Math.round(Math.sin(CAR.wheelRot) * (wrPx - 1)), C_WHITE);
    }

    // 7. Top HUD Bar
    var hudH = IS_TINY ? 16 : 20;
    System.fillRect(0, oy, SW - 26, hudH, C_HUD_BG);
    System.setTextColor(C_WHITE, C_HUD_BG);
    var hudStr = "Lv " + (G.levelIdx + 1) + "/" + LEVELS.length + "  " + SPEEDS[G.speedIdx].toFixed(2) + "x";
    System.drawString(hudStr, 4, 4 + oy, 1);

    System.setTextColor(C_GOLD, C_HUD_BG);
    System.drawString("[Menu]", SW - 98, 4 + oy, 1);
    System.drawString("[R]", SW - 52, 4 + oy, 1);

    // 8. Bottom Touch Controls
    var padH = IS_TINY ? 18 : 26;
    var padY = SH - padH;
    var btnW = Math.floor(SW / 4);
    var padLbls = ["<Tilt", "Tilt>", "Rev", "Gas"];
    var padAct = [G.inTiltL, G.inTiltR, G.inRev, G.inGas];
    for (var tb = 0; tb < 4; tb++) {
        var bx = tb * btnW;
        var bw = (tb === 3) ? (SW - bx) : btnW;
        var pbg = padAct[tb] ? C_BLUE : C_HUD_BG;
        System.fillRect(bx, padY + oy, bw, padH, pbg);
        drawBoxOutline(bx, padY + oy, bw, padH, C_GREY);
        System.setTextColor(C_WHITE, pbg);
        System.drawString(padLbls[tb], bx + Math.floor((bw - padLbls[tb].length * 6) / 2), padY + (IS_TINY ? 5 : 9) + oy, 1);
    }

    if (G.state === "complete" || G.state === "win") {
        var msg = (G.state === "win") ? "YOU WIN ALL!" : "LEVEL COMPLETE!";
        var mCol = (G.state === "win") ? C_GREEN : C_BLUE;
        var mw = msg.length * 6 + 20;
        var mx = Math.floor((SW - mw) / 2);
        var my = Math.floor(SH / 2) - 14;
        System.fillRect(mx, my + oy, mw, 26, C_BLACK);
        drawBoxOutline(mx, my + oy, mw, 26, mCol);
        System.setTextColor(mCol, C_BLACK);
        System.drawString(msg, mx + 10, my + 9 + oy, 1);
    }
}

// --- Render Menu ---
function drawMenu(oy) {
    drawSunsetBg(oy);

    var hdrH = IS_TINY ? 18 : 24;
    var ftrH = IS_TINY ? 20 : 26;
    System.fillRect(0, oy, SW, hdrH, C_BLACK);
    System.setTextColor(C_GOLD, C_BLACK);
    var title = "Hill Car Racing";
    System.drawString(title, Math.floor(SW / 2) - Math.floor(title.length * 3), (IS_TINY ? 5 : 8) + oy, 1);

    var listTop = hdrH + 3;
    var rowH = IS_TINY ? 18 : 26;
    var visRows = Math.floor((SH - ftrH - listTop) / rowH);

    if (G.menuCursor < G.menuScroll) G.menuScroll = G.menuCursor;
    if (G.menuCursor >= G.menuScroll + visRows) G.menuScroll = G.menuCursor - visRows + 1;

    for (var i = 0; i < visRows; i++) {
        var idx = G.menuScroll + i;
        if (idx >= LEVELS.length) break;
        var ry = listTop + i * rowH;
        var unlocked = (idx <= G.highestUnlocked);
        var isCur = (idx === G.menuCursor);

        var rbg = !unlocked ? C_GREY : (isCur ? C_BLUE : C_GREEN);
        var rfg = unlocked ? C_WHITE : C_BLACK;
        System.fillRect(10, ry + oy, SW - 20, rowH - 2, rbg);
        drawBoxOutline(10, ry + oy, SW - 20, rowH - 2, isCur ? C_GOLD : C_BLACK);

        var lbl = "Level " + (idx + 1) + (unlocked ? "" : " (Locked)");
        System.setTextColor(rfg, rbg);
        System.drawString(lbl, Math.floor(SW / 2) - Math.floor(lbl.length * 3), ry + (IS_TINY ? 4 : 8) + oy, 1);
    }

    var barY = SH - ftrH;
    var bw = Math.floor(SW / 3);
    var acts = ["Up", "Down", "PLAY >"];
    System.fillRect(0, barY + oy, SW, ftrH, C_BLACK);
    for (var a = 0; a < 3; a++) {
        var ax = a * bw;
        var aw = (a === 2) ? (SW - ax) : bw;
        if (a > 0) System.fillRect(ax, barY + 3 + oy, 1, ftrH - 6, C_GREY);
        System.setTextColor((a === 2) ? C_GOLD : C_WHITE, C_BLACK);
        System.drawString(acts[a], ax + Math.floor((aw - acts[a].length * 6) / 2), barY + (IS_TINY ? 6 : 9) + oy, 1);
    }
}

function renderFrame() {
    if (useSprite) {
        for (var s = 0; s < SLICES; s++) {
            var sliceY = s * SLICE_H;
            System.bindSprite(true);
            if (G.state === "menu") drawMenu(-sliceY);
            else drawGameScene(-sliceY);
            System.bindSprite(false);
            System.pushSprite(0, sliceY);
        }
    } else {
        if (G.state === "menu") drawMenu(0);
        else drawGameScene(0);
    }
}

function handleMenuTap(tx, ty) {
    var ftrH = IS_TINY ? 20 : 26;
    if (ty >= SH - ftrH) {
        var bw = Math.floor(SW / 3);
        if (tx < bw && G.menuCursor > 0) G.menuCursor--;
        else if (tx >= bw && tx < bw * 2 && G.menuCursor < LEVELS.length - 1) G.menuCursor++;
        else if (tx >= bw * 2 && G.menuCursor <= G.highestUnlocked) loadLevel(G.menuCursor);
        return;
    }
    var hdrH = IS_TINY ? 18 : 24, listTop = hdrH + 3, rowH = IS_TINY ? 18 : 26;
    var visRows = Math.floor((SH - ftrH - listTop) / rowH);
    if (ty >= listTop && ty < listTop + visRows * rowH) {
        var idx = G.menuScroll + Math.floor((ty - listTop) / rowH);
        if (idx >= 0 && idx < LEVELS.length && idx <= G.highestUnlocked) {
            if (idx === G.menuCursor) loadLevel(idx);
            else G.menuCursor = idx;
        }
    }
}

// --- Init & Main Loop ---
loadProgress();
G.menuCursor = G.highestUnlocked;

var wasTouched = false;

while (true) {
    var touchHoldGas = false, touchHoldRev = false, touchHoldTL = false, touchHoldTR = false;

    try {
        var touch = System.getTouch();
        if (touch && touch.touched) {
            if (G.state === "menu") {
                if (!wasTouched) handleMenuTap(touch.x, touch.y);
            } else {
                var hudH = IS_TINY ? 16 : 20;
                var padH = IS_TINY ? 18 : 26;
                if (touch.y < hudH && !wasTouched) {
                    if (touch.x >= SW - 104 && touch.x < SW - 56) G.state = "menu";
                    else if (touch.x >= SW - 56 && touch.x < SW - 28) loadLevel(G.levelIdx);
                    else if (touch.x < SW - 104) G.speedIdx = (G.speedIdx + 1) % SPEEDS.length;
                } else if (touch.y >= SH - padH) {
                    var btn = Math.floor(touch.x / Math.floor(SW / 4));
                    if (btn === 0) touchHoldTL = true;
                    else if (btn === 1) touchHoldTR = true;
                    else if (btn === 2) touchHoldRev = true;
                    else touchHoldGas = true;
                }
            }
            wasTouched = true;
        } else {
            wasTouched = false;
        }
    } catch (e) {}

    var kbGas = false, kbRev = false, kbTL = false, kbTR = false;
    try {
        if (typeof Keyboard !== "undefined" && Keyboard) {
            var kbReady = (typeof Keyboard.isAvailable === "function") ? Keyboard.isAvailable() : true;
            if (kbReady && typeof Keyboard.getEvent === "function") {
                var ev = Keyboard.getEvent();
                if (ev) {
                    var kn = ev.name || "";
                    var ch = (ev.char || "").toLowerCase();
                    if (G.state === "menu") {
                        if ((kn === "Up" || ch === "w") && G.menuCursor > 0) G.menuCursor--;
                        else if ((kn === "Down" || ch === "s") && G.menuCursor < LEVELS.length - 1) G.menuCursor++;
                        else if ((kn === "Enter" || ch === " ") && G.menuCursor <= G.highestUnlocked) loadLevel(G.menuCursor);
                    } else {
                        if (kn === "Up" || ch === "w") kbGas = true;
                        else if (kn === "Down" || ch === "s") kbRev = true;
                        else if (kn === "Left" || ch === "a") kbTL = true;
                        else if (kn === "Right" || ch === "d") kbTR = true;
                        else if (ch === "9") G.scale = Math.min(36, G.scale * 1.1);
                        else if (ch === "7") G.scale = Math.max(8, G.scale / 1.1);
                        else if (ch === "0" || ch === "r") loadLevel(G.levelIdx);
                        else if (ch === "*" || ch === "[") G.speedIdx = Math.max(0, G.speedIdx - 1);
                        else if (ch === "#" || ch === "]") G.speedIdx = Math.min(SPEEDS.length - 1, G.speedIdx + 1);
                        else if (kn === "Backspace" || ch === "m") G.state = "menu";
                    }
                }
            }
        }
    } catch (e) {}

    try {
        if (typeof Trackball !== "undefined" && Trackball && typeof Trackball.getState === "function") {
            var tb = Trackball.getState();
            if (tb) {
                if (G.state === "menu") {
                    if (tb.up && G.menuCursor > 0) G.menuCursor--;
                    if (tb.down && G.menuCursor < LEVELS.length - 1) G.menuCursor++;
                    if (tb.clicked && G.menuCursor <= G.highestUnlocked) loadLevel(G.menuCursor);
                } else {
                    if (tb.up) kbGas = true;
                    if (tb.down) kbRev = true;
                    if (tb.left) kbTL = true;
                    if (tb.right) kbTR = true;
                    if (tb.clicked) G.state = "menu";
                }
            }
        }
    } catch (e) {}

    G.inGas = touchHoldGas || kbGas;
    G.inRev = touchHoldRev || kbRev;
    G.inTiltL = touchHoldTL || kbTL;
    G.inTiltR = touchHoldTR || kbTR;

    if (G.state === "playing") {
        stepPhysics((1.0 / 30.0) * SPEEDS[G.speedIdx]);
    } else if (G.state === "complete") {
        G.msgTimer--;
        if (G.msgTimer <= 0) loadLevel(G.levelIdx + 1);
    } else if (G.state === "win") {
        G.msgTimer--;
        if (G.msgTimer <= 0) { G.state = "menu"; G.menuCursor = G.highestUnlocked; }
    }

    renderFrame();
    System.delay(16);
}