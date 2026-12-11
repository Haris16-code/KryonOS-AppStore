// ============================================================================
// System Info Pro for KryonOS
// Author: shifat100 | Package: com.shifat100.systeminfo
// Responsive for CYD (240x320) & LilyGO T-Deck Plus (320x240)
// ============================================================================

// --- Dynamic Hardware Resolution Query ---
var SW = (typeof System !== "undefined" && System.screenWidth) ? System.screenWidth() : 240;
var SH = (typeof System !== "undefined" && System.screenHeight) ? System.screenHeight() : 320;
var IS_LANDSCAPE = (SW > SH);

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
var HEADER_H   = 26;
var TAB_Y      = HEADER_H + 8;
var TAB_H      = 20;
var FOOTER_H   = 28;
var FOOTER_Y   = SH - FOOTER_H - 4; // Dynamically anchored to bottom
var CARD_Y     = TAB_Y + TAB_H + 4;
var CARD_H     = FOOTER_Y - CARD_Y - 4; // Dynamically fills available space

// --- State Variables ---
var currentTab = 0; // 0: SoC, 1: RAM, 2: DISK, 3: NET
var tabNames   = ["SoC", "RAM", "DISK", "NET"];
var isRunning  = true;
var wasTouched = false;

// --- Helper Functions ---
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
            System.notify(title, msg, "info", 1800);
        }
    } catch (e) {}
}

// --- UI Renderer ---
function renderUI() {
    System.fillScreen(C_BLACK);

    // 1. Header Bar
    System.fillRoundRect(4, 4, SW - 8, HEADER_H, 4, C_NAVY);
    System.drawRoundRect(4, 4, SW - 8, HEADER_H, 4, C_BORDER);
    
    if (System.setTextDatum) System.setTextDatum(4); // MC_DATUM
    System.setTextColor(C_CYAN, C_NAVY);
    System.drawString("SYSTEM INFO PRO", Math.floor((SW - 40) / 2), 16, 2);

    // Exit Button [X]
    System.fillRoundRect(SW - 34, 6, 28, 22, 3, C_RED);
    System.setTextColor(C_WHITE, C_RED);
    System.drawString("X", SW - 20, 17, 2);

    // 2. Tab Buttons (Dynamically distributed)
    var tabGap = 4;
    var totalTabW = SW - 8;
    var tabW = Math.floor((totalTabW - (tabGap * (tabNames.length - 1))) / tabNames.length);

    for (var i = 0; i < tabNames.length; i++) {
        var tx = 4 + (i * (tabW + tabGap));
        var isSel = (currentTab === i);
        System.fillRoundRect(tx, TAB_Y, tabW, TAB_H, 3, isSel ? C_BLUE : C_CARD);
        System.drawRoundRect(tx, TAB_Y, tabW, TAB_H, 3, isSel ? C_CYAN : C_BORDER);
        System.setTextColor(isSel ? C_WHITE : C_MUTED, isSel ? C_BLUE : C_CARD);
        System.drawString(tabNames[i], tx + Math.floor(tabW / 2), TAB_Y + Math.floor(TAB_H / 2), 2);
    }

    // 3. Main Content Card
    System.fillRoundRect(4, CARD_Y, SW - 8, CARD_H, 5, C_CARD);
    System.drawRoundRect(4, CARD_Y, SW - 8, CARD_H, 5, C_BORDER);
    if (System.setTextDatum) System.setTextDatum(0); // TL_DATUM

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
    var osVer    = (System.getOSVersion ? System.getOSVersion() : "2.0");
    var apiLvl   = (System.getAPILevel ? System.getAPILevel() : 2);
    var dateStr  = (System.getDate ? System.getDate() : "--/--/----");
    var timeStr  = (System.getTime ? System.getTime() : "--:--");
    var upSec    = Math.floor((System.millis ? System.millis() : 0) / 1000);
    var tempStr  = (System.hasTemperatureSensor && System.hasTemperatureSensor() && System.getTemperature) ? System.getTemperature().toFixed(1) + " C" : "N/A";

    // Battery / Device Query
    var devName = "Generic ESP32";
    var batPct = -1;
    var isCharging = false;
    try {
        if (typeof Device !== "undefined") {
            if (Device.getName) devName = Device.getName();
            if (Device.getBatteryPercent) batPct = Device.getBatteryPercent();
            if (Device.isCharging) isCharging = Device.isCharging();
        }
    } catch (e) {}

    var textY = CARD_Y + 6;
    var lineGap = IS_LANDSCAPE ? 16 : 19;

    // --- TAB 0: SoC & CPU ---
    if (currentTab === 0) {
        System.setTextColor(C_CYAN, C_CARD);
        System.drawString("Processor & Hardware", 12, textY, 2);

        System.setTextColor(C_WHITE, C_CARD);
        System.drawString("Device: " + devName, 12, textY + (lineGap * 1), 2);
        System.drawString("Model:  " + chip + " (" + cores + " Cores @" + freq + "MHz)", 12, textY + (lineGap * 2), 2);
        System.drawString("Temp:   " + tempStr + " | Flash: " + formatBytes(flashSz), 12, textY + (lineGap * 3), 2);

        if (batPct >= 0) {
            System.drawString("Power:  " + batPct + "% " + (isCharging ? "(Charging)" : "(Battery)"), 12, textY + (lineGap * 4), 2);
        } else {
            System.drawString("Power:  VCC / USB-C Powered", 12, textY + (lineGap * 4), 2);
        }

        System.setTextColor(C_YELLOW, C_CARD);
        System.drawString("Uptime: " + upSec + "s (" + (upSec / 60).toFixed(1) + " min)", 12, textY + (lineGap * 5), 2);

        System.setTextColor(C_MUTED, C_CARD);
        System.drawString("Display: " + SW + "x" + SH + " (" + (IS_LANDSCAPE ? "Landscape" : "Portrait") + ")", 12, textY + (lineGap * 6), 2);
    }

    // --- TAB 1: RAM & Heap ---
    else if (currentTab === 1) {
        var ramUsed = Math.max(0, ramTotal - ramFree);
        var ramPct = Math.min(100, Math.floor((ramUsed / ramTotal) * 100)) || 0;

        System.setTextColor(C_CYAN, C_CARD);
        System.drawString("Memory (SRAM & Heap)", 12, textY, 2);

        System.setTextColor(C_WHITE, C_CARD);
        System.drawString("Free RAM:  " + formatBytes(ramFree), 12, textY + (lineGap * 1.1), 2);
        System.drawString("Used RAM:  " + formatBytes(ramUsed), 12, textY + (lineGap * 2.1), 2);
        System.drawString("Total RAM: " + formatBytes(ramTotal), 12, textY + (lineGap * 3.1), 2);

        // Responsive Progress Bar
        System.drawString("Usage: " + ramPct + "%", 12, textY + (lineGap * 4.2), 2);
        var barW = SW - 32;
        var barY = textY + (lineGap * 5.2);
        System.fillRect(12, barY, barW, 9, C_BLACK);
        System.drawRect(12, barY, barW, 9, C_BORDER);
        var fillW = Math.floor((barW * ramPct) / 100);
        if (fillW > 0) System.fillRect(13, barY + 1, fillW, 7, ramPct > 80 ? C_RED : C_GREEN);

        System.setTextColor(C_YELLOW, C_CARD);
        System.drawString("Max Block: " + formatBytes(maxAlloc), 12, barY + 14, 2);
        System.setTextColor(C_MUTED, C_CARD);
        System.drawString("Min Free:  " + formatBytes(minFree), 12, barY + 14 + lineGap, 2);
    }

    // --- TAB 2: Storage ---
    else if (currentTab === 2) {
        System.setTextColor(C_CYAN, C_CARD);
        System.drawString("Storage Partitions", 12, textY, 2);

        // Flash (LittleFS)
        var lfsTot = 1, lfsUsed = 0;
        try {
            if (typeof FS !== "undefined") {
                if (FS.getTotalSpace) lfsTot = FS.getTotalSpace("/local") || 1;
                if (FS.getUsedSpace) lfsUsed = FS.getUsedSpace("/local") || 0;
            }
        } catch (e) {}
        var lfsPct = Math.min(100, Math.floor((lfsUsed / lfsTot) * 100)) || 0;

        System.setTextColor(C_WHITE, C_CARD);
        System.drawString("Internal Flash (LittleFS):", 12, textY + (lineGap * 1), 2);
        System.drawString(formatBytes(lfsUsed) + " / " + formatBytes(lfsTot) + " (" + lfsPct + "%)", 12, textY + (lineGap * 2), 2);

        var pBarW = SW - 32;
        var lfsBarY = textY + (lineGap * 3) - 2;
        System.fillRect(12, lfsBarY, pBarW, 7, C_BLACK);
        var lW = Math.floor((pBarW * lfsPct) / 100);
        if (lW > 0) System.fillRect(12, lfsBarY, lW, 7, C_CYAN);

        // SD Card
        var sdTot = 0, sdUsed = 0;
        try {
            if (typeof FS !== "undefined") {
                if (FS.getTotalSpace) sdTot = FS.getTotalSpace("/sd") || 0;
                if (FS.getUsedSpace) sdUsed = FS.getUsedSpace("/sd") || 0;
            }
        } catch (e) {}

        var sdTextY = lfsBarY + 12;
        System.setTextColor(C_WHITE, C_CARD);
        System.drawString("SD Card Storage:", 12, sdTextY, 2);
        if (sdTot > 0) {
            var sdPct = Math.min(100, Math.floor((sdUsed / sdTot) * 100)) || 0;
            System.drawString(formatBytes(sdUsed) + " / " + formatBytes(sdTot) + " (" + sdPct + "%)", 12, sdTextY + lineGap, 2);
            var sdBarY = sdTextY + (lineGap * 2) - 2;
            System.fillRect(12, sdBarY, pBarW, 7, C_BLACK);
            var sW = Math.floor((pBarW * sdPct) / 100);
            if (sW > 0) System.fillRect(12, sdBarY, sW, 7, C_YELLOW);
        } else {
            System.setTextColor(C_RED, C_CARD);
            System.drawString("Not Mounted / No SD", 12, sdTextY + lineGap, 2);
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

        System.setTextColor(C_CYAN, C_CARD);
        System.drawString("System & Connectivity", 12, textY, 2);

        System.setTextColor(C_WHITE, C_CARD);
        System.drawString("OS:       KryonOS " + osVer + " (API " + apiLvl + ")", 12, textY + (lineGap * 1), 2);
        System.drawString("WiFi:     " + (isOnline ? "CONNECTED" : "DISCONNECTED"), 12, textY + (lineGap * 2), 2);
        System.drawString("SSID:     " + ssid, 12, textY + (lineGap * 3), 2);
        System.drawString("IP:       " + ip, 12, textY + (lineGap * 4), 2);
        System.drawString("Signal:   " + rssi + " dBm", 12, textY + (lineGap * 5), 2);

        System.setTextColor(C_YELLOW, C_CARD);
        System.drawString("Clock: " + dateStr + " " + timeStr, 12, textY + (lineGap * 6), 2);
    }

    // 4. Footer Navigation Buttons
    var fBtnW = Math.floor((SW - 24) / 3);
    if (System.setTextDatum) System.setTextDatum(4); // MC_DATUM

    // PREV
    System.fillRoundRect(6, FOOTER_Y, fBtnW, FOOTER_H, 4, C_CARD);
    System.drawRoundRect(6, FOOTER_Y, fBtnW, FOOTER_H, 4, C_BORDER);
    System.setTextColor(C_WHITE, C_CARD);
    System.drawString("< PREV", 6 + Math.floor(fBtnW / 2), FOOTER_Y + Math.floor(FOOTER_H / 2), 2);

    // REFRESH
    var midX = 12 + fBtnW;
    System.fillRoundRect(midX, FOOTER_Y, fBtnW, FOOTER_H, 4, C_NAVY);
    System.drawRoundRect(midX, FOOTER_Y, fBtnW, FOOTER_H, 4, C_CYAN);
    System.setTextColor(C_CYAN, C_NAVY);
    System.drawString("REFRESH", midX + Math.floor(fBtnW / 2), FOOTER_Y + Math.floor(FOOTER_H / 2), 2);

    // NEXT
    var rightX = 18 + (fBtnW * 2);
    System.fillRoundRect(rightX, FOOTER_Y, fBtnW, FOOTER_H, 4, C_CARD);
    System.drawRoundRect(rightX, FOOTER_Y, fBtnW, FOOTER_H, 4, C_BORDER);
    System.setTextColor(C_WHITE, C_CARD);
    System.drawString("NEXT >", rightX + Math.floor(fBtnW / 2), FOOTER_Y + Math.floor(FOOTER_H / 2), 2);
}

// --- Unified Touch Router ---
function handleTouchInput(tx, ty) {
    // 1. Exit Button [X]
    if (tx >= SW - 40 && ty <= HEADER_H + 8) {
        isRunning = false;
        return;
    }

    // 2. Tab Selection
    if (ty >= TAB_Y && ty <= TAB_Y + TAB_H) {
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
    if (ty >= FOOTER_Y && ty <= FOOTER_Y + FOOTER_H) {
        var fBtnW = Math.floor((SW - 24) / 3);
        if (tx >= 6 && tx <= 6 + fBtnW) {
            // PREV
            currentTab = (currentTab > 0) ? (currentTab - 1) : (tabNames.length - 1);
            renderUI();
            return;
        } else if (tx >= 12 + fBtnW && tx <= 12 + (fBtnW * 2)) {
            // REFRESH
            safeNotify("Refreshed", "Diagnostics updated");
            renderUI();
            return;
        } else if (tx >= 18 + (fBtnW * 2) && tx <= SW - 6) {
            // NEXT
            currentTab = (currentTab < tabNames.length - 1) ? (currentTab + 1) : 0;
            renderUI();
            return;
        }
    }
}

// --- Hardware Inputs (LilyGO T-Deck Plus Keyboard & Trackball) ---
function handleHardwareInputs() {
    // Trackball Navigation
    if (typeof Trackball !== "undefined" && Trackball.getDelta) {
        var tb = Trackball.getDelta();
        if (tb.dx > 1 || tb.dy > 1) {
            currentTab = (currentTab < tabNames.length - 1) ? (currentTab + 1) : 0;
            renderUI();
        } else if (tb.dx < -1 || tb.dy < -1) {
            currentTab = (currentTab > 0) ? (currentTab - 1) : (tabNames.length - 1);
            renderUI();
        }
        if (Trackball.isClicked && Trackball.isClicked()) {
            safeNotify("Refreshed", "Diagnostics updated");
            renderUI();
        }
    }

    // Physical Keyboard Navigation
    if (typeof Keyboard !== "undefined" && Keyboard.isAvailable && Keyboard.isAvailable()) {
        var key = Keyboard.getKey();
        if (key) {
            var ch = String.fromCharCode(key);
            if (ch === "q" || ch === "Q" || key === 27) { // ESC or Q exits
                isRunning = false;
            } else if (ch === "r" || ch === "R" || ch === " ") { // R or Space refreshes
                safeNotify("Refreshed", "Diagnostics updated");
                renderUI();
            } else if (ch === "\t" || ch === "d" || ch === "D") { // Tab or D cycles next
                currentTab = (currentTab < tabNames.length - 1) ? (currentTab + 1) : 0;
                renderUI();
            } else if (ch === "a" || ch === "A") { // A cycles prev
                currentTab = (currentTab > 0) ? (currentTab - 1) : (tabNames.length - 1);
                renderUI();
            }
        }
    }
}

// --- Main Event Loop ---
renderUI();

while (isRunning) {
    var t = null;
    try {
        if (typeof System !== "undefined" && System.getTouch) {
            t = System.getTouch();
        }
    } catch (e) {}

    if (t && t.touched) {
        if (!wasTouched) {
            wasTouched = true;
            handleTouchInput(t.x, t.y);
        }
    } else {
        wasTouched = false;
    }

    handleHardwareInputs();

    try {
        System.delay(20);
    } catch (e) {
        break;
    }
}

System.fillScreen(C_BLACK);
