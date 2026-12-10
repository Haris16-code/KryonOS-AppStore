/**
 * KryonOS Modern Dual-Date (From & To) Calculator
 * Responsive (240x320, 320x240, 240x135) | Sliced Double-Buffer | Touch + Keys + Trackball
 */

var G = (typeof System !== "undefined" && typeof System.fillScreen === "function")
  ? System
  : (typeof Graphics !== "undefined" ? Graphics : System);

// ============================================================
// 1. Screen Detection & Theme Palette (RGB565)
// ============================================================
var SCREEN_W = 240;
var SCREEN_H = 320;
var SLICE_H = 30;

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

var COLOR_BG          = 0x0821; // Deep Obsidian Black
var COLOR_HEADER      = 0x10A2; // Elevated Dark Navy
var COLOR_CARD        = 0x18C3; // Card Surface
var COLOR_CARD_HI     = 0x2125; // Elevated Pill
var COLOR_BORDER      = 0x39E8; // Slate Border
var COLOR_ACCENT_BLUE = 0x229F; // Royal Blue
var COLOR_ACCENT_CYAN = 0x3DFE; // Cyan
var COLOR_ACCENT_GOLD = 0xFDA0; // Gold / Amber
var COLOR_TEXT_MUTED  = 0xC618; // Silver Muted Text
var COLOR_WHITE       = 0xFFFF;
var COLOR_GREEN       = 0x07E0;
var COLOR_GREEN_BTN   = 0x03E0;
var COLOR_RED_BTN     = 0x9000;

// ============================================================
// 2. Sliced Double-Buffering (Rule 4)
// ============================================================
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

// ============================================================
// 3. Responsive Layout Builder
// ============================================================
var L = {
    mode: "PORTRAIT",
    hdrH: 30,
    exitBtn: { x: 206, y: 4, w: 26, h: 22 },
    fromCard: { x: 8, y: 36, w: 110, h: 42 },
    toCard: { x: 122, y: 36, w: 110, h: 42 },
    editCard: { x: 8, y: 82, w: 224, h: 84 },
    todayBtn: { x: 110, y: 84, w: 52, h: 14 },
    typeYrBtn: { x: 168, y: 84, w: 58, h: 14 },
    colW: 64,
    colX: [14, 88, 162],
    plusY: 104,
    plusH: 18,
    valY: 125,
    minusY: 144,
    minusH: 18,
    diffCard: { x: 8, y: 170, w: 224, h: 72 },
    resW: 68,
    resH: 50,
    resY: 186,
    resX: [14, 86, 158],
    statsCard: { x: 8, y: 246, w: 224, h: 68 }
};

function buildLayout() {
    var i;
    if (SCREEN_H < 180) {
        // Compact (e.g. Cardputer 240x135)
        L.mode = "COMPACT";
        L.hdrH = 20;
        L.exitBtn = { x: SCREEN_W - 24, y: 2, w: 20, h: 16 };
        var lw = Math.floor((SCREEN_W - 14) * 0.52);
        var rw = SCREEN_W - lw - 14;
        var rx = lw + 10;
        var cw2 = Math.floor((lw - 4) / 2);

        L.fromCard = { x: 4, y: 23, w: cw2, h: 28 };
        L.toCard   = { x: 4 + cw2 + 4, y: 23, w: cw2, h: 28 };
        L.editCard = { x: 4, y: 54, w: lw, h: SCREEN_H - 58 };
        L.todayBtn = { x: 4 + lw - 76, y: 56, w: 34, h: 13 };
        L.typeYrBtn = { x: 4 + lw - 38, y: 56, w: 34, h: 13 };
        L.colW = Math.floor((lw - 16) / 3);
        L.colX = [8, 12 + L.colW, 16 + L.colW * 2];
        L.plusY = 72; L.plusH = 15;
        L.valY = 91;
        L.minusY = 109; L.minusH = 15;

        L.diffCard = { x: rx, y: 23, w: rw, h: 62 };
        L.resW = Math.floor((rw - 12) / 3);
        L.resH = 40;
        L.resY = 39;
        L.resX = [rx + 4, rx + 6 + L.resW, rx + 8 + L.resW * 2];
        L.statsCard = { x: rx, y: 88, w: rw, h: SCREEN_H - 92 };
    } else if (SCREEN_W > SCREEN_H) {
        // Landscape 2-Column Dashboard (e.g. 320x240 T-Deck Plus / CYD)
        L.mode = "LANDSCAPE";
        L.hdrH = 26;
        L.exitBtn = { x: SCREEN_W - 30, y: 3, w: 24, h: 20 };

        var leftW = Math.floor((SCREEN_W - 18) * 0.52);
        var rightX = leftW + 12;
        var rightW = SCREEN_W - rightX - 6;
        var halfL = Math.floor((leftW - 4) / 2);

        L.fromCard = { x: 6, y: 30, w: halfL, h: 42 };
        L.toCard   = { x: 6 + halfL + 4, y: 30, w: halfL, h: 42 };
        L.editCard = { x: 6, y: 76, w: leftW, h: SCREEN_H - 82 };
        L.todayBtn = { x: 6 + leftW - 96, y: 80, w: 42, h: 15 };
        L.typeYrBtn = { x: 6 + leftW - 50, y: 80, w: 44, h: 15 };

        L.colW = Math.floor((leftW - 20) / 3);
        L.colX = [12, 16 + L.colW, 20 + L.colW * 2];
        L.plusY = 108; L.plusH = 26;
        L.valY = 146;
        L.minusY = 172; L.minusH = 26;

        L.diffCard = { x: rightX, y: 30, w: rightW, h: 100 };
        L.resW = Math.floor((rightW - 16) / 3);
        L.resH = 66;
        L.resY = 52;
        L.resX = [rightX + 5, rightX + 8 + L.resW, rightX + 11 + L.resW * 2];

        L.statsCard = { x: rightX, y: 134, w: rightW, h: SCREEN_H - 140 };
    } else {
        // Portrait (e.g. 240x320)
        L.mode = "PORTRAIT";
        L.hdrH = 30;
        L.exitBtn = { x: SCREEN_W - 34, y: 4, w: 26, h: 22 };

        var cardW = Math.floor((SCREEN_W - 22) / 2);
        var fullW = SCREEN_W - 16;
        L.fromCard = { x: 8, y: 34, w: cardW, h: 42 };
        L.toCard   = { x: 14 + cardW, y: 34, w: cardW, h: 42 };
        L.editCard = { x: 8, y: 80, w: fullW, h: 84 };
        L.todayBtn = { x: 8 + fullW - 120, y: 82, w: 54, h: 15 };
        L.typeYrBtn = { x: 8 + fullW - 62, y: 82, w: 56, h: 15 };

        L.colW = Math.floor((fullW - 24) / 3);
        L.colX = [14, 20 + L.colW, 26 + L.colW * 2];
        L.plusY = 102; L.plusH = 18;
        L.valY = 123;
        L.minusY = 142; L.minusH = 18;

        L.diffCard = { x: 8, y: 168, w: fullW, h: 72 };
        L.resW = Math.floor((fullW - 20) / 3);
        L.resH = 50;
        L.resY = 184;
        L.resX = [14, 20 + L.resW, 26 + L.resW * 2];

        L.statsCard = { x: 8, y: 244, w: fullW, h: Math.max(58, SCREEN_H - 250) };
    }
}

// ============================================================
// 4. Date State Initialization & Helpers
// ============================================================
var MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var DAY_NAMES   = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

var sysYear = 2026, sysMonth = 12, sysDay = 10;
(function initSysClock() {
    try {
        if (typeof System !== "undefined" && typeof System.getYear === "function") {
            var y = System.getYear();
            var m = System.getMonth();
            var d = System.getDay();
            if (y >= 2020 && y <= 2100) sysYear = y;
            if (m >= 1 && m <= 12) sysMonth = m;
            if (d >= 1 && d <= 31) sysDay = d;
            return;
        }
    } catch (e) {}
    try {
        var nowD = new Date();
        if (nowD.getFullYear() >= 2020) {
            sysYear = nowD.getFullYear();
            sysMonth = nowD.getMonth() + 1;
            sysDay = nowD.getDate();
        }
    } catch (e) {}
})();

var activeTarget = "FROM"; // "FROM" or "TO"
var activeField  = 0;      // 0 = Day, 1 = Month, 2 = Year

var fromDate = { d: 15, m: 10, y: 2000 };
var toDate   = { d: sysDay, m: sysMonth, y: sysYear };

var needsRedraw = true;
var shouldExit  = false;

var lastTouchTime  = 0;
var TOUCH_COOLDOWN = 160;
var touchReleased  = true;
var _tbClickDown   = false;

function nowMs() {
    if (typeof System !== "undefined" && typeof System.millis === "function") {
        return System.millis();
    }
    return Date.now();
}

function formatNumber(n) {
    var s = String(Math.floor(n));
    var out = "";
    var cnt = 0;
    for (var i = s.length - 1; i >= 0; i--) {
        out = s.charAt(i) + out;
        cnt++;
        if (cnt === 3 && i > 0) {
            out = "," + out;
            cnt = 0;
        }
    }
    return out;
}

// ============================================================
// 5. Calendar Calculations (UTC-safe)
// ============================================================
function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
}

function getDaysInMonth(y, m) {
    if (m === 2) return isLeapYear(y) ? 29 : 28;
    if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
    return 31;
}

function clampDate(dt) {
    if (dt.y < 1900) dt.y = 1900;
    if (dt.y > 2100) dt.y = 2100;
    if (dt.m < 1) dt.m = 1;
    if (dt.m > 12) dt.m = 12;

    var maxDays = getDaysInMonth(dt.y, dt.m);
    if (dt.d > maxDays) dt.d = maxDays;
    if (dt.d < 1) dt.d = 1;
}

function calculateDifference() {
    clampDate(fromDate);
    clampDate(toDate);

    var start = { d: fromDate.d, m: fromDate.m, y: fromDate.y };
    var end   = { d: toDate.d,   m: toDate.m,   y: toDate.y };

    var startUtc = Date.UTC(start.y, start.m - 1, start.d);
    var endUtc   = Date.UTC(end.y,   end.m - 1,   end.d);

    var isReversed = false;
    if (startUtc > endUtc) {
        isReversed = true;
        var temp = start; start = end; end = temp;
        var tmpU = startUtc; startUtc = endUtc; endUtc = tmpU;
    }

    var y = end.y - start.y;
    var m = end.m - start.m;
    var d = end.d - start.d;

    if (d < 0) {
        m--;
        var prevM = end.m - 1;
        var prevY = end.y;
        if (prevM === 0) {
            prevM = 12;
            prevY--;
        }
        d += getDaysInMonth(prevY, prevM);
    }

    if (m < 0) {
        y--;
        m += 12;
    }

    var totalDays = Math.round(Math.abs(endUtc - startUtc) / 86400000);
    var totalWeeks = Math.floor(totalDays / 7);
    var totalMonths = (y * 12) + m;

    var sD = new Date(start.y, start.m - 1, start.d, 12, 0, 0);
    var eD = new Date(end.y, end.m - 1, end.d, 12, 0, 0);

    return {
        years: y,
        months: m,
        days: d,
        totalDays: totalDays,
        totalWeeks: totalWeeks,
        totalMonths: totalMonths,
        fromDayName: DAY_NAMES[sD.getDay()],
        toDayName: DAY_NAMES[eD.getDay()],
        isReversed: isReversed
    };
}

// ============================================================
// 6. UI Render Routines (Sliced)
// ============================================================
function renderUISlice(diff) {
    var i;

    // 1. Header Bar
    if (curSliceY < L.hdrH) {
        gFillRect(0, 0, SCREEN_W, L.hdrH, COLOR_HEADER);
        gDrawFastHLine(0, L.hdrH - 1, SCREEN_W, COLOR_BORDER);
        gDrawText("Date & Age Calc", 10, (L.hdrH - 14) >> 1, COLOR_WHITE, COLOR_HEADER, L.mode === "COMPACT" ? 1 : 2);

        gFillRoundRect(L.exitBtn.x, L.exitBtn.y, L.exitBtn.w, L.exitBtn.h, 4, COLOR_RED_BTN);
        gDrawText("X", L.exitBtn.x + ((L.exitBtn.w - 8) >> 1), L.exitBtn.y + ((L.exitBtn.h - 12) >> 1), COLOR_WHITE, COLOR_RED_BTN, L.mode === "COMPACT" ? 1 : 2);
    }

    // 2. FROM & TO Cards
    var isFromActive = (activeTarget === "FROM");
    var fBg = isFromActive ? COLOR_CARD_HI : COLOR_CARD;
    gFillRoundRect(L.fromCard.x, L.fromCard.y, L.fromCard.w, L.fromCard.h, 5, fBg);
    gDrawRoundRect(L.fromCard.x, L.fromCard.y, L.fromCard.w, L.fromCard.h, 5, isFromActive ? COLOR_ACCENT_CYAN : COLOR_BORDER);
    gDrawText(L.mode === "PORTRAIT" ? "FROM (START)" : "FROM", L.fromCard.x + 6, L.fromCard.y + 4, isFromActive ? COLOR_ACCENT_CYAN : COLOR_TEXT_MUTED, fBg, 1);

    var fStr = (fromDate.d < 10 ? "0" : "") + fromDate.d + " " + MONTH_NAMES[fromDate.m - 1] + " " + fromDate.y;
    var dateFont = (L.fromCard.w >= 100) ? 2 : 1;
    gDrawText(fStr, L.fromCard.x + 6, L.fromCard.y + (L.mode === "COMPACT" ? 15 : 20), COLOR_WHITE, fBg, dateFont);

    var isToActive = (activeTarget === "TO");
    var tBg = isToActive ? COLOR_CARD_HI : COLOR_CARD;
    gFillRoundRect(L.toCard.x, L.toCard.y, L.toCard.w, L.toCard.h, 5, tBg);
    gDrawRoundRect(L.toCard.x, L.toCard.y, L.toCard.w, L.toCard.h, 5, isToActive ? COLOR_ACCENT_CYAN : COLOR_BORDER);
    gDrawText(L.mode === "PORTRAIT" ? "TO (END)" : "TO", L.toCard.x + 6, L.toCard.y + 4, isToActive ? COLOR_ACCENT_CYAN : COLOR_TEXT_MUTED, tBg, 1);

    var tStr = (toDate.d < 10 ? "0" : "") + toDate.d + " " + MONTH_NAMES[toDate.m - 1] + " " + toDate.y;
    gDrawText(tStr, L.toCard.x + 6, L.toCard.y + (L.mode === "COMPACT" ? 15 : 20), COLOR_WHITE, tBg, dateFont);

    // 3. Active Date Stepper Card
    var activeObj = isFromActive ? fromDate : toDate;
    gFillRoundRect(L.editCard.x, L.editCard.y, L.editCard.w, L.editCard.h, 6, COLOR_CARD);
    gDrawRoundRect(L.editCard.x, L.editCard.y, L.editCard.w, L.editCard.h, 6, COLOR_BORDER);

    var editTitle = (L.mode === "PORTRAIT") ? ("EDITING: " + activeTarget + " DATE") : ("EDIT: " + activeTarget);
    gDrawText(editTitle, L.editCard.x + 6, L.editCard.y + 5, COLOR_ACCENT_GOLD, COLOR_CARD, 1);

    gFillRoundRect(L.todayBtn.x, L.todayBtn.y, L.todayBtn.w, L.todayBtn.h, 3, COLOR_GREEN_BTN);
    gDrawText("Today", L.todayBtn.x + ((L.todayBtn.w - 30) >> 1), L.todayBtn.y + ((L.todayBtn.h - 8) >> 1), COLOR_WHITE, COLOR_GREEN_BTN, 1);

    gFillRoundRect(L.typeYrBtn.x, L.typeYrBtn.y, L.typeYrBtn.w, L.typeYrBtn.h, 3, COLOR_ACCENT_BLUE);
    gDrawText(L.typeYrBtn.w >= 44 ? "Type Yr" : "Yr", L.typeYrBtn.x + (L.typeYrBtn.w >= 44 ? 6 : 10), L.typeYrBtn.y + ((L.typeYrBtn.h - 8) >> 1), COLOR_WHITE, COLOR_ACCENT_BLUE, 1);

    var fieldLabels = ["DAY", "MON", "YEAR"];
    for (i = 0; i < 3; i++) {
        if (L.mode === "LANDSCAPE") {
            gDrawText(fieldLabels[i], L.colX[i] + ((L.colW - fieldLabels[i].length * 6) >> 1), L.plusY - 11, (activeField === i) ? COLOR_ACCENT_CYAN : COLOR_TEXT_MUTED, COLOR_CARD, 1);
        }
        gFillRoundRect(L.colX[i], L.plusY, L.colW, L.plusH, 4, COLOR_CARD_HI);
        gDrawRoundRect(L.colX[i], L.plusY, L.colW, L.plusH, 4, (activeField === i) ? COLOR_ACCENT_CYAN : COLOR_BORDER);
        gDrawText("+", L.colX[i] + ((L.colW - 8) >> 1), L.plusY + ((L.plusH - 14) >> 1), COLOR_ACCENT_CYAN, COLOR_CARD_HI, L.mode === "COMPACT" ? 1 : 2);
    }

    var dVal = (activeObj.d < 10 ? "0" : "") + activeObj.d;
    var mVal = MONTH_NAMES[activeObj.m - 1];
    var yVal = "" + activeObj.y;
    var vals = [dVal, mVal, yVal];
    var vFont = (L.colW >= 46 && L.mode !== "COMPACT") ? 2 : 1;
    var vCharW = (vFont === 2) ? 8 : 6;
    for (i = 0; i < 3; i++) {
        gDrawText(vals[i], L.colX[i] + ((L.colW - vals[i].length * vCharW) >> 1), L.valY, (activeField === i) ? COLOR_ACCENT_GOLD : COLOR_WHITE, COLOR_CARD, vFont);
    }

    for (i = 0; i < 3; i++) {
        gFillRoundRect(L.colX[i], L.minusY, L.colW, L.minusH, 4, COLOR_CARD_HI);
        gDrawRoundRect(L.colX[i], L.minusY, L.colW, L.minusH, 4, (activeField === i) ? COLOR_ACCENT_CYAN : COLOR_BORDER);
        gDrawText("-", L.colX[i] + ((L.colW - 8) >> 1), L.minusY + ((L.minusH - 14) >> 1), COLOR_ACCENT_CYAN, COLOR_CARD_HI, L.mode === "COMPACT" ? 1 : 2);
    }

    if (L.mode === "LANDSCAPE") {
        gDrawText("Tap / Trackball / Keys", L.editCard.x + 12, L.editCard.y + L.editCard.h - 16, COLOR_TEXT_MUTED, COLOR_CARD, 1);
    }

    // 4. Difference Result Card
    gFillRoundRect(L.diffCard.x, L.diffCard.y, L.diffCard.w, L.diffCard.h, 6, COLOR_HEADER);
    gDrawRoundRect(L.diffCard.x, L.diffCard.y, L.diffCard.w, L.diffCard.h, 6, COLOR_ACCENT_CYAN);

    var resTitle = diff.isReversed
        ? (L.diffCard.w >= 160 ? "DIFFERENCE (INVERTED)" : "DIFF (INVERTED)")
        : (L.diffCard.w >= 160 ? "EXACT DIFFERENCE" : "EXACT DIFF");
    gDrawText(resTitle, L.diffCard.x + 6, L.diffCard.y + 4, COLOR_ACCENT_CYAN, COLOR_HEADER, 1);

    var badgeVals = [
        String(diff.years),
        (diff.months < 10 ? "0" : "") + diff.months,
        (diff.days < 10 ? "0" : "") + diff.days
    ];
    var badgeLabels = (L.resW >= 46) ? ["Years", "Months", "Days"] : ["Yrs", "Mos", "Day"];
    var badgeColors = [COLOR_ACCENT_GOLD, COLOR_GREEN, COLOR_ACCENT_CYAN];

    for (i = 0; i < 3; i++) {
        gFillRoundRect(L.resX[i], L.resY, L.resW, L.resH, 4, COLOR_CARD_HI);
        var bFont = (L.resW >= 54 && badgeVals[i].length <= 2) ? 4 : 2;
        var bCharW = (bFont === 4) ? 15 : 8;
        var bNumY = L.resY + ((bFont === 4) ? 5 : ((L.resH - 28) >> 1));
        gDrawText(badgeVals[i], L.resX[i] + Math.max(2, (L.resW - badgeVals[i].length * bCharW) >> 1), bNumY, badgeColors[i], COLOR_CARD_HI, bFont);
        gDrawText(badgeLabels[i], L.resX[i] + Math.max(2, (L.resW - badgeLabels[i].length * 6) >> 1), L.resY + L.resH - 13, COLOR_TEXT_MUTED, COLOR_CARD_HI, 1);
    }

    // 5. Interval Stats Card
    var sx = L.statsCard.x, sy = L.statsCard.y;
    gFillRoundRect(sx, sy, L.statsCard.w, L.statsCard.h, 6, COLOR_CARD);
    gDrawRoundRect(sx, sy, L.statsCard.w, L.statsCard.h, 6, COLOR_BORDER);

    if (L.mode === "COMPACT") {
        gDrawText("Days:" + formatNumber(diff.totalDays), sx + 6, sy + 6, COLOR_WHITE, COLOR_CARD, 1);
        gDrawText(diff.fromDayName + "->" + diff.toDayName, sx + 6, sy + 20, COLOR_ACCENT_CYAN, COLOR_CARD, 1);
    } else if (L.mode === "LANDSCAPE") {
        gDrawText("Days:", sx + 8, sy + 10, COLOR_TEXT_MUTED, COLOR_CARD, 1);
        gDrawText(formatNumber(diff.totalDays), sx + 52, sy + 10, COLOR_WHITE, COLOR_CARD, 1);

        gDrawText("Weeks:", sx + 8, sy + 30, COLOR_TEXT_MUTED, COLOR_CARD, 1);
        gDrawText(formatNumber(diff.totalWeeks), sx + 52, sy + 30, COLOR_WHITE, COLOR_CARD, 1);

        gDrawText("Months:", sx + 8, sy + 50, COLOR_TEXT_MUTED, COLOR_CARD, 1);
        gDrawText(formatNumber(diff.totalMonths), sx + 56, sy + 50, COLOR_WHITE, COLOR_CARD, 1);

        gDrawText("Days:", sx + 8, sy + 72, COLOR_TEXT_MUTED, COLOR_CARD, 1);
        gDrawText(diff.fromDayName + " -> " + diff.toDayName, sx + 44, sy + 72, COLOR_ACCENT_CYAN, COLOR_CARD, 1);
    } else {
        gDrawText("Total Days:", sx + 6, sy + 7, COLOR_TEXT_MUTED, COLOR_CARD, 1);
        gDrawText(formatNumber(diff.totalDays) + " days", sx + 78, sy + 7, COLOR_WHITE, COLOR_CARD, 1);

        gDrawText("Total Weeks:", sx + 6, sy + 25, COLOR_TEXT_MUTED, COLOR_CARD, 1);
        gDrawText(formatNumber(diff.totalWeeks) + " wks (" + diff.totalMonths + " mo)", sx + 78, sy + 25, COLOR_WHITE, COLOR_CARD, 1);

        gDrawText("Timeline:", sx + 6, sy + 43, COLOR_TEXT_MUTED, COLOR_CARD, 1);
        gDrawText(diff.fromDayName + "  -->  " + diff.toDayName, sx + 78, sy + 43, COLOR_ACCENT_CYAN, COLOR_CARD, 1);
    }
}

function drawUI() {
    var diff = calculateDifference();

    if (useBuffer) {
        for (curSliceY = 0; curSliceY < SCREEN_H; curSliceY += SLICE_H) {
            curSliceH = Math.min(SLICE_H, SCREEN_H - curSliceY);
            G.bindSprite(true);
            G.fillScreen(COLOR_BG);
            renderUISlice(diff);
            G.bindSprite(false);
            G.pushSprite(0, curSliceY);
        }
    } else {
        curSliceY = 0;
        curSliceH = SCREEN_H;
        G.fillScreen(COLOR_BG);
        renderUISlice(diff);
    }
}

// ============================================================
// 7. Date Adjustment Helpers & Input Handling
// ============================================================
function stepField(delta) {
    var activeObj = (activeTarget === "FROM") ? fromDate : toDate;
    if (activeField === 0) {
        activeObj.d += delta;
        var maxD = getDaysInMonth(activeObj.y, activeObj.m);
        if (activeObj.d > maxD) activeObj.d = 1;
        else if (activeObj.d < 1) activeObj.d = maxD;
    } else if (activeField === 1) {
        activeObj.m += delta;
        if (activeObj.m > 12) activeObj.m = 1;
        else if (activeObj.m < 1) activeObj.m = 12;
    } else {
        activeObj.y += delta;
        if (activeObj.y > 2100) activeObj.y = 2100;
        else if (activeObj.y < 1900) activeObj.y = 1900;
    }
    needsRedraw = true;
}

function setActiveToday() {
    var activeObj = (activeTarget === "FROM") ? fromDate : toDate;
    activeObj.d = sysDay;
    activeObj.m = sysMonth;
    activeObj.y = sysYear;
    needsRedraw = true;
}

function promptActiveYear() {
    if (typeof System === "undefined" || typeof System.prompt !== "function") return;
    var activeObj = (activeTarget === "FROM") ? fromDate : toDate;
    var typed = System.prompt("Enter " + activeTarget + " Year (1900-2100):", "" + activeObj.y);
    if (typed) {
        var parsedY = parseInt(typed, 10);
        if (!isNaN(parsedY) && parsedY >= 1900 && parsedY <= 2100) {
            activeObj.y = parsedY;
            needsRedraw = true;
        }
    }
}

function hitRect(tx, ty, r, pad) {
    var p = pad || 0;
    return (tx >= r.x - p && tx <= r.x + r.w + p && ty >= r.y - p && ty <= r.y + r.h + p);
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
    var touch = (typeof System !== "undefined" && typeof System.getTouch === "function") ? System.getTouch() : null;
    if (!touch || !(touch.touched || touch.pressed)) {
        touchReleased = true;
    } else if (touchReleased && (now - lastTouchTime >= TOUCH_COOLDOWN)) {
        var tx = touch.x;
        var ty = touch.y;

        if (hitRect(tx, ty, L.exitBtn, 4)) {
            shouldExit = true;
            return;
        }
        if (hitRect(tx, ty, L.fromCard, 0)) {
            activeTarget = "FROM";
            touchReleased = false; lastTouchTime = now; needsRedraw = true;
            return;
        }
        if (hitRect(tx, ty, L.toCard, 0)) {
            activeTarget = "TO";
            touchReleased = false; lastTouchTime = now; needsRedraw = true;
            return;
        }
        if (hitRect(tx, ty, L.todayBtn, 3)) {
            setActiveToday();
            touchReleased = false; lastTouchTime = now;
            return;
        }
        if (hitRect(tx, ty, L.typeYrBtn, 3)) {
            touchReleased = false; lastTouchTime = now;
            promptActiveYear();
            return;
        }

        for (var i = 0; i < 3; i++) {
            if (tx >= L.colX[i] && tx <= L.colX[i] + L.colW) {
                if (ty >= L.plusY - 2 && ty <= L.plusY + L.plusH + 2) {
                    activeField = i;
                    stepField(1);
                    touchReleased = false; lastTouchTime = now;
                    return;
                }
                if (ty >= L.minusY - 2 && ty <= L.minusY + L.minusH + 2) {
                    activeField = i;
                    stepField(-1);
                    touchReleased = false; lastTouchTime = now;
                    return;
                }
            }
        }
    }

    // 2. Trackball Input
    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d) {
            var tdx = Number(d.dx) || 0;
            var tdy = Number(d.dy) || 0;
            if (Math.abs(tdx) > Math.abs(tdy)) {
                activeField = (activeField + (tdx > 0 ? 1 : 2)) % 3;
                needsRedraw = true;
            } else if (tdy !== 0) {
                stepField(tdy < 0 ? 1 : -1);
            }
        }
        var tbClick = (typeof Trackball.isClicked === "function") ? !!Trackball.isClicked() : false;
        if (tbClick && !_tbClickDown) {
            activeTarget = (activeTarget === "FROM") ? "TO" : "FROM";
            needsRedraw = true;
        }
        _tbClickDown = tbClick;
    }

    // 3. Keyboard Input
    var key = readKeyString();
    if (key) {
        var low = key.toLowerCase();
        if (low === "q" || low === "escape" || low === "esc" || key === "\x1b") {
            shouldExit = true;
            return;
        }
        if (key === "4" || low === "a" || low === "left" || low === "arrowleft" || low === "key_left") {
            activeField = (activeField + 2) % 3;
            needsRedraw = true;
        } else if (key === "6" || low === "d" || low === "right" || low === "arrowright" || low === "key_right") {
            activeField = (activeField + 1) % 3;
            needsRedraw = true;
        } else if (key === "2" || low === "w" || low === "up" || low === "arrowup" || low === "key_up") {
            stepField(1);
        } else if (key === "8" || low === "s" || low === "down" || low === "arrowdown" || low === "key_down") {
            stepField(-1);
        } else if (key === "5" || low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " " || low === "tab") {
            activeTarget = (activeTarget === "FROM") ? "TO" : "FROM";
            needsRedraw = true;
        } else if (low === "t") {
            setActiveToday();
        } else if (low === "y") {
            promptActiveYear();
        }
    }
}

// ============================================================
// 8. Main Application Loop
// ============================================================
function main() {
    buildLayout();
    initBuffer();
    drawUI();
    needsRedraw = false;

    var frameStart, elapsed, waitMs;
    while (!shouldExit) {
        frameStart = nowMs();
        handleInput(frameStart);
        if (shouldExit) break;

        if (needsRedraw) {
            drawUI();
            needsRedraw = false;
        }

        elapsed = nowMs() - frameStart;
        waitMs = (elapsed >= 0 && elapsed < 20) ? (20 - elapsed) : 2;
        System.delay(waitMs);
    }

    releaseBuffer();
    if (typeof System !== "undefined" && typeof System.exit === "function") {
        System.exit();
    }
}

main();
