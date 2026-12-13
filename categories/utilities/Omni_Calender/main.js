// Omni Calendar Pro (Bangla + Arabic Hijri + English Gregorian + Saka) for KryonOS v3.0.0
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

// --- Pro Dark Glass Palette ---
var C_BG       = System.color(14, 16, 22);
var C_BAR      = System.color(24, 28, 38);
var C_SURFACE  = System.color(30, 35, 48);
var C_SURFACE2 = System.color(42, 48, 66);
var C_BORDER   = System.color(54, 62, 82);
var C_WHITE    = System.color(248, 248, 250);
var C_MUTED    = System.color(150, 162, 182);
var C_GOLD     = System.color(252, 204, 62);
var C_CYAN     = System.color(72, 214, 232);
var C_RED      = System.color(240, 86, 84);
var C_GREEN    = System.color(68, 198, 118);

// Calendar System Accents
var CAL_ENG = 0, CAL_BN = 1, CAL_AR = 2, CAL_SAKA = 3;
var CAL_NAMES = ["ENGLISH", "BANGLA", "ARABIC", "SHOKABDO"];
var CAL_TAGS  = ["ENG", "BN", "AR", "SK"];
var CAL_COLORS = [
    System.color(46, 118, 214),  // English Royal Blue
    System.color(192, 46, 42),   // Bangla Crimson
    System.color(24, 148, 94),   // Arabic Emerald
    System.color(142, 80, 182)   // Shokabdo Amethyst
];
var CAL_COLORS_DK = [
    System.color(28, 74, 140),
    System.color(126, 28, 26),
    System.color(16, 98, 62),
    System.color(92, 50, 120)
];

var C_CELL_WE  = System.color(42, 32, 44);
var C_CELL_SEL = System.color(22, 114, 86);
var C_CELL_TDY = System.color(74, 58, 20);
var C_TDY_PILL = System.color(218, 158, 28);

function playClick() {
    if (HAS_SPK) {
        try { Speaker.playBeep("click"); } catch (e) {}
    }
}

// ============================================================================
// 4 CALENDAR ENGINES (GREGORIAN, BANGLA 2019, ARABIC HIJRI, SAKA) VIA JDN
// ============================================================================
var WK_SHORT    = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var WK_BN_SHORT = ["Rob", "Shm", "Mon", "Bud", "Bri", "Shk", "Shn"];

var EN_MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
var EN_SHORT  = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var EN_DAYS   = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isGregLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0); }
function getGregDays(y, m) { return (m === 2 && isGregLeap(y)) ? 29 : EN_DAYS[m]; }

function gregToJdn(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var yy = y + 4800 - a;
    var mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
function jdnToGreg(jdn) {
    var a = jdn + 32044;
    var b = Math.floor((4 * a + 3) / 146097);
    var c = a - Math.floor((146097 * b) / 4);
    var d = Math.floor((4 * c + 3) / 1461);
    var e = c - Math.floor((1461 * d) / 4);
    var m = Math.floor((5 * e + 2) / 153);
    var day = e - Math.floor((153 * m + 2) / 5) + 1;
    var month = m + 3 - 12 * Math.floor(m / 10);
    var year = 100 * b + d - 4800 + Math.floor(m / 10);
    return { y: year, m: month, d: day };
}
function jdnToWeekday(jdn) { return ((jdn + 1) % 7 + 7) % 7; }

// Bangla (2019 Revised Bangla Academy)
var BN_MONTHS = ["", "Boishakh", "Jyoishtho", "Asharh", "Shrabon", "Bhadro", "Ashwin", "Kartik", "Ogrohayon", "Poush", "Magh", "Falgun", "Choitro"];
var BN_SHORT  = ["", "Boi", "Jyo", "Ash", "Shr", "Bha", "Asw", "Kar", "Ogr", "Pou", "Mag", "Fal", "Cho"];
var BN_SEASON = ["", "Grishmo", "Grishmo", "Borsha", "Borsha", "Shorot", "Shorot", "Hemonto", "Hemonto", "Sheet", "Sheet", "Boshonto", "Boshonto"];

function getBanglaDays(by, bm) {
    if (bm <= 6) return 31;
    if (bm === 11) return isGregLeap(by + 594) ? 30 : 29;
    return 30;
}
function banglaToJdn(by, bm, bd) {
    var jdn = gregToJdn(by + 593, 4, 14);
    for (var i = 1; i < bm; i++) jdn += getBanglaDays(by, i);
    return jdn + (bd - 1);
}
function jdnToBangla(jdn) {
    var g = jdnToGreg(jdn);
    var pohela = gregToJdn(g.y, 4, 14);
    var by, off;
    if (jdn >= pohela) { by = g.y - 593; off = jdn - pohela; }
    else { by = g.y - 594; off = jdn - gregToJdn(g.y - 1, 4, 14); }
    for (var bm = 1; bm <= 12; bm++) {
        var len = getBanglaDays(by, bm);
        if (off < len) return { y: by, m: bm, d: off + 1 };
        off -= len;
    }
    return { y: by, m: 12, d: 30 };
}

// Arabic Hijri + Hilal Moon Offset
var AR_MONTHS = ["", "Muharram", "Safar", "Rabi I", "Rabi II", "Jumada I", "Jumada II", "Rajab", "Shaban", "Ramadan", "Shawwal", "Dh.Qadah", "Dh.Hijjah"];
var AR_SHORT  = ["", "Muh", "Saf", "Rb1", "Rb2", "Jm1", "Jm2", "Raj", "Sha", "Ram", "Shw", "DhQ", "DhH"];
var hijriOffset = 0;

function isHijriLeap(hy) { return ((11 * hy + 14) % 30) < 11; }
function getHijriDays(hy, hm) {
    if (hm === 12) return isHijriLeap(hy) ? 30 : 29;
    return (hm % 2 === 1) ? 30 : 29;
}
function hijriToJdnNoOff(hy, hm, hd) {
    var leapDays = Math.floor((11 * (hy - 1) + 14) / 30);
    var daysYr = 354 * (hy - 1) + leapDays;
    var daysMo = 30 * (hm - 1) - Math.floor((hm - 1) / 2);
    return 1948439 + daysYr + daysMo + (hd - 1);
}
function hijriToJdn(hy, hm, hd) { return hijriToJdnNoOff(hy, hm, hd) - hijriOffset; }
function jdnToHijri(jdn) {
    var adj = jdn + hijriOffset;
    var days = adj - 1948439;
    if (days < 0) return { y: 1, m: 1, d: 1 };
    var hy = Math.floor((30 * days + 10646) / 10631);
    while (hijriToJdnNoOff(hy + 1, 1, 1) <= adj) hy++;
    while (hijriToJdnNoOff(hy, 1, 1) > adj) hy--;
    var rem = adj - hijriToJdnNoOff(hy, 1, 1);
    for (var hm = 1; hm <= 12; hm++) {
        var md = getHijriDays(hy, hm);
        if (rem < md) return { y: hy, m: hm, d: rem + 1 };
        rem -= md;
    }
    return { y: hy, m: 12, d: 30 };
}

// Shokabdo / Saka
var SK_MONTHS = ["", "Chaitra", "Vaisakha", "Jyaistha", "Asadha", "Sravana", "Bhadra", "Asvina", "Kartika", "Agrahayan", "Pausa", "Magha", "Phalguna"];
var SK_SHORT  = ["", "Cha", "Vai", "Jya", "Asa", "Sra", "Bha", "Asv", "Kar", "Agr", "Pau", "Mag", "Pha"];

function getSakaDays(sy, sm) {
    if (sm === 1) return isGregLeap(sy + 78) ? 31 : 30;
    if (sm <= 6) return 31;
    return 30;
}
function sakaToJdn(sy, sm, sd) {
    var gy = sy + 78;
    var jdn = gregToJdn(gy, 3, isGregLeap(gy) ? 21 : 22);
    for (var i = 1; i < sm; i++) jdn += getSakaDays(sy, i);
    return jdn + (sd - 1);
}
function jdnToSaka(jdn) {
    var g = jdnToGreg(jdn);
    var c1 = gregToJdn(g.y, 3, isGregLeap(g.y) ? 21 : 22);
    var sy = (jdn >= c1) ? (g.y - 78) : (g.y - 79);
    var off = jdn - sakaToJdn(sy, 1, 1);
    for (var sm = 1; sm <= 12; sm++) {
        var md = getSakaDays(sy, sm);
        if (off < md) return { y: sy, m: sm, d: off + 1 };
        off -= md;
    }
    return { y: sy, m: 12, d: 30 };
}

function getCalDays(calType, y, m) {
    if (calType === CAL_ENG) return getGregDays(y, m);
    if (calType === CAL_BN)  return getBanglaDays(y, m);
    if (calType === CAL_AR)  return getHijriDays(y, m);
    return getSakaDays(y, m);
}
function calToJdn(calType, y, m, d) {
    if (calType === CAL_ENG) return gregToJdn(y, m, d);
    if (calType === CAL_BN)  return banglaToJdn(y, m, d);
    if (calType === CAL_AR)  return hijriToJdn(y, m, d);
    return sakaToJdn(y, m, d);
}
function jdnToCal(calType, jdn) {
    if (calType === CAL_ENG) return jdnToGreg(jdn);
    if (calType === CAL_BN)  return jdnToBangla(jdn);
    if (calType === CAL_AR)  return jdnToHijri(jdn);
    return jdnToSaka(jdn);
}
function getCalMonthName(calType, m, shortForm) {
    if (calType === CAL_ENG) return shortForm ? EN_SHORT[m] : EN_MONTHS[m];
    if (calType === CAL_BN)  return shortForm ? BN_SHORT[m] : BN_MONTHS[m];
    if (calType === CAL_AR)  return shortForm ? AR_SHORT[m] : AR_MONTHS[m];
    return shortForm ? SK_SHORT[m] : SK_MONTHS[m];
}

// Holidays
var HOLIDAYS = [
    { cal: CAL_BN,  m: 1,  d: 1,  title: "Pohela Boishakh" },
    { cal: CAL_ENG, m: 2,  d: 21, title: "Shaheed Dibosh (21 Feb)" },
    { cal: CAL_ENG, m: 3,  d: 26, title: "Independence Day (BD)" },
    { cal: CAL_ENG, m: 5,  d: 1,  title: "May Day" },
    { cal: CAL_BN,  m: 1,  d: 25, title: "Rabindra Jayanti" },
    { cal: CAL_BN,  m: 2,  d: 11, title: "Nazrul Jayanti" },
    { cal: CAL_BN,  m: 8,  d: 1,  title: "Nobanno Utshob" },
    { cal: CAL_ENG, m: 12, d: 16, title: "Bijoy Dibosh (16 Dec)" },
    { cal: CAL_ENG, m: 12, d: 25, title: "Christmas Day" },
    { cal: CAL_ENG, m: 1,  d: 1,  title: "English New Year" },
    { cal: CAL_AR,  m: 1,  d: 1,  title: "Hijri New Year (1 Muh)" },
    { cal: CAL_AR,  m: 1,  d: 10, title: "Ashura (10 Muh)" },
    { cal: CAL_AR,  m: 3,  d: 12, title: "Eid-e-Milad-un-Nabi" },
    { cal: CAL_AR,  m: 7,  d: 27, title: "Shab-e-Meraj (27 Raj)" },
    { cal: CAL_AR,  m: 8,  d: 15, title: "Shab-e-Barat (15 Sha)" },
    { cal: CAL_AR,  m: 9,  d: 1,  title: "1 Ramadan (Fasting)" },
    { cal: CAL_AR,  m: 9,  d: 27, title: "Laylat al-Qadr" },
    { cal: CAL_AR,  m: 10, d: 1,  title: "Eid al-Fitr (1 Shw)" },
    { cal: CAL_AR,  m: 12, d: 10, title: "Eid al-Adha (10 DhH)" }
];

var upcomingHols = [];
function buildUpcomingHolidays() {
    upcomingHols = [];
    var baseDt = [jdnToGreg(todayJdn).y, jdnToBangla(todayJdn).y, jdnToHijri(todayJdn).y];
    for (var i = 0; i < HOLIDAYS.length; i++) {
        var h = HOLIDAYS[i];
        var yr = baseDt[h.cal];
        var jdn = calToJdn(h.cal, yr, h.m, h.d);
        if (jdn < todayJdn) {
            yr++;
            jdn = calToJdn(h.cal, yr, h.m, h.d);
        }
        upcomingHols.push({
            cal: h.cal, y: yr, m: h.m, d: h.d, title: h.title,
            jdn: jdn, diff: jdn - todayJdn
        });
    }
    upcomingHols.sort(function(a, b) { return a.diff - b.diff; });
}

function findHolidayAtJdn(jdn) {
    var en = jdnToGreg(jdn);
    var bn = jdnToBangla(jdn);
    var ar = jdnToHijri(jdn);
    for (var i = 0; i < HOLIDAYS.length; i++) {
        var h = HOLIDAYS[i];
        if (h.cal === CAL_ENG && en.m === h.m && en.d === h.d) return h.title;
        if (h.cal === CAL_BN  && bn.m === h.m && bn.d === h.d) return h.title;
        if (h.cal === CAL_AR  && ar.m === h.m && ar.d === h.d) return h.title;
    }
    return "";
}

// ============================================================================
// APP STATE & RTC INIT
// ============================================================================
var tY = System.getYear(), tM = System.getMonth(), tD = System.getDay();
if (!tY || tY < 2020 || tM < 1 || tM > 12) { tY = 2026; tM = 12; tD = 12; }
var todayJdn = gregToJdn(tY, tM, tD);
buildUpcomingHolidays();

var viewMode = "HOME";
var homeIdx = 0;
var activeCal = CAL_BN;
var viewY = 1433, viewM = 8, selD = 27;

var convSrcCal = CAL_ENG;
var convD = tD, convM = tM, convY = tY;
var convJdn = todayJdn;
var convFocus = 0;

var holScroll = 0, holIdx = 0;
var appRunning = true;

function openCalendarAtJdn(calType, jdn) {
    activeCal = calType;
    var dt = jdnToCal(calType, jdn);
    viewY = dt.y; viewM = dt.m; selD = dt.d;
    viewMode = "CAL";
}

function openConverterAtJdn(calType, jdn) {
    convSrcCal = calType;
    var dt = jdnToCal(calType, jdn);
    convY = dt.y; convM = dt.m; convD = dt.d;
    convJdn = jdn;
    viewMode = "CONV";
}

function stepCalMonth(delta) {
    viewM += delta;
    if (viewM < 1) { viewM = 12; viewY--; }
    else if (viewM > 12) { viewM = 1; viewY++; }
    var mx = getCalDays(activeCal, viewY, viewM);
    if (selD > mx) selD = mx;
}

function stepCalYear(delta) {
    viewY = Math.max(1, viewY + delta);
    var mx = getCalDays(activeCal, viewY, viewM);
    if (selD > mx) selD = mx;
}

function stepCalDay(delta) {
    var j = calToJdn(activeCal, viewY, viewM, selD) + delta;
    var dt = jdnToCal(activeCal, j);
    viewY = dt.y; viewM = dt.m; selD = dt.d;
}

function adjustConv(field, delta) {
    if (field === 0) {
        var md = getCalDays(convSrcCal, convY, convM);
        convD = ((convD - 1 + delta) % md + md) % md + 1;
    } else if (field === 1) {
        convM = ((convM - 1 + delta) % 12 + 12) % 12 + 1;
        var md2 = getCalDays(convSrcCal, convY, convM);
        if (convD > md2) convD = md2;
    } else {
        convY = Math.max(1, convY + delta);
        var md3 = getCalDays(convSrcCal, convY, convM);
        if (convD > md3) convD = md3;
    }
    convJdn = calToJdn(convSrcCal, convY, convM, convD);
}

// ============================================================================
// LAYOUT METRICS & PRO UI BUTTONS + VECTOR ICONS
// ============================================================================
var HDR_H = IS_TINY ? 18 : 26;
var SUB_H = IS_TINY ? 14 : 20;
var WK_H  = IS_TINY ? 10 : 14;
var BOT_H = IS_TINY ? 16 : (IS_LANDSCAPE ? 50 : 74);
var GRID_Y = HDR_H + SUB_H + WK_H + 2;
var COL_W = Math.floor((SW - 8) / 7);
var GRID_X = Math.floor((SW - COL_W * 7) / 2);
var ROW_H = Math.max(12, Math.floor((SH - GRID_Y - BOT_H - 2) / 6));

var HOL_ITEM_H = IS_TINY ? 24 : (IS_LANDSCAPE ? 36 : 36);
var HOL_VIS_ROWS = Math.max(3, Math.floor((SH - HDR_H - (IS_TINY ? 4 : 24)) / HOL_ITEM_H));

function drawButtonIcon(iconName, bx, by, bw, bh, fg, bg, sliceY, sliceEnd) {
    if (by + bh < sliceY || by >= sliceEnd) return;
    var cx = bx + Math.floor(bw / 2);
    var cy = by + Math.floor(bh / 2);
    if (iconName === "UP") {
        // Crisp 2px Material Up Chevron
        System.fillTriangle(cx, cy - 4 - sliceY, cx - 5, cy + 3 - sliceY, cx + 5, cy + 3 - sliceY, fg);
        System.fillTriangle(cx, cy - 1 - sliceY, cx - 3, cy + 4 - sliceY, cx + 3, cy + 4 - sliceY, bg);
    } else if (iconName === "DN") {
        // Crisp 2px Material Down Chevron
        System.fillTriangle(cx, cy + 4 - sliceY, cx - 5, cy - 3 - sliceY, cx + 5, cy - 3 - sliceY, fg);
        System.fillTriangle(cx, cy + 1 - sliceY, cx - 3, cy - 4 - sliceY, cx + 3, cy - 4 - sliceY, bg);
    }
}

var uiBtns = [];
function buildUIButtons() {
    uiBtns = [];

    if (viewMode === "HOME") {
        var pad = IS_TINY ? 4 : 7;
        var topY = HDR_H + (IS_TINY ? 3 : 18);
        var botBarH = IS_TINY ? 18 : 28;
        var availH = SH - topY - botBarH - pad;
        var cardW = Math.floor((SW - pad * 3) / 2);
        var cardH = Math.floor((availH - pad) / 2);
        for (var i = 0; i < 4; i++) {
            var r = Math.floor(i / 2), c = i % 2;
            uiBtns.push({
                x: pad + c * (cardW + pad),
                y: topY + r * (cardH + pad),
                w: cardW, h: cardH,
                calIdx: i, act: "OPEN_CAL"
            });
        }
        var bY = SH - botBarH + 2;
        var bH = botBarH - 5;
        var bw3 = Math.floor((SW - 20) / 3);
        uiBtns.push({ x: 6,            y: bY, w: bw3, h: bH, label: "CONVERTER", bg: C_SURFACE, fg: C_CYAN, br: C_CYAN, act: "OPEN_CONV" });
        uiBtns.push({ x: 10 + bw3,     y: bY, w: bw3, h: bH, label: "HOLIDAYS",  bg: C_SURFACE, fg: C_GOLD, br: C_GOLD, act: "OPEN_HOL" });
        uiBtns.push({ x: 14 + bw3 * 2, y: bY, w: bw3, h: bH, label: "HILAL:" + (hijriOffset > 0 ? "+1" : (hijriOffset < 0 ? "-1" : "0")), bg: C_SURFACE, fg: C_GREEN, br: C_BORDER, act: "HILAL_STEP" });
        return;
    }

    if (viewMode === "CAL") {
        // Strictly x < 196 in top/sub rows to protect OS exit x>=200, y<=40
        uiBtns.push({ x: 4,   y: 3, w: 38, h: HDR_H - 6, label: "< ALL", bg: CAL_COLORS_DK[activeCal], fg: C_WHITE, br: C_BORDER, act: "GO_HOME" });
        uiBtns.push({ x: 158, y: 3, w: 34, h: HDR_H - 6, label: "TDY",   bg: C_TDY_PILL, fg: C_BG, br: C_GOLD, act: "CAL_TODAY" });

        var sy = HDR_H + 2, sh = SUB_H - 4;
        uiBtns.push({ x: 4,   y: sy, w: 26, h: sh, label: "<M", bg: C_SURFACE, fg: C_GOLD, br: C_BORDER, act: "PREV_M" });
        uiBtns.push({ x: 32,  y: sy, w: 26, h: sh, label: "M>", bg: C_SURFACE, fg: C_GOLD, br: C_BORDER, act: "NEXT_M" });
        uiBtns.push({ x: 136, y: sy, w: 26, h: sh, label: "<Y", bg: C_SURFACE, fg: C_CYAN, br: C_BORDER, act: "PREV_Y" });
        uiBtns.push({ x: 164, y: sy, w: 26, h: sh, label: "Y>", bg: C_SURFACE, fg: C_CYAN, br: C_BORDER, act: "NEXT_Y" });

        var bY2 = SH - (IS_TINY ? 15 : 22);
        var bH2 = IS_TINY ? 13 : 19;
        var bw = IS_TINY ? 56 : 70;
        uiBtns.push({ x: 4,           y: bY2, w: bw, h: bH2, label: "CONVERT",  bg: C_SURFACE, fg: C_CYAN, br: C_BORDER, act: "CAL_TO_CONV" });
        uiBtns.push({ x: 8 + bw,      y: bY2, w: bw, h: bH2, label: "HOLIDAYS", bg: C_SURFACE, fg: C_GOLD, br: C_BORDER, act: "OPEN_HOL" });
        uiBtns.push({ x: SW - bw - 4, y: bY2, w: bw, h: bH2, label: "NEXT CAL", bg: CAL_COLORS_DK[activeCal], fg: C_WHITE, br: CAL_COLORS[activeCal], act: "SWITCH_CAL" });
        return;
    }

    if (viewMode === "CONV") {
        uiBtns.push({ x: 4, y: 3, w: 46, h: HDR_H - 6, label: "< ALL", bg: C_SURFACE, fg: C_WHITE, br: C_BORDER, act: "GO_HOME" });

        var tabY = IS_TINY ? 22 : 42;
        var tabH = IS_TINY ? 14 : 18;
        var tabW = Math.floor((SW - 20) / 4);
        for (var ti = 0; ti < 4; ti++) {
            uiBtns.push({
                x: 4 + ti * (tabW + 4), y: tabY, w: tabW, h: tabH,
                label: CAL_TAGS[ti],
                bg: (convSrcCal === ti) ? CAL_COLORS[ti] : C_SURFACE,
                fg: C_WHITE,
                br: (convSrcCal === ti) ? C_GOLD : C_BORDER,
                act: "CONV_TAB", cal: ti
            });
        }

        var rY0 = tabY + tabH + (IS_TINY ? 3 : 8);
        var rowStep = IS_TINY ? 17 : 24;
        var midX = Math.floor(SW / 2);
        for (var fi = 0; fi < 3; fi++) {
            var ry = rY0 + fi * rowStep;
            var bh = IS_TINY ? 15 : 20;
            uiBtns.push({ x: midX - 96, y: ry, w: 30, h: bh, label: "-", bg: C_SURFACE2, fg: C_GOLD, br: C_BORDER, act: "CONV_DEC", f: fi });
            uiBtns.push({ x: midX + 66, y: ry, w: 30, h: bh, label: "+", bg: C_SURFACE2, fg: C_GOLD, br: C_BORDER, act: "CONV_INC", f: fi });
        }
        var goY = SH - (IS_TINY ? 18 : 26);
        uiBtns.push({ x: midX - 62, y: goY, w: 124, h: IS_TINY ? 16 : 22, label: "OPEN IN CAL", bg: CAL_COLORS[convSrcCal], fg: C_WHITE, br: C_GOLD, act: "CONV_OPEN" });
        return;
    }

    if (viewMode === "HOL") {
        uiBtns.push({ x: 4,   y: 3, w: 46, h: HDR_H - 6, label: "< ALL", bg: C_SURFACE, fg: C_WHITE, br: C_BORDER, act: "GO_HOME" });
        uiBtns.push({ x: 142, y: 3, w: 24, h: HDR_H - 6, label: "", icon: "UP", bg: C_SURFACE2, fg: C_GOLD, br: C_BORDER, act: "HOL_UP" });
        uiBtns.push({ x: 168, y: 3, w: 24, h: HDR_H - 6, label: "", icon: "DN", bg: C_SURFACE2, fg: C_GOLD, br: C_BORDER, act: "HOL_DN" });
    }
}

function drawSlice(sliceY, sliceEnd) {
    var i, r, c;

    // ------------------------------------------------------------------------
    // VIEW 1: PRO DASHBOARD (Clean Hardware Font 2 & Font 4, Zero Distortion!)
    // ------------------------------------------------------------------------
    if (viewMode === "HOME") {
        if (sliceY < HDR_H) {
            System.fillRect(0, 0 - sliceY, SW, HDR_H, C_BAR);
            System.drawFastHLine(0, HDR_H - 1 - sliceY, SW, C_GOLD);
            System.setTextColor(C_GOLD, C_BAR);
            System.drawString("OMNI CALENDAR", 8, (IS_TINY ? 5 : 6) - sliceY, IS_TINY ? 1 : 2);

            var tm = System.getTime();
            var pillW = tm.length * 6 + 12;
            var pillX = SW - pillW - 6;
            System.fillRoundRect(pillX, 4 - sliceY, pillW, HDR_H - 8, 4, C_SURFACE2);
            System.setTextColor(C_CYAN, C_SURFACE2);
            System.drawString(tm, pillX + 6, (IS_TINY ? 5 : 9) - sliceY, 1);
        }

        if (!IS_TINY && sliceY < HDR_H + 16) {
            var gT = jdnToGreg(todayJdn);
            var wkT = WK_SHORT[jdnToWeekday(todayJdn)];
            System.setTextColor(C_MUTED, C_BG);
            System.drawString("Today: " + wkT + ", " + gT.d + " " + EN_SHORT[gT.m] + " " + gT.y + "  (Tap card)", 8, HDR_H + 4 - sliceY, 1);
        }

        var dEn = jdnToGreg(todayJdn);
        var dBn = jdnToBangla(todayJdn);
        var dAr = jdnToHijri(todayJdn);
        var dSk = jdnToSaka(todayJdn);

        for (i = 0; i < 4; i++) {
            var b = uiBtns[i];
            if (b.y + b.h < sliceY || b.y >= sliceEnd) continue;
            var sel = (homeIdx === i);
            var hdrCol = CAL_COLORS[i];
            var hdrH = IS_TINY ? 12 : 18;

            System.fillRoundRect(b.x, b.y - sliceY, b.w, b.h, 6, C_SURFACE);
            System.fillRoundRect(b.x + 1, b.y + 1 - sliceY, b.w - 2, hdrH, 5, hdrCol);
            System.fillRect(b.x + 1, b.y + hdrH - 3 - sliceY, b.w - 2, 4, hdrCol);
            System.drawRoundRect(b.x, b.y - sliceY, b.w, b.h, 6, sel ? C_GOLD : C_BORDER);

            System.setTextColor(C_WHITE, hdrCol);
            System.drawString(CAL_NAMES[i], b.x + 6, b.y + (IS_TINY ? 2 : 5) - sliceY, 1);
            System.drawString(">", b.x + b.w - 11, b.y + (IS_TINY ? 2 : 5) - sliceY, 1);

            var bodyY = b.y + hdrH + (IS_TINY ? 2 : 4);
            var dStrH, mStrH, yStrH, tagStrH, tagColH;

            if (i === CAL_ENG) {
                dStrH = "" + dEn.d;
                mStrH = EN_SHORT[dEn.m] + " " + dEn.y;
                yStrH = WK_SHORT[jdnToWeekday(todayJdn)];
                tagStrH = "Gregorian";
                tagColH = C_CYAN;
            } else if (i === CAL_BN) {
                dStrH = "" + dBn.d;
                mStrH = BN_MONTHS[dBn.m];
                yStrH = dBn.y + " B.S.";
                tagStrH = BN_SEASON[dBn.m];
                tagColH = C_GOLD;
            } else if (i === CAL_AR) {
                dStrH = "" + dAr.d;
                mStrH = AR_MONTHS[dAr.m];
                yStrH = dAr.y + " AH";
                tagStrH = "Hilal " + (hijriOffset > 0 ? "+1" : (hijriOffset < 0 ? "-1" : "0"));
                tagColH = C_GREEN;
            } else {
                dStrH = "" + dSk.d;
                mStrH = SK_MONTHS[dSk.m];
                yStrH = dSk.y + " Saka";
                tagStrH = "Solar Saka";
                tagColH = C_MUTED;
            }

            if (IS_TINY) {
                System.setTextColor(C_GOLD, C_SURFACE);
                System.drawString(dStrH + " " + mStrH, b.x + 6, bodyY - sliceY, 1);
                System.setTextColor(C_WHITE, C_SURFACE);
                System.drawString(yStrH, b.x + 6, bodyY + 11 - sliceY, 1);
            } else if (IS_LANDSCAPE) {
                // Landscape 320x240: Font 4 Day on left, Font 2 Month + Font 1 Year on right
                System.setTextColor(C_GOLD, C_SURFACE);
                System.drawString(dStrH, b.x + 8, bodyY + 4 - sliceY, 4);
                var rx = b.x + 42;
                System.setTextColor(C_WHITE, C_SURFACE);
                System.drawString(mStrH, rx, bodyY + 4 - sliceY, 2);
                System.setTextColor(C_CYAN, C_SURFACE);
                System.drawString(yStrH, rx, bodyY + 23 - sliceY, 1);
                if (b.h >= 72) {
                    System.fillRoundRect(b.x + 6, b.y + b.h - 17 - sliceY, b.w - 12, 13, 3, C_SURFACE2);
                    System.setTextColor(tagColH, C_SURFACE2);
                    System.drawString(tagStrH, b.x + 10, b.y + b.h - 14 - sliceY, 1);
                }
            } else {
                // Portrait 240x320: Font 4 Day + Font 2 Month + Font 2 Year stacked cleanly
                System.setTextColor(C_GOLD, C_SURFACE);
                System.drawString(dStrH, b.x + 8, bodyY + 2 - sliceY, 4);
                System.setTextColor(C_WHITE, C_SURFACE);
                System.drawString(mStrH, b.x + 8, bodyY + 31 - sliceY, 2);
                System.setTextColor(C_CYAN, C_SURFACE);
                System.drawString(yStrH, b.x + 8, bodyY + 49 - sliceY, 2);
                if (b.h >= 94) {
                    System.fillRoundRect(b.x + 6, b.y + b.h - 19 - sliceY, b.w - 12, 14, 3, C_SURFACE2);
                    System.setTextColor(tagColH, C_SURFACE2);
                    System.drawString(tagStrH, b.x + 10, b.y + b.h - 16 - sliceY, 1);
                }
            }
        }
    }

    // ------------------------------------------------------------------------
    // VIEW 2: FULL INTERACTIVE CALENDAR (Generous Cell Padding & Clean Borders)
    // ------------------------------------------------------------------------
    else if (viewMode === "CAL") {
        if (sliceY < HDR_H) {
            var hc = CAL_COLORS[activeCal];
            System.fillRect(0, 0 - sliceY, SW, HDR_H, hc);
            System.drawFastHLine(0, HDR_H - 1 - sliceY, SW, C_GOLD);
            var mNm = getCalMonthName(activeCal, viewM, false);
            var hdrTitle = mNm + " " + viewY;
            if (hdrTitle.length > 13 && !IS_LANDSCAPE) hdrTitle = getCalMonthName(activeCal, viewM, true) + " " + viewY;
            System.setTextColor(C_WHITE, hc);
            System.drawString(hdrTitle, 46, (IS_TINY ? 5 : 6) - sliceY, IS_TINY ? 1 : 2);

            if (IS_LANDSCAPE && SW >= 300) {
                var tmC = System.getTime();
                System.setTextColor(C_GOLD, hc);
                System.drawString(tmC, SW - tmC.length * 6 - 8, 9 - sliceY, 1);
            }
        }

        var firstJdn = calToJdn(activeCal, viewY, viewM, 1);
        var daysInM = getCalDays(activeCal, viewY, viewM);
        var startWk = jdnToWeekday(firstJdn);
        var gStart = jdnToGreg(firstJdn);
        var gEnd = jdnToGreg(firstJdn + daysInM - 1);

        if (HDR_H + SUB_H >= sliceY && HDR_H < sliceEnd) {
            System.fillRect(0, HDR_H - sliceY, SW, SUB_H, C_BAR);
            var midStr = (activeCal === CAL_ENG) ? CAL_NAMES[activeCal] : (EN_SHORT[gStart.m] + "-" + EN_SHORT[gEnd.m] + " " + gEnd.y);
            System.setTextColor(C_MUTED, C_BAR);
            System.drawString(midStr, 62, HDR_H + (IS_TINY ? 3 : 6) - sliceY, 1);
            if (IS_LANDSCAPE && SW >= 300) {
                var rTag = (activeCal === CAL_BN) ? BN_SEASON[viewM] : CAL_NAMES[activeCal];
                System.setTextColor(C_CYAN, C_BAR);
                System.drawString(rTag, SW - rTag.length * 6 - 8, HDR_H + 6 - sliceY, 1);
            }
        }

        var wkY = HDR_H + SUB_H + 1;
        if (wkY + WK_H >= sliceY && wkY < sliceEnd) {
            var wkArr = (activeCal === CAL_BN) ? WK_BN_SHORT : WK_SHORT;
            for (c = 0; c < 7; c++) {
                var wx = GRID_X + c * COL_W;
                System.setTextColor((c === 0 || c === 5 || c === 6) ? C_RED : C_MUTED, C_BG);
                System.drawString(wkArr[c], wx + Math.floor((COL_W - wkArr[c].length * 6) / 2), wkY + 2 - sliceY, 1);
            }
        }

        for (r = 0; r < 6; r++) {
            var cy = GRID_Y + r * ROW_H;
            if (cy + ROW_H < sliceY || cy >= sliceEnd) continue;
            for (c = 0; c < 7; c++) {
                var idx = r * 7 + c;
                var dNum = idx - startWk + 1;
                var cx = GRID_X + c * COL_W;
                var cw = COL_W - 2, ch = ROW_H - 2;
                if (dNum < 1 || dNum > daysInM) {
                    System.fillRoundRect(cx, cy - sliceY, cw, ch, 3, C_BAR);
                    continue;
                }

                var jdn = firstJdn + (dNum - 1);
                var isToday = (jdn === todayJdn);
                var isSel = (dNum === selD);
                var isWe = (c === 5 || c === 6);
                var hol = findHolidayAtJdn(jdn);

                // Clean single-border card styling (no double border cutting into numbers!)
                var cbg = isSel ? C_CELL_SEL : (isToday ? C_CELL_TDY : (isWe ? C_CELL_WE : C_SURFACE));
                var cbr = isSel ? C_CYAN : (isToday ? C_GOLD : C_BORDER);
                System.fillRoundRect(cx, cy - sliceY, cw, ch, 4, cbg);
                if (isSel || isToday) {
                    System.drawRoundRect(cx, cy - sliceY, cw, ch, 4, cbr);
                }

                var numCol = isToday ? C_GOLD : (hol ? C_RED : ((c === 0 || isWe) ? C_RED : C_WHITE));
                if (isSel) numCol = C_WHITE;

                // Generous inner padding (padX=5, padY=3) so numbers never stick to cell edges
                var padX = IS_TINY ? 2 : 5;
                var padY = IS_TINY ? 2 : 3;
                var dStr = "" + dNum;
                System.setTextColor(numCol, cbg);
                if (!IS_TINY && !IS_LANDSCAPE && ch >= 26) {
                    System.drawString(dStr, cx + padX, cy + padY - sliceY, 2);
                } else {
                    System.drawString(dStr, cx + padX, cy + padY - sliceY, 1);
                }

                // Secondary sub-date cleanly padded from bottom-right corner
                if (!IS_TINY || cw >= 28) {
                    var subD = (activeCal === CAL_ENG) ? jdnToBangla(jdn).d : jdnToGreg(jdn).d;
                    var sStr = "" + subD;
                    System.setTextColor(isSel ? C_GOLD : C_MUTED, cbg);
                    System.drawString(sStr, cx + cw - sStr.length * 6 - (IS_TINY ? 2 : 4), cy + ch - 10 - sliceY, 1);
                }

                // Holiday dot placed cleanly in empty Bottom-Left corner with padding
                if (hol) {
                    var dotR = (ch >= 18) ? 2 : 1;
                    System.fillCircle(cx + (IS_TINY ? 3 : 6), cy + ch - (IS_TINY ? 3 : 5) - sliceY, dotR, C_GOLD);
                }
            }
        }

        // Cross-Reference Selected Day Card (Clear Font 1/2, all 4 calendars!)
        var infoY = GRID_Y + ROW_H * 6 + 2;
        var bBarY = SH - (IS_TINY ? 15 : 22);
        if (!IS_TINY && infoY + 20 >= sliceY && infoY < sliceEnd) {
            var sJdn = calToJdn(activeCal, viewY, viewM, selD);
            var sEn = jdnToGreg(sJdn);
            var sBn = jdnToBangla(sJdn);
            var sAr = jdnToHijri(sJdn);
            var sSk = jdnToSaka(sJdn);
            var sHol = findHolidayAtJdn(sJdn);

            var panH = Math.max(20, bBarY - infoY - 3);
            System.fillRoundRect(4, infoY - sliceY, SW - 8, panH, 5, C_SURFACE);
            System.drawRoundRect(4, infoY - sliceY, SW - 8, panH, 5, C_BORDER);

            System.setTextColor(C_WHITE, C_SURFACE);
            var l1 = WK_SHORT[jdnToWeekday(sJdn)] + " " + sEn.d + " " + EN_SHORT[sEn.m] + " " + sEn.y + " | " + sAr.d + " " + AR_SHORT[sAr.m] + " " + sAr.y;
            System.drawString(l1, 10, infoY + 4 - sliceY, 1);

            if (panH >= 24) {
                System.setTextColor(C_GOLD, C_SURFACE);
                var l2 = "BN: " + sBn.d + " " + BN_SHORT[sBn.m] + " " + sBn.y + " | SK: " + sSk.d + " " + SK_SHORT[sSk.m] + " " + sSk.y;
                System.drawString(l2, 10, infoY + 15 - sliceY, 1);

                if (IS_LANDSCAPE && sHol) {
                    System.setTextColor(C_RED, C_SURFACE);
                    System.drawString("* " + sHol, SW - sHol.length * 6 - 18, infoY + 4 - sliceY, 1);
                }
            }
            if (!IS_LANDSCAPE && panH >= 38) {
                System.setTextColor(sHol ? C_RED : C_CYAN, C_SURFACE);
                System.drawString(sHol ? ("* " + sHol) : (BN_SEASON[sBn.m] + " | " + System.getTime()), 10, infoY + 28 - sliceY, 1);
            }
        }
    }

    // ------------------------------------------------------------------------
    // VIEW 3: PRO 4-WAY DATE CONVERTER
    // ------------------------------------------------------------------------
    else if (viewMode === "CONV") {
        if (sliceY < HDR_H) {
            System.fillRect(0, 0 - sliceY, SW, HDR_H, C_BAR);
            System.drawFastHLine(0, HDR_H - 1 - sliceY, SW, C_GOLD);
            System.setTextColor(C_GOLD, C_BAR);
            System.drawString("4-WAY CONVERTER", 56, (IS_TINY ? 5 : 6) - sliceY, IS_TINY ? 1 : 2);
        }
        if (!IS_TINY && sliceY < 42) {
            System.setTextColor(C_MUTED, C_BG);
            System.drawString("Select Input Calendar:", 8, HDR_H + 4 - sliceY, 1);
        }

        var tabY = IS_TINY ? 22 : 42;
        var tabH = IS_TINY ? 14 : 18;
        var rY0 = tabY + tabH + (IS_TINY ? 3 : 8);
        var rowStep = IS_TINY ? 17 : 24;
        var midX = Math.floor(SW / 2);
        var fLabs = ["Day", "Month", "Year"];
        var fVals = ["" + convD, getCalMonthName(convSrcCal, convM, true), "" + convY];

        for (i = 0; i < 3; i++) {
            var ry = rY0 + i * rowStep;
            var boxH = IS_TINY ? 15 : 20;
            if (ry + boxH >= sliceY && ry < sliceEnd) {
                var foc = (convFocus === i);
                System.fillRoundRect(midX - 62, ry - sliceY, 124, boxH, 4, foc ? C_CELL_SEL : C_SURFACE);
                System.drawRoundRect(midX - 62, ry - sliceY, 124, boxH, 4, foc ? C_GOLD : C_BORDER);
                System.setTextColor(C_MUTED, foc ? C_CELL_SEL : C_SURFACE);
                System.drawString(fLabs[i] + ":", midX - 54, ry + (IS_TINY ? 4 : 6) - sliceY, 1);
                System.setTextColor(C_WHITE, foc ? C_CELL_SEL : C_SURFACE);
                System.drawString(fVals[i], midX - 6, ry + (IS_TINY ? 4 : 6) - sliceY, 1);
            }
        }

        var outY = rY0 + 3 * rowStep + 2;
        var outH = SH - outY - (IS_TINY ? 22 : 30);
        if (outY + outH >= sliceY && outY < sliceEnd) {
            System.fillRoundRect(6, outY - sliceY, SW - 12, outH, 6, C_SURFACE);
            System.drawRoundRect(6, outY - sliceY, SW - 12, outH, 6, C_GOLD);

            var cEn = jdnToGreg(convJdn);
            var cBn = jdnToBangla(convJdn);
            var cAr = jdnToHijri(convJdn);
            var cSk = jdnToSaka(convJdn);
            var stepL = IS_TINY ? 10 : Math.max(14, Math.floor((outH - 8) / 4));

            System.fillCircle(14, outY + 9 - sliceY, 3, CAL_COLORS[0]);
            System.setTextColor(C_CYAN, C_SURFACE);
            System.drawString("EN: " + WK_SHORT[jdnToWeekday(convJdn)] + " " + cEn.d + " " + EN_SHORT[cEn.m] + " " + cEn.y, 24, outY + 5 - sliceY, 1);

            System.fillCircle(14, outY + 9 + stepL - sliceY, 3, CAL_COLORS[1]);
            System.setTextColor(C_GOLD, C_SURFACE);
            System.drawString("BN: " + cBn.d + " " + BN_MONTHS[cBn.m] + " " + cBn.y + " BS", 24, outY + 5 + stepL - sliceY, 1);

            if (outH >= 40) {
                System.fillCircle(14, outY + 9 + stepL * 2 - sliceY, 3, CAL_COLORS[2]);
                System.setTextColor(C_WHITE, C_SURFACE);
                System.drawString("AR: " + cAr.d + " " + AR_MONTHS[cAr.m] + " " + cAr.y + " AH", 24, outY + 5 + stepL * 2 - sliceY, 1);
            }
            if (outH >= 54) {
                System.fillCircle(14, outY + 9 + stepL * 3 - sliceY, 3, CAL_COLORS[3]);
                System.setTextColor(C_MUTED, C_SURFACE);
                System.drawString("SK: " + cSk.d + " " + SK_MONTHS[cSk.m] + " " + cSk.y + " Saka", 24, outY + 5 + stepL * 3 - sliceY, 1);
            }
        }
    }

    // ------------------------------------------------------------------------
    // VIEW 4: PRO UPCOMING HOLIDAYS VIEW (Vector Scroll Chevrons + Swipe)
    // ------------------------------------------------------------------------
    else if (viewMode === "HOL") {
        if (sliceY < HDR_H) {
            System.fillRect(0, 0 - sliceY, SW, HDR_H, C_BAR);
            System.drawFastHLine(0, HDR_H - 1 - sliceY, SW, C_GOLD);
            System.setTextColor(C_GOLD, C_BAR);
            System.drawString("UPCOMING", 56, (IS_TINY ? 5 : 6) - sliceY, IS_TINY ? 1 : 2);
            if (IS_LANDSCAPE && SW >= 300) {
                var cntStr = (holIdx + 1) + "/" + upcomingHols.length;
                System.setTextColor(C_CYAN, C_BAR);
                System.drawString(cntStr, SW - cntStr.length * 6 - 8, 9 - sliceY, 1);
            }
        }

        var listY = HDR_H + 5;
        for (i = 0; i < HOL_VIS_ROWS; i++) {
            var hi = holScroll + i;
            if (hi >= upcomingHols.length) break;
            var hy = listY + i * HOL_ITEM_H;
            if (hy + HOL_ITEM_H < sliceY || hy >= sliceEnd) continue;

            var hIt = upcomingHols[hi];
            var hEn = jdnToGreg(hIt.jdn);
            var isSelH = (hi === holIdx);
            var hBg = isSelH ? C_CELL_SEL : C_SURFACE;
            var cardH = HOL_ITEM_H - 4;

            System.fillRoundRect(5, hy - sliceY, SW - 14, cardH, 5, hBg);
            System.drawRoundRect(5, hy - sliceY, SW - 14, cardH, 5, isSelH ? C_GOLD : C_BORDER);

            var pillW = IS_TINY ? 34 : 46;
            var pillBg = CAL_COLORS[hIt.cal];
            System.fillRoundRect(8, hy + 3 - sliceY, pillW, cardH - 6, 4, pillBg);
            System.setTextColor(C_WHITE, pillBg);
            var dBadge = hIt.d + " " + getCalMonthName(hIt.cal, hIt.m, true).substring(0, 3);
            System.drawString(dBadge, 8 + Math.max(1, Math.floor((pillW - dBadge.length * 6) / 2)), hy + Math.floor((cardH - 8) / 2) - sliceY, 1);

            var txtX = 8 + pillW + 7;
            System.setTextColor(C_WHITE, hBg);
            var ttl = hIt.title;
            var maxChars = Math.floor((SW - txtX - 18) / 6);
            if (ttl.length > maxChars) ttl = ttl.substring(0, maxChars);
            System.drawString(ttl, txtX, hy + (IS_TINY ? 2 : 5) - sliceY, 1);

            if (!IS_TINY) {
                var subH = hEn.d + " " + EN_SHORT[hEn.m] + " " + hEn.y;
                var remStr = (hIt.diff === 0) ? "TODAY!" : (hIt.diff === 1 ? "Tomorrow" : ("In " + hIt.diff + "d"));
                System.setTextColor(C_CYAN, hBg);
                System.drawString(subH, txtX, hy + 18 - sliceY, 1);
                System.setTextColor((hIt.diff <= 7) ? C_GOLD : C_MUTED, hBg);
                System.drawString(remStr, SW - remStr.length * 6 - 16, hy + 18 - sliceY, 1);
            }
        }

        var sbX = SW - 6, sbH = SH - listY - (IS_TINY ? 4 : 20);
        if (sbH > 20 && listY < sliceEnd && listY + sbH >= sliceY) {
            System.fillRect(sbX, listY - sliceY, 3, sbH, C_SURFACE2);
            var thH = Math.max(12, Math.floor((HOL_VIS_ROWS / upcomingHols.length) * sbH));
            var thY = listY + Math.floor((holScroll / Math.max(1, upcomingHols.length - HOL_VIS_ROWS)) * (sbH - thH));
            System.fillRect(sbX, thY - sliceY, 3, thH, C_GOLD);
        }

        if (!IS_TINY) {
            var ftY = SH - 14;
            if (ftY + 12 >= sliceY && ftY < sliceEnd) {
                System.setTextColor(C_MUTED, C_BG);
                var fTxt = "Tap or swipe to browse holidays";
                System.drawString(fTxt, Math.floor((SW - fTxt.length * 6) / 2), ftY - sliceY, 1);
            }
        }
    }

    // Draw Interactive Buttons + Crisp Vector Icons
    for (i = 0; i < uiBtns.length; i++) {
        var btn = uiBtns[i];
        if (btn.act === "OPEN_CAL") continue;
        if (btn.y + btn.h >= sliceY && btn.y < sliceEnd) {
            System.fillRoundRect(btn.x, btn.y - sliceY, btn.w, btn.h, 4, btn.bg);
            System.drawRoundRect(btn.x, btn.y - sliceY, btn.w, btn.h, 4, btn.br || C_BORDER);
            if (btn.icon) {
                drawButtonIcon(btn.icon, btn.x, btn.y, btn.w, btn.h, btn.fg, btn.bg, sliceY, sliceEnd);
            } else if (btn.label) {
                System.setTextColor(btn.fg, btn.bg);
                var tx = btn.x + Math.max(2, Math.floor((btn.w - btn.label.length * 6) / 2));
                var ty = btn.y + Math.floor((btn.h - 8) / 2);
                System.drawString(btn.label, tx, ty - sliceY, 1);
            }
        }
    }
}

function renderFrame() {
    buildUIButtons();
    if (USE_SPRITE) {
        for (var s = 0; s < SLICES; s++) {
            var sliceY = s * SLICE_H;
            System.bindSprite(true);
            System.fillScreen(C_BG);
            drawSlice(sliceY, sliceY + SLICE_H);
            System.bindSprite(false);
            System.pushSprite(0, sliceY);
        }
    } else {
        System.fillScreen(C_BG);
        drawSlice(0, SH);
    }
}

// ============================================================================
// INPUT HANDLING (Touch + Swipe Scroll + Keyboard + Trackball)
// ============================================================================
function handleBtn(b) {
    playClick();
    if (b.act === "OPEN_CAL") {
        homeIdx = b.calIdx;
        openCalendarAtJdn(b.calIdx, todayJdn);
    } else if (b.act === "GO_HOME") {
        viewMode = "HOME";
    } else if (b.act === "OPEN_CONV") {
        openConverterAtJdn(CAL_ENG, todayJdn);
    } else if (b.act === "CAL_TO_CONV") {
        openConverterAtJdn(activeCal, calToJdn(activeCal, viewY, viewM, selD));
    } else if (b.act === "OPEN_HOL") {
        buildUpcomingHolidays();
        viewMode = "HOL"; holScroll = 0; holIdx = 0;
    } else if (b.act === "HILAL_STEP") {
        hijriOffset = (hijriOffset === 0) ? 1 : (hijriOffset === 1 ? -1 : 0);
        buildUpcomingHolidays();
    } else if (b.act === "CAL_TODAY") {
        openCalendarAtJdn(activeCal, todayJdn);
    } else if (b.act === "PREV_M") {
        stepCalMonth(-1);
    } else if (b.act === "NEXT_M") {
        stepCalMonth(1);
    } else if (b.act === "PREV_Y") {
        stepCalYear(-1);
    } else if (b.act === "NEXT_Y") {
        stepCalYear(1);
    } else if (b.act === "SWITCH_CAL") {
        var curJ = calToJdn(activeCal, viewY, viewM, selD);
        openCalendarAtJdn((activeCal + 1) % 4, curJ);
    } else if (b.act === "CONV_TAB") {
        openConverterAtJdn(b.cal, convJdn);
    } else if (b.act === "CONV_DEC") {
        convFocus = b.f; adjustConv(b.f, -1);
    } else if (b.act === "CONV_INC") {
        convFocus = b.f; adjustConv(b.f, 1);
    } else if (b.act === "CONV_OPEN") {
        openCalendarAtJdn(convSrcCal, convJdn);
    } else if (b.act === "HOL_UP") {
        if (holScroll > 0) holScroll--;
        if (holIdx >= holScroll + HOL_VIS_ROWS) holIdx = holScroll + HOL_VIS_ROWS - 1;
    } else if (b.act === "HOL_DN") {
        if (holScroll < upcomingHols.length - HOL_VIS_ROWS) holScroll++;
        if (holIdx < holScroll) holIdx = holScroll;
    }
}

function handleTap(tx, ty) {
    var i;
    for (i = 0; i < uiBtns.length; i++) {
        var b = uiBtns[i];
        if (tx >= b.x && tx <= b.x + b.w && ty >= b.y && ty <= b.y + b.h) {
            handleBtn(b);
            return;
        }
    }

    if (viewMode === "CAL") {
        if (ty >= GRID_Y && ty < GRID_Y + ROW_H * 6) {
            var c = Math.floor((tx - GRID_X) / COL_W);
            var r = Math.floor((ty - GRID_Y) / ROW_H);
            if (c >= 0 && c < 7 && r >= 0 && r < 6) {
                var startWk = jdnToWeekday(calToJdn(activeCal, viewY, viewM, 1));
                var dNum = r * 7 + c - startWk + 1;
                var maxD = getCalDays(activeCal, viewY, viewM);
                if (dNum >= 1 && dNum <= maxD) {
                    selD = dNum;
                    playClick();
                }
            }
        }
    } else if (viewMode === "HOL") {
        var listY = HDR_H + 5;
        if (ty >= listY && ty < listY + HOL_VIS_ROWS * HOL_ITEM_H) {
            var hi = holScroll + Math.floor((ty - listY) / HOL_ITEM_H);
            if (hi >= 0 && hi < upcomingHols.length) {
                holIdx = hi;
                var hIt = upcomingHols[hi];
                openCalendarAtJdn(hIt.cal, hIt.jdn);
                playClick();
            }
        }
    }
}

var wasTouched = false, touchStartY = 0, touchLastX = 0, touchLastY = 0, touchDragged = false;
function processTouch() {
    var t = System.getTouch();
    if (t && t.touched) {
        if (!wasTouched) {
            wasTouched = true;
            touchDragged = false;
            touchStartY = t.y;
            touchLastX = t.x;
            touchLastY = t.y;
        } else {
            touchLastX = t.x;
            if (viewMode === "HOL" && Math.abs(t.y - touchLastY) >= 18) {
                touchDragged = true;
                if (t.y < touchLastY && holScroll < upcomingHols.length - HOL_VIS_ROWS) holScroll++;
                else if (t.y > touchLastY && holScroll > 0) holScroll--;
                touchLastY = t.y;
            } else if (Math.abs(t.y - touchStartY) > 12) {
                touchDragged = true;
                touchLastY = t.y;
            }
        }
    } else if (wasTouched) {
        if (!touchDragged) handleTap(touchLastX, touchLastY);
        wasTouched = false;
    }
}

var tbAccX = 0, tbAccY = 0;
function processTrackball() {
    if (!HAS_TB) return;
    var d = Trackball.getDelta();
    if (d) {
        tbAccX += d.dx; tbAccY += d.dy;
        if (Math.abs(tbAccX) >= 3 || Math.abs(tbAccY) >= 3) {
            var sx = (tbAccX >= 3) ? 1 : ((tbAccX <= -3) ? -1 : 0);
            var sy = (tbAccY >= 3) ? 1 : ((tbAccY <= -3) ? -1 : 0);
            tbAccX = 0; tbAccY = 0;

            if (viewMode === "HOME") {
                if (sx !== 0) homeIdx = (homeIdx ^ 1);
                if (sy !== 0) homeIdx = (homeIdx ^ 2);
            } else if (viewMode === "CAL") {
                if (sx !== 0) stepCalDay(sx);
                else if (sy !== 0) stepCalDay(sy * 7);
            } else if (viewMode === "CONV") {
                if (sy !== 0) convFocus = ((convFocus + sy) % 3 + 3) % 3;
                if (sx !== 0) adjustConv(convFocus, sx);
            } else if (viewMode === "HOL") {
                holIdx = Math.max(0, Math.min(upcomingHols.length - 1, holIdx + sy));
                if (holIdx < holScroll) holScroll = holIdx;
                if (holIdx >= holScroll + HOL_VIS_ROWS) holScroll = holIdx - HOL_VIS_ROWS + 1;
            }
        }
    }
    if (Trackball.isClicked()) {
        playClick();
        if (viewMode === "HOME") openCalendarAtJdn(homeIdx, todayJdn);
        else if (viewMode === "CAL") openCalendarAtJdn(activeCal, todayJdn);
        else if (viewMode === "CONV") openCalendarAtJdn(convSrcCal, convJdn);
        else if (viewMode === "HOL") openCalendarAtJdn(upcomingHols[holIdx].cal, upcomingHols[holIdx].jdn);
    }
}

function processKeyboard() {
    if (!HAS_KBD) return;
    while (true) {
        var ev = Keyboard.getEvent();
        if (!ev) break;
        var nm = ev.name || "", ch = ev.char || "";

        if (nm === "ESC" || ch === "\x1b") {
            if (viewMode !== "HOME") { viewMode = "HOME"; playClick(); }
            else { appRunning = false; return; }
            continue;
        }

        if (viewMode === "HOME") {
            if (nm === "LEFT" || nm === "RIGHT" || ch === "a" || ch === "d") homeIdx = (homeIdx ^ 1);
            else if (nm === "UP" || nm === "DOWN" || ch === "w" || ch === "s") homeIdx = (homeIdx ^ 2);
            else if (nm === "ENTER" || ch === "\n" || nm === "SPACE" || ch === " ") openCalendarAtJdn(homeIdx, todayJdn);
            else if (ch >= "1" && ch <= "4") openCalendarAtJdn(parseInt(ch, 10) - 1, todayJdn);
            else if (ch === "c" || ch === "C") openConverterAtJdn(CAL_ENG, todayJdn);
            else if (ch === "h" || ch === "H") { buildUpcomingHolidays(); viewMode = "HOL"; holScroll = 0; holIdx = 0; }
            playClick();
        } else if (viewMode === "CAL") {
            if (nm === "LEFT" || ch === "a") stepCalDay(-1);
            else if (nm === "RIGHT" || ch === "d") stepCalDay(1);
            else if (nm === "UP" || ch === "w") stepCalDay(-7);
            else if (nm === "DOWN" || ch === "s") stepCalDay(7);
            else if (ch === "q" || ch === "[") stepCalMonth(-1);
            else if (ch === "e" || ch === "]") stepCalMonth(1);
            else if (ch === "z") stepCalYear(-1);
            else if (ch === "x") stepCalYear(1);
            else if (ch === "t" || ch === "T") openCalendarAtJdn(activeCal, todayJdn);
            else if (ch === "c" || ch === "C") openConverterAtJdn(activeCal, calToJdn(activeCal, viewY, viewM, selD));
            else if (ch === "h" || ch === "H") { buildUpcomingHolidays(); viewMode = "HOL"; holScroll = 0; holIdx = 0; }
            else if (nm === "TAB") openCalendarAtJdn((activeCal + 1) % 4, calToJdn(activeCal, viewY, viewM, selD));
            playClick();
        } else if (viewMode === "CONV") {
            if (nm === "UP" || ch === "w") convFocus = (convFocus + 2) % 3;
            else if (nm === "DOWN" || ch === "s") convFocus = (convFocus + 1) % 3;
            else if (nm === "LEFT" || ch === "a" || ch === "-") adjustConv(convFocus, -1);
            else if (nm === "RIGHT" || ch === "d" || ch === "+") adjustConv(convFocus, 1);
            else if (ch === "m" || ch === "M") openConverterAtJdn((convSrcCal + 1) % 4, convJdn);
            else if (nm === "ENTER" || ch === "\n") openCalendarAtJdn(convSrcCal, convJdn);
            playClick();
        } else if (viewMode === "HOL") {
            if (nm === "UP" || ch === "w") {
                if (holIdx > 0) holIdx--;
                if (holIdx < holScroll) holScroll = holIdx;
            } else if (nm === "DOWN" || ch === "s") {
                if (holIdx < upcomingHols.length - 1) holIdx++;
                if (holIdx >= holScroll + HOL_VIS_ROWS) holScroll = holIdx - HOL_VIS_ROWS + 1;
            } else if (nm === "ENTER" || ch === "\n" || nm === "SPACE" || ch === " ") {
                openCalendarAtJdn(upcomingHols[holIdx].cal, upcomingHols[holIdx].jdn);
            }
            playClick();
        }
    }
}

// ============================================================================
// MAIN LOOP
// ============================================================================
while (appRunning) {
    processTouch();
    processTrackball();
    processKeyboard();
    if (!appRunning) break;

    renderFrame();
    System.delay(35);
}

if (USE_SPRITE) {
    System.deleteSprite();
}