// ============================================================================
// KryonStopwatch — Responsive Digital Stopwatch for KryonOS (Duktape ES5.1)
// ============================================================================

var G = (typeof System !== "undefined" && typeof System.fillScreen === "function")
  ? System
  : (typeof Graphics !== "undefined" ? Graphics : System);

var SCREEN_W = 240;
var SCREEN_H = 320;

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

// State
var isRunning = true;
var stopwatchActive = false;

var startTime = 0;
var accumulatedTime = 0;
var currentElapsed = 0;

var lapStartTime = 0;
var lapAccumulated = 0;
var currentLapElapsed = 0;

var laps = [];
var lapScrollOffset = 0;

var wasTouched = false;
var _tbClickDown = false;
var hasTimerSprite = false;

// 16-Bit RGB565 Palette
var C_BG       = 0x0000;
var C_PANEL    = 0x18C3;
var C_BORDER   = 0x39E7;
var C_ACCENT   = 0x03D9;
var C_WHITE    = 0xFFFF;
var C_MUTED    = 0x8410;
var C_YELLOW   = 0xFFE0;
var C_GREEN    = 0x07E0;
var C_RED      = 0xF800;
var C_ORANGE   = 0xFDA0;
var C_CYAN     = 0x07FF;

// Responsive Layout Rects
var L = {
    mode: "PORTRAIT",
    hdrH: 30,
    exitBtn: { x: 204, y: 3, w: 30, h: 24 },
    timerCard: { x: 10, y: 36, w: 220, h: 74 },
    timerInner: { x: 14, y: 40, w: 212, h: 66 },
    btn1: { x: 10, y: 116, w: 106, h: 38 },
    btn2: { x: 124, y: 116, w: 106, h: 38 },
    table: { x: 10, y: 162, w: 220, h: 110 },
    rowH: 26,
    maxVisLaps: 3,
    saveBtn: { x: 10, y: 278, w: 70, h: 32 },
    upBtn: { x: 88, y: 278, w: 68, h: 32 },
    dnBtn: { x: 162, y: 278, w: 68, h: 32 }
};

function nowMs() {
    if (typeof System !== "undefined" && typeof System.millis === "function") {
        return System.millis();
    }
    return Date.now();
}

function buildLayout() {
    if (SCREEN_H < 170) {
        // Compact (e.g. Cardputer 240x135)
        L.mode = "COMPACT";
        L.hdrH = 20;
        L.exitBtn = { x: SCREEN_W - 24, y: 2, w: 20, h: 16 };
        var lw = Math.floor((SCREEN_W - 12) * 0.48);
        var rx = lw + 8;
        var rw = SCREEN_W - rx - 4;

        L.timerCard  = { x: 4, y: 24, w: lw, h: 52 };
        L.timerInner = { x: 7, y: 27, w: lw - 6, h: 46 };
        var bw = Math.floor((lw - 4) / 2);
        L.btn1 = { x: 4, y: 80, w: bw, h: 24 };
        L.btn2 = { x: 4 + bw + 4, y: 80, w: bw, h: 24 };

        var fw = Math.floor((lw - 6) / 3);
        L.saveBtn = { x: 4, y: 108, w: fw, h: 22 };
        L.upBtn   = { x: 4 + fw + 3, y: 108, w: fw, h: 22 };
        L.dnBtn   = { x: 4 + (fw + 3) * 2, y: 108, w: fw, h: 22 };

        L.table = { x: rx, y: 24, w: rw, h: SCREEN_H - 28 };
        L.rowH = 22;
        L.maxVisLaps = Math.max(1, Math.floor((L.table.h - 20) / L.rowH));
    } else if (SCREEN_W > SCREEN_H) {
        // Landscape 2-Column Split (e.g. 320x240 T-Deck Plus / CYD)
        L.mode = "LANDSCAPE";
        L.hdrH = 26;
        L.exitBtn = { x: SCREEN_W - 30, y: 3, w: 24, h: 20 };

        var leftW = Math.floor((SCREEN_W - 18) * 0.47);
        var rightX = leftW + 12;
        var rightW = SCREEN_W - rightX - 6;

        L.timerCard  = { x: 6, y: 30, w: leftW, h: 92 };
        L.timerInner = { x: 10, y: 34, w: leftW - 8, h: 84 };
        L.btn1 = { x: 6, y: 128, w: leftW, h: 48 };
        L.btn2 = { x: 6, y: 182, w: leftW, h: 50 };

        var footH = 28;
        var footY = SCREEN_H - footH - 6;
        var fBtnW = Math.floor((rightW - 8) / 3);
        L.saveBtn = { x: rightX, y: footY, w: fBtnW, h: footH };
        L.upBtn   = { x: rightX + fBtnW + 4, y: footY, w: fBtnW, h: footH };
        L.dnBtn   = { x: rightX + (fBtnW + 4) * 2, y: footY, w: fBtnW, h: footH };

        L.table = { x: rightX, y: 30, w: rightW, h: footY - 36 };
        L.rowH = 26;
        L.maxVisLaps = Math.max(1, Math.floor((L.table.h - 24) / L.rowH));
    } else {
        // Portrait (e.g. 240x320)
        L.mode = "PORTRAIT";
        L.hdrH = 30;
        L.exitBtn = { x: SCREEN_W - 34, y: 4, w: 28, h: 22 };

        var fullW = SCREEN_W - 20;
        L.timerCard  = { x: 10, y: 36, w: fullW, h: 74 };
        L.timerInner = { x: 14, y: 40, w: fullW - 8, h: 66 };

        var cBtnW = Math.floor((fullW - 8) / 2);
        L.btn1 = { x: 10, y: 116, w: cBtnW, h: 38 };
        L.btn2 = { x: 18 + cBtnW, y: 116, w: cBtnW, h: 38 };

        var pFootH = 32;
        var pFootY = SCREEN_H - pFootH - 6;
        var pBtnW = Math.floor((fullW - 12) / 3);
        L.saveBtn = { x: 10, y: pFootY, w: pBtnW, h: pFootH };
        L.upBtn   = { x: 10 + pBtnW + 6, y: pFootY, w: pBtnW, h: pFootH };
        L.dnBtn   = { x: 10 + (pBtnW + 6) * 2, y: pFootY, w: pBtnW, h: pFootH };

        L.table = { x: 10, y: 162, w: fullW, h: pFootY - 168 };
        L.rowH = 26;
        L.maxVisLaps = Math.max(1, Math.floor((L.table.h - 24) / L.rowH));
    }
}

function initTimerSprite() {
    if (typeof G.createSprite === "function" && typeof G.bindSprite === "function" && typeof G.pushSprite === "function") {
        try {
            if (G.createSprite(L.timerInner.w, L.timerInner.h)) {
                hasTimerSprite = true;
                return;
            }
        } catch (e) {}
    }
    hasTimerSprite = false;
}

function releaseTimerSprite() {
    if (hasTimerSprite) {
        try { G.bindSprite(false); } catch (e) {}
        if (typeof G.deleteSprite === "function") {
            try { G.deleteSprite(); } catch (e) {}
        }
        hasTimerSprite = false;
    }
}

// ------------------------------------------------------------------------
// Time Formatting Utilities
// ------------------------------------------------------------------------
function pad2(n) {
    return (n < 10 ? "0" : "") + n;
}

function formatStopwatchTime(ms) {
    var totalSec = Math.floor(ms / 1000);
    var centis = Math.floor((ms % 1000) / 10);
    var secs = totalSec % 60;
    var mins = Math.floor(totalSec / 60) % 60;
    var hours = Math.floor(totalSec / 3600);

    if (hours > 0) {
        return pad2(hours) + ":" + pad2(mins) + ":" + pad2(secs) + "." + pad2(centis);
    }
    return pad2(mins) + ":" + pad2(secs) + "." + pad2(centis);
}

// ------------------------------------------------------------------------
// Stopwatch Logic Operations
// ------------------------------------------------------------------------
function startStopwatch() {
    var now = nowMs();
    startTime = now;
    lapStartTime = now;
    stopwatchActive = true;
}

function pauseStopwatch() {
    var now = nowMs();
    accumulatedTime += (now - startTime);
    lapAccumulated += (now - lapStartTime);
    stopwatchActive = false;
}

function toggleStartStop() {
    if (stopwatchActive) {
        pauseStopwatch();
    } else {
        startStopwatch();
    }
    renderFullUI();
}

function recordLap() {
    if (!stopwatchActive && accumulatedTime === 0) return;

    var now = nowMs();
    if (stopwatchActive) {
        currentElapsed = accumulatedTime + (now - startTime);
        currentLapElapsed = lapAccumulated + (now - lapStartTime);
    }

    var lapNum = laps.length + 1;
    laps.unshift({
        id: lapNum,
        splitTime: currentElapsed,
        lapTime: currentLapElapsed
    });

    lapStartTime = now;
    lapAccumulated = 0;
    currentLapElapsed = 0;
    lapScrollOffset = 0;

    renderFullUI();
}

function resetStopwatch() {
    stopwatchActive = false;
    startTime = 0;
    accumulatedTime = 0;
    currentElapsed = 0;
    lapStartTime = 0;
    lapAccumulated = 0;
    currentLapElapsed = 0;
    laps = [];
    lapScrollOffset = 0;
    renderFullUI();
}

function exportLapsToDisk() {
    if (laps.length === 0) {
        if (typeof System !== "undefined" && typeof System.notify === "function") {
            System.notify("Notice", "No laps to export!", "warning", 2000);
        }
        return;
    }

    var report = "=== KryonStopwatch Lap Session ===\n";
    report += "Total Laps: " + laps.length + "\n";
    report += "Total Time: " + formatStopwatchTime(currentElapsed) + "\n\n";
    report += "Lap #   | Lap Time    | Split Time\n";
    report += "-----------------------------------\n";

    for (var i = 0; i < laps.length; i++) {
        var l = laps[i];
        report += "Lap " + pad2(l.id) + " | " + formatStopwatchTime(l.lapTime) + " | " + formatStopwatchTime(l.splitTime) + "\n";
    }

    try {
        if (typeof FS !== "undefined" && typeof FS.writeTextFile === "function") {
            var ok = FS.writeTextFile("laps.txt", report);
            if (ok !== false) {
                if (typeof System !== "undefined" && typeof System.notify === "function") {
                    System.notify("Exported", "Saved to laps.txt", "success", 2000);
                }
            } else if (typeof System !== "undefined" && typeof System.notify === "function") {
                System.notify("Error", "Could not write laps.txt", "error", 2000);
            }
        }
    } catch (e) {}
}

// ------------------------------------------------------------------------
// UI Drawing Routines
// ------------------------------------------------------------------------
function drawTopBar() {
    G.fillRect(0, 0, SCREEN_W, L.hdrH, C_PANEL);
    G.drawLine(0, L.hdrH, SCREEN_W, L.hdrH, C_BORDER);

    var f = (L.mode === "COMPACT") ? 1 : 2;
    var ty = (L.hdrH - (f === 2 ? 14 : 8)) >> 1;

    G.setTextColor(C_WHITE, C_PANEL);
    G.drawString("Stopwatch", 10, ty, f);

    G.setTextColor(C_CYAN, C_PANEL);
    var countTag = "[Laps:" + pad2(laps.length) + "]";
    G.drawString(countTag, (L.mode === "COMPACT") ? 74 : 98, ty, f);

    G.fillRoundRect(L.exitBtn.x, L.exitBtn.y, L.exitBtn.w, L.exitBtn.h, 4, C_RED);
    G.setTextColor(C_WHITE, C_RED);
    G.drawString("X", L.exitBtn.x + ((L.exitBtn.w - (f === 2 ? 8 : 6)) >> 1), L.exitBtn.y + ((L.exitBtn.h - (f === 2 ? 14 : 8)) >> 1), f);
}

function drawTimerContents(ox, oy, w, h) {
    G.fillRect(ox, oy, w, h, C_PANEL);

    var mainTimeStr = formatStopwatchTime(currentElapsed);
    var font = (mainTimeStr.length * 14 <= w - 8 && h >= 54) ? 4 : ((mainTimeStr.length * 8 <= w - 6) ? 2 : 1);
    var charW = (font === 4) ? 14 : ((font === 2) ? 8 : 6);
    var charH = (font === 4) ? 22 : ((font === 2) ? 14 : 8);

    var tx = ox + Math.max(4, (w - mainTimeStr.length * charW) >> 1);
    var ty = oy + Math.max(4, ((h - 18) - charH) >> 1);

    G.setTextColor(stopwatchActive ? C_GREEN : C_WHITE, C_PANEL);
    G.drawString(mainTimeStr, tx, ty, font);

    var lapStr = (w >= 140 ? "Lap: " : "L:") + formatStopwatchTime(currentLapElapsed);
    G.setTextColor(C_YELLOW, C_PANEL);
    G.drawString(lapStr, ox + Math.max(4, (w - lapStr.length * 6) >> 1), oy + h - 14, 1);
}

function updateTimerDisplayOnly() {
    var ti = L.timerInner;
    if (hasTimerSprite) {
        G.bindSprite(true);
        drawTimerContents(0, 0, ti.w, ti.h);
        G.bindSprite(false);
        G.pushSprite(ti.x, ti.y);
    } else {
        drawTimerContents(ti.x, ti.y, ti.w, ti.h);
    }
}

function drawTimerCardContainer() {
    var tc = L.timerCard;
    G.fillRoundRect(tc.x, tc.y, tc.w, tc.h, 6, C_PANEL);
    G.drawRoundRect(tc.x, tc.y, tc.w, tc.h, 6, stopwatchActive ? C_GREEN : C_BORDER);
    updateTimerDisplayOnly();
}

function drawLabeledButton(r, bg, bdr, fg, label, font) {
    G.fillRoundRect(r.x, r.y, r.w, r.h, 5, bg);
    if (bdr >= 0) G.drawRoundRect(r.x, r.y, r.w, r.h, 5, bdr);
    var f = font || ((r.h < 26 || r.w < 46) ? 1 : 2);
    var charW = (f === 2) ? 8 : 6;
    var charH = (f === 2) ? 14 : 8;
    G.setTextColor(fg, bg);
    G.drawString(label, r.x + Math.max(2, (r.w - label.length * charW) >> 1), r.y + Math.max(2, (r.h - charH) >> 1), f);
}

function drawControls() {
    if (stopwatchActive) {
        drawLabeledButton(L.btn1, C_RED, -1, C_WHITE, "PAUSE");
        drawLabeledButton(L.btn2, C_ORANGE, -1, C_BG, "+ LAP");
    } else {
        drawLabeledButton(L.btn1, C_GREEN, -1, C_BG, "START");
        var canReset = (accumulatedTime > 0 || laps.length > 0);
        drawLabeledButton(L.btn2, canReset ? C_PANEL : C_BG, canReset ? C_BORDER : C_MUTED, canReset ? C_WHITE : C_MUTED, "RESET");
    }
}

function drawLapsTable() {
    var tb = L.table;
    G.fillRect(tb.x, tb.y, tb.w, tb.h, C_BG);

    // Table Header
    G.fillRect(tb.x, tb.y, tb.w, 20, C_PANEL);
    G.drawRoundRect(tb.x, tb.y, tb.w, 20, 3, C_BORDER);

    G.setTextColor(C_CYAN, C_PANEL);
    var cSplitX = tb.x + Math.floor(tb.w * 0.24);
    var cLapX   = tb.x + Math.floor(tb.w * 0.62);
    G.drawString("LAP", tb.x + 5, tb.y + 6, 1);
    G.drawString(tb.w >= 160 ? "SPLIT TIME" : "SPLIT", cSplitX, tb.y + 6, 1);
    G.drawString(tb.w >= 160 ? "LAP TIME" : "TIME", cLapX, tb.y + 6, 1);

    if (laps.length === 0) {
        G.setTextColor(C_MUTED, C_BG);
        var noMsg = (tb.w >= 170) ? "No laps recorded yet." : "No laps yet";
        G.drawString(noMsg, tb.x + Math.max(4, (tb.w - noMsg.length * 6) >> 1), tb.y + (tb.h >> 1), 1);
        return;
    }

    var minLap = 999999999;
    var maxLap = -1;
    var minIdx = -1;
    var maxIdx = -1;

    if (laps.length >= 2) {
        for (var k = 0; k < laps.length; k++) {
            if (laps[k].lapTime < minLap) { minLap = laps[k].lapTime; minIdx = k; }
            if (laps[k].lapTime > maxLap) { maxLap = laps[k].lapTime; maxIdx = k; }
        }
    }

    var rowY = tb.y + 23;
    var rowFont = (tb.w >= 190 && L.rowH >= 24) ? 2 : 1;
    var textOffY = (L.rowH - (rowFont === 2 ? 14 : 8)) >> 1;

    for (var i = 0; i < L.maxVisLaps; i++) {
        var idx = lapScrollOffset + i;
        if (idx >= laps.length) break;

        var l = laps[idx];
        var curY = rowY + (i * L.rowH);

        G.fillRoundRect(tb.x, curY, tb.w, L.rowH - 2, 3, C_PANEL);
        G.drawRoundRect(tb.x, curY, tb.w, L.rowH - 2, 3, C_BORDER);

        var timeColor = C_WHITE;
        if (idx === minIdx) timeColor = C_GREEN;
        else if (idx === maxIdx) timeColor = C_RED;

        G.setTextColor(C_YELLOW, C_PANEL);
        G.drawString("#" + pad2(l.id), tb.x + 4, curY + textOffY, rowFont);

        G.setTextColor(C_WHITE, C_PANEL);
        G.drawString(formatStopwatchTime(l.splitTime), cSplitX - 4, curY + textOffY, rowFont);

        G.setTextColor(timeColor, C_PANEL);
        G.drawString(formatStopwatchTime(l.lapTime), cLapX - 4, curY + textOffY, rowFont);
    }
}

function drawFooterBar() {
    drawLabeledButton(L.saveBtn, (laps.length > 0) ? C_ACCENT : C_PANEL, -1, C_WHITE, "Save");

    var hasUp = (lapScrollOffset > 0);
    drawLabeledButton(L.upBtn, hasUp ? C_ACCENT : C_PANEL, -1, hasUp ? C_WHITE : C_MUTED, L.upBtn.w >= 56 ? "< UP" : "UP");

    var hasDn = (lapScrollOffset + L.maxVisLaps < laps.length);
    drawLabeledButton(L.dnBtn, hasDn ? C_ACCENT : C_PANEL, -1, hasDn ? C_WHITE : C_MUTED, L.dnBtn.w >= 56 ? "DN >" : "DN");
}

function renderFullUI() {
    drawTopBar();
    drawTimerCardContainer();
    drawControls();
    drawLapsTable();
    drawFooterBar();
}

// ------------------------------------------------------------------------
// Touch, Trackball & Keyboard Input Handlers
// ------------------------------------------------------------------------
function hitRect(x, y, r, pad) {
    var p = pad || 0;
    return (x >= r.x - p && x <= r.x + r.w + p && y >= r.y - p && y <= r.y + r.h + p);
}

function handleTouch(x, y) {
    if (hitRect(x, y, L.exitBtn, 4)) {
        isRunning = false;
        return;
    }
    if (hitRect(x, y, L.btn1, 0)) {
        toggleStartStop();
        return;
    }
    if (hitRect(x, y, L.btn2, 0)) {
        if (stopwatchActive) recordLap();
        else resetStopwatch();
        return;
    }
    if (hitRect(x, y, L.saveBtn, 2)) {
        exportLapsToDisk();
        return;
    }
    if (hitRect(x, y, L.upBtn, 2) && lapScrollOffset > 0) {
        lapScrollOffset = Math.max(0, lapScrollOffset - 1);
        drawLapsTable();
        drawFooterBar();
        return;
    }
    if (hitRect(x, y, L.dnBtn, 2) && lapScrollOffset + L.maxVisLaps < laps.length) {
        lapScrollOffset++;
        drawLapsTable();
        drawFooterBar();
        return;
    }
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

function handlePhysicalInputs() {
    // 1. Trackball
    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d) {
            if (d.dy < 0 && lapScrollOffset > 0) {
                lapScrollOffset--;
                drawLapsTable();
                drawFooterBar();
            } else if (d.dy > 0 && lapScrollOffset + L.maxVisLaps < laps.length) {
                lapScrollOffset++;
                drawLapsTable();
                drawFooterBar();
            } else if (d.dx > 0 && stopwatchActive) {
                recordLap();
            }
        }
        var tbClick = (typeof Trackball.isClicked === "function") ? !!Trackball.isClicked() : false;
        if (tbClick && !_tbClickDown) {
            toggleStartStop();
        }
        _tbClickDown = tbClick;
    }

    // 2. Keyboard
    var key = readKeyString();
    if (!key) return;
    var low = key.toLowerCase();

    if (low === "q" || low === "escape" || low === "esc" || key === "\x1b") {
        isRunning = false;
    } else if (key === "5" || low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " ") {
        toggleStartStop();
    } else if (low === "l" || key === "2" || low === "w") {
        if (stopwatchActive) recordLap();
    } else if (low === "r" || key === "#") {
        resetStopwatch();
    } else if (low === "s") {
        exportLapsToDisk();
    } else if (low === "up" || low === "arrowup" || low === "key_up") {
        if (lapScrollOffset > 0) {
            lapScrollOffset--;
            drawLapsTable();
            drawFooterBar();
        }
    } else if (low === "down" || low === "arrowdown" || low === "key_down") {
        if (lapScrollOffset + L.maxVisLaps < laps.length) {
            lapScrollOffset++;
            drawLapsTable();
            drawFooterBar();
        }
    }
}

// ------------------------------------------------------------------------
// Main Execution Loop
// ------------------------------------------------------------------------
function main() {
    buildLayout();
    initTimerSprite();

    G.fillScreen(C_BG);
    renderFullUI();

    var lastRenderMs = 0;
    var frameStart, now, elapsed, waitMs;

    while (isRunning) {
        frameStart = nowMs();

        if (stopwatchActive) {
            now = frameStart;
            currentElapsed = accumulatedTime + (now - startTime);
            currentLapElapsed = lapAccumulated + (now - lapStartTime);

            if (now - lastRenderMs >= 40) {
                updateTimerDisplayOnly();
                lastRenderMs = now;
            }
        }

        var t = (typeof System !== "undefined" && typeof System.getTouch === "function") ? System.getTouch() : null;
        if (t && (t.touched || t.pressed)) {
            if (!wasTouched) {
                wasTouched = true;
                handleTouch(t.x, t.y);
            }
        } else {
            wasTouched = false;
        }

        if (!isRunning) break;
        handlePhysicalInputs();
        if (!isRunning) break;

        elapsed = nowMs() - frameStart;
        waitMs = (elapsed >= 0 && elapsed < 20) ? (20 - elapsed) : 2;
        System.delay(waitMs);
    }

    releaseTimerSprite();
    G.fillScreen(C_BG);
    if (typeof System !== "undefined" && typeof System.exit === "function") {
        System.exit();
    }
}

main();
