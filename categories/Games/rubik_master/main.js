// Rubik's Master for KryonOS v3.0.0 (API Level 3)
// Pure ES5.1 (Duktape compatible) | 240x320 CYD, 320x240 T-Deck Plus, 240x135 Cardputer

var SW = System.screenWidth();
var SH = System.screenHeight();
var IS_LANDSCAPE = (SW > SH);
var IS_TINY = (SH < 180);

// Sliced Double Buffer Setup (Rule 4: flicker-free across all boards)
var SLICE_H = IS_TINY ? 27 : (IS_LANDSCAPE ? 30 : 32);
var SLICES = Math.ceil(SH / SLICE_H);
var USE_SPRITE = System.createSprite(SW, SLICE_H);

// Hardware availability checks
var HAS_KBD = (typeof Keyboard !== "undefined");
var HAS_TB = (typeof Trackball !== "undefined");
var HAS_SPK = (typeof Speaker !== "undefined");

// --- RGB565 Color Palette ---
var C_BG       = System.color(24, 24, 30);
var C_BAR      = System.color(16, 18, 24);
var C_CARD     = System.color(38, 42, 54);
var C_CARD_SEL = System.color(56, 74, 108);
var C_ORANGE   = System.color(224, 94, 0);
var C_GREEN    = System.color(76, 175, 80);
var C_CYAN     = System.color(0, 220, 200);
var C_YELLOW   = System.color(255, 235, 59);
var C_RED      = System.color(230, 50, 50);
var C_WHITE    = System.color(255, 255, 255);
var C_GRAY     = System.color(160, 165, 180);
var C_DARK     = System.color(50, 54, 68);
var C_BODY     = System.color(18, 18, 22);

// Cube Sticker Colors (0:W, 1:Y, 2:G, 3:B, 4:R, 5:O)
var STICKER_COLORS = [
    System.color(255, 255, 255), // 0: White (U)
    System.color(255, 213, 0),   // 1: Yellow (D)
    System.color(0, 165, 75),    // 2: Green (F)
    System.color(20, 95, 215),   // 3: Blue (B)
    System.color(205, 15, 15),   // 4: Red (R)
    System.color(255, 95, 0)     // 5: Orange (L)
];

function playBeep(preset) {
    if (HAS_SPK) {
        try { Speaker.playBeep(preset); } catch (e) {}
    }
}

// --- FastMath Calibration (ensures right-handed +Z toward viewer & true perspective) ---
var S_z = FastMath.mat4Identity();
S_z[10] = -1;

var FM = {
    zNearSign: 1,
    yUpSign: 1,
    rxSign: 1,
    rySign: 1,
    rzSign: 1,
    colMul: true,
    frontCrossSign: -1
};

function calibrateFastMath() {
    var id = FastMath.mat4Identity();
    var pZ = FastMath.transformVertices(
        [{ x: 1, y: 0, z: 1 }, { x: 1, y: 0, z: -1 }, { x: 0, y: 1, z: 0 }],
        id, 240, 240, 200, 5.0
    );
    FM.zNearSign = (pZ[0].px >= pZ[1].px) ? 1 : -1;
    FM.yUpSign = (pZ[2].py < 120) ? 1 : -1;

    // Calibrate single-axis rotation signs in FastMath coordinates
    // Right-handed: +rx turns +Y->+Z; +ry turns +Z->+X; +rz turns +X->+Y
    var pRx = FastMath.transformVertices([{ x: 0, y: 1, z: 0 }], FastMath.mat4Rotate(id, 0.5, 0, 0), 240, 240, 200, 5.0);
    FM.rxSign = (pRx[0].z > 0) ? 1 : -1;

    var pRy = FastMath.transformVertices([{ x: 0, y: 0, z: 1 }], FastMath.mat4Rotate(id, 0, 0.5, 0), 240, 240, 200, 5.0);
    FM.rySign = (pRy[0].x > 0) ? 1 : -1;

    var pRz = FastMath.transformVertices([{ x: 1, y: 0, z: 0 }], FastMath.mat4Rotate(id, 0, 0, 0.5), 240, 240, 200, 5.0);
    FM.rzSign = (pRz[0].y > 0) ? 1 : -1;

    // Calibrate multiplication order A*B vs B*A
    var rx90 = FastMath.mat4Rotate(id, FM.rxSign * FastMath.HALF_PI, 0, 0);
    var ry90 = FastMath.mat4Rotate(id, 0, FM.rySign * FastMath.HALF_PI, 0);
    var pMul = FastMath.transformVertices([{ x: 1, y: 0, z: 0 }], FastMath.mat4Multiply(rx90, ry90), 240, 240, 200, 5.0);
    FM.colMul = (Math.abs(pMul[0].y) > 0.5);

    // Calibrate 2D screen cross-product sign on a true front-facing (+Z -> viewer) quad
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

// --- Viewport Geometry (240x320, 320x240, 240x135) ---
var VP = { x: 0, y: 0, w: SW, h: SH, cx: 0, cy: 0, scale: 120 };
if (IS_TINY) {
    // 240x135 Cardputer: compact side strips, keyboard driven
    VP.x = 48;
    VP.y = 22;
    VP.w = SW - 96;
    VP.h = SH - 24;
} else if (IS_LANDSCAPE) {
    // 320x240 T-Deck Plus: top bar (26px), left buttons (62px), right buttons (62px, y>=46)
    VP.x = 64;
    VP.y = 26;
    VP.w = SW - 128;
    VP.h = SH - 28;
} else {
    // 240x320 CYD: top bar (26px), bottom 2-row controls (68px)
    VP.x = 0;
    VP.y = 28;
    VP.w = SW;
    VP.h = SH - 98;
}
VP.cx = VP.x + Math.floor(VP.w / 2);
VP.cy = VP.y + Math.floor(VP.h / 2);
VP.scale = Math.floor(Math.min(VP.w, VP.h) * 1.08);

// --- 3D Cube Logical State (26 outer cubies, exact integer math) ---
// Local face order: 0:+X(R), 1:-X(L), 2:+Y(U), 3:-Y(D), 4:+Z(F), 5:-Z(B)
var cubies = [];
var viewIntMat = [1, 0, 0,  0, 1, 0,  0, 0, 1];
var viewMat4 = FastMath.mat4Identity();

// Animations & Camera
var viewAnim = null;
var sliceAnim = null;
var moveQueue = [];

var viewMode = 0;      // 0 = Isometric, 1 = Front-on
var zoomDist = 6.4;
var cursorX = 0;
var cursorY = 0;

// App Navigation & Modes
var appScreen = "MENU"; // "MENU" | "PLAY" | "SOLVER"
var menuIndex = 0;      // 0 = Play Cube, 1 = Cube Solver
var solverMode = "EDIT"; // "EDIT" | "SOLVE"
var solutionSteps = [];
var stepIndex = 0;
var statusMsg = "";
var statusColor = C_GREEN;
var statusTimer = 0;
var tbModeOrbit = false;

function initCubies() {
    cubies = [];
    for (var x = -1; x <= 1; x++) {
        for (var y = -1; y <= 1; y++) {
            for (var z = -1; z <= 1; z++) {
                if (x === 0 && y === 0 && z === 0) continue;
                cubies.push({
                    lx: x, ly: y, lz: z,
                    fc: [
                        (x === 1)  ? 4 : -1, // +X: Red
                        (x === -1) ? 5 : -1, // -X: Orange
                        (y === 1)  ? 0 : -1, // +Y: White
                        (y === -1) ? 1 : -1, // -Y: Yellow
                        (z === 1)  ? 2 : -1, // +Z: Green
                        (z === -1) ? 3 : -1  // -Z: Blue
                    ]
                });
            }
        }
    }
}

function resetCube() {
    moveQueue = [];
    sliceAnim = null;
    viewAnim = null;
    initCubies();
    viewIntMat = [1, 0, 0,  0, 1, 0,  0, 0, 1];
    viewMat4 = FastMath.mat4Identity();
    cursorX = 0;
    cursorY = 0;
    solutionSteps = [];
    stepIndex = 0;
    if (appScreen === "SOLVER") solverMode = "EDIT";
}

function applyIntViewRot(axis, dir) {
    var m = viewIntMat;
    var n = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    var i;
    if (axis === "y") {
        for (i = 0; i < 3; i++) {
            n[i]     = dir * m[6 + i];
            n[3 + i] = m[3 + i];
            n[6 + i] = -dir * m[i];
        }
    } else if (axis === "x") {
        for (i = 0; i < 3; i++) {
            n[i]     = m[i];
            n[3 + i] = -dir * m[6 + i];
            n[6 + i] = dir * m[3 + i];
        }
    }
    viewIntMat = n;
}

function rotateCubieLocal(c, axis, dir) {
    var f = c.fc;
    var nf = [f[0], f[1], f[2], f[3], f[4], f[5]];
    var x = c.lx, y = c.ly, z = c.lz;

    if (axis === "x") {
        if (dir > 0) {
            c.ly = -z; c.lz = y;
            nf[4] = f[2]; nf[3] = f[4]; nf[5] = f[3]; nf[2] = f[5];
        } else {
            c.ly = z; c.lz = -y;
            nf[2] = f[4]; nf[5] = f[2]; nf[3] = f[5]; nf[4] = f[3];
        }
    } else if (axis === "y") {
        if (dir > 0) {
            c.lx = z; c.lz = -x;
            nf[0] = f[4]; nf[5] = f[0]; nf[1] = f[5]; nf[4] = f[1];
        } else {
            c.lx = -z; c.lz = x;
            nf[4] = f[0]; nf[1] = f[4]; nf[5] = f[1]; nf[0] = f[5];
        }
    } else {
        if (dir > 0) {
            c.lx = -y; c.ly = x;
            nf[2] = f[0]; nf[1] = f[2]; nf[3] = f[1]; nf[0] = f[3];
        } else {
            c.lx = y; c.ly = -x;
            nf[0] = f[2]; nf[3] = f[0]; nf[1] = f[3]; nf[2] = f[1];
        }
    }
    c.fc = nf;
}

function instantLocalSlice(localAxis, localSlice, localDir) {
    for (var i = 0; i < cubies.length; i++) {
        var c = cubies[i];
        var val = (localAxis === "x") ? c.lx : ((localAxis === "y") ? c.ly : c.lz);
        if (val === localSlice) {
            rotateCubieLocal(c, localAxis, localDir);
        }
    }
}

function finishSliceAnim() {
    if (!sliceAnim) return;
    instantLocalSlice(sliceAnim.axis, sliceAnim.slice, sliceAnim.dir);
    sliceAnim = null;
}

function finishViewAnim() {
    if (!viewAnim) return;
    applyIntViewRot(viewAnim.axis, viewAnim.dir);
    viewMat4 = matMul(matRotAxis(viewAnim.axis, viewAnim.targetAngle), viewAnim.baseMat4);
    viewAnim = null;
}

function startViewRot(axis, dir) {
    if (viewAnim || sliceAnim || moveQueue.length > 0) return;
    viewAnim = {
        axis: axis,
        dir: dir,
        curAngle: 0,
        targetAngle: FastMath.HALF_PI * dir,
        baseMat4: viewMat4
    };
}

function startLocalSliceAnim(localAxis, localSlice, localDir, speedMult) {
    if (sliceAnim || viewAnim) return;
    sliceAnim = {
        axis: localAxis,
        slice: localSlice,
        dir: localDir,
        curAngle: 0,
        targetAngle: FastMath.HALF_PI * localDir,
        speedMult: speedMult || 1
    };
}

function startWorldSlice(type, dir, sliceIdx, speedMult) {
    var m = viewIntMat;
    var row = (type === "horz") ? 3 : 0;
    var worldSlice = (sliceIdx !== null && sliceIdx !== undefined) ? sliceIdx : ((type === "horz") ? cursorY : cursorX);
    var localAxis, factor;

    if (m[row] !== 0)          { localAxis = "x"; factor = m[row]; }
    else if (m[row + 1] !== 0) { localAxis = "y"; factor = m[row + 1]; }
    else                       { localAxis = "z"; factor = m[row + 2]; }

    startLocalSliceAnim(localAxis, worldSlice * factor, dir * factor, speedMult);
}

function scramblePlay() {
    if (moveQueue.length > 0 || sliceAnim || viewAnim) return;
    for (var i = 0; i < 20; i++) {
        var r = Math.floor(FastMath.random() * 4);
        var sl = Math.floor(FastMath.random() * 3) - 1;
        moveQueue.push({
            type: (r < 2) ? "horz" : "vert",
            dir: (r % 2 === 0) ? 1 : -1,
            slice: sl,
            speed: 2.6
        });
    }
    playBeep("click");
}

function scrambleInstant() {
    if (sliceAnim || viewAnim) return;
    var axes = ["x", "y", "z"];
    for (var i = 0; i < 20; i++) {
        var ax = axes[Math.floor(FastMath.random() * 3)];
        var sl = (FastMath.random() > 0.5) ? 1 : -1;
        var dr = (FastMath.random() > 0.5) ? 1 : -1;
        instantLocalSlice(ax, sl, dr);
    }
    playBeep("click");
}

function findLocalCubie(lx, ly, lz) {
    for (var i = 0; i < cubies.length; i++) {
        var c = cubies[i];
        if (c.lx === lx && c.ly === ly && c.lz === lz) return c;
    }
    return null;
}

function cycleEditSticker() {
    if (sliceAnim || viewAnim) return;
    var m = viewIntMat;
    var lx = m[0] * cursorX + m[3] * cursorY + m[6];
    var ly = m[1] * cursorX + m[4] * cursorY + m[7];
    var lz = m[2] * cursorX + m[5] * cursorY + m[8];
    var c = findLocalCubie(lx, ly, lz);
    if (!c) return;

    var nx = m[6], ny = m[7], nz = m[8];
    var fIdx = 0;
    if (nx === 1) fIdx = 0;
    else if (nx === -1) fIdx = 1;
    else if (ny === 1) fIdx = 2;
    else if (ny === -1) fIdx = 3;
    else if (nz === 1) fIdx = 4;
    else fIdx = 5;

    if (c.fc[fIdx] !== -1) {
        c.fc[fIdx] = (c.fc[fIdx] + 1) % 6;
        playBeep("click");
    }
}

// ============================================================================
// LOW-MEMORY 7-STAGE RUBIK'S CUBE SOLVER (~2 KB RAM, < 5 ms on ESP32)
// ============================================================================
var CYCLES = [
    [[2,0,1,2],[1,0,1,2],[5,0,1,2],[4,0,1,2]], // 0: U
    [[0,8,5,2],[2,8,5,2],[3,8,5,2],[5,0,3,6]], // 1: R
    [[0,6,7,8],[4,8,5,2],[3,2,1,0],[1,0,3,6]], // 2: F
    [[2,6,7,8],[4,6,7,8],[5,6,7,8],[1,6,7,8]], // 3: D
    [[0,0,3,6],[5,8,5,2],[3,0,3,6],[2,0,3,6]], // 4: L
    [[0,2,1,0],[1,8,5,2],[3,6,7,8],[4,0,3,6]]  // 5: B
];

var MOVE_NAMES = [
    "U", "U2", "U'",
    "R", "R2", "R'",
    "F", "F2", "F'",
    "D", "D2", "D'",
    "L", "L2", "L'",
    "B", "B2", "B'"
];

var C_POS = [
    [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
    [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]
];

var E_POS = [
    [5, 10], [7, 19], [3, 37], [1, 46],
    [32, 16], [28, 25], [30, 43], [34, 52],
    [23, 12], [21, 41], [50, 39], [48, 14]
];

var SOLVED_C = [];
var SOLVED_E = [];
var CUBIE_MOVES = [];

function initSolverDefs() {
    var i, k, f, pow;
    for (i = 0; i < 8; i++) {
        SOLVED_C.push([Math.floor(C_POS[i][0] / 9), Math.floor(C_POS[i][1] / 9), Math.floor(C_POS[i][2] / 9)]);
    }
    for (i = 0; i < 12; i++) {
        SOLVED_E.push([Math.floor(E_POS[i][0] / 9), Math.floor(E_POS[i][1] / 9)]);
    }

    for (f = 0; f < 6; f++) {
        var fp = new Uint8Array(54);
        for (i = 0; i < 54; i++) fp[i] = i;
        var o = f * 9;
        fp[o+0]=o+6; fp[o+1]=o+3; fp[o+2]=o+0;
        fp[o+3]=o+7; fp[o+4]=o+4; fp[o+5]=o+1;
        fp[o+6]=o+8; fp[o+7]=o+5; fp[o+8]=o+2;
        var cy = CYCLES[f];
        for (i = 0; i < 3; i++) {
            fp[cy[0][0]*9 + cy[0][i+1]] = cy[1][0]*9 + cy[1][i+1];
            fp[cy[1][0]*9 + cy[1][i+1]] = cy[2][0]*9 + cy[2][i+1];
            fp[cy[2][0]*9 + cy[2][i+1]] = cy[3][0]*9 + cy[3][i+1];
            fp[cy[3][0]*9 + cy[3][i+1]] = cy[0][0]*9 + cy[0][i+1];
        }

        var p = new Uint8Array(54);
        for (i = 0; i < 54; i++) p[i] = i;

        for (pow = 1; pow <= 3; pow++) {
            var nextP = new Uint8Array(54);
            for (i = 0; i < 54; i++) nextP[i] = p[fp[i]];
            p = nextP;

            var cp = new Uint8Array(8), co = new Uint8Array(8);
            for (i = 0; i < 8; i++) {
                for (k = 0; k < 3; k++) {
                    var stC = p[C_POS[i][k]];
                    for (var c = 0; c < 8; c++) {
                        if (stC === C_POS[c][0]) { cp[i] = c; co[i] = k; }
                    }
                }
            }
            var ep = new Uint8Array(12), eo = new Uint8Array(12);
            for (i = 0; i < 12; i++) {
                var stE = p[E_POS[i][0]];
                for (var e = 0; e < 12; e++) {
                    if (stE === E_POS[e][0]) { ep[i] = e; eo[i] = 0; }
                    else if (stE === E_POS[e][1]) { ep[i] = e; eo[i] = 1; }
                }
            }
            CUBIE_MOVES.push({ cp: cp, co: co, ep: ep, eo: eo });
        }
    }
}
initSolverDefs();

function cloneState(s) {
    var cp = new Uint8Array(8), co = new Uint8Array(8);
    var ep = new Uint8Array(12), eo = new Uint8Array(12);
    var i;
    for (i = 0; i < 8; i++) { cp[i] = s.cp[i]; co[i] = s.co[i]; }
    for (i = 0; i < 12; i++) { ep[i] = s.ep[i]; eo[i] = s.eo[i]; }
    return { cp: cp, co: co, ep: ep, eo: eo };
}

function applyCubieMove(state, moveIdx) {
    var mv = CUBIE_MOVES[moveIdx];
    var cp = new Uint8Array(8), co = new Uint8Array(8);
    var ep = new Uint8Array(12), eo = new Uint8Array(12);
    var i;
    for (i = 0; i < 8; i++) {
        cp[i] = state.cp[mv.cp[i]];
        co[i] = (state.co[mv.cp[i]] + mv.co[i]) % 3;
    }
    for (i = 0; i < 12; i++) {
        ep[i] = state.ep[mv.ep[i]];
        eo[i] = state.eo[mv.ep[i]] ^ mv.eo[i];
    }
    state.cp = cp; state.co = co;
    state.ep = ep; state.eo = eo;
}

function moveNameToIdx(name) {
    for (var i = 0; i < 18; i++) {
        if (MOVE_NAMES[i] === name) return i;
    }
    return 0;
}

var ROT_FACE_MAP = {
    "U": ["U", "U", "U", "U"],
    "D": ["D", "D", "D", "D"],
    "F": ["F", "R", "B", "L"],
    "R": ["R", "B", "L", "F"],
    "B": ["B", "L", "F", "R"],
    "L": ["L", "F", "R", "B"]
};

function rotMoveName(name, side) {
    var face = name.charAt(0);
    var mod = name.length > 1 ? name.substring(1) : "";
    return ROT_FACE_MAP[face][side & 3] + mod;
}

function pushSeq(state, outMoves, seq, side) {
    var s = side || 0;
    for (var i = 0; i < seq.length; i++) {
        var idx = moveNameToIdx(rotMoveName(seq[i], s));
        applyCubieMove(state, idx);
        outMoves.push(idx);
    }
}

function findEdge(state, targetE) {
    for (var i = 0; i < 12; i++) {
        if (state.ep[i] === targetE) return i;
    }
    return -1;
}

function findCorner(state, targetC) {
    for (var i = 0; i < 8; i++) {
        if (state.cp[i] === targetC) return i;
    }
    return -1;
}

function permParity(arr, n) {
    var vis = new Uint8Array(n);
    var p = 0;
    for (var i = 0; i < n; i++) {
        if (!vis[i]) {
            var len = 0, cur = i;
            while (!vis[cur]) {
                vis[cur] = 1;
                cur = arr[cur];
                len++;
            }
            if ((len & 1) === 0) p ^= 1;
        }
    }
    return p;
}

function extractColorsArray() {
    var faces = [
        { fIdx: 2, n: [0,1,0],  u: [0,0,-1], r: [1,0,0] },
        { fIdx: 0, n: [1,0,0],  u: [0,1,0],  r: [0,0,-1] },
        { fIdx: 4, n: [0,0,1],  u: [0,1,0],  r: [1,0,0] },
        { fIdx: 3, n: [0,-1,0], u: [0,0,1],  r: [1,0,0] },
        { fIdx: 1, n: [-1,0,0], u: [0,1,0],  r: [0,0,1] },
        { fIdx: 5, n: [0,0,-1], u: [0,1,0],  r: [-1,0,0] }
    ];
    var out = new Array(54);
    for (var fi = 0; fi < 6; fi++) {
        var f = faces[fi];
        for (var row = 0; row < 3; row++) {
            for (var col = 0; col < 3; col++) {
                var px = f.n[0] + (1 - row) * f.u[0] + (col - 1) * f.r[0];
                var py = f.n[1] + (1 - row) * f.u[1] + (col - 1) * f.r[1];
                var pz = f.n[2] + (1 - row) * f.u[2] + (col - 1) * f.r[2];
                var c = findLocalCubie(px, py, pz);
                if (!c) return null;
                out[fi * 9 + row * 3 + col] = c.fc[f.fIdx];
            }
        }
    }
    return out;
}

function stickersToCubieState(stateCol) {
    if (!stateCol) return { error: "Read cube failed" };
    var centers = [4, 13, 22, 31, 40, 49];
    var colToId = [-1, -1, -1, -1, -1, -1];
    var counts = [0, 0, 0, 0, 0, 0];
    var i, k;

    for (i = 0; i < 6; i++) {
        var cid = stateCol[centers[i]];
        if (cid < 0 || cid > 5 || colToId[cid] !== -1) {
            return { error: "Centers must be 6 colors" };
        }
        colToId[cid] = i;
    }

    var faceState = new Uint8Array(54);
    for (i = 0; i < 54; i++) {
        var id = colToId[stateCol[i]];
        if (id === undefined || id < 0) return { error: "Invalid sticker color" };
        faceState[i] = id;
        counts[id]++;
    }
    for (i = 0; i < 6; i++) {
        if (counts[i] !== 9) return { error: "Need 9 of each color!" };
    }

    var cp = new Uint8Array(8), co = new Uint8Array(8);
    var usedC = new Uint8Array(8);
    var coSum = 0;
    for (i = 0; i < 8; i++) {
        var f = [faceState[C_POS[i][0]], faceState[C_POS[i][1]], faceState[C_POS[i][2]]];
        var matched = false;
        for (var c = 0; c < 8 && !matched; c++) {
            var sc = SOLVED_C[c];
            for (k = 0; k < 3; k++) {
                if (f[k] === sc[0] && f[(k + 1) % 3] === sc[1] && f[(k + 2) % 3] === sc[2]) {
                    if (usedC[c]) return { error: "Duplicate corner!" };
                    usedC[c] = 1;
                    cp[i] = c;
                    co[i] = k;
                    coSum += k;
                    matched = true;
                    break;
                }
            }
        }
        if (!matched) return { error: "Invalid corner colors!" };
    }
    if (coSum % 3 !== 0) return { error: "Corner twist error!" };

    var ep = new Uint8Array(12), eo = new Uint8Array(12);
    var usedE = new Uint8Array(12);
    var eoSum = 0;
    for (i = 0; i < 12; i++) {
        var e0 = faceState[E_POS[i][0]];
        var e1 = faceState[E_POS[i][1]];
        var eMatched = false;
        for (var e = 0; e < 12; e++) {
            var se = SOLVED_E[e];
            if (e0 === se[0] && e1 === se[1]) {
                if (usedE[e]) return { error: "Duplicate edge!" };
                usedE[e] = 1;
                ep[i] = e;
                eo[i] = 0;
                eMatched = true;
                break;
            } else if (e0 === se[1] && e1 === se[0]) {
                if (usedE[e]) return { error: "Duplicate edge!" };
                usedE[e] = 1;
                ep[i] = e;
                eo[i] = 1;
                eoSum ^= 1;
                eMatched = true;
                break;
            }
        }
        if (!eMatched) return { error: "Invalid edge colors!" };
    }
    if (eoSum !== 0) return { error: "Edge flip error!" };
    if (permParity(cp, 8) !== permParity(ep, 12)) return { error: "Swap parity error!" };

    return { state: { cp: cp, co: co, ep: ep, eo: eo } };
}

function simplifyMoves(moves) {
    var out = [];
    for (var i = 0; i < moves.length; i++) {
        var m = moves[i];
        while (out.length > 0) {
            var top = out[out.length - 1];
            var f1 = Math.floor(top / 3), f2 = Math.floor(m / 3);
            if (f1 === f2) {
                out.pop();
                var p = ((top % 3) + 1 + (m % 3) + 1) % 4;
                if (p === 0) { m = -1; break; }
                m = f1 * 3 + (p - 1);
            } else if (out.length >= 2 && (f1 + 3) % 6 === f2 && Math.floor(out[out.length - 2] / 3) === f2) {
                var opp = out.pop();
                var same = out.pop();
                var p2 = ((same % 3) + 1 + (m % 3) + 1) % 4;
                out.push(opp);
                if (p2 === 0) { m = -1; break; }
                m = f2 * 3 + (p2 - 1);
            } else {
                break;
            }
        }
        if (m !== -1) out.push(m);
    }
    return out;
}

function solveCube() {
    var parsed = stickersToCubieState(extractColorsArray());
    if (parsed.error) return { error: parsed.error };

    var st = parsed.state;
    var moves = [];
    var i, guard;

    // --- Stage 1: D-Cross ---
    var dEdges = [5, 4, 7, 6];
    var eSideMap = { 5: 0, 4: 1, 7: 2, 6: 3 };
    var dPopMoves = { 5: "F2", 4: "R2", 7: "B2", 6: "L2" };
    var ePopSeqs = {
        8:  ["R", "U", "R'"],
        9:  ["L'", "U'", "L"],
        10: ["L", "U", "L'"],
        11: ["R'", "U'", "R"]
    };

    for (i = 0; i < 4; i++) {
        var de = dEdges[i];
        if (st.ep[de] === de && st.eo[de] === 0) continue;

        var pos = findEdge(st, de);
        if (pos >= 4 && pos <= 7) {
            pushSeq(st, moves, [dPopMoves[pos]], 0);
        } else if (pos >= 8) {
            pushSeq(st, moves, ePopSeqs[pos], 0);
        }

        var targetU = de - 4;
        guard = 0;
        while (findEdge(st, de) !== targetU && guard++ < 4) {
            pushSeq(st, moves, ["U"], 0);
        }

        var side = eSideMap[de];
        if (st.eo[targetU] === 0) {
            pushSeq(st, moves, ["F2"], side);
        } else {
            pushSeq(st, moves, ["U'", "R'", "F", "R"], side);
        }
    }

    // --- Stage 2: D-Corners ---
    var dCorners = [4, 5, 6, 7];
    var cSideMap = { 4: 0, 5: 3, 6: 2, 7: 1 };
    for (i = 0; i < 4; i++) {
        var dc = dCorners[i];
        if (st.cp[dc] === dc && st.co[dc] === 0) continue;

        var cpos = findCorner(st, dc);
        if (cpos >= 4) {
            pushSeq(st, moves, ["R", "U", "R'", "U'"], cSideMap[cpos]);
        }

        var targetUC = dc - 4;
        guard = 0;
        while (findCorner(st, dc) !== targetUC && guard++ < 4) {
            pushSeq(st, moves, ["U"], 0);
        }

        var cs = cSideMap[dc];
        guard = 0;
        while (!(st.cp[dc] === dc && st.co[dc] === 0) && guard++ < 6) {
            pushSeq(st, moves, ["R", "U", "R'", "U'"], cs);
        }
    }

    // --- Stage 3: Middle Layer E-Slice ---
    var eTargets = [8, 9, 10, 11];
    var ePopSide = { 8: 0, 9: 3, 10: 2, 11: 1 };
    var rIns = ["U", "R", "U'", "R'", "U'", "F'", "U", "F"];
    var lIns = ["U'", "L'", "U", "L", "U", "F", "U'", "F'"];

    for (i = 0; i < 4; i++) {
        var me = eTargets[i];
        if (st.ep[me] === me && st.eo[me] === 0) continue;

        var mpos = findEdge(st, me);
        if (mpos >= 8) {
            pushSeq(st, moves, rIns, ePopSide[mpos]);
        }

        var solvedE = false;
        for (var uRot = 0; uRot < 4 && !solvedE; uRot++) {
            for (var sd = 0; sd < 4 && !solvedE; sd++) {
                var c1 = cloneState(st);
                var k;
                for (k = 0; k < uRot; k++) applyCubieMove(c1, moveNameToIdx("U"));
                for (k = 0; k < rIns.length; k++) applyCubieMove(c1, moveNameToIdx(rotMoveName(rIns[k], sd)));
                if (c1.ep[me] === me && c1.eo[me] === 0) {
                    for (k = 0; k < uRot; k++) pushSeq(st, moves, ["U"], 0);
                    pushSeq(st, moves, rIns, sd);
                    solvedE = true;
                    break;
                }
                var c2 = cloneState(st);
                for (k = 0; k < uRot; k++) applyCubieMove(c2, moveNameToIdx("U"));
                for (k = 0; k < lIns.length; k++) applyCubieMove(c2, moveNameToIdx(rotMoveName(lIns[k], sd)));
                if (c2.ep[me] === me && c2.eo[me] === 0) {
                    for (k = 0; k < uRot; k++) pushSeq(st, moves, ["U"], 0);
                    pushSeq(st, moves, lIns, sd);
                    solvedE = true;
                    break;
                }
            }
        }
    }

    // --- Stage 4: U-Layer Cross ---
    guard = 0;
    while ((st.eo[0] || st.eo[1] || st.eo[2] || st.eo[3]) && guard++ < 4) {
        if (st.eo[1] === 1 && st.eo[3] === 1) {
            pushSeq(st, moves, ["F", "R", "U", "R'", "U'", "F'"], 0);
        } else if (st.eo[0] === 1 && st.eo[2] === 1) {
            pushSeq(st, moves, ["U", "F", "R", "U", "R'", "U'", "F'"], 0);
        } else {
            var uCnt = 0;
            while (!(st.eo[0] === 1 && st.eo[1] === 1) && uCnt++ < 4) {
                pushSeq(st, moves, ["U"], 0);
            }
            pushSeq(st, moves, ["F", "R", "U", "R'", "U'", "F'"], 0);
        }
    }

    // --- Stage 5: U-Layer Corner Orientation ---
    for (i = 0; i < 4; i++) {
        guard = 0;
        while (st.co[0] !== 0 && guard++ < 6) {
            pushSeq(st, moves, ["R'", "D'", "R", "D"], 0);
        }
        pushSeq(st, moves, ["U"], 0);
    }

    // --- Stage 6: Permute U-Layer Corners (Jb-perm) ---
    var jbPerm = ["R", "U", "R'", "F'", "R", "U", "R'", "U'", "R'", "F", "R2", "U'", "R'", "U'"];
    function alignBestUCorners() {
        var bestU = 0, bestCount = -1;
        for (var u = 0; u < 4; u++) {
            var tc = cloneState(st);
            for (var k = 0; k < u; k++) applyCubieMove(tc, moveNameToIdx("U"));
            var cnt = 0;
            for (var j = 0; j < 4; j++) if (tc.cp[j] === j) cnt++;
            if (cnt > bestCount) { bestCount = cnt; bestU = u; }
        }
        for (var m = 0; m < bestU; m++) pushSeq(st, moves, ["U"], 0);
        return bestCount;
    }

    guard = 0;
    while (guard++ < 3) {
        var cMatch = alignBestUCorners();
        if (cMatch === 4) break;
        var bestSide = 0;
        for (var sd6 = 0; sd6 < 4; sd6++) {
            var tc6 = cloneState(st);
            for (var k6 = 0; k6 < jbPerm.length; k6++) applyCubieMove(tc6, moveNameToIdx(rotMoveName(jbPerm[k6], sd6)));
            for (var u6 = 0; u6 < 4; u6++) {
                var tc6u = cloneState(tc6);
                for (var kk = 0; kk < u6; kk++) applyCubieMove(tc6u, moveNameToIdx("U"));
                if (tc6u.cp[0]===0 && tc6u.cp[1]===1 && tc6u.cp[2]===2 && tc6u.cp[3]===3) {
                    bestSide = sd6;
                    sd6 = 99;
                    break;
                }
            }
        }
        pushSeq(st, moves, jbPerm, bestSide);
    }
    alignBestUCorners();

    // --- Stage 7: Permute U-Layer Edges (Ua-perm) ---
    var uaPerm = ["R", "U'", "R", "U", "R", "U", "R", "U'", "R'", "U'", "R2"];
    guard = 0;
    while (!(st.ep[0]===0 && st.ep[1]===1 && st.ep[2]===2 && st.ep[3]===3) && guard++ < 4) {
        var pickSide = 0;
        var foundBest = false;
        for (var sd7 = 0; sd7 < 4 && !foundBest; sd7++) {
            var tc7 = cloneState(st);
            for (var k7 = 0; k7 < uaPerm.length; k7++) applyCubieMove(tc7, moveNameToIdx(rotMoveName(uaPerm[k7], sd7)));
            var eCnt = 0;
            for (var j7 = 0; j7 < 4; j7++) if (tc7.ep[j7] === j7) eCnt++;
            if (eCnt === 4) { pickSide = sd7; foundBest = true; }
            else if (eCnt > 0) { pickSide = sd7; }
        }
        pushSeq(st, moves, uaPerm, pickSide);
    }

    var simplified = simplifyMoves(moves);
    var steps = [];
    for (i = 0; i < simplified.length; i++) {
        var mIdx = simplified[i];
        var label = MOVE_NAMES[mIdx];
        var face = label.charAt(0);
        var mod = label.length > 1 ? label.charAt(1) : "";
        var lAx = (face === "R" || face === "L") ? "x" : ((face === "U" || face === "D") ? "y" : "z");
        var lSl = (face === "R" || face === "U" || face === "F") ? 1 : -1;
        var lDir = (face === "R" || face === "U" || face === "F") ? -1 : 1;
        var tms = 1;
        if (mod === "'") lDir *= -1;
        else if (mod === "2") tms = 2;

        for (var t = 0; t < tms; t++) {
            steps.push({
                localAxis: lAx,
                localSlice: lSl,
                localDir: lDir,
                label: (mod === "2") ? (face + " (1/2)") : label
            });
        }
    }
    return { steps: steps };
}

function triggerSolve() {
    if (sliceAnim || viewAnim) return;
    statusMsg = "Solving...";
    statusColor = C_YELLOW;
    statusTimer = 60;
    renderFrame();

    var res = solveCube();
    if (res.error) {
        statusMsg = res.error;
        statusColor = C_RED;
        statusTimer = 140;
        playBeep("error");
    } else {
        solutionSteps = res.steps;
        stepIndex = 0;
        solverMode = "SOLVE";
        statusMsg = "Found " + solutionSteps.length + " steps!";
        statusColor = C_GREEN;
        statusTimer = 90;
        playBeep("chime");
    }
}

function playNextStep() {
    if (sliceAnim || viewAnim || stepIndex >= solutionSteps.length) return;
    var s = solutionSteps[stepIndex];
    startLocalSliceAnim(s.localAxis, s.localSlice, s.localDir, 1.5);
    stepIndex++;
    playBeep("click");
}

function undoPrevStep() {
    if (sliceAnim || viewAnim || stepIndex <= 0) return;
    stepIndex--;
    var s = solutionSteps[stepIndex];
    startLocalSliceAnim(s.localAxis, s.localSlice, -s.localDir, 1.5);
    playBeep("click");
}

// ============================================================================
// 3D RENDERING PIPELINE (Painter's Order + FastMath + Sliced Sprites)
// ============================================================================
var FACE_DEFS = [
    { nx: 1,  ny: 0,  nz: 0,  ux: 0,  uy: 0,  uz: -1, vx: 0,  vy: 1,  vz: 0  }, // 0:+X
    { nx: -1, ny: 0,  nz: 0,  ux: 0,  uy: 0,  uz: 1,  vx: 0,  vy: 1,  vz: 0  }, // 1:-X
    { nx: 0,  ny: 1,  nz: 0,  ux: 1,  uy: 0,  uz: 0,  vx: 0,  vy: 0,  vz: -1 }, // 2:+Y
    { nx: 0,  ny: -1, nz: 0,  ux: 1,  uy: 0,  uz: 0,  vx: 0,  vy: 0,  vz: 1  }, // 3:-Y
    { nx: 0,  ny: 0,  nz: 1,  ux: 1,  uy: 0,  uz: 0,  vx: 0,  vy: 1,  vz: 0  }, // 4:+Z
    { nx: 0,  ny: 0,  nz: -1, ux: -1, uy: 0,  uz: 0,  vx: 0,  vy: 1,  vz: 0  }  // 5:-Z
];

var centerVertsStatic = [];
var centerVertsSlice = [];
for (var bi = 0; bi < 26; bi++) {
    centerVertsStatic.push({ x: 0, y: 0, z: 0 });
    centerVertsSlice.push({ x: 0, y: 0, z: 0 });
}

var drawTris = [];
var drawLines = [];
var frontStickerPts = [];

function buildCubeScene() {
    drawTris.length = 0;
    drawLines.length = 0;
    frontStickerPts.length = 0;

    // Camera tilt in right-handed space (+Z toward viewer):
    // +0.46 around X tilts +Y (Top) toward viewer; -0.54 around Y tilts +X (Right) toward viewer
    var tiltX = (viewMode % 2 === 0) ? 0.46 : 0.0;
    var tiltY = (viewMode % 2 === 0) ? -0.54 : 0.0;
    var camMat = matMul(matRotAxis("x", tiltX), matRotAxis("y", tiltY));

    var curViewMat = viewMat4;
    if (viewAnim) {
        curViewMat = matMul(matRotAxis(viewAnim.axis, viewAnim.curAngle), viewAnim.baseMat4);
    }
    var normalMat = matMul(camMat, curViewMat);
    var sliceMat = normalMat;
    if (sliceAnim) {
        sliceMat = matMul(normalMat, matRotAxis(sliceAnim.axis, sliceAnim.curAngle));
    }

    // Apply S_z if FastMath projects -Z toward viewer so +Z faces remain nearest & front-facing
    var projNorm = (FM.zNearSign === -1) ? matMul(S_z, normalMat) : normalMat;
    var projSlicMat = (FM.zNearSign === -1) ? matMul(S_z, sliceMat) : sliceMat;

    var vpOffX = VP.cx - Math.floor(VP.w / 2);
    var vpOffY = VP.cy - Math.floor(VP.h / 2);

    var staticList = [];
    var sliceList = [];
    var i, c;

    for (i = 0; i < cubies.length; i++) {
        c = cubies[i];
        var inSlice = false;
        if (sliceAnim) {
            var val = (sliceAnim.axis === "x") ? c.lx : ((sliceAnim.axis === "y") ? c.ly : c.lz);
            if (val === sliceAnim.slice) inSlice = true;
        }
        if (inSlice) {
            var sv = centerVertsSlice[sliceList.length];
            sv.x = c.lx; sv.y = c.ly; sv.z = c.lz;
            sliceList.push(c);
        } else {
            var nv = centerVertsStatic[staticList.length];
            nv.x = c.lx; nv.y = c.ly; nv.z = c.lz;
            staticList.push(c);
        }
    }

    var sortEntries = [];
    if (staticList.length > 0) {
        var tStat = FastMath.transformVertices(
            centerVertsStatic.slice(0, staticList.length), projNorm, VP.w, VP.h, VP.scale, zoomDist
        );
        for (i = 0; i < staticList.length; i++) {
            sortEntries.push({ c: staticList[i], depth: tStat[i].z * FM.zNearSign, inSlice: false });
        }
    }
    if (sliceList.length > 0) {
        var tSlic = FastMath.transformVertices(
            centerVertsSlice.slice(0, sliceList.length), projSlicMat, VP.w, VP.h, VP.scale, zoomDist
        );
        for (i = 0; i < sliceList.length; i++) {
            sortEntries.push({ c: sliceList[i], depth: tSlic[i].z * FM.zNearSign, inSlice: true });
        }
    }

    // Painter's sort: farthest (smallest depth) drawn first
    sortEntries.sort(function(a, b) { return a.depth - b.depth; });

    var flatStat = [];
    var flatSlic = [];
    var faceRecords = [];

    var curLx = -99, curLy = -99, curLz = -99, curFace = -1;
    var showCursor = (appScreen === "PLAY") || (appScreen === "SOLVER" && solverMode === "EDIT");
    if (showCursor && !sliceAnim && !viewAnim) {
        var m = viewIntMat;
        curLx = m[0] * cursorX + m[3] * cursorY + m[6];
        curLy = m[1] * cursorX + m[4] * cursorY + m[7];
        curLz = m[2] * cursorX + m[5] * cursorY + m[8];
        if (m[6] === 1) curFace = 0;
        else if (m[6] === -1) curFace = 1;
        else if (m[7] === 1) curFace = 2;
        else if (m[7] === -1) curFace = 3;
        else if (m[8] === 1) curFace = 4;
        else curFace = 5;
    }

    for (i = 0; i < sortEntries.length; i++) {
        var ent = sortEntries[i];
        c = ent.c;
        var arr = ent.inSlice ? flatSlic : flatStat;

        for (var f = 0; f < 6; f++) {
            var stCol = c.fc[f];
            if (stCol === -1 && !sliceAnim) continue;

            var fd = FACE_DEFS[f];
            var fcx = c.lx + fd.nx * 0.48;
            var fcy = c.ly + fd.ny * 0.48;
            var fcz = c.lz + fd.nz * 0.48;

            var baseIdx = arr.length;
            var B = 0.47;
            arr.push(fcx - fd.ux*B - fd.vx*B, fcy - fd.uy*B - fd.vy*B, fcz - fd.uz*B - fd.vz*B);
            arr.push(fcx + fd.ux*B - fd.vx*B, fcy + fd.uy*B - fd.vy*B, fcz + fd.uz*B - fd.vz*B);
            arr.push(fcx + fd.ux*B + fd.vx*B, fcy + fd.uy*B + fd.vy*B, fcz + fd.uz*B + fd.vz*B);
            arr.push(fcx - fd.ux*B + fd.vx*B, fcy - fd.uy*B + fd.vy*B, fcz - fd.uz*B + fd.vz*B);

            var hasSticker = (stCol !== -1);
            if (hasSticker) {
                var S = 0.39;
                var scx = c.lx + fd.nx * 0.485;
                var scy = c.ly + fd.ny * 0.485;
                var scz = c.lz + fd.nz * 0.485;
                arr.push(scx - fd.ux*S - fd.vx*S, scy - fd.uy*S - fd.vy*S, scz - fd.uz*S - fd.vz*S);
                arr.push(scx + fd.ux*S - fd.vx*S, scy + fd.uy*S - fd.vy*S, scz + fd.uz*S - fd.vz*S);
                arr.push(scx + fd.ux*S + fd.vx*S, scy + fd.uy*S + fd.vy*S, scz + fd.uz*S + fd.vz*S);
                arr.push(scx - fd.ux*S + fd.vx*S, scy - fd.uy*S + fd.vy*S, scz - fd.uz*S + fd.vz*S);
            }

            var isWorldFront = false;
            var wx = 0, wy = 0;
            if (!sliceAnim && !viewAnim && f === curFace) {
                var wz = viewIntMat[6]*c.lx + viewIntMat[7]*c.ly + viewIntMat[8]*c.lz;
                if (wz === 1) {
                    isWorldFront = true;
                    wx = viewIntMat[0]*c.lx + viewIntMat[1]*c.ly + viewIntMat[2]*c.lz;
                    wy = viewIntMat[3]*c.lx + viewIntMat[4]*c.ly + viewIntMat[5]*c.lz;
                }
            }

            faceRecords.push({
                inSlice: ent.inSlice,
                basePt: Math.floor(baseIdx / 3),
                hasSticker: hasSticker,
                col: hasSticker ? STICKER_COLORS[stCol] : C_BODY,
                isCursor: (showCursor && c.lx === curLx && c.ly === curLy && c.lz === curLz && f === curFace),
                isWorldFront: isWorldFront,
                wx: wx, wy: wy
            });
        }
    }

    var projStat = flatStat.length > 0 ? FastMath.transformVertices(flatStat, projNorm, VP.w, VP.h, VP.scale, zoomDist) : null;
    var projSlic = flatSlic.length > 0 ? FastMath.transformVertices(flatSlic, projSlicMat, VP.w, VP.h, VP.scale, zoomDist) : null;

    function pushTri(x0, y0, x1, y1, x2, y2, col) {
        var mn = y0 < y1 ? (y0 < y2 ? y0 : y2) : (y1 < y2 ? y1 : y2);
        var mx = y0 > y1 ? (y0 > y2 ? y0 : y2) : (y1 > y2 ? y1 : y2);
        if (mx < VP.y || mn >= VP.y + VP.h) return;
        drawTris.push({ x0: x0, y0: y0, x1: x1, y1: y1, x2: x2, y2: y2, minY: mn, maxY: mx, col: col });
    }

    function pushLn(x0, y0, x1, y1, col) {
        var mn = y0 < y1 ? y0 : y1;
        var mx = y0 > y1 ? y0 : y1;
        if (mx < VP.y || mn >= VP.y + VP.h) return;
        drawLines.push({ x0: x0, y0: y0, x1: x1, y1: y1, minY: mn, maxY: mx, col: col });
    }

    var curCol = (appScreen === "PLAY") ? C_GREEN : C_RED;

    for (i = 0; i < faceRecords.length; i++) {
        var rec = faceRecords[i];
        var pts = rec.inSlice ? projSlic : projStat;
        var o = rec.basePt * 2;

        var bx0 = pts[o] + vpOffX,     by0 = pts[o + 1] + vpOffY;
        var bx1 = pts[o + 2] + vpOffX, by1 = pts[o + 3] + vpOffY;
        var bx2 = pts[o + 4] + vpOffX, by2 = pts[o + 5] + vpOffY;
        var bx3 = pts[o + 6] + vpOffX, by3 = pts[o + 7] + vpOffY;

        var cross = (bx1 - bx0) * (by2 - by0) - (by1 - by0) * (bx2 - bx0);
        if (cross * FM.frontCrossSign <= 0) continue;

        if (rec.isWorldFront) {
            frontStickerPts.push({
                wx: rec.wx, wy: rec.wy,
                px: Math.floor((bx0 + bx2) / 2),
                py: Math.floor((by0 + by2) / 2)
            });
        }

        pushTri(bx0, by0, bx1, by1, bx2, by2, C_BODY);
        pushTri(bx0, by0, bx2, by2, bx3, by3, C_BODY);

        if (rec.hasSticker) {
            var sx0 = pts[o + 8] + vpOffX,  sy0 = pts[o + 9] + vpOffY;
            var sx1 = pts[o + 10] + vpOffX, sy1 = pts[o + 11] + vpOffY;
            var sx2 = pts[o + 12] + vpOffX, sy2 = pts[o + 13] + vpOffY;
            var sx3 = pts[o + 14] + vpOffX, sy3 = pts[o + 15] + vpOffY;
            pushTri(sx0, sy0, sx1, sy1, sx2, sy2, rec.col);
            pushTri(sx0, sy0, sx2, sy2, sx3, sy3, rec.col);
        }

        if (rec.isCursor) {
            pushLn(bx0, by0, bx1, by1, curCol);
            pushLn(bx1, by1, bx2, by2, curCol);
            pushLn(bx2, by2, bx3, by3, curCol);
            pushLn(bx3, by3, bx0, by0, curCol);
            var cxm = Math.floor((bx0 + bx2) / 2);
            var cym = Math.floor((by0 + by2) / 2);
            var ix0 = Math.floor((bx0 + cxm) / 2), iy0 = Math.floor((by0 + cym) / 2);
            var ix1 = Math.floor((bx1 + cxm) / 2), iy1 = Math.floor((by1 + cym) / 2);
            var ix2 = Math.floor((bx2 + cxm) / 2), iy2 = Math.floor((by2 + cym) / 2);
            var ix3 = Math.floor((bx3 + cxm) / 2), iy3 = Math.floor((by3 + cym) / 2);
            pushLn(ix0, iy0, ix1, iy1, curCol);
            pushLn(ix1, iy1, ix2, iy2, curCol);
            pushLn(ix2, iy2, ix3, iy3, curCol);
            pushLn(ix3, iy3, ix0, iy0, curCol);
        }
    }
}

// ============================================================================
// UI BUTTON LAYOUT & RENDERING
// ============================================================================
var uiButtons = [];

function rebuildButtons() {
    uiButtons = [];
    if (appScreen === "MENU") {
        var bw = Math.min(220, SW - 24);
        var bx = Math.floor((SW - bw) / 2);
        var bh = IS_TINY ? 38 : (IS_LANDSCAPE ? 50 : 62);
        var by1 = IS_TINY ? 34 : (IS_LANDSCAPE ? 66 : 96);
        var by2 = by1 + bh + (IS_TINY ? 8 : (IS_LANDSCAPE ? 12 : 18));

        uiButtons.push({ x: bx, y: by1, w: bw, h: bh, label: "1. PLAY CUBE", sub: "3D Interactive Cube", action: "GO_PLAY" });
        uiButtons.push({ x: bx, y: by2, w: bw, h: bh, label: "2. CUBE SOLVER", sub: "Edit & Step-by-Step AI", action: "GO_SOLVER" });
        return;
    }

    uiButtons.push({ x: 4, y: 2, w: 48, h: 18, label: "< MENU", bg: C_DARK, fg: C_WHITE, action: "BACK_MENU" });

    var lBtns, rBtns, i;
    if (IS_TINY) {
        // 240x135 Cardputer: compact side hints/buttons
        if (appScreen === "PLAY") {
            lBtns = [
                { label: "H-", bg: C_CARD, fg: C_CYAN, action: "H_NEG" },
                { label: "H+", bg: C_CARD, fg: C_CYAN, action: "H_POS" },
                { label: "V-", bg: C_CARD, fg: C_YELLOW, action: "V_NEG" },
                { label: "V+", bg: C_CARD, fg: C_YELLOW, action: "V_POS" }
            ];
            for (i = 0; i < lBtns.length; i++) {
                uiButtons.push({ x: 2, y: 24 + i * 27, w: 42, h: 24, label: lBtns[i].label, bg: lBtns[i].bg, fg: lBtns[i].fg, action: lBtns[i].action });
            }
            rBtns = [
                { label: "SCRM", bg: C_ORANGE, fg: C_WHITE, action: "SCRAM" },
                { label: "RST", bg: C_RED, fg: C_WHITE, action: "RESET" },
                { label: "VIEW", bg: C_DARK, fg: C_WHITE, action: "VIEW" }
            ];
            for (i = 0; i < rBtns.length; i++) {
                uiButtons.push({ x: SW - 44, y: 42 + i * 30, w: 42, h: 26, label: rBtns[i].label, bg: rBtns[i].bg, fg: rBtns[i].fg, action: rBtns[i].action });
            }
        } else if (solverMode === "EDIT") {
            uiButtons.push({ x: 2, y: 26, w: 42, h: 32, label: "SCRM", bg: C_ORANGE, fg: C_WHITE, action: "SOL_SCRAM" });
            uiButtons.push({ x: 2, y: 62, w: 42, h: 32, label: "RST", bg: C_RED, fg: C_WHITE, action: "RESET" });
            uiButtons.push({ x: 2, y: 98, w: 42, h: 32, label: "VIEW", bg: C_DARK, fg: C_WHITE, action: "VIEW" });
            uiButtons.push({ x: SW - 44, y: 44, w: 42, h: 40, label: "CYC", bg: C_CARD_SEL, fg: C_YELLOW, action: "SOL_CYCLE" });
            uiButtons.push({ x: SW - 44, y: 88, w: 42, h: 40, label: "SOLV", bg: C_GREEN, fg: C_WHITE, action: "SOL_RUN" });
        } else {
            uiButtons.push({ x: 2, y: 42, w: 42, h: 40, label: "EDIT", bg: C_ORANGE, fg: C_WHITE, action: "SOL_EDIT" });
            uiButtons.push({ x: 2, y: 88, w: 42, h: 40, label: "VIEW", bg: C_DARK, fg: C_WHITE, action: "VIEW" });
            uiButtons.push({ x: SW - 44, y: 44, w: 42, h: 40, label: "NEXT", bg: C_GREEN, fg: C_WHITE, action: "SOL_NEXT" });
            uiButtons.push({ x: SW - 44, y: 88, w: 42, h: 40, label: "UNDO", bg: C_CARD, fg: C_YELLOW, action: "SOL_UNDO" });
        }
        return;
    }

    if (appScreen === "PLAY") {
        if (IS_LANDSCAPE) {
            lBtns = [
                { label: "H- (1)", bg: C_CARD, fg: C_CYAN, action: "H_NEG" },
                { label: "H+ (3)", bg: C_CARD, fg: C_CYAN, action: "H_POS" },
                { label: "V- (7)", bg: C_CARD, fg: C_YELLOW, action: "V_NEG" },
                { label: "V+ (9)", bg: C_CARD, fg: C_YELLOW, action: "V_POS" },
                { label: "VIEW 5", bg: C_DARK, fg: C_WHITE, action: "VIEW" }
            ];
            for (i = 0; i < lBtns.length; i++) {
                uiButtons.push({ x: 4, y: 32 + i * 40, w: 58, h: 34, label: lBtns[i].label, bg: lBtns[i].bg, fg: lBtns[i].fg, action: lBtns[i].action });
            }
            rBtns = [
                { label: "SCRAM", bg: C_ORANGE, fg: C_WHITE, action: "SCRAM" },
                { label: "RESET", bg: C_RED, fg: C_WHITE, action: "RESET" },
                { label: "ZOOM+", bg: C_CARD, fg: C_WHITE, action: "Z_IN" },
                { label: "ZOOM-", bg: C_CARD, fg: C_WHITE, action: "Z_OUT" }
            ];
            for (i = 0; i < rBtns.length; i++) {
                uiButtons.push({ x: SW - 62, y: 46 + i * 46, w: 58, h: 38, label: rBtns[i].label, bg: rBtns[i].bg, fg: rBtns[i].fg, action: rBtns[i].action });
            }
        } else {
            var pw = 55, ph = 28, gap = 4, sx = 4;
            var r1 = [
                { label: "H-", bg: C_CARD, fg: C_CYAN, action: "H_NEG" },
                { label: "H+", bg: C_CARD, fg: C_CYAN, action: "H_POS" },
                { label: "V-", bg: C_CARD, fg: C_YELLOW, action: "V_NEG" },
                { label: "V+", bg: C_CARD, fg: C_YELLOW, action: "V_POS" }
            ];
            var r2 = [
                { label: "SCRAM", bg: C_ORANGE, fg: C_WHITE, action: "SCRAM" },
                { label: "RESET", bg: C_RED, fg: C_WHITE, action: "RESET" },
                { label: "VIEW", bg: C_DARK, fg: C_WHITE, action: "VIEW" },
                { label: "Z+/-", bg: C_CARD, fg: C_WHITE, action: "Z_TOGGLE" }
            ];
            for (i = 0; i < 4; i++) {
                uiButtons.push({ x: sx + i * (pw + gap), y: SH - 64, w: pw, h: ph, label: r1[i].label, bg: r1[i].bg, fg: r1[i].fg, action: r1[i].action });
                uiButtons.push({ x: sx + i * (pw + gap), y: SH - 32, w: pw, h: ph, label: r2[i].label, bg: r2[i].bg, fg: r2[i].fg, action: r2[i].action });
            }
        }
    } else if (appScreen === "SOLVER") {
        if (solverMode === "EDIT") {
            if (IS_LANDSCAPE) {
                uiButtons.push({ x: 4, y: 46, w: 58, h: 46, label: "SCRAM", bg: C_CARD, fg: C_YELLOW, action: "SOL_SCRAM" });
                uiButtons.push({ x: 4, y: 102, w: 58, h: 46, label: "RESET", bg: C_DARK, fg: C_WHITE, action: "RESET" });
                uiButtons.push({ x: 4, y: 158, w: 58, h: 46, label: "VIEW", bg: C_CARD, fg: C_WHITE, action: "VIEW" });
                uiButtons.push({ x: SW - 62, y: 52, w: 58, h: 66, label: "CYCLE", bg: C_CARD_SEL, fg: C_YELLOW, action: "SOL_CYCLE" });
                uiButtons.push({ x: SW - 62, y: 132, w: 58, h: 66, label: "SOLVE", bg: C_GREEN, fg: C_WHITE, action: "SOL_RUN" });
            } else {
                uiButtons.push({ x: 6,   y: SH - 64, w: 112, h: 28, label: "CYCLE COLOR", bg: C_CARD_SEL, fg: C_YELLOW, action: "SOL_CYCLE" });
                uiButtons.push({ x: 122, y: SH - 64, w: 112, h: 28, label: "SOLVE CUBE", bg: C_GREEN, fg: C_WHITE, action: "SOL_RUN" });
                uiButtons.push({ x: 6,   y: SH - 32, w: 74,  h: 28, label: "SCRAM", bg: C_ORANGE, fg: C_WHITE, action: "SOL_SCRAM" });
                uiButtons.push({ x: 83,  y: SH - 32, w: 74,  h: 28, label: "RESET", bg: C_RED, fg: C_WHITE, action: "RESET" });
                uiButtons.push({ x: 160, y: SH - 32, w: 74,  h: 28, label: "VIEW", bg: C_DARK, fg: C_WHITE, action: "VIEW" });
            }
        } else {
            if (IS_LANDSCAPE) {
                uiButtons.push({ x: 4, y: 46, w: 58, h: 52, label: "EDIT", bg: C_ORANGE, fg: C_WHITE, action: "SOL_EDIT" });
                uiButtons.push({ x: 4, y: 112, w: 58, h: 46, label: "VIEW", bg: C_CARD, fg: C_WHITE, action: "VIEW" });
                uiButtons.push({ x: SW - 62, y: 52, w: 58, h: 66, label: "STEP >", bg: C_GREEN, fg: C_WHITE, action: "SOL_NEXT" });
                uiButtons.push({ x: SW - 62, y: 132, w: 58, h: 66, label: "< UNDO", bg: C_CARD, fg: C_YELLOW, action: "SOL_UNDO" });
            } else {
                uiButtons.push({ x: 6,   y: SH - 64, w: 112, h: 28, label: "< UNDO", bg: C_CARD, fg: C_YELLOW, action: "SOL_UNDO" });
                uiButtons.push({ x: 122, y: SH - 64, w: 112, h: 28, label: "STEP >", bg: C_GREEN, fg: C_WHITE, action: "SOL_NEXT" });
                uiButtons.push({ x: 6,   y: SH - 32, w: 112, h: 28, label: "EDIT MODE", bg: C_ORANGE, fg: C_WHITE, action: "SOL_EDIT" });
                uiButtons.push({ x: 122, y: SH - 32, w: 112, h: 28, label: "VIEW", bg: C_DARK, fg: C_WHITE, action: "VIEW" });
            }
        }
    }
}

function drawSliceContent(sliceY, sliceEnd) {
    var i, b;
    if (appScreen === "MENU") {
        var hdrH = IS_TINY ? 26 : 44;
        if (sliceY < hdrH + 2) {
            System.fillRect(0, 0 - sliceY, SW, hdrH, C_BAR);
            System.drawFastHLine(0, hdrH - sliceY, SW, C_ORANGE);
            System.setTextColor(C_ORANGE, C_BAR);
            System.drawString("RUBIK'S MASTER", Math.floor(SW / 2) - 62, (IS_TINY ? 5 : 12) - sliceY, 2);
        }

        for (i = 0; i < 2; i++) {
            b = uiButtons[i];
            if (b.y + b.h >= sliceY && b.y < sliceEnd) {
                var sel = (menuIndex === i);
                var bg = sel ? C_CARD_SEL : C_CARD;
                var border = sel ? (i === 0 ? C_GREEN : C_ORANGE) : C_DARK;
                System.fillRoundRect(b.x, b.y - sliceY, b.w, b.h, 8, bg);
                System.drawRoundRect(b.x, b.y - sliceY, b.w, b.h, 8, border);
                System.setTextColor(C_WHITE, bg);
                System.drawString(b.label, b.x + 12, b.y + (IS_TINY ? 4 : 8) - sliceY, 2);
                System.setTextColor(C_GRAY, bg);
                System.drawString(b.sub, b.x + 12, b.y + (IS_TINY ? 23 : (IS_LANDSCAPE ? 28 : 34)) - sliceY, 1);
            }
        }

        if (!IS_TINY) {
            var fy = SH - 24;
            if (fy + 16 >= sliceY && fy < sliceEnd) {
                System.setTextColor(C_GRAY, C_BG);
                var hint = HAS_KBD ? "Keys/Touch | Top-Right: Exit" : "Tap Option | Top-Right: Exit";
                System.drawString(hint, Math.floor(SW / 2) - 86, fy - sliceY, 1);
            }
        }
        return;
    }

    for (i = 0; i < drawTris.length; i++) {
        var tr = drawTris[i];
        if (tr.maxY >= sliceY && tr.minY < sliceEnd) {
            System.fillTriangle(
                tr.x0, tr.y0 - sliceY,
                tr.x1, tr.y1 - sliceY,
                tr.x2, tr.y2 - sliceY,
                tr.col
            );
        }
    }

    for (i = 0; i < drawLines.length; i++) {
        var ln = drawLines[i];
        if (ln.maxY >= sliceY && ln.minY < sliceEnd) {
            System.drawLine(ln.x0, ln.y0 - sliceY, ln.x1, ln.y1 - sliceY, ln.col);
        }
    }

    var barH = IS_TINY ? 21 : 25;
    if (sliceY < barH + 1) {
        System.fillRect(0, 0 - sliceY, SW, barH, C_BAR);
        System.drawFastHLine(0, barH - sliceY, SW, C_DARK);

        var titleText = "";
        var titleCol = C_GREEN;
        if (appScreen === "PLAY") {
            titleText = "PLAY" + (tbModeOrbit ? " [ORBIT]" : "");
            titleCol = C_GREEN;
        } else if (solverMode === "EDIT") {
            titleText = "SOLVER: EDIT";
            titleCol = C_ORANGE;
        } else {
            if (stepIndex < solutionSteps.length) {
                titleText = (stepIndex + 1) + "/" + solutionSteps.length + " " + solutionSteps[stepIndex].label;
                titleCol = C_CYAN;
            } else {
                titleText = "SOLVED! (" + solutionSteps.length + ")";
                titleCol = C_GREEN;
            }
        }
        System.setTextColor(titleCol, C_BAR);
        System.drawString(titleText, 58, (IS_TINY ? 3 : 5) - sliceY, 2);
    }

    if (statusTimer > 0) {
        var sy = VP.y + 4;
        if (sy + 18 >= sliceY && sy < sliceEnd) {
            System.fillRect(VP.x + 4, sy - sliceY, VP.w - 8, 16, C_BAR);
            System.drawRect(VP.x + 4, sy - sliceY, VP.w - 8, 16, statusColor);
            System.setTextColor(statusColor, C_BAR);
            System.drawString(statusMsg, VP.x + 8, sy + 4 - sliceY, 1);
        }
    }

    for (i = 0; i < uiButtons.length; i++) {
        b = uiButtons[i];
        if (b.y + b.h >= sliceY && b.y < sliceEnd) {
            System.fillRoundRect(b.x, b.y - sliceY, b.w, b.h, 4, b.bg);
            System.drawRoundRect(b.x, b.y - sliceY, b.w, b.h, 4, C_DARK);
            System.setTextColor(b.fg, b.bg);
            var tx = b.x + Math.max(2, Math.floor((b.w - b.label.length * 6) / 2));
            var ty = b.y + Math.floor((b.h - 8) / 2);
            System.drawString(b.label, tx, ty - sliceY, 1);
        }
    }
}

function renderFrame() {
    rebuildButtons();
    if (appScreen !== "MENU") {
        buildCubeScene();
    }

    if (USE_SPRITE) {
        for (var s = 0; s < SLICES; s++) {
            var sliceY = s * SLICE_H;
            System.bindSprite(true);
            System.fillScreen(C_BG);
            drawSliceContent(sliceY, sliceY + SLICE_H);
            System.bindSprite(false);
            System.pushSprite(0, sliceY);
        }
    } else {
        System.fillScreen(C_BG);
        drawSliceContent(0, SH);
    }
}

// ============================================================================
// ACTIONS & INPUT HANDLERS (Touch + Keyboard + Trackball)
// ============================================================================
function performAction(act) {
    if (act === "GO_PLAY") {
        appScreen = "PLAY";
        resetCube();
        if (HAS_KBD) Keyboard.clear();
        if (HAS_TB) Trackball.reset();
        playBeep("chime");
    } else if (act === "GO_SOLVER") {
        appScreen = "SOLVER";
        solverMode = "EDIT";
        resetCube();
        if (HAS_KBD) Keyboard.clear();
        if (HAS_TB) Trackball.reset();
        playBeep("chime");
    } else if (act === "BACK_MENU") {
        appScreen = "MENU";
        sliceAnim = null;
        viewAnim = null;
        moveQueue = [];
        statusTimer = 0;
        if (HAS_KBD) Keyboard.clear();
        if (HAS_TB) Trackball.reset();
        playBeep("click");
    } else if (act === "H_NEG") {
        startWorldSlice("horz", -1, null, 1);
    } else if (act === "H_POS") {
        startWorldSlice("horz", 1, null, 1);
    } else if (act === "V_NEG") {
        startWorldSlice("vert", -1, null, 1);
    } else if (act === "V_POS") {
        startWorldSlice("vert", 1, null, 1);
    } else if (act === "SCRAM") {
        scramblePlay();
    } else if (act === "RESET") {
        resetCube();
        playBeep("click");
    } else if (act === "VIEW") {
        viewMode++;
        playBeep("click");
    } else if (act === "Z_IN") {
        zoomDist = Math.max(4.6, zoomDist - 0.6);
    } else if (act === "Z_OUT") {
        zoomDist = Math.min(9.0, zoomDist + 0.6);
    } else if (act === "Z_TOGGLE") {
        zoomDist = (zoomDist < 5.8) ? 7.2 : (zoomDist > 6.7 ? 6.4 : 5.2);
    } else if (act === "SOL_CYCLE") {
        cycleEditSticker();
    } else if (act === "SOL_RUN") {
        triggerSolve();
    } else if (act === "SOL_SCRAM") {
        scrambleInstant();
    } else if (act === "SOL_NEXT") {
        playNextStep();
    } else if (act === "SOL_UNDO") {
        undoPrevStep();
    } else if (act === "SOL_EDIT") {
        if (!sliceAnim && !viewAnim) {
            solverMode = "EDIT";
            playBeep("click");
        }
    }
}

function moveCursor(dx, dy) {
    cursorX = Math.max(-1, Math.min(1, cursorX + dx));
    cursorY = Math.max(-1, Math.min(1, cursorY + dy));
}

function handleTap(tx, ty) {
    var i, b;
    for (i = 0; i < uiButtons.length; i++) {
        b = uiButtons[i];
        if (tx >= b.x && tx <= b.x + b.w && ty >= b.y && ty <= b.y + b.h) {
            if (appScreen === "MENU") menuIndex = i;
            performAction(b.action);
            return;
        }
    }

    if (appScreen !== "MENU" && tx >= VP.x && tx <= VP.x + VP.w && ty >= VP.y && ty <= VP.y + VP.h) {
        var bestIdx = -1;
        var bestDist = 30 * 30;
        for (i = 0; i < frontStickerPts.length; i++) {
            var p = frontStickerPts[i];
            var dx = tx - p.px, dy = ty - p.py;
            var d2 = dx * dx + dy * dy;
            if (d2 < bestDist) {
                bestDist = d2;
                bestIdx = i;
            }
        }
        if (bestIdx !== -1) {
            var picked = frontStickerPts[bestIdx];
            if (appScreen === "SOLVER" && solverMode === "EDIT" && cursorX === picked.wx && cursorY === picked.wy) {
                cycleEditSticker();
            } else {
                cursorX = picked.wx;
                cursorY = picked.wy;
                playBeep("click");
            }
        }
    }
}

var touchDown = false;
var touchStartX = 0, touchStartY = 0;
var touchLastX = 0, touchLastY = 0;
var touchDragged = false;

function processTouch() {
    var t = System.getTouch();
    if (t && t.touched) {
        if (!touchDown) {
            touchDown = true;
            touchDragged = false;
            touchStartX = t.x; touchStartY = t.y;
            touchLastX = t.x; touchLastY = t.y;
        } else {
            touchLastX = t.x; touchLastY = t.y;
            if (appScreen !== "MENU" && !touchDragged) {
                var dx = t.x - touchStartX;
                var dy = t.y - touchStartY;
                if (Math.abs(dx) > 18 || Math.abs(dy) > 18) {
                    touchDragged = true;
                    if (Math.abs(dx) >= Math.abs(dy)) {
                        startViewRot("y", dx > 0 ? 1 : -1);
                    } else {
                        startViewRot("x", dy > 0 ? 1 : -1);
                    }
                }
            }
        }
    } else if (touchDown) {
        if (!touchDragged) {
            handleTap(touchLastX, touchLastY);
        }
        touchDown = false;
    }
}

var tbAccX = 0, tbAccY = 0;
function processTrackball() {
    if (!HAS_TB) return;
    var d = Trackball.getDelta();
    if (d) {
        tbAccX += d.dx;
        tbAccY += d.dy;
        var thresh = 3;
        if (Math.abs(tbAccX) >= thresh || Math.abs(tbAccY) >= thresh) {
            var sx = (tbAccX >= thresh) ? 1 : ((tbAccX <= -thresh) ? -1 : 0);
            var sy = (tbAccY >= thresh) ? 1 : ((tbAccY <= -thresh) ? -1 : 0);
            tbAccX = 0; tbAccY = 0;

            if (appScreen === "MENU") {
                if (sy !== 0) menuIndex = (menuIndex + 1) % 2;
            } else if (appScreen === "PLAY" && tbModeOrbit) {
                if (sx !== 0) startViewRot("y", sx);
                else if (sy !== 0) startViewRot("x", sy);
            } else if (appScreen === "SOLVER" && solverMode === "SOLVE") {
                if (sx > 0) playNextStep();
                else if (sx < 0) undoPrevStep();
                else if (sy !== 0) startViewRot("x", sy);
            } else {
                moveCursor(sx, -sy);
            }
        }
    }
    if (Trackball.isClicked()) {
        if (appScreen === "MENU") {
            performAction(menuIndex === 0 ? "GO_PLAY" : "GO_SOLVER");
        } else if (appScreen === "PLAY") {
            tbModeOrbit = !tbModeOrbit;
            playBeep("click");
        } else if (appScreen === "SOLVER") {
            if (solverMode === "EDIT") cycleEditSticker();
            else playNextStep();
        }
    }
}

function processKeyboard(runningRef) {
    if (!HAS_KBD) return;
    while (true) {
        var ev = Keyboard.getEvent();
        if (!ev) break;
        var nm = ev.name || "";
        var ch = ev.char || "";

        if (nm === "ESC" || ch === "\x1b") {
            if (appScreen === "MENU") { runningRef.active = false; return; }
            performAction("BACK_MENU");
            continue;
        }
        if (nm === "BACKSPACE" || ch === "\b") {
            if (appScreen !== "MENU") performAction("BACK_MENU");
            continue;
        }

        if (appScreen === "MENU") {
            if (nm === "UP" || nm === "DOWN" || ch === "w" || ch === "s") {
                menuIndex = (menuIndex + 1) % 2;
                playBeep("click");
            } else if (nm === "ENTER" || ch === "\n" || nm === "SPACE" || ch === " ") {
                performAction(menuIndex === 0 ? "GO_PLAY" : "GO_SOLVER");
            } else if (ch === "1") {
                performAction("GO_PLAY");
            } else if (ch === "2") {
                performAction("GO_SOLVER");
            }
            continue;
        }

        if (appScreen === "PLAY") {
            if (nm === "LEFT") moveCursor(-1, 0);
            else if (nm === "RIGHT") moveCursor(1, 0);
            else if (nm === "UP") moveCursor(0, 1);
            else if (nm === "DOWN") moveCursor(0, -1);
            else if (ch === "4" || ch === "a") startViewRot("y", 1);
            else if (ch === "6" || ch === "d") startViewRot("y", -1);
            else if (ch === "2" || ch === "w") startViewRot("x", 1);
            else if (ch === "8" || ch === "s") startViewRot("x", -1);
            else if (ch === "1" || ch === "q") performAction("H_NEG");
            else if (ch === "3" || ch === "e") performAction("H_POS");
            else if (ch === "7" || ch === "z") performAction("V_NEG");
            else if (ch === "9" || ch === "c") performAction("V_POS");
            else if (ch === "5" || ch === "v") performAction("VIEW");
            else if (ch === "0" || ch === "x") performAction("SCRAM");
            else if (nm === "ENTER" || ch === "\n" || ch === "r") performAction("RESET");
            else if (ch === "*" || ch === "-") performAction("Z_OUT");
            else if (ch === "#" || ch === "=") performAction("Z_IN");
        } else if (appScreen === "SOLVER") {
            if (ch === "4" || ch === "a") startViewRot("y", 1);
            else if (ch === "6" || ch === "d") startViewRot("y", -1);
            else if (ch === "2" || ch === "w") startViewRot("x", 1);
            else if (ch === "8" || ch === "s") startViewRot("x", -1);
            else if (ch === "v") performAction("VIEW");
            else if (solverMode === "EDIT") {
                if (nm === "LEFT") moveCursor(-1, 0);
                else if (nm === "RIGHT") moveCursor(1, 0);
                else if (nm === "UP") moveCursor(0, 1);
                else if (nm === "DOWN") moveCursor(0, -1);
                else if (nm === "ENTER" || ch === "\n" || nm === "SPACE" || ch === " ") cycleEditSticker();
                else if (ch === "0") performAction("SOL_SCRAM");
                else if (ch === "5") performAction("SOL_RUN");
                else if (ch === "r") performAction("RESET");
            } else {
                if (nm === "RIGHT" || nm === "ENTER" || ch === "\n") playNextStep();
                else if (nm === "LEFT") undoPrevStep();
                else if (ch === "5") performAction("SOL_EDIT");
            }
        }
    }
}

// ============================================================================
// MAIN LOOP
// ============================================================================
initCubies();
var appState = { active: true };

while (appState.active) {
    processTouch();
    processTrackball();
    processKeyboard(appState);
    if (!appState.active) break;

    if (statusTimer > 0) statusTimer--;

    if (viewAnim) {
        var vStep = 0.28 * viewAnim.dir;
        viewAnim.curAngle += vStep;
        if (Math.abs(viewAnim.curAngle) >= Math.abs(viewAnim.targetAngle)) {
            finishViewAnim();
        }
    }

    if (sliceAnim) {
        var sStep = 0.28 * sliceAnim.dir * sliceAnim.speedMult;
        sliceAnim.curAngle += sStep;
        if (Math.abs(sliceAnim.curAngle) >= Math.abs(sliceAnim.targetAngle)) {
            finishSliceAnim();
        }
    }

    if (!sliceAnim && !viewAnim && moveQueue.length > 0) {
        var mv = moveQueue.shift();
        startWorldSlice(mv.type, mv.dir, mv.slice, mv.speed);
    }

    renderFrame();
    System.delay(16);
}

if (USE_SPRITE) {
    System.deleteSprite();
}