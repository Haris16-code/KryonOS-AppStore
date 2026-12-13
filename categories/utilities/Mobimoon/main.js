// Mobimoon for KryonOS (ES5 / Duktape compliant)
// Follows KryonOS App Development Guide: Multi-resolution, Sliced Double-Buffering, Sandboxed FS

var SW = System.screenWidth();
var SH = System.screenHeight();
var IS_LANDSCAPE = (SW > SH);
var IS_TINY = (SH <= 160); // 240x135 compact layout

// Sliced Double-Buffering (Rule 4)
var SLICE_H = 15;
var SLICES = Math.ceil(SH / SLICE_H);
var useSprite = System.createSprite(SW, SLICE_H);

// RGB565 Colors
var C_BLACK     = 0x0000;
var C_WHITE     = 0xFFFF;
var C_GOLD      = 0xFEA0;
var C_ACCENT    = 0x0578;
var C_MUTED     = 0x8C71;
var C_MOON_DARK = 0x18E3;
var C_MOON_RIM  = 0x52AA;
var C_MOON_LIT  = 0xF7BE;
var C_MOON_MARE = 0xCE59;

var CFG_FILE = "mobimoon_cfg.json";
var OFFSETS = [-2, -1, 0, 1, 2];

var STATE = {
    screen: "main",     // "main" | "dates" | "datepicker" | "adjust"
    darkTheme: true,
    hijriOffset: 0,     // -2, -1, 0, +1, +2 days
    tmpOffset: 0,
    selYear: 2026,
    selMonth: 12,
    selDay: 11,
    isCustomDate: false,
    pYear: 2026,
    pMonth: 12,
    pDay: 11,
    pFocus: 0,
    dateScroll: 0,
    dateCursor: 0
};

var TH = {
    bg: 0x0841,
    card: 0x10A2,
    hdr: 0x0000,
    text: 0xFFFF,
    sub: 0xAD75,
    border: 0x4228,
    bar: 0x18E3
};

function updateTheme() {
    if (STATE.darkTheme) {
        TH.bg = 0x0841;
        TH.card = 0x10A2;
        TH.hdr = 0x0000;
        TH.text = 0xFFFF;
        TH.sub = 0xAD75;
        TH.border = 0x4228;
        TH.bar = 0x18E3;
    } else {
        TH.bg = 0xF7BE;
        TH.card = 0xFFFF;
        TH.hdr = 0x0000;
        TH.text = 0x0000;
        TH.sub = 0x528A;
        TH.border = 0x8410;
        TH.bar = 0x0000;
    }
}

var STR_GREG_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
var STR_GREG_MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
var STR_PHASE = ["New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous", "Full Moon", "Waning Gibbous", "Third Quarter", "Waning Crescent"];

// --- Persistence (Sandboxed FS) ---
function loadConfig() {
    try {
        if (typeof FS !== "undefined" && FS && typeof FS.exists === "function" && FS.exists(CFG_FILE)) {
            if (typeof FS.readTextFile === "function") {
                var raw = FS.readTextFile(CFG_FILE);
                if (raw) {
                    var p = JSON.parse(raw);
                    if (typeof p.off === "number" && p.off >= -2 && p.off <= 2) STATE.hijriOffset = p.off;
                    if (typeof p.dark === "boolean") STATE.darkTheme = p.dark;
                }
            }
        }
    } catch (e) {}
}

function saveConfig() {
    try {
        if (typeof FS !== "undefined" && FS && typeof FS.writeTextFile === "function") {
            FS.writeTextFile(CFG_FILE, JSON.stringify({
                off: STATE.hijriOffset,
                dark: STATE.darkTheme
            }));
        }
    } catch (e) {}
}

// --- Calendar & Moon Math ---
function GregorianToHijri(d, m, y) {
    var str = ["NIL", "Muharram", "Safar", "Rabi al-awwal", "Rabi al-thani", "Jum. al-awwal", "Jum. al-thani", "Rajab", "Shaaban", "Ramadan", "Shawwal", "Dhu al-Qi'dah", "Dhu al-Hijjah"];
    var jd, l, n, j;
    if ((y > 1582) || ((y === 1582) && (m > 10)) || ((y === 1582) && (m === 10) && (d > 14))) {
        jd = parseInt((1461 * (y + 4800 + parseInt((m - 14) / 12, 10))) / 4, 10) +
             parseInt((367 * (m - 2 - 12 * (parseInt((m - 14) / 12, 10)))) / 12, 10) -
             parseInt((3 * (parseInt((y + 4900 + parseInt((m - 14) / 12, 10)) / 100, 10))) / 4, 10) + d - 32075;
    } else {
        jd = 367 * y - parseInt((7 * (y + 5001 + parseInt((m - 9) / 7, 10))) / 4, 10) +
             parseInt((275 * m) / 9, 10) + d + 1729777;
    }
    l = jd - 1948440 + 10632;
    n = parseInt((l - 1) / 10631, 10);
    l = l - 10631 * n + 354;
    j = (parseInt((10985 - l) / 5316, 10)) * (parseInt((50 * l) / 17719, 10)) +
        (parseInt(l / 5670, 10)) * (parseInt((43 * l) / 15238, 10));
    l = l - (parseInt((30 - j) / 15, 10)) * (parseInt((17719 * j) / 50, 10)) -
        (parseInt(j / 16, 10)) * (parseInt((15238 * j) / 43, 10)) + 29;
    m = parseInt((24 * l) / 709, 10);
    d = l - parseInt((709 * m) / 24, 10);
    y = 30 * n + j - 30;
    return [d, m, y, str[m]];
}

function HijriToGregorian(d, m, y) {
    var strMonth = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    var jd = parseInt((11 * y + 3) / 30, 10) + 354 * y + 30 * m - parseInt((m - 1) / 2, 10) + d + 1948440 - 385;
    var l, n, i, j, k;
    if (jd > 2299160) {
        l = jd + 68569;
        n = parseInt((4 * l) / 146097, 10);
        l = l - parseInt((146097 * n + 3) / 4, 10);
        i = parseInt((4000 * (l + 1)) / 1461001, 10);
        l = l - parseInt((1461 * i) / 4, 10) + 31;
        j = parseInt((80 * l) / 2447, 10);
        d = l - parseInt((2447 * j) / 80, 10);
        l = parseInt(j / 11, 10);
        m = j + 2 - 12 * l;
        y = 100 * (n - 49) + i + l;
    } else {
        j = jd + 1402;
        k = parseInt((j - 1) / 1461, 10);
        l = j - 1461 * k;
        n = parseInt((l - 1) / 365, 10) - parseInt(l / 1461, 10);
        i = l - 365 * n + 30;
        j = parseInt((80 * i) / 2447, 10);
        d = i - parseInt((2447 * j) / 80, 10);
        i = parseInt(j / 11, 10);
        m = j + 2 - 12 * i;
        y = 4 * k + n + i - 4716;
    }
    return [d, m, y, strMonth[m]];
}

function shiftGregorian(y, m, d, deltaDays) {
    var dt = new Date(y, m - 1, d + deltaDays, 12, 0, 0);
    return { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate() };
}

function getAdjustedHijri(y, m, d, offset) {
    var s = shiftGregorian(y, m, d, offset);
    return GregorianToHijri(s.d, s.m, s.y);
}

function moonphaseInfo(day, month, year) {
    var c = 0, e = 0, jd = 0, b = 0, m = month, y = year;
    if (m < 3) { y--; m += 12; }
    ++m;
    c = 365.25 * y;
    e = 30.6 * m;
    jd = c + e + day - 694039.09;
    jd /= 29.5305882;
    b = parseInt(jd, 10);
    jd -= b;
    var ageFrac = jd;
    b = Math.round(jd * 8);
    if (b >= 8) b = 0;
    var illum = Math.round((1 - Math.cos(ageFrac * 2 * Math.PI)) * 50);
    return { phase: b, illum: illum };
}

function pad2(n) {
    return (n < 10 ? "0" : "") + n;
}

function fmtOffset(off) {
    return (off > 0 ? "+" : "") + off;
}

function setTodayDate() {
    var now = new Date();
    if (now.getFullYear() >= 2024) {
        STATE.selYear = now.getFullYear();
        STATE.selMonth = now.getMonth() + 1;
        STATE.selDay = now.getDate();
    } else {
        STATE.selYear = 2026;
        STATE.selMonth = 12;
        STATE.selDay = 11;
    }
    STATE.isCustomDate = false;
}

function getWeekdayIdx(y, m, d) {
    return (new Date(y, m - 1, d, 12, 0, 0)).getDay();
}

function daysInMonth(y, m) {
    return (new Date(y, m, 0)).getDate();
}

// Build upcoming 12 months of Islamic Important Dates (with Hijri offset applied)
var IMPORTANT_LIST = [];

function pushImportantEvent(hDay, hMonth, hYear, label, hijriLabel) {
    var g = HijriToGregorian(hDay, hMonth, hYear);
    var adj = shiftGregorian(g[2], g[1], g[0], -STATE.hijriOffset);
    IMPORTANT_LIST.push({
        dateStr: pad2(adj.d) + "-" + pad2(adj.m) + "-" + adj.y,
        label: label,
        hijri: hijriLabel
    });
}

function rebuildImportantDates() {
    IMPORTANT_LIST = [];
    var h = getAdjustedHijri(STATE.selYear, STATE.selMonth, STATE.selDay, STATE.hijriOffset);
    var hmonth = h[1];
    var hyear = h[2];

    for (var offset = 0; offset < 12; offset++) {
        var m = ((hmonth - 1 + offset) % 12) + 1;
        var y = hyear + Math.floor((hmonth - 1 + offset) / 12);
        if (m === 1) {
            pushImportantEvent(1, 1, y, "Awwal Muharram", "1 Muharram");
            pushImportantEvent(10, 1, y, "Day of Ashura", "10 Muharram");
        } else if (m === 2) {
            pushImportantEvent(27, 2, y, "Hijrah to Madinah", "27 Safar");
        } else if (m === 3) {
            pushImportantEvent(12, 3, y, "Mawlid al-Nabi", "12 Rabi al-awwal");
        } else if (m === 7) {
            pushImportantEvent(27, 7, y, "Israk Mikraj", "27 Rajab");
        } else if (m === 8) {
            pushImportantEvent(15, 8, y, "Nisfu Shabaan", "15 Shaaban");
        } else if (m === 9) {
            pushImportantEvent(1, 9, y, "Awal Ramadan", "1 Ramadan");
            pushImportantEvent(21, 9, y, "Nuzul Quran", "21 Ramadan");
            pushImportantEvent(27, 9, y, "Lailatul Qadar", "27 Ramadan");
        } else if (m === 10) {
            pushImportantEvent(1, 10, y, "Eidul-Fitri", "1 Shawwal");
        } else if (m === 12) {
            pushImportantEvent(10, 12, y, "Eidul-Adha", "10 Dhu al-Hijjah");
        }
    }
    STATE.dateCursor = 0;
    STATE.dateScroll = 0;
}

// --- Drawing Helpers ---
function drawBoxOutline(x, y, w, h, color) {
    System.fillRect(x, y, w, 1, color);
    System.fillRect(x, y + h - 1, w, 1, color);
    System.fillRect(x, y, 1, h, color);
    System.fillRect(x + w - 1, y, 1, h, color);
}

function drawMoonVisual(cx, cy, r, phaseIdx, oy) {
    System.fillCircle(cx, cy + oy, r + 4, C_BLACK);
    System.drawCircle(cx, cy + oy, r + 4, TH.border);

    for (var dy = -r; dy <= r; dy++) {
        var w = Math.round(Math.sqrt(r * r - dy * dy));
        var y = cy + dy + oy;
        System.drawLine(cx - w, y, cx + w, y, C_MOON_DARK);

        var lx0 = 1, lx1 = 0;
        if (phaseIdx === 1) { lx0 = cx + Math.round(w * 0.42); lx1 = cx + w; }
        else if (phaseIdx === 2) { lx0 = cx; lx1 = cx + w; }
        else if (phaseIdx === 3) { lx0 = cx - Math.round(w * 0.48); lx1 = cx + w; }
        else if (phaseIdx === 4) { lx0 = cx - w; lx1 = cx + w; }
        else if (phaseIdx === 5) { lx0 = cx - w; lx1 = cx + Math.round(w * 0.48); }
        else if (phaseIdx === 6) { lx0 = cx - w; lx1 = cx; }
        else if (phaseIdx === 7) { lx0 = cx - w; lx1 = cx - Math.round(w * 0.42); }

        if (lx1 >= lx0) System.drawLine(lx0, y, lx1, y, C_MOON_LIT);
    }

    if (phaseIdx >= 2 && phaseIdx <= 4) {
        System.fillCircle(cx + Math.floor(r * 0.35), cy - Math.floor(r * 0.25) + oy, Math.max(2, Math.floor(r * 0.14)), C_MOON_MARE);
        System.fillCircle(cx + Math.floor(r * 0.45), cy + Math.floor(r * 0.30) + oy, Math.max(1, Math.floor(r * 0.10)), C_MOON_MARE);
    }
    if (phaseIdx >= 4 && phaseIdx <= 6) {
        System.fillCircle(cx - Math.floor(r * 0.35), cy - Math.floor(r * 0.18) + oy, Math.max(2, Math.floor(r * 0.16)), C_MOON_MARE);
        System.fillCircle(cx - Math.floor(r * 0.28), cy + Math.floor(r * 0.32) + oy, Math.max(1, Math.floor(r * 0.11)), C_MOON_MARE);
    }
    System.drawCircle(cx, cy + oy, r, (phaseIdx === 0) ? C_MOON_RIM : C_WHITE);
}

// --- Screen 1: Main Screen ---
function drawMainScreen(oy) {
    var hdrH = IS_TINY ? 18 : 24;
    var ftrH = IS_TINY ? 18 : 26;

    // Header (keep top-right clear for OS exit tap)
    System.fillRect(0, oy, SW, hdrH, TH.hdr);
    System.setTextColor(C_WHITE, TH.hdr);
    var title = STATE.isCustomDate ? "Mobimoon*" : "Mobimoon";
    System.drawString(title, Math.floor(SW / 2) - Math.floor(title.length * 3), (IS_TINY ? 5 : 8) + oy, 1);

    var mp = moonphaseInfo(STATE.selDay, STATE.selMonth, STATE.selYear);
    var phaseName = STR_PHASE[mp.phase];
    var h = getAdjustedHijri(STATE.selYear, STATE.selMonth, STATE.selDay, STATE.hijriOffset);
    var wday = STR_GREG_DAYS[getWeekdayIdx(STATE.selYear, STATE.selMonth, STATE.selDay)];
    var hijriLine = h[0] + " " + h[3] + " " + h[2];
    var gregLine = STATE.selDay + " " + STR_GREG_MONTHS[STATE.selMonth] + " " + STATE.selYear;
    var offNote = (STATE.hijriOffset !== 0) ? (" [" + fmtOffset(STATE.hijriOffset) + "d]") : "";

    if (IS_LANDSCAPE) {
        var moonR = IS_TINY ? 26 : 42;
        var moonCX = IS_TINY ? 44 : Math.floor(SW * 0.25);
        var moonCY = hdrH + Math.floor((SH - hdrH - ftrH) / 2);
        drawMoonVisual(moonCX, moonCY, moonR, mp.phase, oy);

        var rx = IS_TINY ? 84 : Math.floor(SW * 0.50);
        var rw = SW - rx - 6;
        var topY = IS_TINY ? 24 : 36;
        var cardH = SH - hdrH - ftrH - (IS_TINY ? 8 : 22);

        System.fillRect(rx, topY - 4 + oy, rw, cardH, TH.card);
        drawBoxOutline(rx, topY - 4 + oy, rw, cardH, TH.border);

        System.setTextColor(C_GOLD, TH.card);
        System.drawString(phaseName, rx + 6, topY + oy, IS_TINY ? 1 : 2);

        var divY = topY + (IS_TINY ? 14 : 22);
        System.fillRect(rx + 6, divY + oy, rw - 12, 1, TH.border);

        System.setTextColor(TH.text, TH.card);
        System.drawString(wday + offNote, rx + 6, divY + (IS_TINY ? 6 : 10) + oy, 1);
        System.drawString(hijriLine, rx + 6, divY + (IS_TINY ? 19 : 26) + oy, 1);

        System.setTextColor(TH.sub, TH.card);
        System.drawString(gregLine, rx + 6, divY + (IS_TINY ? 34 : 44) + oy, 1);

        var litStr = "Illum: " + mp.illum + "% (" + (mp.phase + 1) + "/8)";
        System.setTextColor(C_ACCENT, TH.card);
        System.drawString(litStr, rx + 6, divY + (IS_TINY ? 50 : 62) + oy, 1);
    } else {
        var cardX = 12, cardY = 34, cardW = SW - 24, cardH2 = 148;
        System.fillRect(cardX, cardY + oy, cardW, cardH2, TH.card);
        drawBoxOutline(cardX, cardY + oy, cardW, cardH2, TH.border);

        var cx = Math.floor(SW / 2);
        System.setTextColor(C_GOLD, TH.card);
        System.drawString(phaseName, cx - Math.floor(phaseName.length * 4), cardY + 10 + oy, 2);

        drawMoonVisual(cx, cardY + 82, 38, mp.phase, oy);

        var litStr2 = "Illumination: " + mp.illum + "%";
        System.setTextColor(TH.sub, TH.card);
        System.drawString(litStr2, cx - Math.floor(litStr2.length * 3), cardY + 132 + oy, 1);

        var infoY = cardY + cardH2 + 16;
        System.setTextColor(TH.text, TH.bg);
        System.drawString(wday + offNote, cx - Math.floor((wday.length + offNote.length) * 3), infoY + oy, 1);
        System.drawString(hijriLine, cx - Math.floor(hijriLine.length * 4), infoY + 16 + oy, 2);

        System.setTextColor(TH.sub, TH.bg);
        System.drawString(gregLine, cx - Math.floor(gregLine.length * 3), infoY + 42 + oy, 1);
    }

    // 4-Button Footer: [Dates] | [Date] | [Adj:0] | [Night/Reset]
    var barY = SH - ftrH;
    var w4 = Math.floor(SW / 4);
    var adjLbl = "Adj:" + fmtOffset(STATE.hijriOffset);
    var rightLbl = STATE.isCustomDate ? "Reset" : (STATE.darkTheme ? "Day" : "Night");
    var fLabels = ["I. Dates", "Select", adjLbl, rightLbl];

    System.fillRect(0, barY + oy, SW, ftrH, TH.bar);
    for (var b = 0; b < 4; b++) {
        var bx = b * w4;
        var bw = (b === 3) ? (SW - bx) : w4;
        if (b > 0) System.fillRect(bx, barY + 3 + oy, 1, ftrH - 6, C_MUTED);
        var fCol = (b === 2 && STATE.hijriOffset !== 0) ? C_GOLD : ((b === 1) ? C_GOLD : C_WHITE);
        System.setTextColor(fCol, TH.bar);
        System.drawString(fLabels[b], bx + Math.floor((bw - fLabels[b].length * 6) / 2), barY + (IS_TINY ? 5 : 9) + oy, 1);
    }
}

// --- Screen 2: Important Islamic Dates ---
function drawDatesScreen(oy) {
    var hdrH = IS_TINY ? 18 : 24;
    var ftrH = IS_TINY ? 18 : 26;

    System.fillRect(0, oy, SW, hdrH, TH.hdr);
    System.setTextColor(C_WHITE, TH.hdr);
    var dTitle = "Important Dates" + (STATE.hijriOffset !== 0 ? (" (" + fmtOffset(STATE.hijriOffset) + "d)") : "");
    System.drawString(dTitle, Math.floor(SW / 2) - Math.floor(dTitle.length * 3), (IS_TINY ? 5 : 8) + oy, 1);

    var listTop = hdrH + 2, rowH = IS_TINY ? 19 : 30;
    var visRows = Math.floor((SH - ftrH - listTop) / rowH);

    if (STATE.dateCursor < STATE.dateScroll) STATE.dateScroll = STATE.dateCursor;
    if (STATE.dateCursor >= STATE.dateScroll + visRows) STATE.dateScroll = STATE.dateCursor - visRows + 1;

    for (var i = 0; i < visRows; i++) {
        var idx = STATE.dateScroll + i;
        if (idx >= IMPORTANT_LIST.length) break;
        var item = IMPORTANT_LIST[idx];
        var ry = listTop + i * rowH;
        var isCur = (idx === STATE.dateCursor);
        var rbg = isCur ? C_ACCENT : TH.card;
        var rfg = isCur ? C_WHITE : TH.text;
        var subfg = isCur ? C_GOLD : TH.sub;

        System.fillRect(4, ry + oy, SW - 8, rowH - 2, rbg);
        drawBoxOutline(4, ry + oy, SW - 8, rowH - 2, TH.border);

        if (IS_TINY) {
            var line = item.dateStr + ": " + item.label;
            System.setTextColor(rfg, rbg);
            System.drawString(line.substring(0, 35), 8, ry + 5 + oy, 1);
        } else {
            System.setTextColor(subfg, rbg);
            System.drawString(item.dateStr + " (" + item.hijri + ")", 10, ry + 4 + oy, 1);
            System.setTextColor(rfg, rbg);
            System.drawString(item.label, 10, ry + 15 + oy, 1);
        }
    }

    var barY = SH - ftrH;
    var w3 = Math.floor(SW / 3);
    System.fillRect(0, barY + oy, SW, ftrH, TH.bar);
    System.fillRect(w3, barY + 3 + oy, 1, ftrH - 6, C_MUTED);
    System.fillRect(w3 * 2, barY + 3 + oy, 1, ftrH - 6, C_MUTED);

    System.setTextColor(C_WHITE, TH.bar);
    System.drawString("Up", Math.floor((w3 - 12) / 2), barY + (IS_TINY ? 5 : 9) + oy, 1);
    System.drawString("Down", w3 + Math.floor((w3 - 24) / 2), barY + (IS_TINY ? 5 : 9) + oy, 1);
    System.setTextColor(C_GOLD, TH.bar);
    System.drawString("Back", w3 * 2 + Math.floor((SW - w3 * 2 - 24) / 2), barY + (IS_TINY ? 5 : 9) + oy, 1);
}

// --- Screen 3: Select Date Modal ---
function getPickerRows() {
    var top = IS_TINY ? 24 : 44;
    var rowH = IS_TINY ? 25 : 42;
    var gap = IS_TINY ? 4 : 10;
    return [
        { y: top, h: rowH, lbl: "Year",  val: String(STATE.pYear) },
        { y: top + (rowH + gap), h: rowH, lbl: "Month", val: pad2(STATE.pMonth) + " (" + STR_GREG_MONTHS[STATE.pMonth].substring(0, 3) + ")" },
        { y: top + 2 * (rowH + gap), h: rowH, lbl: "Day", val: pad2(STATE.pDay) }
    ];
}

function drawDatePickerScreen(oy) {
    var hdrH = IS_TINY ? 18 : 24;
    var ftrH = IS_TINY ? 20 : 28;

    System.fillRect(0, oy, SW, hdrH, TH.hdr);
    System.setTextColor(C_WHITE, TH.hdr);
    System.drawString("Select Date", Math.floor(SW / 2) - 33, (IS_TINY ? 5 : 8) + oy, 1);

    var rows = getPickerRows();
    var btnW = IS_TINY ? 38 : 48;
    for (var i = 0; i < 3; i++) {
        var r = rows[i];
        var isFoc = (STATE.pFocus === i);

        System.fillRect(10, r.y + oy, btnW, r.h, TH.card);
        drawBoxOutline(10, r.y + oy, btnW, r.h, TH.border);
        System.setTextColor(TH.text, TH.card);
        System.drawString("-", 10 + Math.floor(btnW / 2) - 3, r.y + Math.floor((r.h - 8) / 2) + oy, 1);

        var midX = 14 + btnW;
        var midW = SW - 28 - 2 * btnW;
        var mbg = isFoc ? C_ACCENT : TH.card;
        System.fillRect(midX, r.y + oy, midW, r.h, mbg);
        drawBoxOutline(midX, r.y + oy, midW, r.h, isFoc ? C_ACCENT : TH.border);
        System.setTextColor(isFoc ? C_WHITE : TH.sub, mbg);
        System.drawString(r.lbl + ":", midX + 6, r.y + Math.floor((r.h - 8) / 2) + oy, 1);
        System.setTextColor(isFoc ? C_GOLD : TH.text, mbg);
        System.drawString(r.val, midX + midW - r.val.length * 6 - 6, r.y + Math.floor((r.h - 8) / 2) + oy, 1);

        var px = SW - 10 - btnW;
        System.fillRect(px, r.y + oy, btnW, r.h, TH.card);
        drawBoxOutline(px, r.y + oy, btnW, r.h, TH.border);
        System.setTextColor(TH.text, TH.card);
        System.drawString("+", px + Math.floor(btnW / 2) - 3, r.y + Math.floor((r.h - 8) / 2) + oy, 1);
    }

    var barY = SH - ftrH;
    var w3 = Math.floor(SW / 3);
    System.fillRect(0, barY + oy, SW, ftrH, TH.bar);
    System.fillRect(w3, barY + 3 + oy, 1, ftrH - 6, C_MUTED);
    System.fillRect(w3 * 2, barY + 3 + oy, 1, ftrH - 6, C_MUTED);

    System.setTextColor(C_WHITE, TH.bar);
    System.drawString("Cancel", Math.floor((w3 - 36) / 2), barY + (IS_TINY ? 6 : 10) + oy, 1);
    System.drawString("Today", w3 + Math.floor((w3 - 30) / 2), barY + (IS_TINY ? 6 : 10) + oy, 1);
    System.setTextColor(C_GOLD, TH.bar);
    System.drawString("Apply", w3 * 2 + Math.floor((SW - w3 * 2 - 30) / 2), barY + (IS_TINY ? 6 : 10) + oy, 1);
}

// --- Screen 4: Hijri Date Adjustment (-2, -1, 0, +1, +2) ---
function getAdjustBtnRect(idx) {
    var gap = 5;
    var bw = Math.floor((SW - 20 - gap * 4) / 5);
    var bh = IS_TINY ? 32 : 44;
    var by = IS_TINY ? 58 : Math.floor(SH * 0.45);
    return { x: 10 + idx * (bw + gap), y: by, w: bw, h: bh };
}

function drawAdjustScreen(oy) {
    var hdrH = IS_TINY ? 18 : 24;
    var ftrH = IS_TINY ? 20 : 28;

    System.fillRect(0, oy, SW, hdrH, TH.hdr);
    System.setTextColor(C_WHITE, TH.hdr);
    System.drawString("Hijri Adjustment", Math.floor(SW / 2) - 48, (IS_TINY ? 5 : 8) + oy, 1);

    // Live Hijri Preview for selected tmpOffset
    var h = getAdjustedHijri(STATE.selYear, STATE.selMonth, STATE.selDay, STATE.tmpOffset);
    var preview = h[0] + " " + h[3] + " " + h[2];
    var subLbl = "Moon sighting offset (days):";
    System.setTextColor(TH.sub, TH.bg);
    System.drawString(subLbl, Math.floor((SW - subLbl.length * 6) / 2), (IS_TINY ? 24 : 52) + oy, 1);

    System.setTextColor(C_GOLD, TH.bg);
    System.drawString(preview, Math.floor((SW - preview.length * 6) / 2), (IS_TINY ? 38 : 74) + oy, 1);

    // 5 buttons: [-2] [-1] [0] [+1] [+2]
    for (var i = 0; i < 5; i++) {
        var r = getAdjustBtnRect(i);
        var val = OFFSETS[i];
        var active = (STATE.tmpOffset === val);
        var bg = active ? C_ACCENT : TH.card;
        var fg = active ? C_GOLD : TH.text;
        System.fillRect(r.x, r.y + oy, r.w, r.h, bg);
        drawBoxOutline(r.x, r.y + oy, r.w, r.h, active ? C_GOLD : TH.border);
        var lbl = fmtOffset(val);
        System.setTextColor(fg, bg);
        System.drawString(lbl, r.x + Math.floor((r.w - lbl.length * 6) / 2), r.y + Math.floor((r.h - 8) / 2) + oy, 1);
    }

    var barY = SH - ftrH;
    var half = Math.floor(SW / 2);
    System.fillRect(0, barY + oy, SW, ftrH, TH.bar);
    System.fillRect(half, barY + 3 + oy, 1, ftrH - 6, C_MUTED);
    System.setTextColor(C_WHITE, TH.bar);
    System.drawString("Cancel", Math.floor((half - 36) / 2), barY + (IS_TINY ? 6 : 10) + oy, 1);
    System.setTextColor(C_GOLD, TH.bar);
    System.drawString("Save", half + Math.floor((half - 24) / 2), barY + (IS_TINY ? 6 : 10) + oy, 1);
}

// --- Render Dispatcher ---
function renderFrame() {
    updateTheme();
    if (useSprite) {
        for (var s = 0; s < SLICES; s++) {
            var sliceY = s * SLICE_H;
            System.bindSprite(true);
            System.fillScreen(TH.bg);
            if (STATE.screen === "dates") drawDatesScreen(-sliceY);
            else if (STATE.screen === "datepicker") drawDatePickerScreen(-sliceY);
            else if (STATE.screen === "adjust") drawAdjustScreen(-sliceY);
            else drawMainScreen(-sliceY);
            System.bindSprite(false);
            System.pushSprite(0, sliceY);
        }
    } else {
        System.fillScreen(TH.bg);
        if (STATE.screen === "dates") drawDatesScreen(0);
        else if (STATE.screen === "datepicker") drawDatePickerScreen(0);
        else if (STATE.screen === "adjust") drawAdjustScreen(0);
        else drawMainScreen(0);
    }
}

// --- Actions & Input ---
function stepPicker(row, dir) {
    if (row === 0) STATE.pYear = Math.max(1900, Math.min(2100, STATE.pYear + dir));
    else if (row === 1) STATE.pMonth = ((STATE.pMonth - 1 + dir + 12) % 12) + 1;
    else if (row === 2) {
        var maxD = daysInMonth(STATE.pYear, STATE.pMonth);
        STATE.pDay = ((STATE.pDay - 1 + dir + maxD) % maxD) + 1;
    }
    var md = daysInMonth(STATE.pYear, STATE.pMonth);
    if (STATE.pDay > md) STATE.pDay = md;
}

function openDatePicker() {
    STATE.pYear = STATE.selYear;
    STATE.pMonth = STATE.selMonth;
    STATE.pDay = STATE.selDay;
    STATE.pFocus = 0;
    STATE.screen = "datepicker";
}

function applyDatePicker() {
    STATE.selYear = STATE.pYear;
    STATE.selMonth = STATE.pMonth;
    STATE.selDay = STATE.pDay;
    STATE.isCustomDate = true;
    rebuildImportantDates();
    STATE.screen = "main";
}

function applyHijriOffset(val) {
    STATE.hijriOffset = val;
    saveConfig();
    rebuildImportantDates();
    STATE.screen = "main";
}

function handleTap(tx, ty) {
    if (STATE.screen === "main") {
        var ftrH = IS_TINY ? 18 : 26;
        if (ty >= SH - ftrH) {
            var w4 = Math.floor(SW / 4);
            if (tx < w4) {
                rebuildImportantDates();
                STATE.screen = "dates";
            } else if (tx < w4 * 2) {
                openDatePicker();
            } else if (tx < w4 * 3) {
                STATE.tmpOffset = STATE.hijriOffset;
                STATE.screen = "adjust";
            } else {
                if (STATE.isCustomDate) {
                    setTodayDate();
                    rebuildImportantDates();
                } else {
                    STATE.darkTheme = !STATE.darkTheme;
                    saveConfig();
                }
            }
            return true;
        }
        return false;
    }

    if (STATE.screen === "dates") {
        var ftrH2 = IS_TINY ? 18 : 26;
        if (ty >= SH - ftrH2) {
            var w3b = Math.floor(SW / 3);
            if (tx < w3b && STATE.dateCursor > 0) STATE.dateCursor--;
            else if (tx >= w3b && tx < w3b * 2 && STATE.dateCursor < IMPORTANT_LIST.length - 1) STATE.dateCursor++;
            else if (tx >= w3b * 2) STATE.screen = "main";
            return true;
        }
        var hdrH = IS_TINY ? 18 : 24, listTop = hdrH + 2, rowH = IS_TINY ? 19 : 30;
        var visRows = Math.floor((SH - ftrH2 - listTop) / rowH);
        if (ty >= listTop && ty < listTop + visRows * rowH) {
            var tapped = STATE.dateScroll + Math.floor((ty - listTop) / rowH);
            if (tapped >= 0 && tapped < IMPORTANT_LIST.length) { STATE.dateCursor = tapped; return true; }
        }
        return false;
    }

    if (STATE.screen === "datepicker") {
        var ftrH3 = IS_TINY ? 20 : 28;
        if (ty >= SH - ftrH3) {
            var w3c = Math.floor(SW / 3);
            if (tx < w3c) STATE.screen = "main";
            else if (tx < w3c * 2) { setTodayDate(); rebuildImportantDates(); STATE.screen = "main"; }
            else applyDatePicker();
            return true;
        }
        var rows = getPickerRows(), btnW = IS_TINY ? 38 : 48;
        for (var i = 0; i < 3; i++) {
            var r = rows[i];
            if (ty >= r.y && ty <= r.y + r.h) {
                STATE.pFocus = i;
                if (tx <= 10 + btnW) stepPicker(i, -1);
                else if (tx >= SW - 10 - btnW) stepPicker(i, 1);
                return true;
            }
        }
        return false;
    }

    if (STATE.screen === "adjust") {
        var ftrH4 = IS_TINY ? 20 : 28;
        if (ty >= SH - ftrH4) {
            if (tx < Math.floor(SW / 2)) STATE.screen = "main";
            else applyHijriOffset(STATE.tmpOffset);
            return true;
        }
        for (var j = 0; j < 5; j++) {
            var ar = getAdjustBtnRect(j);
            if (tx >= ar.x && tx <= ar.x + ar.w && ty >= ar.y && ty <= ar.y + ar.h) {
                if (STATE.tmpOffset === OFFSETS[j]) applyHijriOffset(OFFSETS[j]);
                else STATE.tmpOffset = OFFSETS[j];
                return true;
            }
        }
        return false;
    }
    return false;
}

function handleNav(dir, click, keyChar) {
    if (STATE.screen === "main") {
        if (dir === "left" || keyChar === "i" || keyChar === "I") { rebuildImportantDates(); STATE.screen = "dates"; return true; }
        if (click || keyChar === "s" || keyChar === "S") { openDatePicker(); return true; }
        if (keyChar === "h" || keyChar === "H" || keyChar === "a" || keyChar === "A") { STATE.tmpOffset = STATE.hijriOffset; STATE.screen = "adjust"; return true; }
        if (dir === "up" || keyChar === "+" || keyChar === "=") {
            if (STATE.hijriOffset < 2) { applyHijriOffset(STATE.hijriOffset + 1); return true; }
        }
        if (dir === "down" || keyChar === "-") {
            if (STATE.hijriOffset > -2) { applyHijriOffset(STATE.hijriOffset - 1); return true; }
        }
        if (dir === "right" || keyChar === "t" || keyChar === "T") {
            if (dir === "right" && STATE.isCustomDate) { setTodayDate(); rebuildImportantDates(); }
            else { STATE.darkTheme = !STATE.darkTheme; saveConfig(); }
            return true;
        }
        return false;
    }

    if (STATE.screen === "dates") {
        if (dir === "up" && STATE.dateCursor > 0) { STATE.dateCursor--; return true; }
        if (dir === "down" && STATE.dateCursor < IMPORTANT_LIST.length - 1) { STATE.dateCursor++; return true; }
        if (dir === "right" || dir === "left" || click) { STATE.screen = "main"; return true; }
        return false;
    }

    if (STATE.screen === "datepicker") {
        if (dir === "up" && STATE.pFocus > 0) { STATE.pFocus--; return true; }
        if (dir === "down" && STATE.pFocus < 2) { STATE.pFocus++; return true; }
        if (dir === "left") { stepPicker(STATE.pFocus, -1); return true; }
        if (dir === "right") { stepPicker(STATE.pFocus, 1); return true; }
        if (click) { applyDatePicker(); return true; }
        return false;
    }

    if (STATE.screen === "adjust") {
        if (dir === "left" && STATE.tmpOffset > -2) { STATE.tmpOffset--; return true; }
        if (dir === "right" && STATE.tmpOffset < 2) { STATE.tmpOffset++; return true; }
        if (click) { applyHijriOffset(STATE.tmpOffset); return true; }
        return false;
    }
    return false;
}

// --- Init & Main Loop ---
loadConfig();
setTodayDate();
rebuildImportantDates();

var needsRedraw = true;
var wasTouched = false;

while (true) {
    try {
        var touch = System.getTouch();
        if (touch && touch.touched) {
            if (!wasTouched) {
                wasTouched = true;
                if (handleTap(touch.x, touch.y)) needsRedraw = true;
            }
        } else {
            wasTouched = false;
        }
    } catch (e) {}

    try {
        if (typeof Trackball !== "undefined" && Trackball && typeof Trackball.getState === "function") {
            var tb = Trackball.getState();
            if (tb) {
                if (tb.up && handleNav("up", false, null)) needsRedraw = true;
                if (tb.down && handleNav("down", false, null)) needsRedraw = true;
                if (tb.left && handleNav("left", false, null)) needsRedraw = true;
                if (tb.right && handleNav("right", false, null)) needsRedraw = true;
                if (tb.clicked && handleNav(null, true, null)) needsRedraw = true;
            }
        }
    } catch (e) {}

    try {
        if (typeof Keyboard !== "undefined" && Keyboard) {
            var kbReady = (typeof Keyboard.isAvailable === "function") ? Keyboard.isAvailable() : true;
            if (kbReady && typeof Keyboard.getEvent === "function") {
                var ev = Keyboard.getEvent();
                if (ev) {
                    var kn = ev.name || "";
                    var ch = ev.char || null;
                    if (kn === "Up" && handleNav("up", false, null)) needsRedraw = true;
                    else if (kn === "Down" && handleNav("down", false, null)) needsRedraw = true;
                    else if (kn === "Left" && handleNav("left", false, null)) needsRedraw = true;
                    else if (kn === "Right" && handleNav("right", false, null)) needsRedraw = true;
                    else if (kn === "Enter" && handleNav(null, true, null)) needsRedraw = true;
                    else if (kn === "Backspace" && STATE.screen !== "main") { STATE.screen = "main"; needsRedraw = true; }
                    else if (ch && handleNav(null, false, ch)) needsRedraw = true;
                }
            }
        }
    } catch (e) {}

    if (needsRedraw) {
        renderFrame();
        needsRedraw = false;
    }

    System.delay(16);
}