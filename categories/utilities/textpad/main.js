// ============================================================================
// TextPad — Adaptive Text File Reader & Editor for KryonOS
// Compatible with CYD (240x320), LilyGO T-Deck Plus (320x240), & Emulator
// ============================================================================

var SW = System.screenWidth() || 240;
var SH = System.screenHeight() || 320;
var IS_LANDSCAPE = (SW > SH);

// Modes
var MODE_BROWSER = 0;
var MODE_VIEWER  = 1;
var MODE_EDITOR  = 2;

var currentMode = MODE_BROWSER;
var isRunning = true;

// Storage & Document State
var NOTES_DIR = "notes/";
var fileList = [];
var currentFilePath = "";
var currentFileName = "";
var fileLines = [];
var scrollOffset = 0;
var isDirty = false;

// Dynamic UI Layout Anchors
var TOPBAR_H   = 32;
var SUBBAR_Y   = 36;
var SUBBAR_H   = 26;
var FOOTER_H   = 28;
var FOOTER_Y   = SH - FOOTER_H - 4; // Dynamically anchored above screen bottom
var CONTENT_Y  = SUBBAR_Y + SUBBAR_H + 4;
var CONTENT_H  = FOOTER_Y - CONTENT_Y - 4;

// 16-Bit RGB565 Palette
var C_BG     = 0x0000;
var C_PANEL  = 0x18E3;
var C_BORDER = 0x39E7;
var C_ACCENT = 0x03D9;
var C_WHITE  = 0xFFFF;
var C_MUTED  = 0x8410;
var C_YELLOW = 0xFFE0;
var C_GREEN  = 0x07E0;
var C_RED    = 0xF800;
var C_CYAN   = 0x07FF;

// ------------------------------------------------------------------------
// File System & IPC Initialization
// ------------------------------------------------------------------------
function initApp() {
    if (!FS.exists(NOTES_DIR)) {
        FS.mkdir(NOTES_DIR);
    }

    var samplePath = NOTES_DIR + "welcome.txt";
    if (!FS.exists(samplePath)) {
        var welcomeContent = "Welcome to TextPad on KryonOS!\n" +
                             "-----------------------------\n" +
                             "Features:\n" +
                             "1. Read text files smoothly.\n" +
                             "2. Tap 'Edit' to modify lines.\n" +
                             "3. Tap '+ Line' to append text.\n" +
                             "4. Auto-scales for CYD & T-Deck.\n" +
                             "\n" +
                             "Enjoy writing on your device!";
        FS.writeTextFile(samplePath, welcomeContent);
    }

    scanFiles();

    // Check if launched via IPC or File Association
    if (typeof System !== "undefined" && System.ipc && System.ipc.getLaunchArgs) {
        var launchArgs = System.ipc.getLaunchArgs();
        if (launchArgs) {
            var target = (typeof launchArgs === "string") ? launchArgs : (launchArgs.file || launchArgs.path);
            if (target && FS.exists(target)) {
                openFullPath(target);
                return;
            }
        }
    }
}

function scanFiles() {
    fileList = [];
    var files = FS.listDir(NOTES_DIR);
    if (files && files.length) {
        for (var i = 0; i < files.length; i++) {
            var fullPath = String(files[i]);
            var lastSlash = fullPath.lastIndexOf("/");
            var fName = (lastSlash >= 0) ? fullPath.substring(lastSlash + 1) : fullPath;
            if (fName.length > 0 && fName.indexOf(".") !== -1) {
                fileList.push(fName);
            }
        }
    }
}

function openFullPath(fullPath) {
    var lastSlash = fullPath.lastIndexOf("/");
    currentFileName = (lastSlash >= 0) ? fullPath.substring(lastSlash + 1) : fullPath;
    currentFilePath = fullPath;
    loadFileContent();
}

function openFile(fileName) {
    currentFileName = fileName;
    currentFilePath = NOTES_DIR + fileName;
    loadFileContent();
}

function loadFileContent() {
    var content = FS.readTextFile(currentFilePath) || "";
    var rawLines = content.replace(/\r/g, "").split("\n");
    fileLines = [];
    for (var i = 0; i < rawLines.length; i++) {
        fileLines.push(rawLines[i]);
    }
    if (fileLines.length === 0) fileLines.push("");

    scrollOffset = 0;
    isDirty = false;
    currentMode = MODE_VIEWER;
    render();
}

function saveCurrentFile() {
    if (!currentFilePath) {
        var newName = System.prompt("Filename (e.g. memo.txt):", "memo.txt");
        if (!newName || newName.trim().length === 0) return;
        newName = newName.trim();
        if (newName.indexOf(".") === -1) newName += ".txt";
        currentFileName = newName;
        currentFilePath = NOTES_DIR + newName;
    }

    var fullText = fileLines.join("\n");
    var ok = FS.writeTextFile(currentFilePath, fullText);
    if (ok) {
        isDirty = false;
        scanFiles();
        if (System.notify) System.notify("Saved", currentFileName, "success", 1800);
    } else {
        if (System.notify) System.notify("Error", "Could not save file!", "error", 2200);
    }
}

function createNewFile() {
    var newName = System.prompt("New Filename:", "note.txt");
    if (!newName || newName.trim().length === 0) return;
    newName = newName.trim();
    if (newName.indexOf(".") === -1) newName += ".txt";

    currentFileName = newName;
    currentFilePath = NOTES_DIR + newName;
    fileLines = [""];
    scrollOffset = 0;
    isDirty = true;
    currentMode = MODE_EDITOR;
    render();
}

function deleteCurrentFile(fileName) {
    var target = NOTES_DIR + fileName;
    if (FS.exists(target)) {
        FS.deleteFile(target);
        scanFiles();
        if (System.notify) System.notify("Deleted", fileName, "warning", 1800);
    }
}

// ------------------------------------------------------------------------
// Dynamic Layout Drawing
// ------------------------------------------------------------------------
function drawTopBar() {
    System.fillRect(0, 0, SW, TOPBAR_H, C_PANEL);
    System.drawLine(0, TOPBAR_H, SW, TOPBAR_H, C_BORDER);

    System.setTextColor(C_WHITE, C_PANEL);
    System.drawString("TextPad", 10, 8, 2);

    System.setTextColor(C_CYAN, C_PANEL);
    var modeTag = "[Files]";
    if (currentMode === MODE_VIEWER) modeTag = "[Read]";
    if (currentMode === MODE_EDITOR) modeTag = isDirty ? "[Edit*]" : "[Edit]";
    System.drawString(modeTag, 85, 8, 2);

    // Exit Button [X]
    System.fillRect(SW - 34, 3, 30, 26, C_RED);
    System.setTextColor(C_WHITE, C_RED);
    System.drawString("X", SW - 24, 8, 2);
}

function drawFooterScroll(canUp, canDown) {
    var btnW = Math.min(100, Math.floor((SW - 36) / 2));

    // UP Button
    System.fillRoundRect(10, FOOTER_Y, btnW, FOOTER_H, 4, canUp ? C_ACCENT : C_PANEL);
    System.setTextColor(C_WHITE, canUp ? C_ACCENT : C_PANEL);
    System.drawString("< UP", 10 + Math.floor(btnW / 2) - 18, FOOTER_Y + 6, 2);

    // DN Button
    System.fillRoundRect(SW - btnW - 10, FOOTER_Y, btnW, FOOTER_H, 4, canDown ? C_ACCENT : C_PANEL);
    System.setTextColor(C_WHITE, canDown ? C_ACCENT : C_PANEL);
    System.drawString("DN >", SW - btnW - 10 + Math.floor(btnW / 2) - 18, FOOTER_Y + 6, 2);
}

// 1. FILE BROWSER SCREEN
function drawBrowserScreen() {
    System.fillRect(0, TOPBAR_H + 1, SW, SH - TOPBAR_H - 1, C_BG);

    // Action Header
    System.fillRoundRect(10, SUBBAR_Y, 95, SUBBAR_H, 4, C_ACCENT);
    System.setTextColor(C_WHITE, C_ACCENT);
    System.drawString("+ New", 28, SUBBAR_Y + 5, 2);

    System.fillRoundRect(112, SUBBAR_Y, 85, SUBBAR_H, 4, C_PANEL);
    System.drawRoundRect(112, SUBBAR_Y, 85, SUBBAR_H, 4, C_BORDER);
    System.setTextColor(C_WHITE, C_PANEL);
    System.drawString("Refresh", 124, SUBBAR_Y + 5, 2);

    var itemH = 34;
    var maxVis = Math.max(2, Math.floor(CONTENT_H / itemH));

    if (fileList.length === 0) {
        System.setTextColor(C_MUTED, C_BG);
        System.drawString("No files in notes/", 20, CONTENT_Y + 20, 2);
        System.drawString("Tap '+ New' to create one.", 20, CONTENT_Y + 45, 1);
        return;
    }

    for (var i = 0; i < maxVis; i++) {
        var idx = scrollOffset + i;
        if (idx >= fileList.length) break;

        var fName = fileList[idx];
        var curY = CONTENT_Y + (i * itemH);

        System.fillRoundRect(10, curY, SW - 20, itemH - 4, 4, C_PANEL);
        System.drawRoundRect(10, curY, SW - 20, itemH - 4, 4, C_BORDER);

        System.setTextColor(C_YELLOW, C_PANEL);
        System.drawString("#", 16, curY + 8, 2);

        System.setTextColor(C_WHITE, C_PANEL);
        var maxChars = IS_LANDSCAPE ? 26 : 14;
        var dispName = (fName.length > maxChars) ? fName.substring(0, maxChars - 2) + ".." : fName;
        System.drawString(dispName, 32, curY + 8, 2);

        // Delete Button
        System.fillRoundRect(SW - 50, curY + 4, 34, itemH - 12, 3, C_RED);
        System.setTextColor(C_WHITE, C_RED);
        System.drawString("Del", SW - 43, curY + 7, 1);
    }

    drawFooterScroll(scrollOffset > 0, scrollOffset + maxVis < fileList.length);
}

// 2. TEXT VIEWER SCREEN
function drawViewerScreen() {
    System.fillRect(0, TOPBAR_H + 1, SW, SH - TOPBAR_H - 1, C_BG);

    // Subheader Actions
    System.fillRoundRect(10, SUBBAR_Y, 65, SUBBAR_H, 4, C_PANEL);
    System.drawRoundRect(10, SUBBAR_Y, 65, SUBBAR_H, 4, C_BORDER);
    System.setTextColor(C_WHITE, C_PANEL);
    System.drawString("< Files", 16, SUBBAR_Y + 5, 2);

    System.fillRoundRect(80, SUBBAR_Y, 65, SUBBAR_H, 4, C_ACCENT);
    System.setTextColor(C_WHITE, C_ACCENT);
    System.drawString("Edit", 98, SUBBAR_Y + 5, 2);

    System.setTextColor(C_MUTED, C_BG);
    var titleChars = IS_LANDSCAPE ? 20 : 10;
    var titleDisplay = (currentFileName.length > titleChars) ? currentFileName.substring(0, titleChars - 2) + ".." : currentFileName;
    System.drawString(titleDisplay, 155, SUBBAR_Y + 7, 1);

    // Text Display Box
    System.fillRoundRect(6, CONTENT_Y, SW - 12, CONTENT_H, 4, C_PANEL);
    System.drawRoundRect(6, CONTENT_Y, SW - 12, CONTENT_H, 4, C_BORDER);

    var lineH = 16;
    var maxVisLines = Math.floor((CONTENT_H - 8) / lineH);
    var maxLineChars = IS_LANDSCAPE ? 46 : 30;

    for (var i = 0; i < maxVisLines; i++) {
        var lineIdx = scrollOffset + i;
        if (lineIdx >= fileLines.length) break;

        var curY = CONTENT_Y + 6 + (i * lineH);

        // Line number
        System.setTextColor(C_YELLOW, C_PANEL);
        var numStr = String(lineIdx + 1);
        if (numStr.length === 1) numStr = " " + numStr;
        System.drawString(numStr, 10, curY, 1);

        // Line content
        System.setTextColor(C_WHITE, C_PANEL);
        var text = fileLines[lineIdx];
        if (text.length > maxLineChars) text = text.substring(0, maxLineChars - 2) + "..";
        System.drawString(text, 34, curY, 1);
    }

    drawFooterScroll(scrollOffset > 0, scrollOffset + maxVisLines < fileLines.length);
}

// 3. TEXT EDITOR SCREEN
function drawEditorScreen() {
    System.fillRect(0, TOPBAR_H + 1, SW, SH - TOPBAR_H - 1, C_BG);

    // Subheader Buttons
    System.fillRoundRect(10, SUBBAR_Y, 65, SUBBAR_H, 4, C_PANEL);
    System.drawRoundRect(10, SUBBAR_Y, 65, SUBBAR_H, 4, C_BORDER);
    System.setTextColor(C_WHITE, C_PANEL);
    System.drawString("< View", 16, SUBBAR_Y + 5, 2);

    System.fillRoundRect(80, SUBBAR_Y, 65, SUBBAR_H, 4, C_ACCENT);
    System.setTextColor(C_WHITE, C_ACCENT);
    System.drawString("+ Line", 90, SUBBAR_Y + 5, 2);

    System.fillRoundRect(150, SUBBAR_Y, 65, SUBBAR_H, 4, C_GREEN);
    System.setTextColor(C_BG, C_GREEN);
    System.drawString("Save", 166, SUBBAR_Y + 5, 2);

    var boxH = 34;
    var maxVis = Math.max(2, Math.floor(CONTENT_H / boxH));
    var maxChars = IS_LANDSCAPE ? 36 : 20;

    for (var i = 0; i < maxVis; i++) {
        var idx = scrollOffset + i;
        var curY = CONTENT_Y + (i * boxH);

        if (idx < fileLines.length) {
            System.fillRoundRect(8, curY, SW - 16, boxH - 4, 3, C_PANEL);
            System.drawRoundRect(8, curY, SW - 16, boxH - 4, 3, C_BORDER);

            System.setTextColor(C_YELLOW, C_PANEL);
            System.drawString(String(idx + 1) + ":", 14, curY + 8, 2);

            System.setTextColor(C_WHITE, C_PANEL);
            var lText = fileLines[idx] || "(empty line)";
            if (lText.length > maxChars) lText = lText.substring(0, maxChars - 2) + "..";
            System.drawString(lText, 42, curY + 8, 2);
        }
    }

    drawFooterScroll(scrollOffset > 0, scrollOffset + maxVis < fileLines.length);
}

function render() {
    drawTopBar();
    if (currentMode === MODE_BROWSER) drawBrowserScreen();
    else if (currentMode === MODE_VIEWER) drawViewerScreen();
    else if (currentMode === MODE_EDITOR) drawEditorScreen();
}

// ------------------------------------------------------------------------
// Unified Touch & Input Router
// ------------------------------------------------------------------------
function handleTouch(x, y) {
    // Top-bar Exit [X]
    if (x >= SW - 40 && y <= TOPBAR_H) {
        isRunning = false;
        return;
    }

    var btnW = Math.min(100, Math.floor((SW - 36) / 2));
    var isFooterUp   = (x >= 10 && x <= 10 + btnW && y >= FOOTER_Y && y <= FOOTER_Y + FOOTER_H);
    var isFooterDown = (x >= SW - btnW - 10 && x <= SW - 10 && y >= FOOTER_Y && y <= FOOTER_Y + FOOTER_H);

    // Mode 1: Browser
    if (currentMode === MODE_BROWSER) {
        var itemH = 34;
        var maxVis = Math.max(2, Math.floor(CONTENT_H / itemH));

        if (x >= 10 && x <= 105 && y >= SUBBAR_Y && y <= SUBBAR_Y + SUBBAR_H) {
            createNewFile();
            return;
        }
        if (x >= 112 && x <= 197 && y >= SUBBAR_Y && y <= SUBBAR_Y + SUBBAR_H) {
            scanFiles();
            render();
            return;
        }
        if (isFooterUp && scrollOffset > 0) {
            scrollOffset = Math.max(0, scrollOffset - maxVis);
            render();
            return;
        }
        if (isFooterDown && (scrollOffset + maxVis < fileList.length)) {
            scrollOffset = scrollOffset + maxVis;
            render();
            return;
        }

        // Tap on items
        if (y >= CONTENT_Y && y <= CONTENT_Y + (maxVis * itemH)) {
            var relIdx = Math.floor((y - CONTENT_Y) / itemH);
            var fileIdx = scrollOffset + relIdx;
            if (fileIdx < fileList.length) {
                if (x >= SW - 55) {
                    deleteCurrentFile(fileList[fileIdx]);
                } else {
                    openFile(fileList[fileIdx]);
                }
                render();
                return;
            }
        }
    }

    // Mode 2: Viewer
    if (currentMode === MODE_VIEWER) {
        var lineH = 16;
        var maxVisLines = Math.floor((CONTENT_H - 8) / lineH);

        if (x >= 10 && x <= 75 && y >= SUBBAR_Y && y <= SUBBAR_Y + SUBBAR_H) {
            currentMode = MODE_BROWSER;
            scrollOffset = 0;
            render();
            return;
        }
        if (x >= 80 && x <= 145 && y >= SUBBAR_Y && y <= SUBBAR_Y + SUBBAR_H) {
            currentMode = MODE_EDITOR;
            scrollOffset = 0;
            render();
            return;
        }
        if (isFooterUp && scrollOffset > 0) {
            scrollOffset = Math.max(0, scrollOffset - maxVisLines);
            render();
            return;
        }
        if (isFooterDown && (scrollOffset + maxVisLines < fileLines.length)) {
            scrollOffset = scrollOffset + maxVisLines;
            render();
            return;
        }
    }

    // Mode 3: Editor
    if (currentMode === MODE_EDITOR) {
        var eBoxH = 34;
        var eMaxVis = Math.max(2, Math.floor(CONTENT_H / eBoxH));

        if (x >= 10 && x <= 75 && y >= SUBBAR_Y && y <= SUBBAR_Y + SUBBAR_H) {
            currentMode = MODE_VIEWER;
            scrollOffset = 0;
            render();
            return;
        }
        if (x >= 80 && x <= 145 && y >= SUBBAR_Y && y <= SUBBAR_Y + SUBBAR_H) {
            var newText = System.prompt("New Line Text:", "");
            if (typeof newText === "string") {
                fileLines.push(newText);
                isDirty = true;
                if (fileLines.length > eMaxVis) scrollOffset = fileLines.length - eMaxVis;
                render();
            }
            return;
        }
        if (x >= 150 && x <= 215 && y >= SUBBAR_Y && y <= SUBBAR_Y + SUBBAR_H) {
            saveCurrentFile();
            render();
            return;
        }
        if (isFooterUp && scrollOffset > 0) {
            scrollOffset = Math.max(0, scrollOffset - eMaxVis);
            render();
            return;
        }
        if (isFooterDown && (scrollOffset + eMaxVis < fileLines.length)) {
            scrollOffset = scrollOffset + eMaxVis;
            render();
            return;
        }

        // Tap line to edit
        if (y >= CONTENT_Y && y <= CONTENT_Y + (eMaxVis * eBoxH)) {
            var eRel = Math.floor((y - CONTENT_Y) / eBoxH);
            var targetIdx = scrollOffset + eRel;
            if (targetIdx < fileLines.length) {
                var edited = System.prompt("Edit Line " + (targetIdx + 1) + ":", fileLines[targetIdx]);
                if (typeof edited === "string") {
                    fileLines[targetIdx] = edited;
                    isDirty = true;
                    render();
                }
                return;
            }
        }
    }
}

// ------------------------------------------------------------------------
// Hardware Trackball Support (LilyGO T-Deck Plus)
// ------------------------------------------------------------------------
function handleHardwareInputs() {
    if (typeof Trackball !== "undefined" && Trackball.getDelta) {
        var tb = Trackball.getDelta();
        if (tb.dy < -1) {
            // Trackball roll up
            if (scrollOffset > 0) {
                scrollOffset = Math.max(0, scrollOffset - 1);
                render();
            }
        } else if (tb.dy > 1) {
            // Trackball roll down
            scrollOffset++;
            render();
        }
    }
}

// ------------------------------------------------------------------------
// Main Loop
// ------------------------------------------------------------------------
initApp();
render();

var wasTouched = false;
while (isRunning) {
    var t = System.getTouch();
    if (t && t.touched) {
        if (!wasTouched) {
            wasTouched = true;
            handleTouch(t.x, t.y);
        }
    } else {
        wasTouched = false;
    }

    handleHardwareInputs();
    System.delay(20);
}

System.fillScreen(C_BG);
