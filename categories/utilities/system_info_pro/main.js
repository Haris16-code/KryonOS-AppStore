// ============================================================================
// System Info Pro for KryonOS (v3.0.0 / API 3 Compatible)
// Author: shifat100 | Package: com.shifat100.systeminfo
// Responsive for CYD (240x320) & LilyGO T-Deck Plus (320x240)
// ============================================================================

// --- Dynamic Hardware Resolution Query ---
var SW = (typeof System !== "undefined" && System.screenWidth) ? System.screenWidth() : 240;
var SH = (typeof System !== "undefined" && System.screenHeight) ? System.screenHeight() : 320;
var IS_LANDSCAPE = (SW > SH);

// --- Device Capability Detection ---
var HAS_TRACKBALL = false;
var HAS_KEYBOARD  = false;
try {
    if (typeof Device !== "undefined") {
        if (Device.hasTrackball) HAS_TRACKBALL = !!Device.hasTrackball();
        if (Device.hasKeyboard)  HAS_KEYBOARD  = !!Device.hasKeyboard();
    }
} catch (e) {}

// --- 16-Bit RGB565 Palette ---
var C_BLACK    = 0x0000;
var C_WHITE    = 0xFFFF;
var C_GREEN    = 0x07E0;
var C_CYAN     = 0x07FF;
var C_BLUE     = 0x001F;
var C_YELLOW   = 0xFFE0;
var C_ORANGE   = 0xFD20;
var C_RED      = 0xF800;
var C_NAVY     = 0x10A2;
var C_CARD     = 0x18E4;
var C_BORDER   = 0x2945;
var C_MUTED    = 0x7BEF;

// --- Dynamic Layout Anchors ---
var HEADER_H   = 28;
var TAB_Y      = HEADER_H + 8;
var TAB_H      = 24;
var FOOTER_H   = 28;
var FOOTER_Y   = SH - FOOTER_H - 4;
var CARD_Y     = TAB_Y + TAB_H + 5;
var CARD_H     = FOOTER_Y - CARD_Y - 5;

// --- Exit Button Geometry ---
var EXIT_W     = 34;
var EXIT_H     = 22;
var EXIT_X     = SW - EXIT_W - 6;
var EXIT_Y     = 7;

// --- State Variables ---
var currentTab   = 0; // 0: SoC, 1: RAM, 2: DISK, 3: NET
var tabNames     = ["SoC", "RAM", "DISK", "NET"];
var isRunning    = true;
var wasTouched   = false;
var startTime    = (typeof System !== "undefined" && System.millis) ? System.millis() : 0;

// --- Trackball Virtual Cursor State (T-Deck Plus) ---
var cursorX      = Math.floor(SW / 2);
var cursorY      = Math.floor(SH / 2);
var cursorMoved  = false;
var tbHoldStart  = 0;

// Flush any buffered keystrokes/trackball deltas from Launcher
try {
    if (typeof Keyboard !== "undefined" && Keyboard.clear) Keyboard.clear();
    if (typeof Trackball !== "undefined" && Trackball.reset) Trackball.reset();
} catch (e) {}

// --- Text & Formatting Helpers ---
function estimateTextWidth(str, font) {
    if (typeof System !== "undefined" && System.textWidth) {
        try {
            var w = System.textWidth(str, font);
            if (w > 0) return w;
        } catch (e) {}
    }
    var charW = (font === 1) ? 6 : 8;
    return str.length * charW;
}

function drawCenteredText(str, cx, cy, font, fg, bg) {
    if (System.setTextDatum) System.setTextDatum(0); // TL_DATUM
    System.setTextColor(fg, bg);
    var tw = estimateTextWidth(str, font);
    var th = (font === 1) ? 8 : 16;
    var dx = Math.floor(cx - (tw / 2));
    var dy = Math.floor(cy - (th / 2));
    System.drawString(str, dx, dy, font);
}

function drawClippedText(str, x, y, maxW, font, fg, bg) {
    if (System.setTextDatum) System.setTextDatum(0);
    System.setTextColor(fg, bg);
    var out = String(str);
    while (out.length > 3 && estimateTextWidth(out, font) > maxW) {
        out = out.substring(0, out.length - 1);
    }
    if (out.length < String(str).length && out.length > 3) {
        out = out.substring(0, out.length - 2) + "..";
    }
    System.drawString(out, x, y, font);
}

function formatBytes(bytes) {
    if (!bytes || bytes <= 0 || isNaN(bytes)) return "0 B";
    var k = 1024;
    var sizes = ["B", "KB", "MB", "GB"];
    var i = Math.floor(Math.log(bytes) / Math.log(k));
    if (i < 0) i = 0;
    if (i >= sizes.length) i = sizes.length - 1;
    return (bytes / Math.pow(k, i)).toFixed(1) + " " + sizes[i];
}

function safeNotify(title, msg) {
    try {
        if (typeof System !== "undefined" && System.notify) {
            System.notify({
                title: title,
                message: msg,
                icon: "info",
                duration: 1500
            });
        }
    } catch (e) {}
}

// --- Footer Button Layout Calculator ---
function getFooterLayout() {
    var innerW = SW - 16; // 4px outer margin + 4px gap * 2
    var sideW  = Math.floor(innerW * 0.28);
    var midW   = innerW - (sideW * 2);
    return {
        prevX: 4,
        prevW: sideW,
        midX:  4 + sideW + 4,
        midW:  midW,
        nextX: 4 + sideW + 4 + midW + 4,
        nextW: sideW
    };
}

function isExitHit(tx, ty) {
    return (tx >= EXIT_X - 24 && tx <= SW && ty >= 0 && ty <= HEADER_H + 16);
}

// --- Trackball Pointer Renderer ---
function drawTrackballCursor() {
    if (!HAS_TRACKBALL || !cursorMoved) return;
    // Draw crisp high-contrast crosshair + ring cursor
    System.drawCircle(cursorX, cursorY, 5, C_BLACK);
    System.drawCircle(cursorX, cursorY, 4, C_YELLOW);
    System.drawFastHLine(cursorX - 7, cursorY, 15, C_WHITE);
    System.drawFastVLine(cursorX, cursorY - 7, 15, C_WHITE);
}

// --- UI Renderer ---
function renderUI() {
    System.fillScreen(C_BLACK);

    // 1. Header Bar
    System.fillRoundRect(4, 4, SW - 8, HEADER_H, 4, C_NAVY);
    System.drawRoundRect(4, 4, SW - 8, HEADER_H, 4, C_BORDER);

    var titleCenter = 4 + Math.floor((EXIT_X - 6) / 2);
    drawCenteredText("SYSTEM INFO PRO", titleCenter, 4 + Math.floor(HEADER_H / 2), 2, C_CYAN, C_NAVY);

    // Exit Button [X] (highlight border when Trackball cursor hovers over it)
    var exitHover = HAS_TRACKBALL && cursorMoved && isExitHit(cursorX, cursorY);
    System.fillRoundRect(EXIT_X, EXIT_Y, EXIT_W, EXIT_H, 4, C_RED);
    System.drawRoundRect(EXIT_X, EXIT_Y, EXIT_W, EXIT_H, 4, exitHover ? C_YELLOW : C_WHITE);
    drawCenteredText("X", EXIT_X + Math.floor(EXIT_W / 2), EXIT_Y + Math.floor(EXIT_H / 2), 2, C_WHITE, C_RED);

    // 2. Tab Buttons
    var tabGap = 4;
    var totalTabW = SW - 8;
    var tabW = Math.floor((totalTabW - (tabGap * (tabNames.length - 1))) / tabNames.length);

    for (var i = 0; i < tabNames.length; i++) {
        var tx = 4 + (i * (tabW + tabGap));
        var isSel = (currentTab === i);
        var bg = isSel ? C_BLUE : C_CARD;
        var fg = isSel ? C_WHITE : C_MUTED;
        System.fillRoundRect(tx, TAB_Y, tabW, TAB_H, 4, bg);
        System.drawRoundRect(tx, TAB_Y, tabW, TAB_H, 4, isSel ? C_CYAN : C_BORDER);
        drawCenteredText(tabNames[i], tx + Math.floor(tabW / 2), TAB_Y + Math.floor(TAB_H / 2), 2, fg, bg);
    }

    // 3. Main Content Card
    System.fillRoundRect(4, CARD_Y, SW - 8, CARD_H, 5, C_CARD);
    System.drawRoundRect(4, CARD_Y, SW - 8, CARD_H, 5, C_BORDER);

    var maxTextW = SW - 24;

    // Safe Telemetry Query
    var info = {};
    try { if (System.getInfo) info = System.getInfo(); } catch (e) {}

    var chip     = info.chipModel || "ESP32";
    var cores    = info.chipCores || 2;
    var freq     = info.cpuFreqMHz || 240;
    var ramFree  = info.freeRAM || 0;
    var ramTotal = info.totalRAM || 327680;
    var minFree  = info.minFreeRAM || 0;
    var maxAlloc = info.maxAllocRAM || 0;
    var flashSz  = info.flashSize || 4194304;
    var osVer    = (System.getOSVersion ? System.getOSVersion() : "3.0.0");
    var apiLvl   = (System.getAPILevel ? System.getAPILevel() : 3);
    var dateStr  = (System.getDate ? System.getDate() : "--/--/----");
    var timeStr  = (System.getTime ? System.getTime() : "--:--");
    var upSec    = Math.floor((System.millis ? System.millis() : 0) / 1000);
    var tempStr  = (System.hasTemperatureSensor && System.hasTemperatureSensor() && System.getTemperature)
                   ? System.getTemperature().toFixed(1) + "C" : "N/A";

    var devName = info.deviceName || "Generic ESP32";
    var batPct = -1;
    var isCharging = false;
    try {
        if (typeof Device !== "undefined") {
            if (Device.getName) devName = Device.getName();
            if (Device.getBatteryPercent) batPct = Device.getBatteryPercent();
            if (Device.isCharging) isCharging = Device.isCharging();
        }
    } catch (e) {}

    var textY = CARD_Y + 7;
    var lineGap = IS_LANDSCAPE ? 15 : 19;

    // --- TAB 0: SoC & CPU ---
    if (currentTab === 0) {
        drawClippedText("Processor & Hardware", 12, textY, maxTextW, 2, C_CYAN, C_CARD);
        drawClippedText("Device: " + devName, 12, textY + (lineGap * 1), maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText("SoC: " + chip + " (" + cores + "C @" + freq + "MHz)", 12, textY + (lineGap * 2), maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText("Temp: " + tempStr + " | Flash: " + formatBytes(flashSz), 12, textY + (lineGap * 3), maxTextW, 2, C_WHITE, C_CARD);

        var pwrStr = (batPct >= 0)
            ? ("Power: " + batPct + "% " + (isCharging ? "(Charging)" : "(Battery)"))
            : "Power: USB / VCC";
        drawClippedText(pwrStr, 12, textY + (lineGap * 4), maxTextW, 2, C_WHITE, C_CARD);

        drawClippedText("Uptime: " + upSec + "s (" + (upSec / 60).toFixed(1) + "m)", 12, textY + (lineGap * 5), maxTextW, 2, C_YELLOW, C_CARD);
        drawClippedText("Screen: " + SW + "x" + SH + (IS_LANDSCAPE ? " Landscape" : " Portrait"), 12, textY + (lineGap * 6), maxTextW, 2, C_MUTED, C_CARD);
    }

    // --- TAB 1: RAM & Heap ---
    else if (currentTab === 1) {
        var ramUsed = Math.max(0, ramTotal - ramFree);
        var ramPct = Math.min(100, Math.floor((ramUsed / ramTotal) * 100)) || 0;

        drawClippedText("Memory (SRAM & Heap)", 12, textY, maxTextW, 2, C_CYAN, C_CARD);
        drawClippedText("Free RAM:  " + formatBytes(ramFree), 12, textY + (lineGap * 1.1), maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText("Used RAM:  " + formatBytes(ramUsed), 12, textY + (lineGap * 2.1), maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText("Total RAM: " + formatBytes(ramTotal), 12, textY + (lineGap * 3.1), maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText("Usage: " + ramPct + "%", 12, textY + (lineGap * 4.2), maxTextW, 2, C_WHITE, C_CARD);

        var barW = SW - 24;
        var barY = textY + (lineGap * 5.2);
        System.fillRect(12, barY, barW, 9, C_BLACK);
        System.drawRect(12, barY, barW, 9, C_BORDER);
        var fillW = Math.floor(((barW - 2) * ramPct) / 100);
        if (fillW > 0) System.fillRect(13, barY + 1, fillW, 7, ramPct > 80 ? C_RED : C_GREEN);

        drawClippedText("Max Block: " + formatBytes(maxAlloc), 12, barY + 13, maxTextW, 2, C_YELLOW, C_CARD);
        drawClippedText("Min Free:  " + formatBytes(minFree), 12, barY + 13 + lineGap, maxTextW, 2, C_MUTED, C_CARD);
    }

    // --- TAB 2: Storage ---
    else if (currentTab === 2) {
        drawClippedText("Storage Partitions", 12, textY, maxTextW, 2, C_CYAN, C_CARD);

        var pBarW  = SW - 24;
        var barH   = 9;
        var textH  = 16; // Font 2 height
        var secGap = IS_LANDSCAPE ? 12 : 16;

        // Flash (LittleFS)
        var lfsTot = 1, lfsUsed = 0;
        try {
            if (typeof FS !== "undefined") {
                if (FS.getTotalSpace) lfsTot = FS.getTotalSpace("/local") || 1;
                if (FS.getUsedSpace) lfsUsed = FS.getUsedSpace("/local") || 0;
            }
        } catch (e) {}
        var lfsPct = Math.min(100, Math.floor((lfsUsed / lfsTot) * 100)) || 0;

        var lfsTitleY = textY + lineGap;
        var lfsInfoY  = lfsTitleY + lineGap;
        var lfsBarY   = lfsInfoY + textH + 3;

        drawClippedText("Internal Flash (LittleFS):", 12, lfsTitleY, maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText(formatBytes(lfsUsed) + " / " + formatBytes(lfsTot) + " (" + lfsPct + "%)", 12, lfsInfoY, maxTextW, 2, C_WHITE, C_CARD);

        System.fillRect(12, lfsBarY, pBarW, barH, C_BLACK);
        System.drawRect(12, lfsBarY, pBarW, barH, C_BORDER);
        var lW = Math.floor(((pBarW - 2) * lfsPct) / 100);
        if (lW > 0) System.fillRect(13, lfsBarY + 1, lW, barH - 2, C_CYAN);

        // SD Card
        var sdTot = 0, sdUsed = 0;
        try {
            if (typeof FS !== "undefined") {
                if (FS.getTotalSpace) sdTot = FS.getTotalSpace("/sd") || 0;
                if (FS.getUsedSpace) sdUsed = FS.getUsedSpace("/sd") || 0;
            }
        } catch (e) {}

        var sdTitleY = lfsBarY + barH + secGap;
        var sdInfoY  = sdTitleY + lineGap;
        var sdBarY   = sdInfoY + textH + 3;

        drawClippedText("SD Card Storage:", 12, sdTitleY, maxTextW, 2, C_WHITE, C_CARD);
        if (sdTot > 0) {
            var sdPct = Math.min(100, Math.floor((sdUsed / sdTot) * 100)) || 0;
            drawClippedText(formatBytes(sdUsed) + " / " + formatBytes(sdTot) + " (" + sdPct + "%)", 12, sdInfoY, maxTextW, 2, C_WHITE, C_CARD);

            System.fillRect(12, sdBarY, pBarW, barH, C_BLACK);
            System.drawRect(12, sdBarY, pBarW, barH, C_BORDER);
            var sW = Math.floor(((pBarW - 2) * sdPct) / 100);
            if (sW > 0) System.fillRect(13, sdBarY + 1, sW, barH - 2, C_YELLOW);
        } else {
            drawClippedText("Not Mounted / No SD", 12, sdInfoY, maxTextW, 2, C_RED, C_CARD);
        }
    }

    // --- TAB 3: Connectivity & OS ---
    else if (currentTab === 3) {
        var isOnline = false, ip = "0.0.0.0", ssid = "Offline", rssi = -100;
        try {
            if (typeof Network !== "undefined") {
                isOnline = Network.isConnected();
                ip = Network.getIP() || "0.0.0.0";
                ssid = Network.getSSID() || "N/A";
                rssi = Network.getRSSI() || -100;
            }
        } catch (e) {}

        drawClippedText("System & Connectivity", 12, textY, maxTextW, 2, C_CYAN, C_CARD);
        drawClippedText("OS:     KryonOS " + osVer + " (API " + apiLvl + ")", 12, textY + (lineGap * 1), maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText("WiFi:   " + (isOnline ? "CONNECTED" : "DISCONNECTED"), 12, textY + (lineGap * 2), maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText("SSID:   " + ssid, 12, textY + (lineGap * 3), maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText("IP:     " + ip, 12, textY + (lineGap * 4), maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText("Signal: " + rssi + " dBm", 12, textY + (lineGap * 5), maxTextW, 2, C_WHITE, C_CARD);
        drawClippedText("Clock:  " + dateStr + " " + timeStr, 12, textY + (lineGap * 6), maxTextW, 2, C_YELLOW, C_CARD);
    }

    // 4. Footer Navigation Buttons
    var f = getFooterLayout();
    var btnCy = FOOTER_Y + Math.floor(FOOTER_H / 2);

    // PREV
    System.fillRoundRect(f.prevX, FOOTER_Y, f.prevW, FOOTER_H, 4, C_CARD);
    System.drawRoundRect(f.prevX, FOOTER_Y, f.prevW, FOOTER_H, 4, C_BORDER);
    drawCenteredText("PREV", f.prevX + Math.floor(f.prevW / 2), btnCy, 2, C_WHITE, C_CARD);

    // REFRESH
    System.fillRoundRect(f.midX, FOOTER_Y, f.midW, FOOTER_H, 4, C_NAVY);
    System.drawRoundRect(f.midX, FOOTER_Y, f.midW, FOOTER_H, 4, C_CYAN);
    drawCenteredText("REFRESH", f.midX + Math.floor(f.midW / 2), btnCy, 2, C_CYAN, C_NAVY);

    // NEXT
    System.fillRoundRect(f.nextX, FOOTER_Y, f.nextW, FOOTER_H, 4, C_CARD);
    System.drawRoundRect(f.nextX, FOOTER_Y, f.nextW, FOOTER_H, 4, C_BORDER);
    drawCenteredText("NEXT", f.nextX + Math.floor(f.nextW / 2), btnCy, 2, C_WHITE, C_CARD);

    // 5. Draw Trackball Cursor on top (T-Deck Plus)
    drawTrackballCursor();
}

// --- Unified Pointer / Touch Router ---
function handlePointerClick(tx, ty) {
    // 1. Exit Button [X]
    if (isExitHit(tx, ty)) {
        isRunning = false;
        return;
    }

    // 2. Tab Selection
    if (ty >= TAB_Y - 2 && ty <= TAB_Y + TAB_H + 2) {
        var tabGap = 4;
        var totalTabW = SW - 8;
        var tabW = Math.floor((totalTabW - (tabGap * (tabNames.length - 1))) / tabNames.length);
        for (var i = 0; i < tabNames.length; i++) {
            var tabStartX = 4 + (i * (tabW + tabGap));
            if (tx >= tabStartX && tx <= tabStartX + tabW) {
                currentTab = i;
                renderUI();
                return;
            }
        }
    }

    // 3. Footer Navigation Buttons
    if (ty >= FOOTER_Y - 4 && ty <= SH) {
        var f = getFooterLayout();
        if (tx >= f.prevX && tx <= f.prevX + f.prevW) {
            currentTab = (currentTab > 0) ? (currentTab - 1) : (tabNames.length - 1);
            renderUI();
            return;
        } else if (tx >= f.midX && tx <= f.midX + f.midW) {
            safeNotify("Refreshed", "Diagnostics updated");
            renderUI();
            return;
        } else if (tx >= f.nextX && tx <= f.nextX + f.nextW) {
            currentTab = (currentTab < tabNames.length - 1) ? (currentTab + 1) : 0;
            renderUI();
            return;
        }
    }
}

// --- Hardware Inputs (LilyGO T-Deck Plus Trackball & Keyboard) ---
function handleHardwareInputs(now) {
    // 1. Trackball Virtual Cursor + Long-Press Exit
    if (typeof Trackball !== "undefined") {
        if (Trackball.getDelta) {
            var tb = Trackball.getDelta();
            if (tb && (tb.dx !== 0 || tb.dy !== 0)) {
                HAS_TRACKBALL = true;
                cursorMoved = true;
                cursorX = Math.max(0, Math.min(SW - 1, cursorX + (tb.dx * 8)));
                cursorY = Math.max(0, Math.min(SH - 1, cursorY + (tb.dy * 8)));
                renderUI();
            }
        }

        if (Trackball.isClicked && Trackball.isClicked()) {
            if (cursorMoved) {
                handlePointerClick(cursorX, cursorY);
            } else {
                safeNotify("Refreshed", "Diagnostics updated");
                renderUI();
            }
            if (!isRunning) return;
        }

        // Long-press Trackball center button (> 650ms) also exits cleanly
        if (Trackball.isPressed) {
            if (Trackball.isPressed()) {
                if (tbHoldStart === 0) {
                    tbHoldStart = now;
                } else if ((now - tbHoldStart) > 650) {
                    isRunning = false;
                    return;
                }
            } else {
                tbHoldStart = 0;
            }
        }
    }

    // 2. Physical QWERTY Keyboard (Do NOT gate behind non-existent Keyboard.isAvailable)
    if (typeof Keyboard !== "undefined") {
        if (Keyboard.getEvent) {
            var ev = Keyboard.getEvent();
            if (ev) {
                var name = ev.name || "";
                var ch   = ev.char || "";
                if (name === "ESC" || name === "BACKSPACE" || ev.code === 27 || ev.code === 8 ||
                    ch === "q" || ch === "Q" || ch === "\x1b" || ch === "\b") {
                    isRunning = false;
                    return;
                } else if (ch === "r" || ch === "R" || name === "SPACE" || ch === " ") {
                    safeNotify("Refreshed", "Diagnostics updated");
                    renderUI();
                    return;
                } else if (name === "RIGHT" || name === "TAB" || ch === "d" || ch === "D") {
                    currentTab = (currentTab < tabNames.length - 1) ? (currentTab + 1) : 0;
                    renderUI();
                    return;
                } else if (name === "LEFT" || ch === "a" || ch === "A") {
                    currentTab = (currentTab > 0) ? (currentTab - 1) : (tabNames.length - 1);
                    renderUI();
                    return;
                }
            }
        }

        if (Keyboard.getKey) {
            var key = Keyboard.getKey();
            if (key !== null && key !== undefined && key !== 0) {
                var k = (typeof key === "string") ? key : String.fromCharCode(key);
                if (k === "q" || k === "Q" || k === "\x1b" || k === "\b" || key === 27 || key === 8) {
                    isRunning = false;
                    return;
                } else if (k === "r" || k === "R" || k === " ") {
                    safeNotify("Refreshed", "Diagnostics updated");
                    renderUI();
                } else if (k === "\t" || k === "d" || k === "D") {
                    currentTab = (currentTab < tabNames.length - 1) ? (currentTab + 1) : 0;
                    renderUI();
                } else if (k === "a" || k === "A") {
                    currentTab = (currentTab > 0) ? (currentTab - 1) : (tabNames.length - 1);
                    renderUI();
                }
            }
        }
    }
}

// --- Main Event Loop ---
renderUI();

while (isRunning) {
    var now = (typeof System !== "undefined" && System.millis) ? System.millis() : (startTime + 200);
    var touch = null;
    try {
        if (typeof System !== "undefined" && System.getTouch) {
            touch = System.getTouch();
        }
    } catch (e) {}

    if (touch && touch.touched) {
        if ((now - startTime) > 150) {
            if (isExitHit(touch.x, touch.y)) {
                isRunning = false;
            } else if (!wasTouched && (touch.x > 0 || touch.y > 0)) {
                wasTouched = true;
                handlePointerClick(touch.x, touch.y);
            }
        }
    } else {
        wasTouched = false;
    }

    if (!isRunning) break;

    handleHardwareInputs(now);

    if (!isRunning) break;

    try {
        System.delay(16);
    } catch (e) {
        break;
    }
}

// Clean exit back to KryonOS Launcher
System.fillScreen(C_BLACK);
