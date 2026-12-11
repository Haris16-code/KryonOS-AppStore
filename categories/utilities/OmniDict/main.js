// ============================================================================
// OmniDict — Universal Master Dictionary for KryonOS (ES5.1 & Responsive)
// Binary Uint8Array Streaming Parser (UTF-8 Safe), SD Guard & Progress Bar
// ============================================================================

var G = (typeof System !== "undefined" && typeof System.fillScreen === "function")
  ? System
  : (typeof Graphics !== "undefined" ? Graphics : System);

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

// App Navigation & Modal States
var TAB_SEARCH        = 0;
var TAB_LOCAL         = 1;
var TAB_DOWNLOAD      = 2;
var STATE_DETAIL      = 3;
var STATE_NO_SD       = 4;
var STATE_CONFIRM_DL  = 5;
var STATE_DOWNLOADING = 6;

var currentTab = TAB_SEARCH;
var returnTabAfterModal = TAB_DOWNLOAD;
var isRunning = true;

var CATALOG_URL    = "https://raw.githubusercontent.com/shifat100/KryonOS-Web/refs/heads/main/storage/omnidict/catalog.json";
var LOCAL_DICT_DIR = "dicts/";
var SD_BASE_DIR    = "/sd/omnidict";
var SD_DICT_DIR    = "/sd/omnidict/dicts/";
var ACTIVE_CONF    = "active_dict.txt";

var activeDictId    = "default";
var activeDictData  = {};
var isLargeDictMode = false;
var activeDictPath  = "";
var activeDictSize  = 0;
var activeDictRoot  = 0x7B; // 0x7B '{' object map, 0x5B '[' array of objects
var sparseIndex     = [];   // [{ word: String, offset: Number }]

var searchQuery       = "";
var searchResults     = [];
var scrollOffset      = 0;
var selectedResultIdx = 0;
var selectedWord      = "";
var selectedMeaning   = "";
var selectedDesc      = "";

var onlinePacks       = [];
var onlineScroll      = 0;
var catalogLoaded     = false;
var isDownloading     = false;
var packFilter        = "";
var downloadStatusMsg = "";
var pendingPack       = null;

// Streaming Download Progress State
var dlPackName    = "";
var dlTargetPath  = "";
var dlPercent     = 0;
var dlBytesRead   = 0;
var dlTotalBytes  = 0;
var dlSpeedKBps   = 0;
var dlStartMs     = 0;
var dlLastDrawMs  = 0;
var dlLastPct     = -1;

// Installed Packs: [{ id, path, onSD, size }]
var localPacks  = [];
var localScroll = 0;

// Strict 16-Bit RGB565 Colors
var C_BG     = 0x0000;
var C_PANEL  = 0x18E3;
var C_BORDER = 0x39E7;
var C_ACCENT = 0x03D9;
var C_ACT_BG = 0x02E0;
var C_WHITE  = 0xFFFF;
var C_MUTED  = 0x8410;
var C_YELLOW = 0xFFE0;
var C_GREEN  = 0x07E0;
var C_RED    = 0xF800;
var C_CYAN   = 0x07FF;
var C_NAVY   = 0x10A2;

// ------------------------------------------------------------------------
// Responsive Layout Geometry & Sliced Buffer
// ------------------------------------------------------------------------
var L = {
    compact: false,
    topH: 30,
    tabY: 31,
    tabH: 28,
    contentY: 61,
    marginX: 10,
    footH: 28,
    footY: 288,
    searchBarH: 30,
    searchItemH: 38,
    searchMaxVis: 4,
    localItemH: 40,
    localMaxVis: 4,
    dlItemH: 44,
    dlMaxVis: 3
};

function computeLayout() {
    L.compact = (SCREEN_H < 170);
    L.marginX = L.compact ? 4 : 10;
    L.topH = L.compact ? 20 : (SCREEN_W > SCREEN_H ? 26 : 30);
    L.tabY = L.topH + 1;
    L.tabH = L.compact ? 18 : (SCREEN_W > SCREEN_H ? 24 : 28);
    L.contentY = L.tabY + L.tabH + 2;
    L.footH = L.compact ? 18 : 26;
    L.footY = SCREEN_H - L.footH - 4;

    L.searchBarH = L.compact ? 20 : 28;
    var listStart = L.contentY + L.searchBarH + 8;
    var availH = Math.max(32, L.footY - listStart - 4);

    L.searchItemH = L.compact ? 28 : 36;
    L.searchMaxVis = Math.max(1, Math.floor(availH / L.searchItemH));

    var localStart = L.contentY + (L.compact ? 16 : 22);
    var localAvail = Math.max(34, L.footY - localStart - 4);
    L.localItemH = L.compact ? 30 : 40;
    L.localMaxVis = Math.max(1, Math.floor(localAvail / L.localItemH));

    var dlStart = L.contentY + L.searchBarH + (L.compact ? 14 : 22);
    var dlAvail = Math.max(36, L.footY - dlStart - 4);
    L.dlItemH = L.compact ? 34 : 44;
    L.dlMaxVis = Math.max(1, Math.floor(dlAvail / L.dlItemH));
}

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

// ------------------------------------------------------------------------
// SD Card Verification & Formatting Helpers
// ------------------------------------------------------------------------
function isSDCardAvailable() {
    if (typeof FS === "undefined") return false;
    try {
        if (typeof FS.isSDMounted === "function") {
            if (FS.isSDMounted()) return true;
            if (typeof FS.mountSD === "function") {
                FS.mountSD();
                return !!FS.isSDMounted();
            }
            return false;
        }
        if (typeof FS.exists === "function") {
            return !!FS.exists("/sd");
        }
    } catch (e) {}
    return false;
}

function ensureSDDictDir() {
    if (!isSDCardAvailable()) return false;
    try {
        if (!FS.exists(SD_BASE_DIR) && typeof FS.mkdir === "function") {
            FS.mkdir(SD_BASE_DIR);
        }
        if (!FS.exists(SD_DICT_DIR) && typeof FS.mkdir === "function") {
            FS.mkdir(SD_DICT_DIR);
        }
        return true;
    } catch (e) {
        return false;
    }
}

function promptInsertSDCard(backTab) {
    returnTabAfterModal = (typeof backTab === "number") ? backTab : TAB_DOWNLOAD;
    currentTab = STATE_NO_SD;
    if (typeof System !== "undefined" && typeof System.notify === "function") {
        System.notify({
            title: "SD Card Required",
            message: "Please insert SDCard to proceed",
            icon: "warning",
            duration: 2500
        });
    }
    render();
}

function parseSizeStringToBytes(sizeStr) {
    if (!sizeStr) return 0;
    var s = String(sizeStr).toUpperCase().trim();
    var num = parseFloat(s);
    if (isNaN(num) || num <= 0) return 0;
    if (s.indexOf("GB") !== -1) return Math.floor(num * 1024 * 1024 * 1024);
    if (s.indexOf("MB") !== -1) return Math.floor(num * 1024 * 1024);
    if (s.indexOf("KB") !== -1) return Math.floor(num * 1024);
    return Math.floor(num);
}

function formatBytesMB(bytes) {
    if (!bytes || bytes <= 0) return "0.00 MB";
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(2) + " MB";
    return (bytes / 1024).toFixed(1) + " KB";
}

function getPackLanguageHint() {
    var idLow = (activeDictId || "").toLowerCase();
    if (idLow.indexOf("bn") !== -1) return "Bengali";
    if (idLow.indexOf("ar") !== -1) return "Arabic";
    if (idLow.indexOf("hi") !== -1) return "Hindi";
    if (idLow.indexOf("ur") !== -1) return "Urdu";
    return "Unicode";
}

// Safe ASCII sanitizer (avoids RegExp/UTF-8 issues on Duktape)
function sanitizeAsciiString(str, fallbackLabel) {
    if (str === null || typeof str === "undefined") return "";
    var raw = String(str);
    var out = "";
    var prevSpace = false;
    var hasNonAscii = false;

    for (var i = 0; i < raw.length; i++) {
        var c = raw.charCodeAt(i);
        if (c >= 32 && c <= 126) {
            if (c === 32) {
                if (!prevSpace && out.length > 0) {
                    out += " ";
                    prevSpace = true;
                }
            } else {
                out += raw.charAt(i);
                prevSpace = false;
            }
        } else if (c === 10 || c === 13 || c === 9) {
            if (!prevSpace && out.length > 0) {
                out += " ";
                prevSpace = true;
            }
        } else if (c > 126) {
            hasNonAscii = true;
        }
    }

    if (out.length > 0 && out.charAt(out.length - 1) === " ") {
        out = out.substring(0, out.length - 1);
    }
    if (out === "()" || out === "[]") out = "";

    if (out.length === 0 && (hasNonAscii || raw.length > 0)) {
        return fallbackLabel || ("[" + getPackLanguageHint() + " translation - UTF8]");
    }
    return out;
}

// ------------------------------------------------------------------------
// Binary Byte-Level JSON Helpers (Immune to Sliced UTF-8 Crash)
// ------------------------------------------------------------------------
function readBinaryChunk(filePath, offset, length) {
    if (typeof FS === "undefined" || typeof FS.readChunk !== "function") return null;
    try {
        var raw = FS.readChunk(filePath, offset, length, true);
        if (!raw) return null;
        if (typeof raw === "string") {
            var arr = new Uint8Array(raw.length);
            for (var i = 0; i < raw.length; i++) {
                arr[i] = raw.charCodeAt(i) & 0x7F;
            }
            return arr;
        }
        return raw;
    } catch (e) {
        return null;
    }
}

function concatUint8(a, b) {
    if (!a || a.length === 0) return b;
    if (!b || b.length === 0) return a;
    var out = new Uint8Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    return out;
}

function sliceUint8(buf, start, end) {
    if (!buf) return new Uint8Array(0);
    if (typeof buf.subarray === "function") return buf.subarray(start, end);
    var len = Math.max(0, end - start);
    var out = new Uint8Array(len);
    for (var i = 0; i < len; i++) out[i] = buf[start + i];
    return out;
}

function hexVal(b) {
    if (b >= 0x30 && b <= 0x39) return b - 0x30;
    if (b >= 0x41 && b <= 0x46) return b - 0x41 + 10;
    if (b >= 0x61 && b <= 0x66) return b - 0x61 + 10;
    return -1;
}

// Decodes JSON string bytes [start..end) into printable ASCII without invoking Duktape UTF-8 decoder
function decodeJsonByteRange(buf, start, end) {
    var out = "";
    var hasNonAscii = false;
    var prevSpace = false;

    for (var i = start; i < end; i++) {
        var b = buf[i];
        if (b === 0x5C && i + 1 < end) { // '\' escape
            var nxt = buf[i + 1];
            i++;
            if (nxt === 0x22) { out += '"'; prevSpace = false; }
            else if (nxt === 0x5C) { out += "\\"; prevSpace = false; }
            else if (nxt === 0x2F) { out += "/"; prevSpace = false; }
            else if (nxt === 0x6E || nxt === 0x72 || nxt === 0x74) {
                if (!prevSpace && out.length > 0) { out += " "; prevSpace = true; }
            } else if (nxt === 0x75 && i + 4 < end) { // \uXXXX
                var h1 = hexVal(buf[i + 1]);
                var h2 = hexVal(buf[i + 2]);
                var h3 = hexVal(buf[i + 3]);
                var h4 = hexVal(buf[i + 4]);
                if (h1 >= 0 && h2 >= 0 && h3 >= 0 && h4 >= 0) {
                    var cp = (h1 << 12) | (h2 << 8) | (h3 << 4) | h4;
                    i += 4;
                    if (cp >= 32 && cp <= 126) {
                        out += String.fromCharCode(cp);
                        prevSpace = (cp === 32);
                    } else if (cp > 126) {
                        hasNonAscii = true;
                    }
                }
            }
        } else if (b >= 0x20 && b <= 0x7E) {
            if (b === 0x20) {
                if (!prevSpace && out.length > 0) {
                    out += " ";
                    prevSpace = true;
                }
            } else {
                out += String.fromCharCode(b);
                prevSpace = false;
            }
        } else if (b >= 0x80) {
            hasNonAscii = true;
        }
    }

    if (out.length > 0 && out.charAt(out.length - 1) === " ") {
        out = out.substring(0, out.length - 1);
    }
    if (out === "()" || out === "[]") out = "";

    return {
        text: out,
        hasNonAscii: hasNonAscii
    };
}

function skipWsBytes(buf, idx, end) {
    while (idx < end) {
        var b = buf[idx];
        if (b === 0x20 || b === 0x09 || b === 0x0A || b === 0x0D) idx++;
        else break;
    }
    return idx;
}

// Finds closing quote index for JSON string starting at quoteIdx (where buf[quoteIdx] === 0x22)
function findClosingQuoteByte(buf, quoteIdx, end) {
    var i = quoteIdx + 1;
    while (i < end) {
        var b = buf[i];
        if (b === 0x5C) {
            i += 2;
            continue;
        }
        if (b === 0x22) return i;
        i++;
    }
    return -1;
}

// Finds matching closing brace '}' for '{' at openIdx
function findClosingBraceByte(buf, openIdx, end) {
    var depth = 0;
    var inStr = false;
    var i = openIdx;
    while (i < end) {
        var b = buf[i];
        if (inStr) {
            if (b === 0x5C) { i += 2; continue; }
            if (b === 0x22) inStr = false;
        } else {
            if (b === 0x22) inStr = true;
            else if (b === 0x7B) depth++;
            else if (b === 0x7D) {
                depth--;
                if (depth === 0) return i;
            }
        }
        i++;
    }
    return -1;
}

function isSchemaKeyName(kLow) {
    return (kLow === "meaning" || kLow === "desc" || kLow === "description" ||
            kLow === "example" || kLow === "examples" || kLow === "pron" ||
            kLow === "pronunciation" || kLow === "pos" || kLow === "partofspeech" ||
            kLow === "en" || kLow === "english" || kLow === "bn" || kLow === "bangla" ||
            kLow === "ar" || kLow === "arabic" || kLow === "word" || kLow === "term" ||
            kLow === "id" || kLow === "index" || kLow === "synonym" || kLow === "synonyms");
}

// Extracts all "key": "val" string fields inside a JSON object slice [objStart..objEnd]
function parseFieldsFromObjectBytes(buf, objStart, objEnd) {
    var fields = [];
    var i = objStart + 1;
    while (i < objEnd) {
        i = skipWsBytes(buf, i, objEnd);
        if (i >= objEnd) break;
        if (buf[i] === 0x22) { // '"'
            var kClose = findClosingQuoteByte(buf, i, objEnd);
            if (kClose < 0) break;
            var kDec = decodeJsonByteRange(buf, i + 1, kClose);
            var afterK = skipWsBytes(buf, kClose + 1, objEnd);
            if (afterK < objEnd && buf[afterK] === 0x3A) { // ':'
                var vStart = skipWsBytes(buf, afterK + 1, objEnd);
                if (vStart < objEnd && buf[vStart] === 0x22) {
                    var vClose = findClosingQuoteByte(buf, vStart, objEnd);
                    if (vClose < 0) break;
                    var vDec = decodeJsonByteRange(buf, vStart + 1, vClose);
                    fields.push({
                        key: kDec.text.toLowerCase(),
                        text: vDec.text,
                        hasNonAscii: vDec.hasNonAscii
                    });
                    i = vClose + 1;
                    continue;
                }
            }
            i = kClose + 1;
        } else {
            i++;
        }
    }
    return fields;
}

function buildEntryFromObjectFields(fields, queryLow, requireQueryMatch) {
    if (!fields || fields.length === 0) return null;

    var word = "";
    var wordFieldIdx = -1;
    var wordKeys = ["word", "en", "english", "term", "headword", "title", "key", "q"];

    for (var w = 0; w < wordKeys.length; w++) {
        for (var i = 0; i < fields.length; i++) {
            if (fields[i].key === wordKeys[w] && fields[i].text.length > 0) {
                word = fields[i].text;
                wordFieldIdx = i;
                break;
            }
        }
        if (word.length > 0) break;
    }

    if (word.length === 0) {
        for (var j = 0; j < fields.length; j++) {
            if (fields[j].text.length > 0 && fields[j].text.length <= 42) {
                word = fields[j].text;
                wordFieldIdx = j;
                break;
            }
        }
    }

    if (word.length === 0) return null;

    var wLow = word.toLowerCase();
    var isPrefix = (queryLow.length === 0 || wLow.indexOf(queryLow) === 0);
    var isSub = (!isPrefix && queryLow.length > 0 && wLow.indexOf(queryLow) !== -1);
    if (requireQueryMatch && !isPrefix && !isSub) return null;

    var meaning = "";
    var desc = "";
    var hadUtf8Meaning = false;
    var meanKeys = ["meaning", "def", "definition", "en_meaning", "english_meaning", "synonym", "synonyms", "trans", "translation", "text", "value", "m"];

    for (var m = 0; m < meanKeys.length; m++) {
        for (var k = 0; k < fields.length; k++) {
            if (k === wordFieldIdx) continue;
            if (fields[k].key === meanKeys[m]) {
                if (fields[k].text.length > 0) {
                    meaning = fields[k].text;
                    break;
                } else if (fields[k].hasNonAscii) {
                    hadUtf8Meaning = true;
                }
            }
        }
        if (meaning.length > 0) break;
    }

    if (meaning.length === 0) {
        for (var r = 0; r < fields.length; r++) {
            if (r === wordFieldIdx) continue;
            if (fields[r].text.length > 0) {
                meaning = fields[r].text;
                break;
            } else if (fields[r].hasNonAscii) {
                hadUtf8Meaning = true;
            }
        }
    }

    // Collect secondary details (part of speech, pronunciation, example, description)
    var descParts = [];
    for (var d = 0; d < fields.length; d++) {
        if (d === wordFieldIdx) continue;
        if (fields[d].text.length > 0 && fields[d].text !== meaning) {
            descParts.push(fields[d].key + ": " + fields[d].text);
            if (descParts.length >= 3) break;
        }
    }
    if (descParts.length > 0) {
        desc = descParts.join(" | ");
    }

    if (meaning.length === 0) {
        meaning = hadUtf8Meaning
            ? ("[" + getPackLanguageHint() + " translation - UTF8]")
            : "Entry found in dictionary";
    }

    return {
        word: word,
        meaning: meaning,
        desc: desc,
        isPrefix: isPrefix
    };
}

// ------------------------------------------------------------------------
// Dual Network Handler (For Small JSON Catalog)
// ------------------------------------------------------------------------
function fetchUrl(url, callback) {
    if (typeof Network === "undefined" || typeof Network.get !== "function") {
        callback({ status: 0, error: "Network API unavailable" });
        return;
    }
    try {
        var res = Network.get(url);
        if (res && typeof res.then === "function") {
            res.then(function (realRes) {
                callback(realRes);
            })["catch"](function (err) {
                callback({ status: 0, error: String(err) });
            });
        } else {
            callback(res);
        }
    } catch (e) {
        callback({ status: 0, error: String(e) });
    }
}

// ------------------------------------------------------------------------
// Initialization & Storage Operations (Local Sandbox + SD Card)
// ------------------------------------------------------------------------
function init() {
    if (typeof FS === "undefined") return;
    if (!FS.exists(LOCAL_DICT_DIR) && typeof FS.mkdir === "function") {
        FS.mkdir(LOCAL_DICT_DIR);
    }

    var starterPath = LOCAL_DICT_DIR + "default.json";
    var needsStarter = !FS.exists(starterPath);
    if (!needsStarter) {
        try {
            var existing = FS.readTextFile(starterPath);
            if (existing && existing.indexOf("\u0986\u09aa\u09c7\u09b2") !== -1) {
                needsStarter = true;
            }
        } catch (e) {}
    }

    if (needsStarter) {
        var starterData = {
            "algorithm": { "meaning": "A step-by-step procedure for solving a problem", "desc": "Used in computing and mathematics." },
            "apple": { "meaning": "A round crisp fruit with red, green, or yellow skin", "desc": "Grows on apple trees (Malus domestica)." },
            "book": { "meaning": "A written or printed work consisting of pages", "desc": "Bound together inside a protective cover." },
            "computer": { "meaning": "An electronic device for storing and processing data", "desc": "Executes instructions via hardware and software." },
            "dictionary": { "meaning": "A reference listing words and their meanings", "desc": "Usually arranged in alphabetical order." },
            "embedded": { "meaning": "Integrated into a dedicated hardware device", "desc": "Designed for real-time microcontroller tasks." },
            "hello": { "meaning": "Used as a greeting or to begin a conversation", "desc": "Standard friendly salutation in English." },
            "kryonos": { "meaning": "A lightweight GUI JavaScript OS for ESP32", "desc": "Supports dual-core rendering, SD, WiFi & BLE." },
            "network": { "meaning": "A group of interconnected computers or devices", "desc": "Shares data over WiFi, BLE, or wired links." },
            "storage": { "meaning": "Non-volatile memory for retaining digital data", "desc": "Includes internal LittleFS flash and SD cards." }
        };
        FS.writeTextFile(starterPath, JSON.stringify(starterData));
    }

    if (FS.exists(ACTIVE_CONF)) {
        var saved = FS.readTextFile(ACTIVE_CONF);
        if (saved && saved.trim().length > 0) {
            activeDictId = saved.trim();
        }
    }

    scanLocalPacks();
    loadActiveDictionary();
}

function scanDirForPacks(dirPath, isSD) {
    if (typeof FS === "undefined" || typeof FS.listDir !== "function") return;
    if (!FS.exists(dirPath)) return;
    var files = FS.listDir(dirPath);
    if (!files || !files.length) return;

    for (var i = 0; i < files.length; i++) {
        var fn = String(files[i]);
        if (fn.indexOf(".json") !== -1) {
            var lastSlash = fn.lastIndexOf("/");
            var cleanName = (lastSlash >= 0) ? fn.substring(lastSlash + 1) : fn;
            var cleanId = cleanName.replace(".json", "");
            if (cleanId.length > 0) {
                var fullPath = (fn.indexOf("/") === 0 || fn.indexOf(dirPath) === 0) ? fn : (dirPath + cleanName);
                var sz = (typeof FS.getFileSize === "function") ? (FS.getFileSize(fullPath) || 0) : 0;
                var replaced = false;
                for (var j = 0; j < localPacks.length; j++) {
                    if (localPacks[j].id === cleanId) {
                        if (isSD) {
                            localPacks[j] = { id: cleanId, path: fullPath, onSD: true, size: sz };
                        }
                        replaced = true;
                        break;
                    }
                }
                if (!replaced) {
                    localPacks.push({ id: cleanId, path: fullPath, onSD: isSD, size: sz });
                }
            }
        }
    }
}

function findPackById(id) {
    for (var i = 0; i < localPacks.length; i++) {
        if (localPacks[i].id === id) return localPacks[i];
    }
    return null;
}

function scanLocalPacks() {
    localPacks = [];
    scanDirForPacks(LOCAL_DICT_DIR, false);
    if (isSDCardAvailable()) {
        scanDirForPacks(SD_DICT_DIR, true);
    }

    if (!activeDictId || !findPackById(activeDictId)) {
        activeDictId = (localPacks.length > 0) ? localPacks[0].id : "default";
    }
    localScroll = Math.max(0, Math.min(localScroll, Math.max(0, localPacks.length - L.localMaxVis)));
}

// ------------------------------------------------------------------------
// Hybrid Dictionary Loader & Pure-Byte Sparse Indexer (Zero UTF-8 Crash)
// ------------------------------------------------------------------------
function buildSparseIndex(filePath, fileSize) {
    sparseIndex = [];
    if (fileSize <= 0) return;

    // Detect root JSON container ('{' vs '[') from header bytes
    var hdr = readBinaryChunk(filePath, 0, 256);
    if (hdr && hdr.length > 0) {
        var sIdx = skipWsBytes(hdr, 0, hdr.length);
        if (sIdx < hdr.length && (hdr[sIdx] === 0x7B || hdr[sIdx] === 0x5B)) {
            activeDictRoot = hdr[sIdx];
        }
    }

    var samples = 24;
    var step = Math.floor(fileSize / samples);
    if (step < 4096) step = 4096;

    for (var pos = 0; pos < fileSize; pos += step) {
        var buf = readBinaryChunk(filePath, pos, 512);
        if (!buf || buf.length === 0) continue;

        var idx = 0;
        while (idx < buf.length) {
            if (buf[idx] === 0x22) { // '"'
                var qEnd = findClosingQuoteByte(buf, idx, buf.length);
                if (qEnd < 0) break;
                var after = skipWsBytes(buf, qEnd + 1, buf.length);
                if (after < buf.length && buf[after] === 0x3A) { // ':'
                    var keyDec = decodeJsonByteRange(buf, idx + 1, qEnd);
                    var wLow = keyDec.text.toLowerCase();
                    if (wLow.length >= 1 && wLow.length <= 32 && !isSchemaKeyName(wLow)) {
                        var c0 = wLow.charCodeAt(0);
                        if (c0 >= 97 && c0 <= 122) {
                            sparseIndex.push({
                                word: wLow,
                                offset: pos
                            });
                            break;
                        }
                    }
                }
                idx = qEnd + 1;
            } else {
                idx++;
            }
        }
    }
}

function loadActiveDictionary() {
    if (!activeDictId) activeDictId = "default";
    var packEntry = findPackById(activeDictId);
    var filePath = packEntry ? packEntry.path : (LOCAL_DICT_DIR + activeDictId + ".json");

    activeDictData  = {};
    isLargeDictMode = false;
    activeDictPath  = filePath;
    activeDictSize  = 0;
    activeDictRoot  = 0x7B;
    sparseIndex     = [];

    if (typeof FS === "undefined" || !FS.exists(filePath)) {
        performSearch(searchQuery);
        return;
    }

    var fSize = (typeof FS.getFileSize === "function") ? (FS.getFileSize(filePath) || 0) : 0;
    activeDictSize = fSize;

    // Stream files > 24 KB via binary Uint8Array chunks to stay well under Duktape's 90 KB heap
    if (fSize > 24576 && typeof FS.readChunk === "function") {
        isLargeDictMode = true;
        buildSparseIndex(filePath, fSize);
    } else {
        try {
            var content = FS.readTextFile(filePath);
            var parsed = (typeof content === "string") ? (JSON.parse(content) || {}) : (content || {});
            if (parsed && typeof parsed.length === "number") {
                for (var i = 0; i < parsed.length; i++) {
                    var row = parsed[i];
                    if (row && typeof row === "object") {
                        var wKey = row.word || row.en || row.term || row.key;
                        if (wKey) activeDictData[String(wKey)] = row;
                    }
                }
            } else {
                activeDictData = parsed;
            }
        } catch (e) {
            activeDictData = {};
        }
    }

    performSearch(searchQuery);
}

// Scans a Uint8Array chunk for dictionary entries (supports both Map and Array-of-Objects JSON)
function scanEntriesInBytes(buf, queryLow, prefixList, subList, seenMap, maxWant) {
    var len = buf.length;
    var i = 0;

    // Mode 1: Top-level JSON Array of entry objects: [ { "word": "...", "meaning": "..." }, ... ]
    if (activeDictRoot === 0x5B) {
        while (i < len) {
            if (buf[i] === 0x7B) { // '{'
                var objEnd = findClosingBraceByte(buf, i, len);
                if (objEnd < 0) {
                    // Incomplete object at end of chunk; return index so next chunk carries it over
                    return { done: false, consumed: i };
                }
                var fields = parseFieldsFromObjectBytes(buf, i, objEnd);
                var entry = buildEntryFromObjectFields(fields, queryLow, true);
                if (entry) {
                    var wLowA = entry.word.toLowerCase();
                    if (!seenMap[wLowA]) {
                        seenMap[wLowA] = true;
                        if (entry.isPrefix) prefixList.push(entry);
                        else subList.push(entry);
                        if (prefixList.length >= maxWant) {
                            return { done: true, consumed: objEnd + 1 };
                        }
                    }
                }
                i = objEnd + 1;
            } else {
                i++;
            }
        }
        return { done: false, consumed: len };
    }

    // Mode 2: Top-level JSON Object Map: { "word": "meaning" } or { "word": { ... } }
    var lastSafePos = 0;
    while (i < len) {
        if (buf[i] === 0x22) { // '"'
            var kClose = findClosingQuoteByte(buf, i, len);
            if (kClose < 0) return { done: false, consumed: i };

            var afterK = skipWsBytes(buf, kClose + 1, len);
            if (afterK >= len) return { done: false, consumed: i };

            if (buf[afterK] === 0x3A) { // ':'
                var vStart = skipWsBytes(buf, afterK + 1, len);
                if (vStart >= len) return { done: false, consumed: i };

                var kDec = decodeJsonByteRange(buf, i + 1, kClose);
                var rawWord = kDec.text;
                var wLow = rawWord.toLowerCase();

                if (buf[vStart] === 0x22) { // String value: "word": "meaning"
                    var vClose = findClosingQuoteByte(buf, vStart, len);
                    if (vClose < 0) return { done: false, consumed: i };

                    if (rawWord.length > 0 && !isSchemaKeyName(wLow) && !seenMap[wLow]) {
                        var isPref = (queryLow.length === 0 || wLow.indexOf(queryLow) === 0);
                        var isSub = (!isPref && queryLow.length > 0 && wLow.indexOf(queryLow) !== -1);
                        if (isPref || isSub) {
                            var vDec = decodeJsonByteRange(buf, vStart + 1, vClose);
                            var mText = vDec.text.length > 0
                                ? vDec.text
                                : (vDec.hasNonAscii ? ("[" + getPackLanguageHint() + " translation - UTF8]") : "Definition in pack");
                            seenMap[wLow] = true;
                            var itemS = { word: rawWord, meaning: mText, desc: "" };
                            if (isPref) prefixList.push(itemS);
                            else subList.push(itemS);
                            if (prefixList.length >= maxWant) {
                                return { done: true, consumed: vClose + 1 };
                            }
                        }
                    }
                    i = vClose + 1;
                    lastSafePos = i;
                    continue;
                } else if (buf[vStart] === 0x7B) { // Nested object value: "word": { ... }
                    var bClose = findClosingBraceByte(buf, vStart, len);
                    if (bClose < 0) return { done: false, consumed: i };

                    if (rawWord.length > 0 && !isSchemaKeyName(wLow) && !seenMap[wLow]) {
                        var isPrefO = (queryLow.length === 0 || wLow.indexOf(queryLow) === 0);
                        var isSubO = (!isPrefO && queryLow.length > 0 && wLow.indexOf(queryLow) !== -1);
                        if (isPrefO || isSubO) {
                            var subFields = parseFieldsFromObjectBytes(buf, vStart, bClose);
                            var built = buildEntryFromObjectFields(subFields, "", false);
                            var mObj = built ? built.meaning : ("[" + getPackLanguageHint() + " translation - UTF8]");
                            var dObj = built ? built.desc : "";
                            seenMap[wLow] = true;
                            var itemO = { word: rawWord, meaning: mObj, desc: dObj };
                            if (isPrefO) prefixList.push(itemO);
                            else subList.push(itemO);
                            if (prefixList.length >= maxWant) {
                                return { done: true, consumed: bClose + 1 };
                            }
                        }
                    }
                    i = bClose + 1;
                    lastSafePos = i;
                    continue;
                }
            }
            i = kClose + 1;
            lastSafePos = i;
        } else {
            i++;
        }
    }

    return { done: false, consumed: Math.max(lastSafePos, Math.max(0, len - 512)) };
}

function searchLargeDictFile(queryLow) {
    var prefixList = [];
    var subList = [];
    var seenMap = {};
    var maxWant = 40;

    if (!activeDictPath || activeDictSize <= 0 || typeof FS.readChunk !== "function") {
        return [];
    }

    var startOffset = 0;
    if (queryLow.length > 0 && sparseIndex.length > 0) {
        for (var i = 0; i < sparseIndex.length; i++) {
            if (sparseIndex[i].word <= queryLow) {
                startOffset = Math.max(0, sparseIndex[i].offset - 4096);
            } else {
                break;
            }
        }
    }

    var chunkSize = 8192;
    var maxScanBytes = (queryLow.length === 0) ? 24576 : Math.min(activeDictSize, 655360);
    var pos = startOffset;
    var scanned = 0;
    var carry = null;

    while (pos < activeDictSize && scanned < maxScanBytes) {
        var readLen = Math.min(chunkSize, activeDictSize - pos);
        var chunk = readBinaryChunk(activeDictPath, pos, readLen);
        if (!chunk || chunk.length === 0) break;

        var combined = concatUint8(carry, chunk);
        var st = scanEntriesInBytes(combined, queryLow, prefixList, subList, seenMap, maxWant);
        if (st.done) break;

        if (st.consumed < combined.length && (combined.length - st.consumed) <= 4096) {
            carry = sliceUint8(combined, st.consumed, combined.length);
        } else {
            carry = null;
        }

        pos += readLen;
        scanned += readLen;

        if ((scanned % 32768) === 0 && typeof System !== "undefined" && typeof System.delay === "function") {
            System.delay(1);
        }
    }

    // Fallback scan from byte 0 if indexed jump missed
    if (prefixList.length === 0 && subList.length === 0 && startOffset > 0) {
        pos = 0;
        scanned = 0;
        carry = null;
        var fallbackCap = Math.min(startOffset, 393216);
        while (pos < fallbackCap) {
            var rLen = Math.min(chunkSize, fallbackCap - pos);
            var ch2 = readBinaryChunk(activeDictPath, pos, rLen);
            if (!ch2 || ch2.length === 0) break;
            var comb2 = concatUint8(carry, ch2);
            var st2 = scanEntriesInBytes(comb2, queryLow, prefixList, subList, seenMap, maxWant);
            if (st2.done) break;
            if (st2.consumed < comb2.length && (comb2.length - st2.consumed) <= 4096) {
                carry = sliceUint8(comb2, st2.consumed, comb2.length);
            } else {
                carry = null;
            }
            pos += rLen;
            scanned += rLen;
            if ((scanned % 32768) === 0 && typeof System !== "undefined" && typeof System.delay === "function") {
                System.delay(1);
            }
        }
    }

    return prefixList.concat(subList).slice(0, maxWant);
}

// ------------------------------------------------------------------------
// Search Engine (Small In-Memory JSON + Large Streaming JSON)
// ------------------------------------------------------------------------
function extractMeaningFromSmallVal(val) {
    var m = "";
    var d = "";

    if (typeof val === "string") {
        m = val;
    } else if (val && typeof val === "object") {
        var mKeys = ["meaning", "en", "english", "def", "definition", "trans", "translation", "text", "value", "m", "bn", "ar"];
        for (var i = 0; i < mKeys.length; i++) {
            var cand = val[mKeys[i]];
            if (typeof cand === "string" && cand.trim().length > 0) {
                var clean = sanitizeAsciiString(cand, "");
                if (clean.length > 0) {
                    m = clean;
                    break;
                } else if (!m) {
                    m = cand;
                }
            } else if (cand && typeof cand.length === "number" && cand.length > 0) {
                m = String(cand[0]);
                break;
            }
        }

        var dKeys = ["desc", "description", "example", "examples", "pron", "pronunciation", "pos", "partOfSpeech", "d"];
        for (var j = 0; j < dKeys.length; j++) {
            var dc = val[dKeys[j]];
            if (typeof dc === "string" && dc.trim().length > 0) {
                d = dc;
                break;
            } else if (dc && typeof dc.length === "number" && dc.length > 0) {
                d = String(dc[0]);
                break;
            }
        }
    }

    return {
        meaning: sanitizeAsciiString(m, "[" + getPackLanguageHint() + " translation - UTF8]"),
        desc: sanitizeAsciiString(d, "")
    };
}

function performSearch(query) {
    searchQuery = (query || "").toLowerCase().trim();
    searchResults = [];
    scrollOffset = 0;
    selectedResultIdx = 0;

    if (isLargeDictMode) {
        searchResults = searchLargeDictFile(searchQuery);
        return;
    }

    if (!activeDictData || typeof activeDictData !== "object") return;

    var prefixMatches = [];
    var subMatches = [];

    for (var k in activeDictData) {
        if (activeDictData.hasOwnProperty(k)) {
            var kLow = k.toLowerCase();
            var isPrefix = (searchQuery.length === 0 || kLow.indexOf(searchQuery) === 0);
            var isSub    = (!isPrefix && searchQuery.length > 0 && kLow.indexOf(searchQuery) !== -1);

            if (isPrefix || isSub) {
                var info = extractMeaningFromSmallVal(activeDictData[k]);
                var entry = {
                    word: k,
                    meaning: info.meaning,
                    desc: info.desc
                };
                if (isPrefix) prefixMatches.push(entry);
                else subMatches.push(entry);

                if (prefixMatches.length >= 80) break;
            }
        }
    }

    searchResults = prefixMatches.concat(subMatches).slice(0, 80);
}

// ------------------------------------------------------------------------
// Online Catalog & Streaming SD Card Download Logic
// ------------------------------------------------------------------------
function fetchOnlineCatalog() {
    if (!isSDCardAvailable()) {
        promptInsertSDCard(TAB_SEARCH);
        return;
    }
    if (typeof Network === "undefined") {
        downloadStatusMsg = "Network API unavailable";
        render();
        return;
    }
    if (typeof Network.isConnected === "function" && !Network.isConnected()) {
        if (typeof Network.showWiFiPrompt === "function") Network.showWiFiPrompt();
        downloadStatusMsg = "WiFi not connected!";
        render();
        return;
    }

    downloadStatusMsg = "Loading Catalog...";
    render();

    fetchUrl(CATALOG_URL, function (res) {
        var status = (res && typeof res.status !== "undefined") ? res.status : ((res && res.statusCode) || 0);
        var body = (res && res.body) ? res.body : ((res && res.data) || "");

        if (status === 200 && body) {
            try {
                var parsed = (typeof body === "string") ? JSON.parse(body) : body;
                onlinePacks = (parsed && parsed.packs) ? parsed.packs : [];
                onlineScroll = 0;
                catalogLoaded = true;
                downloadStatusMsg = "";
            } catch (e) {
                downloadStatusMsg = "Catalog format error!";
            }
        } else {
            downloadStatusMsg = "Fetch failed (HTTP " + status + ")";
        }
        render();
    });
}

function requestDownloadPack(pack) {
    if (!isSDCardAvailable()) {
        promptInsertSDCard(TAB_DOWNLOAD);
        return;
    }
    if (typeof Network === "undefined") {
        downloadStatusMsg = "Network API unavailable";
        render();
        return;
    }
    if (typeof Network.isConnected === "function" && !Network.isConnected()) {
        if (typeof Network.showWiFiPrompt === "function") Network.showWiFiPrompt();
        downloadStatusMsg = "WiFi not connected!";
        render();
        return;
    }

    pendingPack = pack;
    currentTab = STATE_CONFIRM_DL;
    render();
}

function startStreamingDownload(pack) {
    if (!pack) return;
    if (!ensureSDDictDir()) {
        promptInsertSDCard(TAB_DOWNLOAD);
        return;
    }

    if (typeof Network === "undefined" || typeof Network.downloadFile !== "function") {
        downloadStatusMsg = "Streaming API unavailable";
        currentTab = TAB_DOWNLOAD;
        render();
        return;
    }

    var targetFile = SD_DICT_DIR + pack.id + ".json";
    var estTotal = parseSizeStringToBytes(pack.size);

    isDownloading = true;
    dlPackName    = pack.name || pack.id;
    dlTargetPath  = targetFile;
    dlPercent     = 0;
    dlBytesRead   = 0;
    dlTotalBytes  = estTotal;
    dlSpeedKBps   = 0;
    dlStartMs     = (typeof System !== "undefined" && typeof System.millis === "function") ? System.millis() : 0;
    dlLastDrawMs  = 0;
    dlLastPct     = -1;

    currentTab = STATE_DOWNLOADING;
    render();

    try {
        if (FS.exists(targetFile) && typeof FS.deleteFile === "function") {
            FS.deleteFile(targetFile);
        }
    } catch (e) {}

    var ok = false;
    try {
        ok = Network.downloadFile(pack.url, targetFile, function (bytesRead, totalBytes) {
            dlBytesRead = bytesRead || 0;
            var effectiveTotal = (totalBytes && totalBytes > 0) ? totalBytes : estTotal;
            dlTotalBytes = effectiveTotal;

            if (effectiveTotal > 0) {
                dlPercent = Math.min(99, Math.floor((dlBytesRead / effectiveTotal) * 100));
            } else {
                dlPercent = Math.min(95, Math.floor((dlBytesRead / 1048576) * 20));
            }

            var now = (typeof System !== "undefined" && typeof System.millis === "function") ? System.millis() : (dlLastDrawMs + 150);
            var elapsedSec = Math.max(0.1, (now - dlStartMs) / 1000.0);
            dlSpeedKBps = Math.floor((dlBytesRead / 1024) / elapsedSec);

            if (dlPercent !== dlLastPct || (now - dlLastDrawMs) >= 140) {
                dlLastPct = dlPercent;
                dlLastDrawMs = now;
                render();
            }
        }, 180000, false);
    } catch (e) {
        ok = false;
    }

    isDownloading = false;

    var finalSize = (FS.exists(targetFile) && typeof FS.getFileSize === "function") ? (FS.getFileSize(targetFile) || 0) : 0;

    if (ok && finalSize > 0) {
        // Verify JSON opening byte via binary Uint8Array read (never UTF-8 string chunk)
        var validHeader = true;
        var headBytes = readBinaryChunk(targetFile, 0, 64);
        if (headBytes && headBytes.length > 0) {
            var firstIdx = skipWsBytes(headBytes, 0, headBytes.length);
            if (firstIdx < headBytes.length) {
                var fb = headBytes[firstIdx];
                if (fb !== 0x7B && fb !== 0x5B) { // '{' or '['
                    validHeader = false;
                }
            }
        }

        if (validHeader) {
            dlPercent = 100;
            dlBytesRead = finalSize;
            dlTotalBytes = finalSize;
            render();
            if (typeof System !== "undefined" && typeof System.delay === "function") {
                System.delay(300);
            }

            scanLocalPacks();
            activeDictId = pack.id;
            FS.writeTextFile(ACTIVE_CONF, activeDictId);
            loadActiveDictionary();

            downloadStatusMsg = pack.name + " saved to SD!";
            if (typeof System !== "undefined" && typeof System.notify === "function") {
                System.notify({
                    title: "Download Complete",
                    message: pack.name + " saved to SDCard",
                    icon: "success",
                    duration: 2500
                });
            }
        } else {
            if (typeof FS.deleteFile === "function") FS.deleteFile(targetFile);
            downloadStatusMsg = "Invalid JSON response!";
        }
    } else {
        try {
            if (FS.exists(targetFile) && typeof FS.deleteFile === "function") FS.deleteFile(targetFile);
        } catch (e) {}
        downloadStatusMsg = "Stream failed! Check WiFi/SD";
    }

    pendingPack = null;
    currentTab = TAB_DOWNLOAD;
    render();
}

function getFilteredOnlinePacks() {
    var list = [];
    var fLow = packFilter.toLowerCase();
    for (var i = 0; i < onlinePacks.length; i++) {
        var p = onlinePacks[i];
        if (!fLow || p.id.toLowerCase().indexOf(fLow) !== -1 || p.name.toLowerCase().indexOf(fLow) !== -1) {
            list.push(p);
        }
    }
    return list;
}

// ------------------------------------------------------------------------
// UI Layout Renderers (Slice-Aware & Responsive)
// ------------------------------------------------------------------------
function drawTopBarSlice() {
    if (curSliceY >= L.topH + 2) return;
    gFillRect(0, 0, SCREEN_W, L.topH, C_PANEL);
    gDrawLine(0, L.topH, SCREEN_W, L.topH, C_BORDER);

    var ty = (L.topH - (L.compact ? 8 : 14)) >> 1;
    var f = L.compact ? 1 : 2;
    gDrawText("OmniDict", L.marginX, ty, C_WHITE, C_PANEL, f);

    var tag = "[" + (activeDictId || "DEFAULT").toUpperCase() + "]";
    var tagX = L.marginX + (L.compact ? 58 : 82);
    gDrawText(tag, tagX, ty, C_GREEN, C_PANEL, f);

    var exW = L.compact ? 22 : 28;
    var exH = L.topH - 6;
    gFillRoundRect(SCREEN_W - exW - 4, 3, exW, exH, 4, C_RED);
    gDrawText("X", SCREEN_W - exW + (L.compact ? 4 : 6), (L.topH - (L.compact ? 8 : 14)) >> 1, C_WHITE, C_RED, f);
}

function drawTabBarSlice() {
    if (curSliceY + curSliceH <= L.tabY || curSliceY >= L.tabY + L.tabH + 2) return;
    gFillRect(0, L.tabY, SCREEN_W, L.tabH + 2, C_BG);

    var tabs = [
        { id: TAB_SEARCH, label: "Search" },
        { id: TAB_LOCAL,  label: "Packs" },
        { id: TAB_DOWNLOAD, label: "Online" }
    ];

    var tabW = Math.floor(SCREEN_W / 3);
    var f = L.compact ? 1 : 2;
    var ty = L.tabY + ((L.tabH - (L.compact ? 8 : 14)) >> 1);

    for (var i = 0; i < 3; i++) {
        var tx = i * tabW;
        var isSel = (currentTab === tabs[i].id);
        var bg = isSel ? C_ACCENT : C_PANEL;
        var fg = isSel ? C_WHITE : C_MUTED;
        gFillRoundRect(tx + 2, L.tabY + 2, tabW - 4, L.tabH - 3, 4, bg);
        gDrawText(tabs[i].label, tx + Math.max(4, (tabW - tabs[i].label.length * (f === 2 ? 8 : 6)) >> 1), ty, fg, bg, f);
    }
}

function drawScrollFooterSlice(canUp, canDown) {
    if (curSliceY + curSliceH <= L.footY) return;
    var btnW = Math.min(104, Math.floor((SCREEN_W - L.marginX * 2 - 12) / 2));
    var f = L.compact ? 1 : 2;
    var ty = L.footY + ((L.footH - (f === 2 ? 14 : 8)) >> 1);

    var bgU = canUp ? C_ACCENT : C_PANEL;
    gFillRoundRect(L.marginX, L.footY, btnW, L.footH, 4, bgU);
    gDrawText("< UP", L.marginX + ((btnW - 32) >> 1), ty, canUp ? C_WHITE : C_MUTED, bgU, f);

    var rx = SCREEN_W - L.marginX - btnW;
    var bgD = canDown ? C_ACCENT : C_PANEL;
    gFillRoundRect(rx, L.footY, btnW, L.footH, 4, bgD);
    gDrawText("DN >", rx + ((btnW - 32) >> 1), ty, canDown ? C_WHITE : C_MUTED, bgD, f);
}

function drawSearchTabSlice() {
    var sY = L.contentY + 3;
    var sW = SCREEN_W - L.marginX * 2;
    var f = L.compact ? 1 : 2;

    gFillRoundRect(L.marginX, sY, sW, L.searchBarH, 4, C_PANEL);
    gDrawRoundRect(L.marginX, sY, sW, L.searchBarH, 4, C_ACCENT);

    var stY = sY + ((L.searchBarH - (f === 2 ? 14 : 8)) >> 1);
    gDrawText("Q:", L.marginX + 6, stY, C_YELLOW, C_PANEL, f);

    var maxQ = Math.max(10, Math.floor((sW - 64) / (f === 2 ? 8 : 6)));
    var qDisplay = searchQuery ? searchQuery : "Tap / Type word...";
    if (qDisplay.length > maxQ) qDisplay = qDisplay.substring(qDisplay.length - maxQ);
    gDrawText(qDisplay, L.marginX + 26, stY, searchQuery ? C_WHITE : C_MUTED, C_PANEL, f);

    if (searchQuery) {
        var clrS = L.searchBarH - 8;
        gFillRoundRect(SCREEN_W - L.marginX - clrS - 4, sY + 4, clrS, clrS, 3, C_RED);
        gDrawText("x", SCREEN_W - L.marginX - clrS + 2, stY, C_WHITE, C_RED, f);
    }

    var listStart = sY + L.searchBarH + 5;
    if (searchResults.length === 0) {
        gDrawText(searchQuery ? "No matching words." : "Type or select pack.", L.marginX + 4, listStart + 20, C_MUTED, C_BG, f);
        return;
    }

    var maxMeanChars = Math.max(16, Math.floor((sW - 16) / 6));
    for (var i = 0; i < L.searchMaxVis; i++) {
        var idx = scrollOffset + i;
        if (idx >= searchResults.length) break;

        var item = searchResults[idx];
        var curY = listStart + (i * L.searchItemH);
        var isSel = (idx === selectedResultIdx);

        gFillRoundRect(L.marginX, curY, sW, L.searchItemH - 4, 4, C_PANEL);
        gDrawRoundRect(L.marginX, curY, sW, L.searchItemH - 4, 4, isSel ? C_ACCENT : C_BORDER);

        gDrawText(item.word, L.marginX + 6, curY + (L.compact ? 2 : 4), C_YELLOW, C_PANEL, f);
        var m = item.meaning || "Tap to view details";
        if (m.length > maxMeanChars) m = m.substring(0, maxMeanChars - 2) + "..";
        gDrawText(m, L.marginX + 6, curY + (L.compact ? 13 : 19), C_WHITE, C_PANEL, 1);
    }

    if (searchResults.length > L.searchMaxVis) {
        drawScrollFooterSlice(scrollOffset > 0, scrollOffset + L.searchMaxVis < searchResults.length);
    }
}

function drawWordDetailSlice() {
    var cardX = L.marginX;
    var cardY = L.contentY + 4;
    var cardW = SCREEN_W - L.marginX * 2;
    var cardH = SCREEN_H - cardY - 6;

    gFillRoundRect(cardX, cardY, cardW, cardH, 5, C_PANEL);
    gDrawRoundRect(cardX, cardY, cardW, cardH, 5, C_BORDER);

    if (!selectedWord) return;

    var fSize = (!L.compact && selectedWord.length <= 12) ? 4 : 2;
    gDrawText(selectedWord.toUpperCase(), cardX + 8, cardY + 8, C_YELLOW, C_PANEL, fSize);

    var y = cardY + (fSize === 4 ? 38 : 28);
    gDrawText("Meaning:", cardX + 8, y, C_GREEN, C_PANEL, L.compact ? 1 : 2);
    y += (L.compact ? 12 : 18);

    var mFont = L.compact ? 1 : 2;
    var mChars = Math.max(18, Math.floor((cardW - 18) / (mFont === 2 ? 8 : 6)));
    var mLines = wrapText(selectedMeaning || "No meaning provided", mChars);
    var maxBackY = cardY + cardH - (L.compact ? 24 : 34);

    for (var i = 0; i < mLines.length && y + 14 < maxBackY; i++) {
        gDrawText(mLines[i], cardX + 8, y, C_WHITE, C_PANEL, mFont);
        y += (mFont === 2 ? 17 : 12);
    }

    if (selectedDesc && selectedDesc.length > 0 && y + 20 < maxBackY) {
        y += 4;
        gDrawText("Details:", cardX + 8, y, C_CYAN, C_PANEL, 1);
        y += 12;
        var dChars = Math.max(20, Math.floor((cardW - 18) / 6));
        var dLines = wrapText(selectedDesc, dChars);
        for (var d = 0; d < dLines.length && y + 10 < maxBackY; d++) {
            gDrawText(dLines[d], cardX + 8, y, C_MUTED, C_PANEL, 1);
            y += 12;
        }
    }

    var bkW = 96;
    var bkH = L.compact ? 20 : 28;
    var bkX = (SCREEN_W - bkW) >> 1;
    var bkY = cardY + cardH - bkH - 6;
    gFillRoundRect(bkX, bkY, bkW, bkH, 4, C_ACCENT);
    gDrawText("< Back", bkX + 24, bkY + ((bkH - (L.compact ? 8 : 14)) >> 1), C_WHITE, C_ACCENT, L.compact ? 1 : 2);
}

function drawLocalTabSlice() {
    var f = L.compact ? 1 : 2;
    gDrawText("Installed Dictionary Packs", L.marginX + 2, L.contentY + 4, C_WHITE, C_BG, f);

    if (localPacks.length === 0) {
        gDrawText("No dictionary files found", L.marginX + 6, L.contentY + 40, C_MUTED, C_BG, f);
        gDrawText("Tap 'Online' tab to get packs.", L.marginX + 6, L.contentY + 60, C_MUTED, C_BG, 1);
        return;
    }

    var startY = L.contentY + (L.compact ? 16 : 22);
    var boxW = SCREEN_W - L.marginX * 2;
    for (var i = 0; i < L.localMaxVis; i++) {
        var idx = localScroll + i;
        if (idx >= localPacks.length) break;

        var item = localPacks[idx];
        var pid = item.id;
        var isAct = (pid === activeDictId);
        var curY = startY + (i * L.localItemH);
        var bg = isAct ? C_ACT_BG : C_PANEL;

        gFillRoundRect(L.marginX, curY, boxW, L.localItemH - 4, 4, bg);
        gDrawRoundRect(L.marginX, curY, boxW, L.localItemH - 4, 4, isAct ? C_GREEN : C_BORDER);

        var locTag = item.onSD ? " (SD)" : " (Flash)";
        gDrawText(pid + locTag, L.marginX + 6, curY + (L.compact ? 3 : 5), C_WHITE, bg, f);
        gDrawText(isAct ? "[ACTIVE PACK]" : "Tap to activate", L.marginX + 6, curY + (L.compact ? 15 : 22), isAct ? C_YELLOW : C_MUTED, bg, 1);

        if (localPacks.length > 1) {
            var delW = L.compact ? 30 : 40;
            var delH = L.localItemH - 14;
            gFillRoundRect(SCREEN_W - L.marginX - delW - 4, curY + 5, delW, delH, 3, C_RED);
            gDrawText("Del", SCREEN_W - L.marginX - delW + 4, curY + 5 + ((delH - (f === 2 ? 14 : 8)) >> 1), C_WHITE, C_RED, f);
        }
    }

    if (localPacks.length > L.localMaxVis) {
        drawScrollFooterSlice(localScroll > 0, localScroll + L.localMaxVis < localPacks.length);
    }
}

function drawDownloadTabSlice() {
    var f = L.compact ? 1 : 2;
    var barY = L.contentY + 3;
    var refW = L.compact ? 54 : 72;
    var filtW = SCREEN_W - L.marginX * 2 - refW - 8;

    gFillRoundRect(L.marginX, barY, filtW, L.searchBarH, 4, C_PANEL);
    gDrawRoundRect(L.marginX, barY, filtW, L.searchBarH, 4, C_BORDER);
    var fTxt = packFilter ? packFilter : "Filter (e.g. bn)";
    var fTy = barY + ((L.searchBarH - (f === 2 ? 14 : 8)) >> 1);
    gDrawText(fTxt, L.marginX + 6, fTy, packFilter ? C_WHITE : C_MUTED, C_PANEL, f);

    var refX = L.marginX + filtW + 8;
    gFillRoundRect(refX, barY, refW, L.searchBarH, 4, C_ACCENT);
    gDrawText("Refresh", refX + ((refW - (f === 2 ? 56 : 42)) >> 1), fTy, C_WHITE, C_ACCENT, f);

    if (downloadStatusMsg) {
        var maxMsg = Math.floor((SCREEN_W - L.marginX * 2) / 6);
        var dispMsg = (downloadStatusMsg.length > maxMsg) ? (downloadStatusMsg.substring(0, maxMsg - 2) + "..") : downloadStatusMsg;
        gDrawText(dispMsg, L.marginX + 2, barY + L.searchBarH + 3, C_YELLOW, C_BG, 1);
    }

    var startY = barY + L.searchBarH + (L.compact ? 13 : 18);
    if (!catalogLoaded) {
        gDrawText("Tap 'Refresh' to load catalog.", L.marginX + 4, startY + 18, C_MUTED, C_BG, f);
        return;
    }

    var list = getFilteredOnlinePacks();
    var boxW = SCREEN_W - L.marginX * 2;
    var actW = L.compact ? 48 : 60;

    for (var i = 0; i < L.dlMaxVis; i++) {
        var idx = onlineScroll + i;
        if (idx >= list.length) break;

        var p = list[idx];
        var curY = startY + (i * L.dlItemH);
        var isInstalled = (findPackById(p.id) !== null);
        var isActive = (activeDictId === p.id);

        gFillRoundRect(L.marginX, curY, boxW, L.dlItemH - 4, 4, C_PANEL);
        gDrawRoundRect(L.marginX, curY, boxW, L.dlItemH - 4, 4, C_BORDER);

        gDrawText(p.name, L.marginX + 6, curY + (L.compact ? 3 : 5), C_WHITE, C_PANEL, f);
        gDrawText(p.size + " - " + p.words + " words", L.marginX + 6, curY + (L.compact ? 16 : 23), C_CYAN, C_PANEL, 1);

        var btnX = SCREEN_W - L.marginX - actW - 4;
        var btnH = L.dlItemH - 16;
        var btnY = curY + 6;
        var bTy = btnY + ((btnH - (f === 2 ? 14 : 8)) >> 1);

        if (isActive) {
            gFillRoundRect(btnX, btnY, actW, btnH, 3, C_ACT_BG);
            gDrawText("Active", btnX + ((actW - (f === 2 ? 48 : 36)) >> 1), bTy, C_WHITE, C_ACT_BG, f);
        } else if (isInstalled) {
            gFillRoundRect(btnX, btnY, actW, btnH, 3, C_ACCENT);
            gDrawText("Use", btnX + ((actW - (f === 2 ? 24 : 18)) >> 1), bTy, C_WHITE, C_ACCENT, f);
        } else {
            gFillRoundRect(btnX, btnY, actW, btnH, 3, C_GREEN);
            gDrawText("Get", btnX + ((actW - (f === 2 ? 24 : 18)) >> 1), bTy, C_BG, C_GREEN, f);
        }
    }

    if (list.length > L.dlMaxVis) {
        drawScrollFooterSlice(onlineScroll > 0, onlineScroll + L.dlMaxVis < list.length);
    }
}

// ------------------------------------------------------------------------
// Modal Dialog 1: No SDCard Warning Dialog
// ------------------------------------------------------------------------
function drawNoSDDialogSlice() {
    var boxX = L.marginX + 4;
    var boxY = L.contentY + 12;
    var boxW = SCREEN_W - (boxX * 2);
    var boxH = SCREEN_H - boxY - 14;
    var f = L.compact ? 1 : 2;
    var lineStep = L.compact ? 13 : 18;

    gFillRoundRect(boxX, boxY, boxW, boxH, 6, C_PANEL);
    gDrawRoundRect(boxX, boxY, boxW, boxH, 6, C_RED);

    gFillRoundRect(boxX + 2, boxY + 2, boxW - 4, L.compact ? 18 : 24, 4, C_RED);
    gDrawText("SD Card Missing!", boxX + 10, boxY + (L.compact ? 5 : 6), C_WHITE, C_RED, f);

    var ty = boxY + (L.compact ? 26 : 36);
    var maxChars = Math.max(18, Math.floor((boxW - 20) / (f === 2 ? 8 : 6)));
    var msgLines = wrapText("Please insert SDCard to proceed with online dictionary downloads.", maxChars);
    for (var i = 0; i < msgLines.length; i++) {
        gDrawText(msgLines[i], boxX + 10, ty + (i * lineStep), C_WHITE, C_PANEL, f);
    }

    var btnW = 90;
    var btnH = L.compact ? 20 : 28;
    var btnX = (SCREEN_W - btnW) >> 1;
    var btnY = boxY + boxH - btnH - 8;
    gFillRoundRect(btnX, btnY, btnW, btnH, 4, C_ACCENT);
    gDrawText("OK", btnX + ((btnW - (f === 2 ? 16 : 12)) >> 1), btnY + ((btnH - (f === 2 ? 14 : 8)) >> 1), C_WHITE, C_ACCENT, f);
}

// ------------------------------------------------------------------------
// Modal Dialog 2: Pre-Download Info Dialog (Displays Catalog Pack Info)
// ------------------------------------------------------------------------
function getConfirmDialogButtons() {
    var boxX = L.marginX + 2;
    var boxY = L.contentY + 6;
    var boxW = SCREEN_W - (boxX * 2);
    var boxH = SCREEN_H - boxY - 8;
    var btnH = L.compact ? 20 : 26;
    var btnY = boxY + boxH - btnH - 6;
    var btnW = Math.floor((boxW - 24) / 2);
    return {
        boxX: boxX, boxY: boxY, boxW: boxW, boxH: boxH,
        cancelX: boxX + 8,
        dlX: boxX + boxW - btnW - 8,
        btnY: btnY,
        btnW: btnW,
        btnH: btnH
    };
}

function drawConfirmDownloadDialogSlice() {
    if (!pendingPack) return;
    var g = getConfirmDialogButtons();
    var f = L.compact ? 1 : 2;
    var step = L.compact ? 12 : 16;

    gFillRoundRect(g.boxX, g.boxY, g.boxW, g.boxH, 6, C_PANEL);
    gDrawRoundRect(g.boxX, g.boxY, g.boxW, g.boxH, 6, C_CYAN);

    var hdrH = L.compact ? 16 : 22;
    gFillRoundRect(g.boxX + 2, g.boxY + 2, g.boxW - 4, hdrH, 4, C_NAVY);
    gDrawText("Pack Information", g.boxX + 8, g.boxY + (L.compact ? 4 : 5), C_CYAN, C_NAVY, f);

    var y = g.boxY + hdrH + 6;
    var maxChars = Math.max(20, Math.floor((g.boxW - 16) / 6));

    var nameLine = "Name: " + (pendingPack.name || pendingPack.id);
    if (nameLine.length > maxChars) nameLine = nameLine.substring(0, maxChars - 2) + "..";
    gDrawText(nameLine, g.boxX + 8, y, C_YELLOW, C_PANEL, 1);
    y += step;

    var langLine = "Lang: " + (pendingPack.from || "?") + " -> " + (pendingPack.to || "?") + "  [" + pendingPack.id + "]";
    gDrawText(langLine, g.boxX + 8, y, C_WHITE, C_PANEL, 1);
    y += step;

    var statLine = "Size: " + (pendingPack.size || "Unknown") + " | Words: " + (pendingPack.words || "?");
    gDrawText(statLine, g.boxX + 8, y, C_GREEN, C_PANEL, 1);
    y += step;

    var infoText = pendingPack.description || pendingPack.desc || pendingPack.info || ("Stream to /sd/omnidict/dicts/" + pendingPack.id + ".json");
    var infoLines = wrapText(infoText, maxChars);
    for (var i = 0; i < infoLines.length && y + 10 < g.btnY - 4; i++) {
        gDrawText(infoLines[i], g.boxX + 8, y, C_MUTED, C_PANEL, 1);
        y += 12;
    }

    // Cancel Button
    gFillRoundRect(g.cancelX, g.btnY, g.btnW, g.btnH, 4, C_RED);
    gDrawText("Cancel", g.cancelX + ((g.btnW - (f === 2 ? 48 : 36)) >> 1), g.btnY + ((g.btnH - (f === 2 ? 14 : 8)) >> 1), C_WHITE, C_RED, f);

    // Download Button
    gFillRoundRect(g.dlX, g.btnY, g.btnW, g.btnH, 4, C_GREEN);
    gDrawText("Download", g.dlX + ((g.btnW - (f === 2 ? 64 : 48)) >> 1), g.btnY + ((g.btnH - (f === 2 ? 14 : 8)) >> 1), C_BG, C_GREEN, f);
}

// ------------------------------------------------------------------------
// Modal Dialog 3: Real-Time SD Card Streaming Progress Bar
// ------------------------------------------------------------------------
function drawDownloadingProgressSlice() {
    var boxX = L.marginX + 2;
    var boxY = L.contentY + 8;
    var boxW = SCREEN_W - (boxX * 2);
    var boxH = SCREEN_H - boxY - 12;
    var f = L.compact ? 1 : 2;

    gFillRoundRect(boxX, boxY, boxW, boxH, 6, C_PANEL);
    gDrawRoundRect(boxX, boxY, boxW, boxH, 6, C_ACCENT);

    var hdrH = L.compact ? 16 : 22;
    gFillRoundRect(boxX + 2, boxY + 2, boxW - 4, hdrH, 4, C_NAVY);
    gDrawText("Streaming to SDCard", boxX + 8, boxY + (L.compact ? 4 : 5), C_CYAN, C_NAVY, f);

    var y = boxY + hdrH + (L.compact ? 8 : 12);
    var maxChars = Math.max(20, Math.floor((boxW - 16) / 6));

    var titleStr = dlPackName;
    if (titleStr.length > maxChars) titleStr = titleStr.substring(0, maxChars - 2) + "..";
    gDrawText(titleStr, boxX + 8, y, C_YELLOW, C_PANEL, f);
    y += (L.compact ? 14 : 20);

    var barX = boxX + 10;
    var barW = boxW - 20;
    var barH = L.compact ? 14 : 20;
    gFillRoundRect(barX, y, barW, barH, 4, C_BG);
    gDrawRoundRect(barX, y, barW, barH, 4, C_BORDER);

    var fillW = Math.floor(((barW - 4) * Math.max(0, Math.min(100, dlPercent))) / 100);
    if (fillW > 0) {
        gFillRoundRect(barX + 2, y + 2, fillW, barH - 4, 3, (dlPercent >= 100) ? C_GREEN : C_CYAN);
    }

    var pctStr = dlPercent + "%";
    var pctX = barX + ((barW - (pctStr.length * 6)) >> 1);
    var pctY = y + ((barH - 8) >> 1);
    gDrawText(pctStr, pctX, pctY, (dlPercent > 55) ? C_BG : C_WHITE, -1, 1);

    y += barH + (L.compact ? 8 : 12);

    var sizeProg = formatBytesMB(dlBytesRead) + " / " + formatBytesMB(dlTotalBytes);
    gDrawText(sizeProg, boxX + 8, y, C_WHITE, C_PANEL, 1);
    y += 13;

    var spdStr = "Speed: " + dlSpeedKBps + " KB/s -> SD";
    gDrawText(spdStr, boxX + 8, y, C_MUTED, C_PANEL, 1);
}

function wrapText(str, maxLen) {
    if (!str || typeof str !== "string") return [];
    var lines = [];
    var words = str.split(" ");
    var cur = "";
    for (var i = 0; i < words.length; i++) {
        if ((cur + " " + words[i]).trim().length <= maxLen) {
            cur = (cur + " " + words[i]).trim();
        } else {
            if (cur.length > 0) lines.push(cur);
            cur = words[i];
        }
    }
    if (cur.length > 0) lines.push(cur);
    return lines;
}

function renderSlice() {
    drawTopBarSlice();
    drawTabBarSlice();
    if (currentTab === TAB_SEARCH) drawSearchTabSlice();
    else if (currentTab === STATE_DETAIL) drawWordDetailSlice();
    else if (currentTab === TAB_LOCAL) drawLocalTabSlice();
    else if (currentTab === TAB_DOWNLOAD) drawDownloadTabSlice();
    else if (currentTab === STATE_NO_SD) drawNoSDDialogSlice();
    else if (currentTab === STATE_CONFIRM_DL) drawConfirmDownloadDialogSlice();
    else if (currentTab === STATE_DOWNLOADING) drawDownloadingProgressSlice();
}

function render() {
    if (useBuffer) {
        for (curSliceY = 0; curSliceY < SCREEN_H; curSliceY += SLICE_H) {
            curSliceH = Math.min(SLICE_H, SCREEN_H - curSliceY);
            G.bindSprite(true);
            G.fillScreen(C_BG);
            renderSlice();
            G.bindSprite(false);
            G.pushSprite(0, curSliceY);
        }
    } else {
        curSliceY = 0;
        curSliceH = SCREEN_H;
        G.fillScreen(C_BG);
        renderSlice();
    }
}

// ------------------------------------------------------------------------
// Touch, Trackball & Keyboard Input Dispatchers
// ------------------------------------------------------------------------
function openDetailAt(idx) {
    if (idx < 0 || idx >= searchResults.length) return;
    var item = searchResults[idx];
    selectedWord = item.word;
    selectedMeaning = item.meaning;
    selectedDesc = item.desc;
    currentTab = STATE_DETAIL;
    render();
}

function handleTouch(x, y) {
    if (x >= SCREEN_W - 40 && y <= L.topH + 4) {
        isRunning = false;
        return;
    }
    if (isDownloading || currentTab === STATE_DOWNLOADING) return;

    if (currentTab === STATE_NO_SD) {
        var boxY = L.contentY + 12;
        var boxH = SCREEN_H - boxY - 14;
        var btnH = L.compact ? 20 : 28;
        var btnY = boxY + boxH - btnH - 8;
        if (y >= btnY - 10 && y <= btnY + btnH + 10) {
            currentTab = returnTabAfterModal;
            render();
        }
        return;
    }

    if (currentTab === STATE_CONFIRM_DL) {
        var g = getConfirmDialogButtons();
        if (y >= g.btnY - 8 && y <= g.btnY + g.btnH + 8) {
            if (x >= g.cancelX - 4 && x <= g.cancelX + g.btnW + 4) {
                pendingPack = null;
                currentTab = TAB_DOWNLOAD;
                render();
                return;
            }
            if (x >= g.dlX - 4 && x <= g.dlX + g.btnW + 4) {
                startStreamingDownload(pendingPack);
                return;
            }
        }
        return;
    }

    if (y >= L.tabY && y <= L.tabY + L.tabH) {
        var tabW = Math.floor(SCREEN_W / 3);
        var newTab = Math.min(2, Math.floor(x / tabW));
        if (newTab !== currentTab) {
            if (newTab === TAB_DOWNLOAD) {
                if (!isSDCardAvailable()) {
                    promptInsertSDCard(currentTab);
                    return;
                }
                currentTab = TAB_DOWNLOAD;
                if (!catalogLoaded) {
                    fetchOnlineCatalog();
                    return;
                }
            } else if (newTab === TAB_LOCAL) {
                currentTab = TAB_LOCAL;
                scanLocalPacks();
            } else {
                currentTab = newTab;
            }
            render();
        }
        return;
    }

    var footBtnW = Math.min(104, Math.floor((SCREEN_W - L.marginX * 2 - 12) / 2));

    if (currentTab === TAB_SEARCH) {
        var sY = L.contentY + 3;
        if (y >= sY && y <= sY + L.searchBarH) {
            if (searchQuery && x >= SCREEN_W - L.marginX - L.searchBarH - 6) {
                performSearch("");
                render();
                return;
            }
            if (typeof System !== "undefined" && typeof System.prompt === "function") {
                var input = System.prompt("Search word:", searchQuery);
                if (typeof input === "string") {
                    performSearch(input);
                    render();
                }
            }
            return;
        }

        if (searchResults.length > L.searchMaxVis && y >= L.footY && y <= L.footY + L.footH) {
            if (x <= L.marginX + footBtnW && scrollOffset > 0) {
                scrollOffset = Math.max(0, scrollOffset - L.searchMaxVis);
                selectedResultIdx = scrollOffset;
                render();
                return;
            }
            if (x >= SCREEN_W - L.marginX - footBtnW && scrollOffset + L.searchMaxVis < searchResults.length) {
                scrollOffset += L.searchMaxVis;
                selectedResultIdx = scrollOffset;
                render();
                return;
            }
        }

        var listStart = sY + L.searchBarH + 5;
        if (y >= listStart && y < L.footY && searchResults.length > 0) {
            var relIdx = Math.floor((y - listStart) / L.searchItemH);
            if (relIdx >= 0 && relIdx < L.searchMaxVis) {
                openDetailAt(scrollOffset + relIdx);
            }
            return;
        }
    }

    if (currentTab === STATE_DETAIL) {
        var cardY = L.contentY + 4;
        var cardH = SCREEN_H - cardY - 6;
        var bkW = 96;
        var bkH = L.compact ? 20 : 28;
        var bkX = (SCREEN_W - bkW) >> 1;
        var bkY = cardY + cardH - bkH - 6;
        if (x >= bkX - 8 && x <= bkX + bkW + 8 && y >= bkY - 6 && y <= bkY + bkH + 6) {
            currentTab = TAB_SEARCH;
            render();
        }
        return;
    }

    if (currentTab === TAB_LOCAL) {
        if (localPacks.length > L.localMaxVis && y >= L.footY && y <= L.footY + L.footH) {
            if (x <= L.marginX + footBtnW && localScroll > 0) {
                localScroll = Math.max(0, localScroll - L.localMaxVis);
                render();
                return;
            }
            if (x >= SCREEN_W - L.marginX - footBtnW && localScroll + L.localMaxVis < localPacks.length) {
                localScroll += L.localMaxVis;
                render();
                return;
            }
        }

        var lStartY = L.contentY + (L.compact ? 16 : 22);
        for (var i = 0; i < L.localMaxVis; i++) {
            var idx = localScroll + i;
            if (idx >= localPacks.length) break;
            var curY = lStartY + (i * L.localItemH);
            if (y >= curY && y <= curY + L.localItemH) {
                var delW = L.compact ? 30 : 40;
                if (x >= SCREEN_W - L.marginX - delW - 8 && localPacks.length > 1) {
                    var delItem = localPacks[idx];
                    if (typeof FS.deleteFile === "function") FS.deleteFile(delItem.path);
                    else if (typeof FS.remove === "function") FS.remove(delItem.path);
                    scanLocalPacks();
                    if (activeDictId === delItem.id) {
                        activeDictId = (localPacks.length > 0) ? localPacks[0].id : "default";
                        FS.writeTextFile(ACTIVE_CONF, activeDictId);
                        loadActiveDictionary();
                    }
                    render();
                    return;
                }
                activeDictId = localPacks[idx].id;
                FS.writeTextFile(ACTIVE_CONF, activeDictId);
                loadActiveDictionary();
                render();
                return;
            }
        }
    }

    if (currentTab === TAB_DOWNLOAD) {
        var barY = L.contentY + 3;
        var refW = L.compact ? 54 : 72;
        var filtW = SCREEN_W - L.marginX * 2 - refW - 8;
        var refX = L.marginX + filtW + 8;

        if (y >= barY && y <= barY + L.searchBarH) {
            if (x >= L.marginX && x <= L.marginX + filtW) {
                if (typeof System !== "undefined" && typeof System.prompt === "function") {
                    var f = System.prompt("Filter packs:", packFilter);
                    if (typeof f === "string") {
                        packFilter = f.trim();
                        onlineScroll = 0;
                        render();
                    }
                }
                return;
            }
            if (x >= refX && x <= refX + refW) {
                fetchOnlineCatalog();
                return;
            }
        }

        var list = getFilteredOnlinePacks();
        if (list.length > L.dlMaxVis && y >= L.footY && y <= L.footY + L.footH) {
            if (x <= L.marginX + footBtnW && onlineScroll > 0) {
                onlineScroll = Math.max(0, onlineScroll - L.dlMaxVis);
                render();
                return;
            }
            if (x >= SCREEN_W - L.marginX - footBtnW && onlineScroll + L.dlMaxVis < list.length) {
                onlineScroll += L.dlMaxVis;
                render();
                return;
            }
        }

        if (catalogLoaded && !isDownloading) {
            var dStartY = barY + L.searchBarH + (L.compact ? 13 : 18);
            var actW = L.compact ? 48 : 60;
            for (var j = 0; j < L.dlMaxVis; j++) {
                var oIdx = onlineScroll + j;
                if (oIdx >= list.length) break;
                var itemTop = dStartY + (j * L.dlItemH);
                if (y >= itemTop && y <= itemTop + L.dlItemH && x >= SCREEN_W - L.marginX - actW - 10) {
                    var p = list[oIdx];
                    if (findPackById(p.id) !== null) {
                        activeDictId = p.id;
                        FS.writeTextFile(ACTIVE_CONF, activeDictId);
                        loadActiveDictionary();
                        render();
                    } else {
                        requestDownloadPack(p);
                    }
                    return;
                }
            }
        }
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

var _tbClickDown = false;

function handlePhysicalInputs() {
    if (isDownloading || currentTab === STATE_DOWNLOADING) return;

    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d && (d.dx !== 0 || d.dy !== 0)) {
            if (Math.abs(d.dx) > Math.abs(d.dy) && currentTab <= TAB_DOWNLOAD) {
                var nextT = (currentTab + (d.dx > 0 ? 1 : 2)) % 3;
                if (nextT === TAB_DOWNLOAD && !isSDCardAvailable()) {
                    promptInsertSDCard(currentTab);
                    return;
                }
                currentTab = nextT;
                if (currentTab === TAB_DOWNLOAD && !catalogLoaded) fetchOnlineCatalog();
                else if (currentTab === TAB_LOCAL) scanLocalPacks();
                render();
            } else if (d.dy !== 0 && currentTab === TAB_SEARCH && searchResults.length > 0) {
                selectedResultIdx = Math.max(0, Math.min(searchResults.length - 1, selectedResultIdx + (d.dy > 0 ? 1 : -1)));
                if (selectedResultIdx < scrollOffset) scrollOffset = selectedResultIdx;
                if (selectedResultIdx >= scrollOffset + L.searchMaxVis) scrollOffset = selectedResultIdx - L.searchMaxVis + 1;
                render();
            }
        }
        var tbClick = (typeof Trackball.isClicked === "function") ? !!Trackball.isClicked() : false;
        if (tbClick && !_tbClickDown) {
            if (currentTab === STATE_NO_SD) {
                currentTab = returnTabAfterModal;
                render();
            } else if (currentTab === STATE_CONFIRM_DL) {
                startStreamingDownload(pendingPack);
            } else if (currentTab === TAB_SEARCH && searchResults.length > 0) {
                openDetailAt(selectedResultIdx);
            } else if (currentTab === STATE_DETAIL) {
                currentTab = TAB_SEARCH;
                render();
            }
        }
        _tbClickDown = tbClick;
    }

    var key = readKeyString();
    if (!key) return;
    var low = key.toLowerCase();

    if (low === "escape" || low === "esc" || key === "\x1b") {
        if (currentTab === STATE_NO_SD) {
            currentTab = returnTabAfterModal;
            render();
        } else if (currentTab === STATE_CONFIRM_DL) {
            pendingPack = null;
            currentTab = TAB_DOWNLOAD;
            render();
        } else if (currentTab === STATE_DETAIL) {
            currentTab = TAB_SEARCH;
            render();
        } else {
            isRunning = false;
        }
        return;
    }

    if (currentTab === STATE_NO_SD) {
        if (low === "enter" || low === "return" || low === " " || low === "space" || key === "\n" || key === "\r") {
            currentTab = returnTabAfterModal;
            render();
        }
        return;
    }

    if (currentTab === STATE_CONFIRM_DL) {
        if (low === "enter" || low === "return" || key === "\n" || key === "\r") {
            startStreamingDownload(pendingPack);
        } else if (low === "backspace" || key === "\b" || low === "c") {
            pendingPack = null;
            currentTab = TAB_DOWNLOAD;
            render();
        }
        return;
    }

    if (currentTab === STATE_DETAIL) {
        if (low === "enter" || low === "return" || low === "backspace" || key === "\n" || key === "\r" || key === "\b" || low === "q") {
            currentTab = TAB_SEARCH;
            render();
        }
        return;
    }

    if (low === "left" || low === "arrowleft" || low === "key_left") {
        var prevT = (currentTab + 2) % 3;
        if (prevT === TAB_DOWNLOAD && !isSDCardAvailable()) {
            promptInsertSDCard(currentTab);
            return;
        }
        currentTab = prevT;
        if (currentTab === TAB_DOWNLOAD && !catalogLoaded) fetchOnlineCatalog();
        else if (currentTab === TAB_LOCAL) scanLocalPacks();
        render();
        return;
    }
    if (low === "right" || low === "arrowright" || low === "key_right") {
        var nextTab = (currentTab + 1) % 3;
        if (nextTab === TAB_DOWNLOAD && !isSDCardAvailable()) {
            promptInsertSDCard(currentTab);
            return;
        }
        currentTab = nextTab;
        if (currentTab === TAB_DOWNLOAD && !catalogLoaded) fetchOnlineCatalog();
        else if (currentTab === TAB_LOCAL) scanLocalPacks();
        render();
        return;
    }

    if (currentTab === TAB_SEARCH) {
        if (low === "up" || low === "arrowup" || low === "key_up") {
            if (selectedResultIdx > 0) {
                selectedResultIdx--;
                if (selectedResultIdx < scrollOffset) scrollOffset = selectedResultIdx;
                render();
            }
        } else if (low === "down" || low === "arrowdown" || low === "key_down") {
            if (selectedResultIdx < searchResults.length - 1) {
                selectedResultIdx++;
                if (selectedResultIdx >= scrollOffset + L.searchMaxVis) scrollOffset = selectedResultIdx - L.searchMaxVis + 1;
                render();
            }
        } else if (low === "enter" || low === "return" || key === "\n" || key === "\r") {
            if (searchResults.length > 0) openDetailAt(selectedResultIdx);
        } else if (low === "backspace" || low === "del" || key === "\b" || key === "\x7f") {
            if (searchQuery.length > 0) {
                performSearch(searchQuery.substring(0, searchQuery.length - 1));
                render();
            }
        } else if (key.length === 1 && key >= " " && key <= "~") {
            performSearch(searchQuery + key);
            render();
        }
    } else if (low === "q") {
        isRunning = false;
    }
}

// ------------------------------------------------------------------------
// Main Execution Loop
// ------------------------------------------------------------------------
computeLayout();
initBuffer();
init();
render();

var wasTouched = false;
while (isRunning) {
    var t = (typeof System !== "undefined" && typeof System.getTouch === "function") ? System.getTouch() : null;
    if (t && (t.touched || t.pressed)) {
        if (!wasTouched) {
            wasTouched = true;
            handleTouch(t.x, t.y);
        }
    } else {
        wasTouched = false;
    }

    handlePhysicalInputs();
    System.delay(20);
}

releaseBuffer();
if (typeof System !== "undefined" && typeof System.exit === "function") {
    System.exit();
} else {
    G.fillScreen(C_BG);
}
