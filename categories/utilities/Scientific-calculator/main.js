// ============================================================================
// KryonOS Responsive Scientific Calculator (Duktape ES5.1)
// ============================================================================

var G = (typeof System !== "undefined" && typeof System.fillScreen === "function")
  ? System
  : (typeof Graphics !== "undefined" ? Graphics : System);

var SW = 240;
var SH = 320;

(function detectScreen() {
    if (typeof System !== "undefined" && typeof System.screenWidth === "function" && typeof System.screenHeight === "function") {
        var sw = System.screenWidth();
        var sh = System.screenHeight();
        if (sw >= 64 && sh >= 64) {
            SW = sw | 0;
            SH = sh | 0;
            return;
        }
    }
    if (typeof Display !== "undefined" && typeof Display.getWidth === "function" && typeof Display.getHeight === "function") {
        SW = Display.getWidth() | 0;
        SH = Display.getHeight() | 0;
    }
})();

// 16-bit RGB565 Colors
var BG_COLOR    = 0x0841; // Deep Slate
var DISP_BG     = 0x10A2; // Display Card
var BTN_NUM     = 0x2104; // Numbers
var BTN_SCI     = 0x1353; // Cyan/Teal (Functions)
var BTN_ACTIVE  = 0x07E0; // Neon Green (2nd ON)
var BTN_OP      = 0x3193; // Indigo (Operators)
var BTN_MEM     = 0x51B0; // Purple (Ans)
var BTN_EQUAL   = 0xFC00; // Amber/Orange
var BTN_CLEAR   = 0xC902; // Crimson Red
var TEXT_COLOR  = 0xFFFF; // Pure White
var TEXT_DIM    = 0x8410; // Slate Grey

// State
var expression = "";
var result = "";
var lastExpression = "";
var lastResult = "";
var isSecondMode = false;
var isRadMode = false;
var shouldExit = false;

var lastTouch = false;
var _tbClickDown = false;
var selectedIdx = -1; // For Trackball highlight

// Responsive Layout Variables
var layoutMode = "PORTRAIT";
var cols = 5;
var rows = 6;
var spacing = 4;
var marginX = 6;
var dispY = 6;
var dispH = 74;
var startY = 86;
var btnW = 42;
var btnH = 34;
var exitBtn = { x: 214, y: 10, w: 18, h: 16 };
var currentButtons = [];

function nowMs() {
    if (typeof System !== "undefined" && typeof System.millis === "function") {
        return System.millis();
    }
    return Date.now();
}

function getButtons() {
    var b2nd = isSecondMode;
    var rLbl = isRadMode ? "RAD" : "DEG";

    if (layoutMode === "COMPACT") {
        // 6 cols x 3 rows (for 240x135 keyboard devices)
        return [
            { l: "2nd", r: 0, c: 0, type: "mode_2nd" },
            { l: rLbl,  r: 0, c: 1, type: "mode_rad" },
            { l: b2nd ? "asin" : "sin", r: 0, c: 2, type: "fn", val: b2nd ? "asin(" : "sin(" },
            { l: b2nd ? "acos" : "cos", r: 0, c: 3, type: "fn", val: b2nd ? "acos(" : "cos(" },
            { l: b2nd ? "atan" : "tan", r: 0, c: 4, type: "fn", val: b2nd ? "atan(" : "tan(" },
            { l: "AC",  r: 0, c: 5, type: "clear" },

            { l: b2nd ? "e^x"  : "ln",   r: 1, c: 0, type: "fn", val: b2nd ? "exp(" : "ln(" },
            { l: b2nd ? "10^x" : "log",  r: 1, c: 1, type: "fn", val: b2nd ? "10^(" : "log(" },
            { l: b2nd ? "x^2"  : "sqrt", r: 1, c: 2, type: "fn", val: b2nd ? "^2" : "sqrt(" },
            { l: b2nd ? "x!"   : "^",    r: 1, c: 3, type: "op", val: b2nd ? "!" : "^" },
            { l: b2nd ? "|x|"  : "pi",   r: 1, c: 4, type: "fn", val: b2nd ? "abs(" : "pi" },
            { l: "DEL", r: 1, c: 5, type: "del" },

            { l: "(",   r: 2, c: 0, type: "op", val: "(" },
            { l: ")",   r: 2, c: 1, type: "op", val: ")" },
            { l: "Ans", r: 2, c: 2, type: "ans" },
            { l: "+",   r: 2, c: 3, type: "op", val: "+" },
            { l: "-",   r: 2, c: 4, type: "op", val: "-" },
            { l: "=",   r: 2, c: 5, type: "eq" }
        ];
    }

    if (layoutMode === "LANDSCAPE") {
        // 6 cols x 5 rows (Scientific left 2 cols, Numpad + Ops right 4 cols)
        return [
            // Row 0
            { l: "2nd", r: 0, c: 0, type: "mode_2nd" },
            { l: rLbl,  r: 0, c: 1, type: "mode_rad" },
            { l: "(",   r: 0, c: 2, type: "op", val: "(" },
            { l: ")",   r: 0, c: 3, type: "op", val: ")" },
            { l: "DEL", r: 0, c: 4, type: "del" },
            { l: "AC",  r: 0, c: 5, type: "clear" },

            // Row 1
            { l: b2nd ? "asin" : "sin", r: 1, c: 0, type: "fn", val: b2nd ? "asin(" : "sin(" },
            { l: b2nd ? "e^x"  : "ln",  r: 1, c: 1, type: "fn", val: b2nd ? "exp(" : "ln(" },
            { l: "7",   r: 1, c: 2, type: "num", val: "7" },
            { l: "8",   r: 1, c: 3, type: "num", val: "8" },
            { l: "9",   r: 1, c: 4, type: "num", val: "9" },
            { l: "/",   r: 1, c: 5, type: "op",  val: "/" },

            // Row 2
            { l: b2nd ? "acos" : "cos", r: 2, c: 0, type: "fn", val: b2nd ? "acos(" : "cos(" },
            { l: b2nd ? "10^x" : "log", r: 2, c: 1, type: "fn", val: b2nd ? "10^(" : "log(" },
            { l: "4",   r: 2, c: 2, type: "num", val: "4" },
            { l: "5",   r: 2, c: 3, type: "num", val: "5" },
            { l: "6",   r: 2, c: 4, type: "num", val: "6" },
            { l: "*",   r: 2, c: 5, type: "op",  val: "*" },

            // Row 3
            { l: b2nd ? "atan" : "tan",  r: 3, c: 0, type: "fn", val: b2nd ? "atan(" : "tan(" },
            { l: b2nd ? "x^2"  : "sqrt", r: 3, c: 1, type: "fn", val: b2nd ? "^2" : "sqrt(" },
            { l: "1",   r: 3, c: 2, type: "num", val: "1" },
            { l: "2",   r: 3, c: 3, type: "num", val: "2" },
            { l: "3",   r: 3, c: 4, type: "num", val: "3" },
            { l: "-",   r: 3, c: 5, type: "op",  val: "-" },

            // Row 4
            { l: b2nd ? "|x|" : "pi", r: 4, c: 0, type: "fn", val: b2nd ? "abs(" : "pi" },
            { l: b2nd ? "x!"  : "^",  r: 4, c: 1, type: "op", val: b2nd ? "!" : "^" },
            { l: "Ans", r: 4, c: 2, type: "ans" },
            { l: "0",   r: 4, c: 3, type: "num", val: "0" },
            { l: ".",   r: 4, c: 4, type: "num", val: "." },
            { l: "=",   r: 4, c: 5, type: "eq" }
        ];
    }

    // PORTRAIT: 5 cols x 6 rows
    return [
        // Row 0
        { l: "2nd", r: 0, c: 0, type: "mode_2nd" },
        { l: rLbl,  r: 0, c: 1, type: "mode_rad" },
        { l: b2nd ? "asin" : "sin", r: 0, c: 2, type: "fn", val: b2nd ? "asin(" : "sin(" },
        { l: b2nd ? "acos" : "cos", r: 0, c: 3, type: "fn", val: b2nd ? "acos(" : "cos(" },
        { l: b2nd ? "atan" : "tan", r: 0, c: 4, type: "fn", val: b2nd ? "atan(" : "tan(" },

        // Row 1
        { l: b2nd ? "e^x"  : "ln",  r: 1, c: 0, type: "fn", val: b2nd ? "exp(" : "ln(" },
        { l: b2nd ? "10^x" : "log", r: 1, c: 1, type: "fn", val: b2nd ? "10^(" : "log(" },
        { l: "(",   r: 1, c: 2, type: "op", val: "(" },
        { l: ")",   r: 1, c: 3, type: "op", val: ")" },
        { l: "AC",  r: 1, c: 4, type: "clear" },

        // Row 2
        { l: b2nd ? "x^2" : "sqrt", r: 2, c: 0, type: "fn", val: b2nd ? "^2" : "sqrt(" },
        { l: "7",   r: 2, c: 1, type: "num", val: "7" },
        { l: "8",   r: 2, c: 2, type: "num", val: "8" },
        { l: "9",   r: 2, c: 3, type: "num", val: "9" },
        { l: "/",   r: 2, c: 4, type: "op",  val: "/" },

        // Row 3
        { l: b2nd ? "x!" : "^", r: 3, c: 0, type: "op", val: b2nd ? "!" : "^" },
        { l: "4",   r: 3, c: 1, type: "num", val: "4" },
        { l: "5",   r: 3, c: 2, type: "num", val: "5" },
        { l: "6",   r: 3, c: 3, type: "num", val: "6" },
        { l: "*",   r: 3, c: 4, type: "op",  val: "*" },

        // Row 4
        { l: b2nd ? "|x|" : "pi", r: 4, c: 0, type: "fn", val: b2nd ? "abs(" : "pi" },
        { l: "1",   r: 4, c: 1, type: "num", val: "1" },
        { l: "2",   r: 4, c: 2, type: "num", val: "2" },
        { l: "3",   r: 4, c: 3, type: "num", val: "3" },
        { l: "-",   r: 4, c: 4, type: "op",  val: "-" },

        // Row 5
        { l: "Ans", r: 5, c: 0, type: "ans" },
        { l: "0",   r: 5, c: 1, type: "num", val: "0" },
        { l: ".",   r: 5, c: 2, type: "num", val: "." },
        { l: "DEL", r: 5, c: 3, type: "del" },
        { l: "=",   r: 5, c: 4, type: "eq" }
    ];
}

function setupResponsiveLayout() {
    if (SH < 170) {
        layoutMode = "COMPACT";
        cols = 6;
        rows = 3;
        spacing = 3;
        marginX = 4;
        dispY = 4;
        dispH = 54;
    } else if (SW > SH) {
        layoutMode = "LANDSCAPE";
        cols = 6;
        rows = 5;
        spacing = 4;
        marginX = 6;
        dispY = 6;
        dispH = Math.max(52, Math.floor(SH * 0.24));
    } else {
        layoutMode = "PORTRAIT";
        cols = 5;
        rows = 6;
        spacing = 4;
        marginX = 6;
        dispY = 6;
        dispH = Math.max(66, Math.floor(SH * 0.24));
    }

    startY = dispY + dispH + 6;
    btnW = Math.floor((SW - (2 * marginX) - ((cols - 1) * spacing)) / cols);
    btnH = Math.floor((SH - startY - 6 - ((rows - 1) * spacing)) / rows);
    exitBtn = { x: SW - marginX - 22, y: dispY + 4, w: 18, h: 15 };
    currentButtons = getButtons();
}

// ============================================================
// UI Drawing
// ============================================================
function drawUI() {
    G.fillScreen(BG_COLOR);
    G.fillRoundRect(marginX, dispY, SW - (2 * marginX), dispH, 6, DISP_BG);
    G.drawRoundRect(marginX, dispY, SW - (2 * marginX), dispH, 6, BTN_SCI);
    drawDisplay();
    drawKeypad();
}

function drawKeypad() {
    for (var i = 0; i < currentButtons.length; i++) {
        drawButton(currentButtons[i], false, i === selectedIdx);
    }
}

function drawButton(b, isPressed, isFocused) {
    var bx = marginX + (b.c * (btnW + spacing));
    var by = startY + (b.r * (btnH + spacing));

    var color = BTN_NUM;
    if (b.type === "fn" || b.type === "mode_rad") color = BTN_SCI;
    else if (b.type === "mode_2nd") color = isSecondMode ? BTN_ACTIVE : BTN_SCI;
    else if (b.type === "op") color = BTN_OP;
    else if (b.type === "ans") color = BTN_MEM;
    else if (b.type === "clear" || b.type === "del") color = BTN_CLEAR;
    else if (b.type === "eq") color = BTN_EQUAL;

    if (isPressed) {
        G.fillRoundRect(bx, by, btnW, btnH, 5, TEXT_COLOR);
        return;
    }

    G.fillRoundRect(bx, by, btnW, btnH, 5, color);
    if (isFocused) {
        G.drawRoundRect(bx, by, btnW, btnH, 5, TEXT_COLOR);
    }

    var txtClr = (b.type === "mode_2nd" && isSecondMode) ? 0x0000 : TEXT_COLOR;
    G.setTextColor(txtClr, color);

    var font = 2;
    if (btnH < 24 || btnW < 36 || b.l.length > 3) font = 1;
    else if (b.type === "num" && b.l.length === 1 && btnH >= 28 && btnW >= 36) font = 4;

    var charW = (font === 4) ? 14 : ((font === 2) ? 8 : 6);
    var charH = (font === 4) ? 20 : ((font === 2) ? 14 : 8);
    var tx = bx + Math.max(2, Math.floor((btnW - (b.l.length * charW)) / 2));
    var ty = by + Math.max(2, Math.floor((btnH - charH) / 2));

    G.drawString(b.l, tx, ty, font);
}

function drawDisplay() {
    var dispW = SW - (2 * marginX);
    G.fillRoundRect(marginX + 2, dispY + 2, dispW - 4, dispH - 4, 4, DISP_BG);

    // Exit [X] Pill inside display top-right
    G.fillRoundRect(exitBtn.x, exitBtn.y, exitBtn.w, exitBtn.h, 3, BTN_CLEAR);
    G.setTextColor(TEXT_COLOR, BTN_CLEAR);
    G.drawString("X", exitBtn.x + 6, exitBtn.y + 4, 1);

    // Status Bar
    G.setTextColor(TEXT_DIM, DISP_BG);
    var statusText = (isRadMode ? "RAD" : "DEG") + (isSecondMode ? " [2nd]" : "");
    if (lastResult !== "") statusText += " [HIST]";
    G.drawString(statusText, marginX + 7, dispY + 5, 1);

    // Expression & Result positions scale cleanly with dispH
    var compactDisp = (dispH < 64);
    var exprFont = compactDisp ? 1 : 2;
    var resFont = compactDisp ? 2 : 4;
    var exprCharW = (exprFont === 2) ? 9 : 6;
    var resCharW = (resFont === 4) ? 15 : 9;

    var maxExprChars = Math.max(10, Math.floor((dispW - 18) / exprCharW));
    var dispExpr = expression;
    if (dispExpr.length > maxExprChars) {
        dispExpr = "..." + dispExpr.substring(dispExpr.length - (maxExprChars - 3));
    }
    G.setTextColor(TEXT_DIM, DISP_BG);
    G.drawString(dispExpr === "" ? "0" : dispExpr, marginX + 7, dispY + (compactDisp ? 18 : 21), exprFont);

    var dispResult = result;
    if (dispResult.length * resCharW > dispW - 16) {
        resFont = 2;
        resCharW = 9;
    }
    var maxResChars = Math.max(8, Math.floor((dispW - 16) / resCharW));
    if (dispResult.length > maxResChars) {
        dispResult = dispResult.substring(0, maxResChars - 3) + "...";
    }
    G.setTextColor(TEXT_COLOR, DISP_BG);
    var resY = dispY + dispH - ((resFont === 4) ? 26 : 18);
    G.drawString(dispResult, marginX + 7, resY, resFont);
}

// ============================================================
// ES5.1 Safe Math Parser Engine
// ============================================================
function factorial(n) {
    if (n < 0 || Math.floor(n) !== n || n > 170) return NaN;
    if (n === 0 || n === 1) return 1;
    var res = 1;
    for (var i = 2; i <= n; i++) res *= i;
    return res;
}

function log10(x) { return Math.log(x) / Math.LN10; }
function dsin(x)  { return Math.sin((x * Math.PI) / 180); }
function dcos(x)  { return Math.cos((x * Math.PI) / 180); }
function dtan(x)  { return Math.tan((x * Math.PI) / 180); }
function dasin(x) { return (Math.asin(x) * 180) / Math.PI; }
function dacos(x) { return (Math.acos(x) * 180) / Math.PI; }
function datan(x) { return (Math.atan(x) * 180) / Math.PI; }

function isIdentChar(ch) {
    return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || (ch >= "0" && ch <= "9") || ch === "_" || ch === ".";
}

function replacePower(str) {
    var guard = 0;
    while (str.indexOf("^") >= 0 && guard < 20) {
        guard++;
        var idx = str.lastIndexOf("^");

        // Find left operand
        var lStart = idx - 1;
        if (lStart < 0) return str;
        if (str.charAt(lStart) === ")") {
            var depth = 1;
            lStart--;
            while (lStart >= 0 && depth > 0) {
                if (str.charAt(lStart) === ")") depth++;
                else if (str.charAt(lStart) === "(") depth--;
                lStart--;
            }
            while (lStart >= 0 && isIdentChar(str.charAt(lStart))) lStart--;
            lStart++;
        } else {
            while (lStart >= 0 && isIdentChar(str.charAt(lStart))) lStart--;
            lStart++;
        }

        // Find right operand
        var rEnd = idx + 1;
        if (rEnd >= str.length) return str;
        if (str.charAt(rEnd) === "-" || str.charAt(rEnd) === "+") rEnd++;
        while (rEnd < str.length && isIdentChar(str.charAt(rEnd))) rEnd++;
        if (rEnd < str.length && str.charAt(rEnd) === "(") {
            var rDepth = 1;
            rEnd++;
            while (rEnd < str.length && rDepth > 0) {
                if (str.charAt(rEnd) === "(") rDepth++;
                else if (str.charAt(rEnd) === ")") rDepth--;
                rEnd++;
            }
        }

        var leftOp = str.substring(lStart, idx);
        var rightOp = str.substring(idx + 1, rEnd);
        if (!leftOp || !rightOp) break;
        str = str.substring(0, lStart) + "Math.pow(" + leftOp + "," + rightOp + ")" + str.substring(rEnd);
    }
    return str;
}

function calculateResult(expr) {
    if (!expr) return "";

    try {
        var parsed = expr;

        var openCount = (parsed.match(/\(/g) || []).length;
        var closeCount = (parsed.match(/\)/g) || []).length;
        while (openCount > closeCount) {
            parsed += ")";
            closeCount++;
        }

        // Implicit Multiplication
        parsed = parsed.replace(/(\d)(\()/g, "$1*$2");
        parsed = parsed.replace(/(\))(\d)/g, "$1*$2");
        parsed = parsed.replace(/(\))(\()/g, "$1*$2");
        parsed = parsed.replace(/(\d)(pi|asin|acos|atan|sin|cos|tan|ln|log|exp|sqrt|abs)/g, "$1*$2");
        parsed = parsed.replace(/(pi)(\d)/g, "$1*$2");

        // DEG/RAD trig mapping (inverse before normal!)
        if (!isRadMode) {
            parsed = parsed.split("asin(").join("dasin(");
            parsed = parsed.split("acos(").join("dacos(");
            parsed = parsed.split("atan(").join("datan(");
            parsed = parsed.split("sin(").join("dsin(");
            parsed = parsed.split("cos(").join("dcos(");
            parsed = parsed.split("tan(").join("dtan(");
        } else {
            parsed = parsed.split("asin(").join("Math.asin(");
            parsed = parsed.split("acos(").join("Math.acos(");
            parsed = parsed.split("atan(").join("Math.atan(");
            parsed = parsed.split("sin(").join("Math.sin(");
            parsed = parsed.split("cos(").join("Math.cos(");
            parsed = parsed.split("tan(").join("Math.tan(");
        }

        parsed = parsed.split("ln(").join("Math.log(");
        parsed = parsed.split("log(").join("log10(");
        parsed = parsed.split("exp(").join("Math.exp(");
        parsed = parsed.split("sqrt(").join("Math.sqrt(");
        parsed = parsed.split("abs(").join("Math.abs(");
        parsed = parsed.split("pi").join("Math.PI");

        // Factorial
        parsed = parsed.replace(/(\d+)!/g, function (match, num) {
            return "factorial(" + num + ")";
        });

        // ES5.1 Power Conversion (^)
        parsed = replacePower(parsed);

        var val = eval(parsed);
        if (val === undefined || typeof val !== "number" || isNaN(val) || !isFinite(val)) {
            return "Error";
        }

        if (val % 1 !== 0) {
            val = Number(val.toFixed(6));
        }

        lastExpression = expr;
        lastResult = String(val);

        return "= " + String(val);
    } catch (e) {
        return "Error";
    }
}

function handleButton(b) {
    if (b.type === "mode_2nd") {
        isSecondMode = !isSecondMode;
        currentButtons = getButtons();
        drawKeypad();
    } else if (b.type === "mode_rad") {
        isRadMode = !isRadMode;
        currentButtons = getButtons();
        drawKeypad();
    } else if (b.type === "ans") {
        if (lastResult !== "") expression += lastResult;
    } else if (b.type === "num" || b.type === "op" || b.type === "fn") {
        expression += b.val;
    } else if (b.type === "clear") {
        expression = "";
        result = "";
    } else if (b.type === "del") {
        if (expression.length > 0) {
            var fnTokens = ["asin(", "acos(", "atan(", "sin(", "cos(", "tan(", "ln(", "log(", "exp(", "10^(", "sqrt(", "abs(", "pi"];
            var matched = false;
            for (var k = 0; k < fnTokens.length; k++) {
                var tok = fnTokens[k];
                if (expression.length >= tok.length && expression.slice(-tok.length) === tok) {
                    expression = expression.substring(0, expression.length - tok.length);
                    matched = true;
                    break;
                }
            }
            if (!matched) {
                expression = expression.substring(0, expression.length - 1);
            }
        }
    } else if (b.type === "eq") {
        result = calculateResult(expression);
    }

    drawDisplay();
}

// ============================================================
// Input Handling (Touch + Trackball + Keyboard)
// ============================================================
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

function handleInputs() {
    // 1. Touch
    var t = (typeof System !== "undefined" && typeof System.getTouch === "function") ? System.getTouch() : null;
    var touched = !!(t && (t.touched || t.pressed));
    var isTapped = touched && !lastTouch;
    lastTouch = touched;

    if (isTapped) {
        if (t.x >= exitBtn.x - 4 && t.x <= exitBtn.x + exitBtn.w + 4 &&
            t.y >= exitBtn.y - 4 && t.y <= exitBtn.y + exitBtn.h + 4) {
            shouldExit = true;
            return;
        }
        if (t.y >= dispY && t.y < dispY + dispH && lastExpression !== "") {
            expression = lastExpression;
            result = "= " + lastResult;
            drawDisplay();
            return;
        }
        if (t.y >= startY) {
            for (var i = 0; i < currentButtons.length; i++) {
                var b = currentButtons[i];
                var bx = marginX + (b.c * (btnW + spacing));
                var by = startY + (b.r * (btnH + spacing));
                if (t.x >= bx && t.x <= bx + btnW && t.y >= by && t.y <= by + btnH) {
                    selectedIdx = i;
                    drawButton(b, true, false);
                    System.delay(35);
                    drawButton(b, false, false);
                    handleButton(b);
                    break;
                }
            }
        }
    }

    // 2. Trackball Navigation
    if (typeof Trackball !== "undefined" && typeof Trackball.getDelta === "function") {
        var d = Trackball.getDelta();
        if (d && (d.dx !== 0 || d.dy !== 0)) {
            if (selectedIdx < 0) selectedIdx = 0;
            var cur = currentButtons[selectedIdx];
            var nr = cur.r + (d.dy > 0 ? 1 : (d.dy < 0 ? -1 : 0));
            var nc = cur.c + (d.dx > 0 ? 1 : (d.dx < 0 ? -1 : 0));
            if (nr < 0) nr = rows - 1;
            if (nr >= rows) nr = 0;
            if (nc < 0) nc = cols - 1;
            if (nc >= cols) nc = 0;
            var nextIdx = nr * cols + nc;
            if (nextIdx >= 0 && nextIdx < currentButtons.length && nextIdx !== selectedIdx) {
                var prevIdx = selectedIdx;
                selectedIdx = nextIdx;
                drawButton(currentButtons[prevIdx], false, false);
                drawButton(currentButtons[selectedIdx], false, true);
            }
        }
        var tbClick = (typeof Trackball.isClicked === "function") ? !!Trackball.isClicked() : false;
        if (tbClick && !_tbClickDown && selectedIdx >= 0 && selectedIdx < currentButtons.length) {
            handleButton(currentButtons[selectedIdx]);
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
        if ((key >= "0" && key <= "9") || key === "." || key === "+" || key === "-" ||
            key === "*" || key === "/" || key === "(" || key === ")" || key === "^" || key === "!") {
            expression += key;
            drawDisplay();
        } else if (low === "enter" || low === "return" || key === "\n" || key === "\r" || key === "=") {
            result = calculateResult(expression);
            drawDisplay();
        } else if (low === "backspace" || low === "del" || key === "\b" || key === "\x7f") {
            handleButton({ type: "del" });
        } else if (low === "c") {
            handleButton({ type: "clear" });
        } else if (low === "r") {
            handleButton({ type: "mode_rad" });
        }
    }
}

// ============================================================
// Main Loop
// ============================================================
function main() {
    setupResponsiveLayout();
    drawUI();

    var frameStart, elapsed, waitMs;
    while (!shouldExit) {
        frameStart = nowMs();
        handleInputs();
        if (shouldExit) break;

        elapsed = nowMs() - frameStart;
        waitMs = (elapsed >= 0 && elapsed < 16) ? (16 - elapsed) : 2;
        System.delay(waitMs);
    }

    if (typeof System !== "undefined" && typeof System.exit === "function") {
        System.exit();
    }
}

main();
