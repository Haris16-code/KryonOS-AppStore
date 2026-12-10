// ============================================================================
// OmniDict — Universal Master Dictionary for KryonOS (Responsive & ES5.1)
// Auto-Fetch Online Catalog & Dynamic Pack Installer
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

// App Navigation States
var TAB_SEARCH   = 0;
var TAB_LOCAL    = 1;
var TAB_DOWNLOAD = 2;
var STATE_DETAIL = 3;

var currentTab = TAB_SEARCH;
var isRunning = true;

var CATALOG_URL = "https://raw.githubusercontent.com/shifat100/KryonOS-Web/refs/heads/main/storage/omnidict/catalog.json";
var DICT_DIR = "dicts/";
var ACTIVE_CONF = "active_dict.txt";

var activeDictId = "default";
var activeDictData = {};

var searchQuery = "";
var searchResults = [];
var scrollOffset = 0;
var selectedResultIdx = 0;
var selectedWord = "";
var selectedMeaning = "";
var selectedDesc = "";

var onlinePacks = [];
var onlineScroll = 0;
var catalogLoaded = false;
var isDownloading = false;
var packFilter = "";
var downloadStatusMsg = "";

var localPacks = [];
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
// Dual Network Handler (Emulator Promise + ESP32 Sync Support)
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
// Initialization & Storage Operations
// ------------------------------------------------------------------------
function init() {
    if (typeof FS === "undefined") return;
    if (!FS.exists(DICT_DIR) && typeof FS.mkdir === "function") {
        FS.mkdir(DICT_DIR);
    }

    var starterPath = DICT_DIR + "default.json";
    if (!FS.exists(starterPath)) {
        var starterData = {
            "apple": "আপেল (ফল)",
            "book": "বই বা পুস্তক",
            "computer": "কম্পিউটার বা গণকযন্ত্র",
            "hello": "নমস্কার বা হ্যালো",
            "kryonos": "একটি শক্তিশালী এমবেডেড ওএস"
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

function scanLocalPacks() {
    localPacks = [];
    if (typeof FS === "undefined" || typeof FS.listDir !== "function") return;
    var files = FS.listDir(DICT_DIR);
    if (files && files.length) {
        for (var i = 0; i < files.length; i++) {
            var fn = String(files[i]);
            if (fn.indexOf(".json") !== -1) {
                var lastSlash = fn.lastIndexOf("/");
                var cleanName = (lastSlash >= 0) ? fn.substring(lastSlash + 1) : fn;
                var cleanId = cleanName.replace(".json", "");
                if (cleanId.length > 0) {
                    localPacks.push(cleanId);
                }
            }
        }
    }
    if (!activeDictId || localPacks.indexOf(activeDictId) === -1) {
        activeDictId = (localPacks.length > 0) ? localPacks[0] : "default";
    }
    localScroll = Math.max(0, Math.min(localScroll, Math.max(0, localPacks.length - L.localMaxVis)));
}

function loadActiveDictionary() {
    if (!activeDictId) activeDictId = "default";
    var filePath = DICT_DIR + activeDictId + ".json";
    if (typeof FS !== "undefined" && FS.exists(filePath)) {
        try {
            var content = FS.readTextFile(filePath);
            activeDictData = (typeof content === "string") ? (JSON.parse(content) || {}) : (content || {});
        } catch (e) {
            activeDictData = {};
        }
    } else {
        activeDictData = {};
    }
    performSearch(searchQuery);
}

// ------------------------------------------------------------------------
// Search Engine
// ------------------------------------------------------------------------
function performSearch(query) {
    searchQuery = (query || "").toLowerCase().trim();
    searchResults = [];
    scrollOffset = 0;
    selectedResultIdx = 0;

    if (!activeDictData || typeof activeDictData !== "object") return;

    for (var k in activeDictData) {
        if (activeDictData.hasOwnProperty(k)) {
            if (searchQuery.length === 0 || k.toLowerCase().indexOf(searchQuery) === 0) {
                var val = activeDictData[k];
                var m = "";
                var d = "";

                if (typeof val === "string") {
                    m = val;
                } else if (val && typeof val === "object") {
                    m = val.meaning || val.m || "";
                    d = val.desc || val.d || "";
                }

                searchResults.push({
                    word: k,
                    meaning: m,
                    desc: d
                });

                if (searchResults.length >= 80) break;
            }
        }
    }
}

// ------------------------------------------------------------------------
// Online Catalog & Download Logic
// ------------------------------------------------------------------------
function fetchOnlineCatalog() {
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

function downloadPack(pack) {
    if (typeof Network === "undefined") return;
    if (typeof Network.isConnected === "function" && !Network.isConnected()) {
        if (typeof Network.showWiFiPrompt === "function") Network.showWiFiPrompt();
        return;
    }

    isDownloading = true;
    downloadStatusMsg = "Downloading " + pack.name + "...";
    render();

    var targetFile = DICT_DIR + pack.id + ".json";

    fetchUrl(pack.url, function (res) {
        isDownloading = false;
        var status = (res && typeof res.status !== "undefined") ? res.status : ((res && res.statusCode) || 0);
        var body = (res && res.body) ? res.body : ((res && res.data) || "");

        if (status === 200 && body) {
            try {
                var rawStr = (typeof body === "string") ? body : JSON.stringify(body);
                if (typeof body === "string") JSON.parse(body);
                FS.writeTextFile(targetFile, rawStr);
                scanLocalPacks();

                activeDictId = pack.id;
                FS.writeTextFile(ACTIVE_CONF, activeDictId);
                loadActiveDictionary();

                downloadStatusMsg = pack.name + " installed!";
                if (typeof System !== "undefined" && typeof System.notify === "function") {
                    System.notify("Downloaded", pack.name + " activated!", "success", 2500);
                }
            } catch (e) {
                downloadStatusMsg = "Invalid JSON from server!";
            }
        } else {
            downloadStatusMsg = "Download failed (HTTP " + status + ")";
        }
        render();
    });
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
        var isSel = (currentTab === tabs[i].id && currentTab !== STATE_DETAIL);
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
        var m = item.meaning;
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
        gDrawText("Description:", cardX + 8, y, C_CYAN, C_PANEL, 1);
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
    gDrawText("Installed Language Files", L.marginX + 2, L.contentY + 4, C_WHITE, C_BG, f);

    if (localPacks.length === 0) {
        gDrawText("No files in dicts/", L.marginX + 6, L.contentY + 40, C_MUTED, C_BG, f);
        gDrawText("Tap 'Online' tab to get packs.", L.marginX + 6, L.contentY + 60, C_MUTED, C_BG, 1);
        return;
    }

    var startY = L.contentY + (L.compact ? 16 : 22);
    var boxW = SCREEN_W - L.marginX * 2;
    for (var i = 0; i < L.localMaxVis; i++) {
        var idx = localScroll + i;
        if (idx >= localPacks.length) break;

        var pid = localPacks[idx];
        var isAct = (pid === activeDictId);
        var curY = startY + (i * L.localItemH);
        var bg = isAct ? C_ACT_BG : C_PANEL;

        gFillRoundRect(L.marginX, curY, boxW, L.localItemH - 4, 4, bg);
        gDrawRoundRect(L.marginX, curY, boxW, L.localItemH - 4, 4, isAct ? C_GREEN : C_BORDER);

        gDrawText(pid + ".json", L.marginX + 6, curY + (L.compact ? 3 : 5), C_WHITE, bg, f);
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
        var isInstalled = (localPacks.indexOf(p.id) !== -1);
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
    // Exit App [X]
    if (x >= SCREEN_W - 40 && y <= L.topH + 4) {
        isRunning = false;
        return;
    }

    // Tabs
    if (y >= L.tabY && y <= L.tabY + L.tabH) {
        var tabW = Math.floor(SCREEN_W / 3);
        var newTab = Math.min(2, Math.floor(x / tabW));
        if (newTab !== currentTab) {
            currentTab = newTab;
            if (currentTab === TAB_DOWNLOAD && !catalogLoaded) {
                fetchOnlineCatalog();
            } else if (currentTab === TAB_LOCAL) {
                scanLocalPacks();
            }
            render();
        }
        return;
    }

    var footBtnW = Math.min(104, Math.floor((SCREEN_W - L.marginX * 2 - 12) / 2));

    // Search Tab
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

    // Detail View Back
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

    // Local Packs Tab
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
                    var delId = localPacks[idx];
                    var delPath = DICT_DIR + delId + ".json";
                    if (typeof FS.deleteFile === "function") FS.deleteFile(delPath);
                    else if (typeof FS.remove === "function") FS.remove(delPath);
                    scanLocalPacks();
                    if (activeDictId === delId) {
                        activeDictId = (localPacks.length > 0) ? localPacks[0] : "default";
                        loadActiveDictionary();
                    }
                    render();
                    return;
                }
                activeDictId = localPacks[idx];
                FS.writeTextFile(ACTIVE_CONF, activeDictId);
                loadActiveDictionary();
                render();
                return;
            }
        }
    }

    // Download Tab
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
                    if (localPacks.indexOf(p.id) !== -1) {
                        activeDictId = p.id;
                        FS.writeTextFile(ACTIVE_CONF, activeDictId);
                        loadActiveDictionary();
                        render();
                    } else {
                        downloadPack(p);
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
    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d && (d.dx !== 0 || d.dy !== 0)) {
            if (Math.abs(d.dx) > Math.abs(d.dy) && currentTab !== STATE_DETAIL) {
                currentTab = (currentTab + (d.dx > 0 ? 1 : 2)) % 3;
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
            if (currentTab === TAB_SEARCH && searchResults.length > 0) openDetailAt(selectedResultIdx);
            else if (currentTab === STATE_DETAIL) { currentTab = TAB_SEARCH; render(); }
        }
        _tbClickDown = tbClick;
    }

    var key = readKeyString();
    if (!key) return;
    var low = key.toLowerCase();

    if (low === "escape" || low === "esc" || key === "\x1b") {
        if (currentTab === STATE_DETAIL) { currentTab = TAB_SEARCH; render(); }
        else isRunning = false;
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
        currentTab = (currentTab + 2) % 3;
        if (currentTab === TAB_DOWNLOAD && !catalogLoaded) fetchOnlineCatalog();
        else if (currentTab === TAB_LOCAL) scanLocalPacks();
        render();
        return;
    }
    if (low === "right" || low === "arrowright" || low === "key_right") {
        currentTab = (currentTab + 1) % 3;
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
