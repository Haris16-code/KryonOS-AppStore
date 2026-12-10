// ============================================================================
// KryonOS Pro File Manager (Responsive, Sliced Buffer, Multi-Storage & ES5.1)
// Author: shifat100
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

// ----------------------------------------------------------------------------
// 1. Theme Palette (RGB565)
// ----------------------------------------------------------------------------
var C_BG       = 0x0841; // Deep Slate
var C_TOP      = 0x10A3; // Header Navy
var C_DRV_BAR  = 0x18E4; // Drive Bar
var C_BOT      = 0x10A3; // Footer Navy
var C_ITEM     = 0x18E4; // Row Card
var C_ITEM_SEL = 0x2146; // Highlighted Row
var C_BORDER   = 0x39E8; // Slate Border
var C_ACCENT   = 0x041F; // Cyan-Blue
var C_TEXT     = 0xFFFF; // White
var C_MUTED    = 0x9CD3; // Silver
var C_DIR      = 0xFD20; // Amber Folder
var C_FILE     = 0x07FF; // Cyan File
var C_CODE     = 0x07E0; // Green Code/JSON
var C_MODAL    = 0x18E4; // Modal Surface
var C_BTN      = 0x2967; // Neutral Button
var C_ORANGE   = 0xFA20; // Action Orange
var C_GREEN    = 0x05A0; // Confirm Green
var C_DEL      = 0xD000; // Danger Red
var C_CLIP_BG  = 0x2920; // Amber/Olive Clipboard Banner

// ----------------------------------------------------------------------------
// 2. App States & Storage State
// ----------------------------------------------------------------------------
var STATE_LIST        = 0;
var STATE_MODAL       = 1;
var STATE_VIEWER      = 2;
var STATE_INFO        = 3;
var STATE_CONFIRM_DEL = 4;

var appState = STATE_LIST;
var shouldExit = false;
var needsRedraw = true;

var storages = {
    localOk: true, localFree: 0, localTotal: 0,
    sdOk: false,   sdFree: 0,    sdTotal: 0
};

var currentPath = "/local";
var entries = []; // { full, name, isDir, size }
var scrollIndex = 0;
var cursorIndex = 0;

var selectedEntry = null;
var clipboard = { active: false, mode: "COPY", path: "", name: "", isDir: false };

// Viewer state
var viewerLines = [];
var viewerScroll = 0;
var viewerMaxLines = 10;
var viewerTitle = "";
var viewerIsBinary = false;

// Info state
var infoMD5 = "";

// Toast state
var toastMsg = "";
var toastColor = C_ACCENT;
var toastUntil = 0;

// Layout geometry
var L = {
    compact: false,
    topH: 30,
    drvH: 22,
    clipH: 24,
    botH: 28,
    rowH: 34,
    maxDisplay: 6,
    listTop: 56
};

// ----------------------------------------------------------------------------
// 3. Sliced Double-Buffering (Rule 4)
// ----------------------------------------------------------------------------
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

// ----------------------------------------------------------------------------
// 4. Path, Format & Storage Probing Utilities
// ----------------------------------------------------------------------------
function showToast(msg, color, durMs) {
    toastMsg = msg;
    toastColor = color || C_ACCENT;
    toastUntil = nowMs() + (durMs || 1800);
    needsRedraw = true;
}

function joinPath(dir, name) {
    if (!dir || dir === "/") return "/" + name;
    if (dir.charAt(dir.length - 1) === "/") return dir + name;
    return dir + "/" + name;
}

function baseName(p) {
    if (!p) return "";
    var clean = (p.length > 1 && p.charAt(p.length - 1) === "/") ? p.substring(0, p.length - 1) : p;
    var idx = clean.lastIndexOf("/");
    return (idx >= 0) ? clean.substring(idx + 1) : clean;
}

function formatSize(bytes) {
    if (typeof bytes !== "number" || isNaN(bytes) || bytes < 0) return "?";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1048576) return Math.floor(bytes / 1024) + " KB";
    return (bytes / 1048576).toFixed(1) + " MB";
}

function computeLayout() {
    L.compact = (SCREEN_H < 170);
    L.topH = L.compact ? 22 : 30;
    L.drvH = L.compact ? 18 : 22;
    L.clipH = clipboard.active ? (L.compact ? 18 : 24) : 0;
    L.botH = L.compact ? 20 : 28;
    L.rowH = L.compact ? 22 : 34;

    L.listTop = L.topH + L.drvH + L.clipH + 4;
    var availH = Math.max(L.rowH, SCREEN_H - L.listTop - L.botH - 4);
    L.maxDisplay = Math.max(1, Math.floor(availH / L.rowH));

    viewerMaxLines = Math.max(3, Math.floor((SCREEN_H - (L.topH + L.botH + 14)) / (L.compact ? 12 : 14)));
}

function probeStorages(tryMountSD) {
    // 1. Probe /local
    storages.localOk = false;
    storages.localFree = 0;
    storages.localTotal = 0;
    try {
        if (typeof FS !== "undefined") {
            if (typeof FS.getTotalSpace === "function") {
                storages.localTotal = FS.getTotalSpace("/local") || 0;
                storages.localFree = (typeof FS.getFreeSpace === "function") ? (FS.getFreeSpace("/local") || 0) : 0;
            }
            if (storages.localTotal > 0 || (typeof FS.exists === "function" && FS.exists("/local")) || FS.listDir("/local") !== null) {
                storages.localOk = true;
            }
        }
    } catch (e) {}

    // 2. Probe /sd
    storages.sdOk = false;
    storages.sdFree = 0;
    storages.sdTotal = 0;
    try {
        if (typeof FS !== "undefined") {
            var mounted = (typeof FS.isSDMounted === "function") ? !!FS.isSDMounted() : false;
            if (!mounted && tryMountSD && typeof FS.mountSD === "function") {
                try { mounted = !!FS.mountSD(); } catch (e2) { mounted = false; }
            }
            if (typeof FS.getTotalSpace === "function") {
                storages.sdTotal = FS.getTotalSpace("/sd") || 0;
                storages.sdFree = (typeof FS.getFreeSpace === "function") ? (FS.getFreeSpace("/sd") || 0) : 0;
            }
            if (mounted || storages.sdTotal > 0) {
                storages.sdOk = true;
            } else {
                var sdTest = FS.listDir("/sd");
                if (sdTest && typeof sdTest.length === "number") {
                    storages.sdOk = true;
                }
            }
        }
    } catch (e) {
        storages.sdOk = false;
    }
}

function safeIsDir(fullPath) {
    try {
        if (typeof FS.isDirectory === "function") return !!FS.isDirectory(fullPath);
        var sub = FS.listDir(fullPath);
        return (sub !== null && typeof sub === "object" && typeof sub.length === "number");
    } catch (e) {
        return false;
    }
}

function safeFileSize(fullPath) {
    try {
        if (typeof FS.getFileSize === "function") return FS.getFileSize(fullPath) || 0;
        if (typeof FS.size === "function") return FS.size(fullPath) || 0;
    } catch (e) {}
    return 0;
}

function loadFiles() {
    entries = [];
    scrollIndex = 0;
    cursorIndex = 0;

    if (typeof FS === "undefined" || typeof FS.listDir !== "function") {
        showToast("FS API unavailable", C_DEL, 2000);
        return;
    }

    var rawList = null;
    try {
        rawList = FS.listDir(currentPath);
    } catch (e) {
        rawList = null;
    }

    if (!rawList) {
        if (currentPath.indexOf("/sd") === 0) {
            probeStorages(false);
            showToast("SD unavailable or denied", C_DEL, 2000);
        }
        return;
    }

    var dirs = [];
    var fls = [];
    var i, item, full, name, isD, sz;

    for (i = 0; i < rawList.length; i++) {
        item = String(rawList[i]);
        if (!item || item === "." || item === "..") continue;
        full = (item.indexOf("/") === 0) ? item : joinPath(currentPath, item);
        name = baseName(full);
        if (!name || name === "." || name === "..") continue;

        isD = safeIsDir(full);
        sz = isD ? 0 : safeFileSize(full);
        if (isD) dirs.push({ full: full, name: name, isDir: true, size: 0 });
        else fls.push({ full: full, name: name, isDir: false, size: sz });
    }

    dirs.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
    fls.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });

    for (i = 0; i < dirs.length; i++) entries.push(dirs[i]);
    for (i = 0; i < fls.length; i++) entries.push(fls[i]);
}

function goUp() {
    if (currentPath === "/local" || currentPath === "/sd" || currentPath === "/local/" || currentPath === "/sd/" || currentPath === "/") {
        return;
    }
    var clean = currentPath;
    if (clean.charAt(clean.length - 1) === "/") clean = clean.substring(0, clean.length - 1);
    var idx = clean.lastIndexOf("/");
    if (idx > 0) currentPath = clean.substring(0, idx);
    else currentPath = (currentPath.indexOf("/sd") === 0) ? "/sd" : "/local";
    loadFiles();
    needsRedraw = true;
}

function switchDrive(targetDrive) {
    if (targetDrive === "/sd") {
        probeStorages(true);
        if (!storages.sdOk) {
            showToast("No SD Card detected", C_DEL, 2000);
            return;
        }
    } else {
        probeStorages(false);
    }
    currentPath = targetDrive;
    loadFiles();
    needsRedraw = true;
}

// ----------------------------------------------------------------------------
// 5. File & Folder Operations (Rename, Copy, Cut, Paste, Delete, View, Open)
// ----------------------------------------------------------------------------
function copySingleFile(src, dst) {
    if (typeof FS.copyFile === "function") {
        try {
            if (FS.copyFile(src, dst)) return true;
        } catch (e) {}
    }
    if (typeof FS.readBinaryFile === "function" && typeof FS.writeBinaryFile === "function") {
        try {
            var bin = FS.readBinaryFile(src);
            if (bin !== null && typeof bin !== "undefined") {
                return !!FS.writeBinaryFile(dst, bin);
            }
        } catch (e) {}
    }
    try {
        var txt = FS.readTextFile(src);
        if (txt !== null && typeof txt !== "undefined") {
            return !!FS.writeTextFile(dst, String(txt));
        }
    } catch (e) {}
    return false;
}

function copyRecursive(src, dst, depth) {
    if (depth > 8) return false;
    if (!safeIsDir(src)) {
        return copySingleFile(src, dst);
    }
    if (typeof FS.mkdir === "function") {
        try { FS.mkdir(dst); } catch (e) {}
    }
    var list = FS.listDir(src) || [];
    for (var i = 0; i < list.length; i++) {
        var item = String(list[i]);
        if (!item || item === "." || item === "..") continue;
        var sChild = (item.indexOf("/") === 0) ? item : joinPath(src, item);
        var dChild = joinPath(dst, baseName(sChild));
        if (!copyRecursive(sChild, dChild, depth + 1)) return false;
    }
    return true;
}

function deleteSingleFile(p) {
    if (typeof FS.deleteFile === "function") return !!FS.deleteFile(p);
    if (typeof FS.remove === "function") return !!FS.remove(p);
    return false;
}

function deleteRecursive(p, depth) {
    if (depth > 8) return false;
    if (!safeIsDir(p)) {
        return deleteSingleFile(p);
    }
    var list = FS.listDir(p) || [];
    for (var i = 0; i < list.length; i++) {
        var item = String(list[i]);
        if (!item || item === "." || item === "..") continue;
        var child = (item.indexOf("/") === 0) ? item : joinPath(p, item);
        deleteRecursive(child, depth + 1);
    }
    if (typeof FS.rmdir === "function") return !!FS.rmdir(p);
    if (typeof FS.deleteDir === "function") return !!FS.deleteDir(p);
    return deleteSingleFile(p);
}

function renamePath(oldPath, newPath) {
    if (typeof FS.renameFile === "function") {
        try {
            if (FS.renameFile(oldPath, newPath)) return true;
        } catch (e) {}
    }
    if (typeof FS.rename === "function") {
        try {
            if (FS.rename(oldPath, newPath)) return true;
        } catch (e) {}
    }
    if (copyRecursive(oldPath, newPath, 0)) {
        deleteRecursive(oldPath, 0);
        return true;
    }
    return false;
}

function pasteClipboard() {
    if (!clipboard.active) return;
    var src = clipboard.path;
    var dst = joinPath(currentPath, clipboard.name);

    if (src === dst) {
        if (clipboard.mode === "CUT") {
            clipboard.active = false;
            computeLayout();
            showToast("Same location", C_ORANGE, 1400);
            return;
        }
        dst = joinPath(currentPath, "copy_" + clipboard.name);
    }

    if (clipboard.isDir && (dst === src || dst.indexOf(src + "/") === 0)) {
        showToast("Cannot paste inside self", C_DEL, 1800);
        return;
    }

    if (typeof FS.exists === "function" && FS.exists(dst)) {
        if (typeof System !== "undefined" && typeof System.prompt === "function") {
            var ov = System.prompt("Exists! Overwrite? (YES)", "YES");
            if (ov !== "YES") return;
        } else {
            dst = joinPath(currentPath, "copy_" + clipboard.name);
        }
    }

    var ok = false;
    if (clipboard.mode === "CUT") {
        var sameDrive = (src.indexOf("/sd") === 0) === (dst.indexOf("/sd") === 0);
        if (sameDrive && typeof FS.renameFile === "function") {
            try { ok = !!FS.renameFile(src, dst); } catch (e) {}
        }
        if (!ok && copyRecursive(src, dst, 0)) {
            deleteRecursive(src, 0);
            ok = true;
        }
        if (ok) clipboard.active = false;
    } else {
        ok = copyRecursive(src, dst, 0);
    }

    computeLayout();
    probeStorages(false);
    loadFiles();
    showToast(ok ? "Paste complete" : "Paste failed", ok ? C_GREEN : C_DEL, 1600);
}

function openViewer(entry) {
    viewerLines = [];
    viewerScroll = 0;
    viewerTitle = entry.name;
    viewerIsBinary = false;

    var raw = "";
    try {
        raw = FS.readTextFile(entry.full);
    } catch (e) {
        raw = null;
    }

    if (raw === null || typeof raw === "undefined") {
        viewerLines.push("[Unable to read file]");
        appState = STATE_VIEWER;
        needsRedraw = true;
        return;
    }

    var str = String(raw);
    if (str.length > 6000) str = str.substring(0, 6000) + "\n...[truncated]";

    // Check if binary (many control chars outside \r \n \t)
    var bad = 0;
    var checkLen = Math.min(str.length, 160);
    for (var i = 0; i < checkLen; i++) {
        var cc = str.charCodeAt(i);
        if (cc < 9 || (cc > 13 && cc < 32)) bad++;
    }

    var maxCols = Math.max(20, Math.floor((SCREEN_W - 18) / 6));

    if (bad > 6) {
        viewerIsBinary = true;
        viewerLines.push("[Binary Preview - " + formatSize(entry.size) + "]");
        var hexLine = "";
        for (var h = 0; h < Math.min(str.length, 192); h++) {
            var hx = (str.charCodeAt(h) & 0xFF).toString(16).toUpperCase();
            if (hx.length < 2) hx = "0" + hx;
            hexLine += hx + " ";
            if ((h + 1) % 8 === 0) {
                viewerLines.push(hexLine);
                hexLine = "";
            }
        }
        if (hexLine.length > 0) viewerLines.push(hexLine);
    } else {
        var rawLines = str.split("\n");
        for (var r = 0; r < rawLines.length && viewerLines.length < 200; r++) {
            var line = rawLines[r].replace(/\r/g, "");
            if (line.length === 0) {
                viewerLines.push("");
                continue;
            }
            while (line.length > maxCols) {
                viewerLines.push(line.substring(0, maxCols));
                line = line.substring(maxCols);
                if (viewerLines.length >= 200) break;
            }
            if (line.length > 0) viewerLines.push(line);
        }
        if (viewerLines.length === 0) viewerLines.push("[Empty File]");
    }

    appState = STATE_VIEWER;
    needsRedraw = true;
}

function openWithSystemOrViewer(entry) {
    if (entry.isDir) {
        currentPath = entry.full;
        loadFiles();
        appState = STATE_LIST;
        needsRedraw = true;
        return;
    }

    if (typeof System !== "undefined") {
        try {
            if (typeof System.openFile === "function") {
                if (System.openFile(entry.full)) return;
            }
        } catch (e) {}
    }

    var low = entry.name.toLowerCase();
    var isAudio = (low.indexOf(".wav") !== -1 || low.indexOf(".mp3") !== -1);
    if (isAudio && typeof Speaker !== "undefined" && typeof Speaker.playFile === "function") {
        try {
            Speaker.playFile(entry.full);
            showToast("Playing audio...", C_GREEN, 1600);
            return;
        } catch (e) {}
    }

    openViewer(entry);
}

// ----------------------------------------------------------------------------
// 6. UI Renderers (Sliced)
// ----------------------------------------------------------------------------
function drawListScreenSlice() {
    var i;

    // 1. Top Header Bar
    if (curSliceY < L.topH) {
        gFillRect(0, 0, SCREEN_W, L.topH, C_TOP);
        var btnH = L.topH - 6;
        var ty = (L.topH - (L.compact ? 8 : 14)) >> 1;
        var f = L.compact ? 1 : 2;

        // [UP]
        gFillRoundRect(4, 3, 28, btnH, 4, C_BTN);
        gDrawText("UP", 10, ty, C_TEXT, C_BTN, 1);

        // Path text
        var rightBtnsW = L.compact ? 78 : 100;
        var maxPathC = Math.max(8, Math.floor((SCREEN_W - 38 - rightBtnsW) / (f === 2 ? 8 : 6)));
        var dispPath = currentPath;
        if (dispPath.length > maxPathC) dispPath = ".." + dispPath.substring(dispPath.length - (maxPathC - 2));
        gDrawText(dispPath, 36, ty, C_TEXT, C_TOP, f);

        // [+D] New Dir, [RF] Refresh, [X] Exit
        var exW = L.compact ? 22 : 26;
        var rfW = L.compact ? 22 : 26;
        var ndW = L.compact ? 24 : 28;
        var exX = SCREEN_W - exW - 4;
        var rfX = exX - rfW - 4;
        var ndX = rfX - ndW - 4;

        gFillRoundRect(ndX, 3, ndW, btnH, 4, C_GREEN);
        gDrawText("+D", ndX + 5, (L.topH - 8) >> 1, C_TEXT, C_GREEN, 1);

        gFillRoundRect(rfX, 3, rfW, btnH, 4, C_BTN);
        gDrawText("RF", rfX + 5, (L.topH - 8) >> 1, C_TEXT, C_BTN, 1);

        gFillRoundRect(exX, 3, exW, btnH, 4, C_DEL);
        gDrawText("X", exX + ((exW - 6) >> 1), (L.topH - 8) >> 1, C_TEXT, C_DEL, 1);
    }

    // 2. Storage Drive Switcher Bar
    var drvY = L.topH;
    if (curSliceY + curSliceH > drvY && curSliceY < drvY + L.drvH) {
        gFillRect(0, drvY, SCREEN_W, L.drvH, C_DRV_BAR);
        gDrawFastHLine(0, drvY + L.drvH - 1, SCREEN_W, C_BORDER);

        var onSD = (currentPath.indexOf("/sd") === 0);
        var locPct = (storages.localTotal > 0) ? Math.floor(((storages.localTotal - storages.localFree) / storages.localTotal) * 100) : 0;
        var sdPct = (storages.sdTotal > 0) ? Math.floor(((storages.sdTotal - storages.sdFree) / storages.sdTotal) * 100) : 0;

        var locTxt = "LOCAL:" + (storages.localOk ? (locPct + "%") : "ERR");
        var sdTxt  = "SD:" + (storages.sdOk ? (sdPct + "%") : "NO");

        var pillH = L.drvH - 4;
        var pillW = Math.min(92, Math.floor((SCREEN_W - 48) / 2));
        var py = drvY + 2;
        var pty = py + ((pillH - 8) >> 1);

        var locBg = !onSD ? C_ACCENT : C_BTN;
        gFillRoundRect(4, py, pillW, pillH, 3, locBg);
        gDrawText(locTxt, 9, pty, C_TEXT, locBg, 1);

        var sdBg = onSD ? C_ACCENT : (storages.sdOk ? C_BTN : C_BG);
        var sdFg = storages.sdOk ? C_TEXT : C_DEL;
        gFillRoundRect(8 + pillW, py, pillW, pillH, 3, sdBg);
        gDrawText(sdTxt, 13 + pillW, pty, sdFg, sdBg, 1);

        // [+F] New File button
        var nfW = 30;
        gFillRoundRect(SCREEN_W - nfW - 4, py, nfW, pillH, 3, C_ORANGE);
        gDrawText("+F", SCREEN_W - nfW + 3, pty, C_TEXT, C_ORANGE, 1);
    }

    // 3. Clipboard Banner (when active)
    if (clipboard.active) {
        var clipY = L.topH + L.drvH;
        gFillRect(0, clipY, SCREEN_W, L.clipH, C_CLIP_BG);
        var cTy = clipY + ((L.clipH - 8) >> 1);
        var maxClipC = Math.max(8, Math.floor((SCREEN_W - 104) / 6));
        var cLbl = clipboard.mode + ": " + clipboard.name;
        if (cLbl.length > maxClipC) cLbl = cLbl.substring(0, maxClipC - 2) + "..";
        gDrawText(cLbl, 6, cTy, C_TEXT, C_CLIP_BG, 1);

        var clrX = SCREEN_W - 32;
        var pstX = clrX - 48;
        gFillRoundRect(pstX, clipY + 2, 44, L.clipH - 4, 3, C_GREEN);
        gDrawText("PASTE", pstX + 6, cTy, C_TEXT, C_GREEN, 1);
        gFillRoundRect(clrX, clipY + 2, 28, L.clipH - 4, 3, C_DEL);
        gDrawText("CLR", clrX + 5, cTy, C_TEXT, C_DEL, 1);
    }

    // 4. Entries List
    if (entries.length === 0) {
        gDrawText("Empty Directory", 14, L.listTop + 18, C_MUTED, C_BG, 2);
    } else {
        var end = Math.min(entries.length, scrollIndex + L.maxDisplay);
        var optW = L.compact ? 26 : 32;
        var optX = SCREEN_W - optW - 8;

        for (i = scrollIndex; i < end; i++) {
            var e = entries[i];
            var ry = L.listTop + ((i - scrollIndex) * L.rowH);
            if (ry + L.rowH <= curSliceY || ry >= curSliceY + curSliceH) continue;

            var isSel = (i === cursorIndex);
            var rowBg = isSel ? C_ITEM_SEL : C_ITEM;
            var rh = L.rowH - 4;
            gFillRoundRect(4, ry, SCREEN_W - 8, rh, 4, rowBg);
            if (isSel) gDrawRoundRect(4, ry, SCREEN_W - 8, rh, 4, C_ACCENT);

            // Icon
            var iconCol = e.isDir ? C_DIR : ((e.name.indexOf(".js") !== -1 || e.name.indexOf(".json") !== -1) ? C_CODE : C_FILE);
            gFillRoundRect(9, ry + ((rh - 14) >> 1), e.isDir ? 16 : 12, 14, 2, iconCol);

            // Filename
            var f = L.compact ? 1 : 2;
            var charW = (f === 2) ? 8 : 6;
            var rightTagW = e.isDir ? (optW + 38) : 52;
            var maxNameC = Math.max(8, Math.floor((SCREEN_W - 34 - rightTagW) / charW));
            var dName = e.name;
            if (dName.length > maxNameC) dName = dName.substring(0, maxNameC - 2) + "..";
            gDrawText(dName, 30, ry + ((rh - (f === 2 ? 14 : 8)) >> 1), C_TEXT, rowBg, f);

            if (e.isDir) {
                gDrawText("DIR", optX - 24, ry + ((rh - 8) >> 1), C_DIR, rowBg, 1);
                gFillRoundRect(optX, ry + 3, optW, rh - 6, 3, C_BTN);
                gDrawText("...", optX + ((optW - 18) >> 1), ry + ((rh - 8) >> 1), C_TEXT, C_BTN, 1);
            } else {
                var szStr = formatSize(e.size);
                gDrawText(szStr, SCREEN_W - szStr.length * 6 - 10, ry + ((rh - 8) >> 1), C_MUTED, rowBg, 1);
            }
        }
    }

    // 5. Toast Banner (if active)
    if (toastMsg && nowMs() < toastUntil) {
        var tW = Math.min(SCREEN_W - 16, toastMsg.length * 6 + 18);
        var tX = (SCREEN_W - tW) >> 1;
        var tY = SCREEN_H - L.botH - 22;
        gFillRoundRect(tX, tY, tW, 18, 4, toastColor);
        gDrawText(toastMsg, tX + 9, tY + 5, C_TEXT, toastColor, 1);
    }

    // 6. Bottom Pagination & Space Bar
    var botY = SCREEN_H - L.botH;
    if (curSliceY + curSliceH > botY) {
        gFillRect(0, botY, SCREEN_W, L.botH, C_BOT);
        gDrawFastHLine(0, botY, SCREEN_W, C_BORDER);

        var drvFree = (currentPath.indexOf("/sd") === 0) ? storages.sdFree : storages.localFree;
        var pageNum = Math.floor(scrollIndex / L.maxDisplay) + 1;
        var totalPages = Math.max(1, Math.ceil(entries.length / L.maxDisplay));
        var footInfo = entries.length + " items P" + pageNum + "/" + totalPages + " F:" + formatSize(drvFree);
        gDrawText(footInfo, 6, botY + ((L.botH - 8) >> 1), C_MUTED, C_BOT, 1);

        var pBtnW = L.compact ? 26 : 34;
        var pBtnH = L.botH - 6;
        var nextX = SCREEN_W - pBtnW - 4;
        var prevX = nextX - pBtnW - 4;

        var canPrev = (scrollIndex > 0);
        var canNext = (scrollIndex + L.maxDisplay < entries.length);

        gFillRoundRect(prevX, botY + 3, pBtnW, pBtnH, 4, canPrev ? C_ACCENT : C_BTN);
        gDrawText("<", prevX + ((pBtnW - 6) >> 1), botY + ((L.botH - 8) >> 1), canPrev ? C_TEXT : C_MUTED, canPrev ? C_ACCENT : C_BTN, 1);

        gFillRoundRect(nextX, botY + 3, pBtnW, pBtnH, 4, canNext ? C_ACCENT : C_BTN);
        gDrawText(">", nextX + ((pBtnW - 6) >> 1), botY + ((L.botH - 8) >> 1), canNext ? C_TEXT : C_MUTED, canNext ? C_ACCENT : C_BTN, 1);
    }
}

function getModalRects() {
    var mw = Math.min(SCREEN_W - 14, 260);
    var mh = Math.min(SCREEN_H - 12, 210);
    var mx = (SCREEN_W - mw) >> 1;
    var my = (SCREEN_H - mh) >> 1;
    var btnStartY = my + (L.compact ? 32 : 48);
    var rowGap = 4;
    var btnH = Math.max(18, Math.floor((my + mh - btnStartY - 8 - rowGap * 3) / 4));
    var colGap = 6;
    var bw = Math.floor((mw - 16 - colGap) / 2);
    var bx0 = mx + 8;
    var bx1 = bx0 + bw + colGap;

    return {
        mx: mx, my: my, mw: mw, mh: mh,
        bx0: bx0, bx1: bx1, bw: bw, bh: btnH,
        ry: [
            btnStartY,
            btnStartY + (btnH + rowGap),
            btnStartY + (btnH + rowGap) * 2,
            btnStartY + (btnH + rowGap) * 3
        ]
    };
}

function drawModalSlice() {
    if (!selectedEntry) return;
    var m = getModalRects();
    gFillRoundRect(m.mx, m.my, m.mw, m.mh, 6, C_MODAL);
    gDrawRoundRect(m.mx, m.my, m.mw, m.mh, 6, C_ACCENT);

    var maxTitleC = Math.floor((m.mw - 16) / 8);
    var tName = selectedEntry.name;
    if (tName.length > maxTitleC) tName = tName.substring(0, maxTitleC - 2) + "..";
    gDrawText(tName, m.mx + 8, m.my + 6, C_TEXT, C_MODAL, L.compact ? 1 : 2);

    var subTxt = selectedEntry.isDir ? "Folder" : ("Size: " + formatSize(selectedEntry.size));
    gDrawText(subTxt, m.mx + 8, m.my + (L.compact ? 18 : 26), C_MUTED, C_MODAL, 1);

    var labels = [
        [selectedEntry.isDir ? "ENTER" : "VIEW", "OPEN"],
        ["COPY", "CUT"],
        ["RENAME", "INFO"],
        ["DELETE", "CANCEL"]
    ];
    var cols = [
        [C_ACCENT, C_GREEN],
        [C_BTN, C_BTN],
        [C_ORANGE, C_BTN],
        [C_DEL, C_BG]
    ];

    var r, c, bx, by, lbl, bg;
    for (r = 0; r < 4; r++) {
        by = m.ry[r];
        for (c = 0; c < 2; c++) {
            bx = (c === 0) ? m.bx0 : m.bx1;
            lbl = labels[r][c];
            bg = cols[r][c];
            gFillRoundRect(bx, by, m.bw, m.bh, 4, bg);
            gDrawText(lbl, bx + Math.max(2, (m.bw - lbl.length * 6) >> 1), by + ((m.bh - 8) >> 1), C_TEXT, bg, 1);
        }
    }
}

function drawViewerSlice() {
    if (curSliceY < L.topH) {
        gFillRect(0, 0, SCREEN_W, L.topH, C_TOP);
        var maxTC = Math.floor((SCREEN_W - 70) / 6);
        var ttl = viewerTitle;
        if (ttl.length > maxTC) ttl = ttl.substring(0, maxTC - 2) + "..";
        gDrawText(ttl, 8, (L.topH - 8) >> 1, C_TEXT, C_TOP, 1);

        var bW = 46;
        gFillRoundRect(SCREEN_W - bW - 4, 3, bW, L.topH - 6, 4, C_DEL);
        gDrawText("BACK", SCREEN_W - bW + 7, (L.topH - 8) >> 1, C_TEXT, C_DEL, 1);
    }

    var lineH = L.compact ? 12 : 14;
    var startY = L.topH + 4;
    var end = Math.min(viewerLines.length, viewerScroll + viewerMaxLines);
    for (var i = viewerScroll; i < end; i++) {
        var ly = startY + (i - viewerScroll) * lineH;
        gDrawText(viewerLines[i], 6, ly, viewerIsBinary ? C_FILE : C_TEXT, C_BG, 1);
    }

    var botY = SCREEN_H - L.botH;
    if (curSliceY + curSliceH > botY) {
        gFillRect(0, botY, SCREEN_W, L.botH, C_BOT);
        var pg = "L " + (viewerScroll + 1) + "-" + end + "/" + viewerLines.length;
        gDrawText(pg, 6, botY + ((L.botH - 8) >> 1), C_MUTED, C_BOT, 1);

        var bw = 42;
        var bh = L.botH - 6;
        var nextX = SCREEN_W - bw - 4;
        var prevX = nextX - bw - 4;
        var editX = prevX - bw - 4;

        if (!viewerIsBinary && selectedEntry) {
            gFillRoundRect(editX, botY + 3, bw, bh, 4, C_ORANGE);
            gDrawText("EDIT", editX + 9, botY + ((L.botH - 8) >> 1), C_TEXT, C_ORANGE, 1);
        }

        var canP = viewerScroll > 0;
        var canN = viewerScroll + viewerMaxLines < viewerLines.length;
        gFillRoundRect(prevX, botY + 3, bw, bh, 4, canP ? C_ACCENT : C_BTN);
        gDrawText("PREV", prevX + 9, botY + ((L.botH - 8) >> 1), canP ? C_TEXT : C_MUTED, canP ? C_ACCENT : C_BTN, 1);

        gFillRoundRect(nextX, botY + 3, bw, bh, 4, canN ? C_ACCENT : C_BTN);
        gDrawText("NEXT", nextX + 9, botY + ((L.botH - 8) >> 1), canN ? C_TEXT : C_MUTED, canN ? C_ACCENT : C_BTN, 1);
    }
}

function drawInfoSlice() {
    if (!selectedEntry) return;
    var mw = Math.min(SCREEN_W - 16, 260);
    var mh = Math.min(SCREEN_H - 16, 170);
    var mx = (SCREEN_W - mw) >> 1;
    var my = (SCREEN_H - mh) >> 1;

    gFillRoundRect(mx, my, mw, mh, 6, C_MODAL);
    gDrawRoundRect(mx, my, mw, mh, 6, C_ACCENT);

    gDrawText("PROPERTIES", mx + 8, my + 8, C_ACCENT, C_MODAL, 2);
    var maxC = Math.floor((mw - 16) / 6);

    var nStr = "Name: " + selectedEntry.name;
    var pStr = "Path: " + selectedEntry.full;
    var sStr = "Type: " + (selectedEntry.isDir ? "Directory" : ("File (" + selectedEntry.size + " B)"));
    var dStr = "Drive: " + ((selectedEntry.full.indexOf("/sd") === 0) ? "SD Card" : "Internal Flash");
    var mStr = "MD5: " + (infoMD5 || "N/A");

    if (nStr.length > maxC) nStr = nStr.substring(0, maxC - 2) + "..";
    if (pStr.length > maxC) pStr = pStr.substring(0, maxC - 2) + "..";
    if (mStr.length > maxC) mStr = mStr.substring(0, maxC - 2) + "..";

    var y = my + 30;
    gDrawText(nStr, mx + 8, y, C_TEXT, C_MODAL, 1); y += 16;
    gDrawText(pStr, mx + 8, y, C_MUTED, C_MODAL, 1); y += 16;
    gDrawText(sStr, mx + 8, y, C_FILE, C_MODAL, 1); y += 16;
    gDrawText(dStr, mx + 8, y, C_DIR, C_MODAL, 1); y += 16;
    if (!selectedEntry.isDir) gDrawText(mStr, mx + 8, y, C_MUTED, C_MODAL, 1);

    var bkW = 88;
    var bkX = (SCREEN_W - bkW) >> 1;
    var bkY = my + mh - 30;
    gFillRoundRect(bkX, bkY, bkW, 22, 4, C_ACCENT);
    gDrawText("OK", bkX + 38, bkY + 7, C_TEXT, C_ACCENT, 1);
}

function drawConfirmDeleteSlice() {
    if (!selectedEntry) return;
    var mw = Math.min(SCREEN_W - 20, 240);
    var mh = Math.min(SCREEN_H - 20, 118);
    var mx = (SCREEN_W - mw) >> 1;
    var my = (SCREEN_H - mh) >> 1;

    gFillRoundRect(mx, my, mw, mh, 6, C_MODAL);
    gDrawRoundRect(mx, my, mw, mh, 6, C_DEL);

    gDrawText("CONFIRM DELETE?", mx + 10, my + 10, C_DEL, C_MODAL, 2);
    var maxC = Math.floor((mw - 20) / 6);
    var nm = selectedEntry.name;
    if (nm.length > maxC) nm = nm.substring(0, maxC - 2) + "..";
    gDrawText(nm, mx + 10, my + 34, C_TEXT, C_MODAL, 1);
    if (selectedEntry.isDir) {
        gDrawText("(Deletes folder & contents)", mx + 10, my + 48, C_DIR, C_MODAL, 1);
    }

    var bw = Math.floor((mw - 24) / 2);
    var by = my + mh - 32;
    gFillRoundRect(mx + 8, by, bw, 24, 4, C_DEL);
    gDrawText("DELETE", mx + 8 + ((bw - 36) >> 1), by + 8, C_TEXT, C_DEL, 1);

    gFillRoundRect(mx + 16 + bw, by, bw, 24, 4, C_BTN);
    gDrawText("CANCEL", mx + 16 + bw + ((bw - 36) >> 1), by + 8, C_TEXT, C_BTN, 1);
}

function renderFrame() {
    computeLayout();

    if (useBuffer) {
        for (curSliceY = 0; curSliceY < SCREEN_H; curSliceY += SLICE_H) {
            curSliceH = Math.min(SLICE_H, SCREEN_H - curSliceY);
            G.bindSprite(true);
            G.fillScreen(C_BG);
            if (appState === STATE_VIEWER) drawViewerSlice();
            else {
                drawListScreenSlice();
                if (appState === STATE_MODAL) drawModalSlice();
                else if (appState === STATE_INFO) drawInfoSlice();
                else if (appState === STATE_CONFIRM_DEL) drawConfirmDeleteSlice();
            }
            G.bindSprite(false);
            G.pushSprite(0, curSliceY);
        }
    } else {
        curSliceY = 0;
        curSliceH = SCREEN_H;
        G.fillScreen(C_BG);
        if (appState === STATE_VIEWER) drawViewerSlice();
        else {
            drawListScreenSlice();
            if (appState === STATE_MODAL) drawModalSlice();
            else if (appState === STATE_INFO) drawInfoSlice();
            else if (appState === STATE_CONFIRM_DEL) drawConfirmDeleteSlice();
        }
    }
}

// ----------------------------------------------------------------------------
// 7. Touch, Trackball & Keyboard Input
// ----------------------------------------------------------------------------
function triggerRename() {
    if (!selectedEntry || typeof System.prompt !== "function") return;
    var newName = System.prompt("Rename to:", selectedEntry.name);
    if (newName && newName.trim().length > 0 && newName !== selectedEntry.name) {
        var dir = selectedEntry.full.substring(0, selectedEntry.full.lastIndexOf("/"));
        var newPath = joinPath(dir || currentPath, newName.trim());
        var ok = renamePath(selectedEntry.full, newPath);
        loadFiles();
        showToast(ok ? "Renamed" : "Rename failed", ok ? C_GREEN : C_DEL, 1500);
    }
}

function triggerNewDir() {
    if (typeof System.prompt !== "function") return;
    var dName = System.prompt("New Folder Name:", "");
    if (dName && dName.trim().length > 0) {
        var ok = !!FS.mkdir(joinPath(currentPath, dName.trim()));
        loadFiles();
        showToast(ok ? "Folder created" : "Failed", ok ? C_GREEN : C_DEL, 1500);
    }
}

function triggerNewFile() {
    if (typeof System.prompt !== "function") return;
    var fName = System.prompt("New File Name:", "note.txt");
    if (fName && fName.trim().length > 0) {
        var ok = !!FS.writeTextFile(joinPath(currentPath, fName.trim()), "");
        loadFiles();
        showToast(ok ? "File created" : "Failed", ok ? C_GREEN : C_DEL, 1500);
    }
}

function handleTouch(tx, ty) {
    if (appState === STATE_VIEWER) {
        if (ty <= L.topH + 4 && tx >= SCREEN_W - 54) {
            appState = STATE_LIST;
            needsRedraw = true;
            return;
        }
        var botY = SCREEN_H - L.botH;
        if (ty >= botY) {
            var bw = 42;
            var nextX = SCREEN_W - bw - 4;
            var prevX = nextX - bw - 4;
            var editX = prevX - bw - 4;
            if (!viewerIsBinary && selectedEntry && tx >= editX && tx <= editX + bw) {
                if (typeof System.prompt === "function") {
                    var curTxt = String(FS.readTextFile(selectedEntry.full) || "");
                    var edited = System.prompt("Append / Edit text:", curTxt.substring(0, 120));
                    if (typeof edited === "string") {
                        FS.writeTextFile(selectedEntry.full, edited);
                        openViewer(selectedEntry);
                    }
                }
                return;
            }
            if (tx >= prevX && tx <= prevX + bw && viewerScroll > 0) {
                viewerScroll = Math.max(0, viewerScroll - viewerMaxLines);
                needsRedraw = true;
                return;
            }
            if (tx >= nextX && tx <= nextX + bw && viewerScroll + viewerMaxLines < viewerLines.length) {
                viewerScroll += viewerMaxLines;
                needsRedraw = true;
                return;
            }
        }
        return;
    }

    if (appState === STATE_INFO) {
        appState = STATE_LIST;
        needsRedraw = true;
        return;
    }

    if (appState === STATE_CONFIRM_DEL) {
        var cw = Math.min(SCREEN_W - 20, 240);
        var ch = Math.min(SCREEN_H - 20, 118);
        var cx = (SCREEN_W - cw) >> 1;
        var cy = (SCREEN_H - ch) >> 1;
        var bw2 = Math.floor((cw - 24) / 2);
        var by2 = cy + ch - 32;
        if (ty >= by2 - 4 && ty <= by2 + 28) {
            if (tx >= cx + 8 && tx <= cx + 8 + bw2) {
                var ok = deleteRecursive(selectedEntry.full, 0);
                loadFiles();
                probeStorages(false);
                appState = STATE_LIST;
                showToast(ok ? "Deleted" : "Delete failed", ok ? C_GREEN : C_DEL, 1500);
                return;
            }
            if (tx >= cx + 16 + bw2 && tx <= cx + 16 + bw2 * 2) {
                appState = STATE_LIST;
                needsRedraw = true;
                return;
            }
        }
        return;
    }

    if (appState === STATE_MODAL) {
        var m = getModalRects();
        if (tx < m.mx || tx > m.mx + m.mw || ty < m.my || ty > m.my + m.mh) {
            appState = STATE_LIST;
            needsRedraw = true;
            return;
        }
        var rIdx = -1, cIdx = -1;
        for (var r = 0; r < 4; r++) {
            if (ty >= m.ry[r] && ty <= m.ry[r] + m.bh) { rIdx = r; break; }
        }
        if (tx >= m.bx0 && tx <= m.bx0 + m.bw) cIdx = 0;
        else if (tx >= m.bx1 && tx <= m.bx1 + m.bw) cIdx = 1;

        if (rIdx === 0 && cIdx === 0) {
            if (selectedEntry.isDir) { currentPath = selectedEntry.full; loadFiles(); appState = STATE_LIST; needsRedraw = true; }
            else openViewer(selectedEntry);
        } else if (rIdx === 0 && cIdx === 1) {
            openWithSystemOrViewer(selectedEntry);
        } else if (rIdx === 1 && cIdx === 0) {
            clipboard = { active: true, mode: "COPY", path: selectedEntry.full, name: selectedEntry.name, isDir: selectedEntry.isDir };
            appState = STATE_LIST;
            showToast("Copied: " + selectedEntry.name, C_ACCENT, 1400);
        } else if (rIdx === 1 && cIdx === 1) {
            clipboard = { active: true, mode: "CUT", path: selectedEntry.full, name: selectedEntry.name, isDir: selectedEntry.isDir };
            appState = STATE_LIST;
            showToast("Cut: " + selectedEntry.name, C_ORANGE, 1400);
        } else if (rIdx === 2 && cIdx === 0) {
            triggerRename();
            appState = STATE_LIST;
            needsRedraw = true;
        } else if (rIdx === 2 && cIdx === 1) {
            infoMD5 = "";
            if (!selectedEntry.isDir && typeof FS.getFileMD5 === "function") {
                try { infoMD5 = FS.getFileMD5(selectedEntry.full) || ""; } catch (e) {}
            }
            appState = STATE_INFO;
            needsRedraw = true;
        } else if (rIdx === 3 && cIdx === 0) {
            appState = STATE_CONFIRM_DEL;
            needsRedraw = true;
        } else if (rIdx === 3 && cIdx === 1) {
            appState = STATE_LIST;
            needsRedraw = true;
        }
        return;
    }

    // STATE_LIST
    if (ty <= L.topH) {
        var exW = L.compact ? 22 : 26;
        var rfW = L.compact ? 22 : 26;
        var ndW = L.compact ? 24 : 28;
        var exX = SCREEN_W - exW - 4;
        var rfX = exX - rfW - 4;
        var ndX = rfX - ndW - 4;

        if (tx <= 34) { goUp(); return; }
        if (tx >= exX - 2) { shouldExit = true; return; }
        if (tx >= rfX - 2 && tx < exX) { probeStorages(true); loadFiles(); showToast("Refreshed", C_ACCENT, 1000); return; }
        if (tx >= ndX - 2 && tx < rfX) { triggerNewDir(); return; }
        return;
    }

    var drvY = L.topH;
    if (ty >= drvY && ty < drvY + L.drvH) {
        var pillW = Math.min(92, Math.floor((SCREEN_W - 48) / 2));
        if (tx <= 6 + pillW) { switchDrive("/local"); return; }
        if (tx >= 6 + pillW && tx <= 10 + pillW * 2) { switchDrive("/sd"); return; }
        if (tx >= SCREEN_W - 38) { triggerNewFile(); return; }
        return;
    }

    if (clipboard.active) {
        var clipY = L.topH + L.drvH;
        if (ty >= clipY && ty < clipY + L.clipH) {
            var clrX = SCREEN_W - 32;
            var pstX = clrX - 48;
            if (tx >= pstX && tx < clrX) { pasteClipboard(); return; }
            if (tx >= clrX) { clipboard.active = false; computeLayout(); needsRedraw = true; return; }
            return;
        }
    }

    var botY2 = SCREEN_H - L.botH;
    if (ty >= botY2) {
        var pBtnW = L.compact ? 26 : 34;
        var nextX2 = SCREEN_W - pBtnW - 4;
        var prevX2 = nextX2 - pBtnW - 4;
        if (tx >= prevX2 && tx < nextX2 && scrollIndex > 0) {
            scrollIndex = Math.max(0, scrollIndex - L.maxDisplay);
            cursorIndex = scrollIndex;
            needsRedraw = true;
            return;
        }
        if (tx >= nextX2 && scrollIndex + L.maxDisplay < entries.length) {
            scrollIndex += L.maxDisplay;
            cursorIndex = scrollIndex;
            needsRedraw = true;
            return;
        }
        return;
    }

    // List item tap
    if (ty >= L.listTop && ty < botY2 && entries.length > 0) {
        var rel = Math.floor((ty - L.listTop) / L.rowH);
        var idx = scrollIndex + rel;
        if (idx >= 0 && idx < entries.length) {
            cursorIndex = idx;
            var e = entries[idx];
            var optW = L.compact ? 26 : 32;
            if (e.isDir && tx < SCREEN_W - optW - 14) {
                currentPath = e.full;
                loadFiles();
                needsRedraw = true;
            } else {
                selectedEntry = e;
                appState = STATE_MODAL;
                needsRedraw = true;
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
var lastTouch = false;

function handlePhysicalInputs() {
    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d && (d.dx !== 0 || d.dy !== 0)) {
            if (appState === STATE_LIST && entries.length > 0) {
                if (d.dy !== 0) {
                    cursorIndex = Math.max(0, Math.min(entries.length - 1, cursorIndex + (d.dy > 0 ? 1 : -1)));
                    if (cursorIndex < scrollIndex) scrollIndex = cursorIndex;
                    if (cursorIndex >= scrollIndex + L.maxDisplay) scrollIndex = cursorIndex - L.maxDisplay + 1;
                    needsRedraw = true;
                } else if (d.dx < 0) {
                    goUp();
                }
            } else if (appState === STATE_VIEWER && d.dy !== 0) {
                viewerScroll = Math.max(0, Math.min(Math.max(0, viewerLines.length - viewerMaxLines), viewerScroll + (d.dy > 0 ? 2 : -2)));
                needsRedraw = true;
            }
        }
        var tbClick = (typeof Trackball.isClicked === "function") ? !!Trackball.isClicked() : false;
        if (tbClick && !_tbClickDown) {
            if (appState === STATE_LIST && entries.length > 0) {
                selectedEntry = entries[cursorIndex];
                if (selectedEntry.isDir) { currentPath = selectedEntry.full; loadFiles(); needsRedraw = true; }
                else { appState = STATE_MODAL; needsRedraw = true; }
            } else if (appState === STATE_VIEWER || appState === STATE_INFO) {
                appState = STATE_LIST; needsRedraw = true;
            }
        }
        _tbClickDown = tbClick;
    }

    var key = readKeyString();
    if (!key) return;
    var low = key.toLowerCase();

    if (low === "q" || low === "escape" || low === "esc" || key === "\x1b") {
        if (appState !== STATE_LIST) { appState = STATE_LIST; needsRedraw = true; }
        else shouldExit = true;
        return;
    }

    if (appState === STATE_VIEWER) {
        if (low === "up" || low === "arrowup" || low === "w" || low === "2") {
            viewerScroll = Math.max(0, viewerScroll - 2);
            needsRedraw = true;
        } else if (low === "down" || low === "arrowdown" || low === "s" || low === "8") {
            viewerScroll = Math.min(Math.max(0, viewerLines.length - viewerMaxLines), viewerScroll + 2);
            needsRedraw = true;
        } else if (low === "backspace" || low === "enter" || key === "\b" || key === "\n" || key === "\r") {
            appState = STATE_LIST; needsRedraw = true;
        }
        return;
    }

    if (appState !== STATE_LIST) return;

    if (low === "up" || low === "arrowup" || low === "w" || low === "2") {
        if (cursorIndex > 0) {
            cursorIndex--;
            if (cursorIndex < scrollIndex) scrollIndex = cursorIndex;
            needsRedraw = true;
        }
    } else if (low === "down" || low === "arrowdown" || low === "s" || low === "8") {
        if (cursorIndex < entries.length - 1) {
            cursorIndex++;
            if (cursorIndex >= scrollIndex + L.maxDisplay) scrollIndex = cursorIndex - L.maxDisplay + 1;
            needsRedraw = true;
        }
    } else if (low === "backspace" || low === "left" || low === "arrowleft" || low === "a" || low === "4" || key === "\b") {
        goUp();
    } else if (low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " " || low === "5") {
        if (entries.length > 0) {
            selectedEntry = entries[cursorIndex];
            if (selectedEntry.isDir) { currentPath = selectedEntry.full; loadFiles(); needsRedraw = true; }
            else { appState = STATE_MODAL; needsRedraw = true; }
        }
    } else if (low === "m" && entries.length > 0) {
        selectedEntry = entries[cursorIndex];
        appState = STATE_MODAL;
        needsRedraw = true;
    } else if (low === "c" && entries.length > 0) {
        selectedEntry = entries[cursorIndex];
        clipboard = { active: true, mode: "COPY", path: selectedEntry.full, name: selectedEntry.name, isDir: selectedEntry.isDir };
        showToast("Copied: " + selectedEntry.name, C_ACCENT, 1400);
    } else if (low === "x" && entries.length > 0) {
        selectedEntry = entries[cursorIndex];
        clipboard = { active: true, mode: "CUT", path: selectedEntry.full, name: selectedEntry.name, isDir: selectedEntry.isDir };
        showToast("Cut: " + selectedEntry.name, C_ORANGE, 1400);
    } else if (low === "v" && clipboard.active) {
        pasteClipboard();
    } else if (low === "n") {
        triggerNewDir();
    } else if (low === "r" && entries.length > 0) {
        selectedEntry = entries[cursorIndex];
        triggerRename();
    } else if (low === "d" && entries.length > 0) {
        selectedEntry = entries[cursorIndex];
        appState = STATE_CONFIRM_DEL;
        needsRedraw = true;
    } else if (low === "tab") {
        switchDrive((currentPath.indexOf("/sd") === 0) ? "/local" : "/sd");
    }
}

// ----------------------------------------------------------------------------
// 8. Main Application Loop
// ----------------------------------------------------------------------------
function main() {
    initBuffer();
    probeStorages(true);
    if (!storages.localOk && storages.sdOk) currentPath = "/sd";
    loadFiles();

    var frameStart, now, elapsed, waitMs;
    while (!shouldExit) {
        frameStart = nowMs();

        var t = (typeof System !== "undefined" && typeof System.getTouch === "function") ? System.getTouch() : null;
        var down = !!(t && (t.touched || t.pressed));
        if (down && !lastTouch) {
            handleTouch(t.x, t.y);
        }
        lastTouch = down;

        if (shouldExit) break;
        handlePhysicalInputs();
        if (shouldExit) break;

        if (toastMsg && frameStart >= toastUntil) {
            toastMsg = "";
            needsRedraw = true;
        }

        if (needsRedraw) {
            renderFrame();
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
