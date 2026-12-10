/* =========================================================
   Penalty Strike Pro - Articulated Rigging (2D/3D) KryonOS
   ========================================================= */

var G = (typeof System !== "undefined" && typeof System.fillScreen === "function")
  ? System
  : (typeof Graphics !== "undefined" ? Graphics : System);

var FM = (typeof FastMath !== "undefined") ? FastMath : Math;
var GLOBAL_OBJ = (function () { return this; })();

var SCREEN_W = 320;
var SCREEN_H = 240;
var SLICE_H = 30;

/* ---------------------------------------------------------
   1. RUNTIME & HAL AUTO-DISCOVERY ADAPTER
   --------------------------------------------------------- */
var touchModeLabel = "T:NONE";
var touchDiscoveredKeys = "";
var _touchReaderFn = null;
var _cbTouch = { active: false, x: 0, y: 0, ts: 0 };
var _touchState = { pressed: false, x: 0, y: 0 };

function nowMs() {
  if (typeof System !== "undefined" && typeof System.millis === "function") {
    return System.millis();
  }
  return Date.now();
}

function halInitScreenSize() {
  var objs = [];
  if (typeof Display !== "undefined") objs.push(Display);
  if (typeof Device !== "undefined") objs.push(Device);
  if (typeof System !== "undefined") objs.push(System);

  var i, o, w, h;
  for (i = 0; i < objs.length; i++) {
    o = objs[i];
    if (!o) continue;
    w = 0; h = 0;
    if (typeof o.getWidth === "function") w = o.getWidth();
    else if (typeof o.getScreenWidth === "function") w = o.getScreenWidth();
    else if (typeof o.width === "function") w = o.width();
    else if (typeof o.width === "number") w = o.width;
    else if (typeof o.screenWidth === "number") w = o.screenWidth;

    if (typeof o.getHeight === "function") h = o.getHeight();
    else if (typeof o.getScreenHeight === "function") h = o.getScreenHeight();
    else if (typeof o.height === "function") h = o.height();
    else if (typeof o.height === "number") h = o.height;
    else if (typeof o.screenHeight === "number") h = o.screenHeight;

    if (w >= 64 && h >= 64) {
      SCREEN_W = w | 0;
      SCREEN_H = h | 0;
      return;
    }
  }
}

var _flagKeys = ["pressed", "touched", "down", "isTouched", "isPressed", "active", "valid", "state", "status", "isDown", "hit"];

function parseTouchResult(res, out) {
  if (!res || typeof res !== "object") return false;

  if (typeof res.length === "number") {
    if (res.length >= 3) {
      if (!res[0]) return false;
      out.pressed = true;
      out.x = Number(res[1]) || 0;
      out.y = Number(res[2]) || 0;
      return true;
    }
    if (res.length === 2) {
      var ax = Number(res[0]);
      var ay = Number(res[1]);
      if (!isNaN(ax) && !isNaN(ay) && ax >= 0 && ay >= 0 && !(ax === 0 && ay === 0)) {
        out.pressed = true;
        out.x = ax;
        out.y = ay;
        return true;
      }
    }
    return false;
  }

  var hasFlag = false;
  var isDown = false;
  var i, k;
  for (i = 0; i < _flagKeys.length; i++) {
    k = _flagKeys[i];
    if (typeof res[k] !== "undefined") {
      hasFlag = true;
      if (res[k]) isDown = true;
      break;
    }
  }

  if (hasFlag) {
    if (!isDown) return false;
    out.pressed = true;
    out.x = (typeof res.x === "number") ? res.x : ((typeof res.tx === "number") ? res.tx : 0);
    out.y = (typeof res.y === "number") ? res.y : ((typeof res.ty === "number") ? res.ty : 0);
    return true;
  }

  if (typeof res.z === "number") {
    if (res.z <= 0) return false;
    out.pressed = true;
    out.x = res.x || 0;
    out.y = res.y || 0;
    return true;
  }

  if (typeof res.x === "number" && typeof res.y === "number" && res.x >= 0 && res.y >= 0) {
    if (res.x === 0 && res.y === 0) return false;
    out.pressed = true;
    out.x = res.x;
    out.y = res.y;
    return true;
  }

  return false;
}

function tryBindPairedTouch(obj, label) {
  if (!obj) return null;
  var stateNames = ["isTouched", "touched", "isPressed", "pressed", "isDown", "available", "hasTouch"];
  var xNames = ["getX", "getTouchX", "touchX", "x"];
  var yNames = ["getY", "getTouchY", "touchY", "y"];
  var stateFn = null;
  var i, xFn = null, yFn = null, xProp = null, yProp = null;

  for (i = 0; i < stateNames.length; i++) {
    if (typeof obj[stateNames[i]] === "function") {
      stateFn = stateNames[i];
      break;
    }
  }
  if (!stateFn) return null;

  for (i = 0; i < xNames.length; i++) {
    if (typeof obj[xNames[i]] === "function" && typeof obj[yNames[i]] === "function") {
      xFn = xNames[i];
      yFn = yNames[i];
      break;
    }
  }
  if (!xFn && typeof obj.x === "number" && typeof obj.y === "number") {
    xProp = "x"; yProp = "y";
  }
  if (!xFn && !xProp) return null;

  touchModeLabel = label + "." + stateFn;
  return function (out) {
    if (!obj[stateFn]()) return false;
    out.pressed = true;
    if (xFn) {
      out.x = Number(obj[xFn]()) || 0;
      out.y = Number(obj[yFn]()) || 0;
    } else {
      out.x = Number(obj[xProp]) || 0;
      out.y = Number(obj[yProp]) || 0;
    }
    return true;
  };
}

function tryBindPointTouch(obj, label, fnList) {
  if (!obj) return null;
  var i, fn;
  for (i = 0; i < fnList.length; i++) {
    fn = fnList[i];
    if (typeof obj[fn] === "function") {
      touchModeLabel = label + "." + fn;
      return (function (targetObj, methodName) {
        return function (out) {
          var res = targetObj[methodName]();
          return parseTouchResult(res, out);
        };
      })(obj, fn);
    }
  }
  return null;
}

function tryBindTouchCallback(obj, label) {
  if (!obj) return false;
  var cbNames = ["onTouch", "onTap", "onPress", "setTouchCallback"];
  var i, name;
  for (i = 0; i < cbNames.length; i++) {
    name = cbNames[i];
    if (typeof obj[name] === "function") {
      try {
        obj[name](function (a, b, c) {
          if (typeof a === "object" && a) {
            _cbTouch.x = a.x || 0;
            _cbTouch.y = a.y || 0;
            _cbTouch.active = (typeof a.pressed !== "undefined") ? !!a.pressed :
              ((typeof a.touched !== "undefined") ? !!a.touched : true);
          } else if (typeof a === "number" && typeof b === "number") {
            _cbTouch.x = a;
            _cbTouch.y = b;
            _cbTouch.active = (typeof c !== "undefined") ? !!c : true;
          }
          _cbTouch.ts = nowMs();
        });
        touchModeLabel = label + "." + name;
        return true;
      } catch (e) {}
    }
  }
  return false;
}

function scanObjectKeys(obj, prefix, outArr) {
  if (!obj || (typeof obj !== "object" && typeof obj !== "function")) return;
  try {
    var names = Object.getOwnPropertyNames(obj);
    var i, k, low;
    for (i = 0; i < names.length; i++) {
      k = names[i];
      low = k.toLowerCase();
      if (low.indexOf("touch") >= 0 || low.indexOf("input") >= 0 || low.indexOf("tap") >= 0 || low.indexOf("point") >= 0) {
        outArr.push(prefix + k);
      }
    }
  } catch (e) {}
}

function discoverHAL() {
  halInitScreenSize();

  var candidates = [];
  if (typeof Touch !== "undefined") candidates.push({ obj: Touch, name: "Touch", generic: true });
  if (typeof System !== "undefined" && typeof System.touch !== "undefined") candidates.push({ obj: System.touch, name: "Sys.touch", generic: true });
  if (typeof Input !== "undefined") candidates.push({ obj: Input, name: "Input", generic: true });
  if (typeof System !== "undefined" && typeof System.input !== "undefined") candidates.push({ obj: System.input, name: "Sys.input", generic: true });
  if (typeof System !== "undefined") candidates.push({ obj: System, name: "System", generic: false });
  if (typeof Display !== "undefined") candidates.push({ obj: Display, name: "Display", generic: false });

  var genericFns = ["getTouch", "readTouch", "getTouchPoint", "getPoint", "getXY", "getState", "read", "get", "poll", "sample", "touch"];
  var specificFns = ["getTouch", "readTouch", "getTouchPoint", "pollTouch", "touch"];

  var i, c, fn;
  for (i = 0; i < candidates.length; i++) {
    c = candidates[i];
    fn = tryBindPointTouch(c.obj, c.name, c.generic ? genericFns : specificFns);
    if (fn) { _touchReaderFn = fn; break; }
    fn = tryBindPairedTouch(c.obj, c.name);
    if (fn) { _touchReaderFn = fn; break; }
  }

  var cbAttached = false;
  for (i = 0; i < candidates.length; i++) {
    if (tryBindTouchCallback(candidates[i].obj, candidates[i].name)) {
      cbAttached = true;
      break;
    }
  }

  var found = [];
  scanObjectKeys(GLOBAL_OBJ, "G:", found);
  if (typeof System !== "undefined") scanObjectKeys(System, "S:", found);
  if (typeof Touch !== "undefined") scanObjectKeys(Touch, "T:", found);
  if (typeof Display !== "undefined") scanObjectKeys(Display, "D:", found);
  if (typeof Input !== "undefined") scanObjectKeys(Input, "I:", found);
  touchDiscoveredKeys = found.slice(0, 6).join(" ");

  if (!_touchReaderFn && !cbAttached) {
    touchModeLabel = found.length > 0 ? ("?" + found[0]) : "T:NONE";
  }
}

function halReadTouch(now) {
  _touchState.pressed = false;
  if (_touchReaderFn) {
    try {
      if (_touchReaderFn(_touchState)) return _touchState;
    } catch (e) {}
  }
  if (_cbTouch.active && (now - _cbTouch.ts) < 250) {
    _touchState.pressed = true;
    _touchState.x = _cbTouch.x;
    _touchState.y = _cbTouch.y;
    return _touchState;
  }
  return _touchState;
}

function halReadKey() {
  var ev = null;
  if (typeof Keyboard !== "undefined") {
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
    if (typeof Keyboard.read === "function") ev = Keyboard.read();
    else if (typeof Keyboard.getKey === "function") ev = Keyboard.getKey();
    else if (typeof Keyboard.available === "function" && Keyboard.available()) {
      ev = (typeof Keyboard.getChar === "function") ? Keyboard.getChar() : null;
    }
  } else if (typeof System !== "undefined" && typeof System.getKey === "function") {
    ev = System.getKey();
  }
  if (!ev) return "";
  if (typeof ev === "object") {
    if (ev.name) return String(ev.name);
    if (ev.key) return String(ev.key);
    if (ev.char) return String(ev.char);
    if (typeof ev.code === "number" && ev.code > 0) return String.fromCharCode(ev.code);
    return "";
  }
  return String(ev);
}

var _tbState = { dx: 0, dy: 0, click: false };
var _tbClickWasDown = false;

function halReadTrackball() {
  _tbState.dx = 0;
  _tbState.dy = 0;
  _tbState.click = false;
  if (typeof Trackball === "undefined") return _tbState;

  var rawClick = false;

  if (typeof Trackball.getDelta === "function") {
    var d = Trackball.getDelta();
    if (d) {
      if (typeof d.dx === "number") _tbState.dx = d.dx;
      if (typeof d.dy === "number") _tbState.dy = d.dy;
    }
    if (typeof Trackball.isClicked === "function") {
      rawClick = !!Trackball.isClicked();
    }
  } else {
    var r = null;
    if (typeof Trackball.read === "function") r = Trackball.read();
    else if (typeof Trackball.get === "function") r = Trackball.get();
    else if (typeof Trackball.poll === "function") r = Trackball.poll();

    if (r) {
      if (r.up) _tbState.dy = -1;
      else if (r.down) _tbState.dy = 1;
      else if (typeof r.dy === "number") _tbState.dy = r.dy;

      if (r.left) _tbState.dx = -1;
      else if (r.right) _tbState.dx = 1;
      else if (typeof r.dx === "number") _tbState.dx = r.dx;

      rawClick = !!(r.click || r.enter || r.pressed);
    }
  }

  if (rawClick && !_tbClickWasDown) {
    _tbState.click = true;
  }
  _tbClickWasDown = rawClick;
  return _tbState;
}

/* ---------------------------------------------------------
   2. MATH, REALISTIC PALETTE & SLICED DOUBLE-BUFFER GRAPHICS
   --------------------------------------------------------- */
function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function rgb565(r, g, b) {
  return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3);
}

function lerp565(r1, g1, b1, r2, g2, b2, t) {
  return rgb565(
    (r1 + (r2 - r1) * t) | 0,
    (g1 + (g2 - g1) * t) | 0,
    (b1 + (b2 - b1) * t) | 0
  );
}

var SKY_BANDS = [];
(function initSky() {
  var i;
  for (i = 0; i < 6; i++) {
    SKY_BANDS.push(lerp565(10, 20, 52, 42, 74, 134, i / 5));
  }
})();

var C_STAND_ROOF = rgb565(28, 34, 58);
var C_STAND_UPPER= rgb565(44, 52, 82);
var C_STAND_LOWER= rgb565(32, 40, 64);
var C_FLOOD_POLE = rgb565(96, 108, 132);
var C_FLOOD_GLOW = rgb565(255, 250, 214);
var C_FLOOD_BEAM = rgb565(52, 82, 132);

var C_AD_BLUE    = rgb565(26, 84, 198);
var C_AD_RED     = rgb565(198, 42, 54);
var C_AD_GOLD    = rgb565(228, 174, 34);

var C_CROWD_COLS = [
  rgb565(226, 68, 82),
  rgb565(244, 204, 64),
  rgb565(74, 168, 242),
  rgb565(238, 240, 246),
  rgb565(82, 212, 118)
];

var C_TURF_A     = rgb565(50, 148, 56);
var C_TURF_B     = rgb565(40, 128, 46);
var C_TURF_WORN  = rgb565(78, 124, 54);
var C_TURF_LINE  = rgb565(228, 244, 228);
var C_SHADOW     = rgb565(20, 64, 26);
var C_SHADOW_SOFT= rgb565(30, 88, 36);

var C_NET_SHADOW = rgb565(104, 118, 138);
var C_NET_BACK   = rgb565(168, 182, 202);
var C_NET_MESH   = rgb565(212, 224, 238);
var C_POST_HI    = rgb565(254, 255, 255);
var C_POST_MID   = rgb565(214, 222, 234);
var C_POST_SHD   = rgb565(136, 148, 166);

var C_GK_SHIRT   = rgb565(246, 118, 28);
var C_GK_SHIRT_DK= rgb565(194, 78, 14);
var C_GK_SHORT   = rgb565(24, 30, 44);
var C_GK_SKIN    = rgb565(238, 186, 142);
var C_GK_SKIN_DK = rgb565(198, 144, 102);
var C_GK_HAIR    = rgb565(48, 34, 24);
var C_GK_GLOVE   = rgb565(74, 238, 114);
var C_GK_GLOVE_DK= rgb565(40, 178, 76);

var C_STR_SHIRT  = rgb565(34, 96, 224);
var C_STR_SHIRT2 = rgb565(22, 62, 160);
var C_STR_SHORT  = rgb565(242, 246, 252);
var C_STR_SOCK   = rgb565(28, 78, 192);
var C_STR_SKIN   = rgb565(224, 170, 126);
var C_STR_HAIR   = rgb565(28, 22, 20);
var C_CLEAT      = rgb565(24, 28, 36);

var C_BALL_W     = rgb565(252, 254, 255);
var C_BALL_MID   = rgb565(212, 218, 228);
var C_BALL_SHD   = rgb565(146, 154, 168);
var C_BALL_PENTA = rgb565(28, 32, 42);
var C_FIRE       = rgb565(255, 134, 32);

var C_HUD_BG     = rgb565(18, 24, 40);
var C_HUD_BDR    = rgb565(68, 88, 128);
var C_GREEN      = rgb565(64, 224, 98);
var C_RED        = rgb565(236, 56, 66);
var C_GOLD       = rgb565(255, 210, 44);
var C_CYAN       = rgb565(84, 224, 255);
var C_WHITE      = rgb565(255, 255, 255);
var C_BLACK      = rgb565(16, 18, 24);
var C_RING_BG    = rgb565(172, 198, 242);

var renderMode = "direct";
var curSliceY = 0;
var curSliceH = 240;

function initDoubleBuffer() {
  var bufH = Math.min(SLICE_H, SCREEN_H);
  if (typeof G.createSprite === "function" && typeof G.bindSprite === "function" && typeof G.pushSprite === "function") {
    try {
      if (G.createSprite(SCREEN_W, bufH)) {
        G.bindSprite(true);
        renderMode = "sprite";
        return;
      }
    } catch (e) {}
  }
  if (typeof Kryon3D !== "undefined" && typeof Kryon3D.begin === "function") {
    try {
      if (Kryon3D.begin(SCREEN_W, SCREEN_H, 16)) {
        renderMode = "k3d";
        return;
      }
    } catch (e) {}
  }
  renderMode = "direct";
}

function releaseDoubleBuffer() {
  if (renderMode === "sprite" && typeof G.bindSprite === "function") {
    G.bindSprite(false);
    if (typeof G.deleteSprite === "function") {
      try { G.deleteSprite(); } catch (e) {}
    }
  } else if (renderMode === "k3d" && typeof Kryon3D !== "undefined" && typeof Kryon3D.end === "function") {
    Kryon3D.end();
  }
}

function beginFrame(bgColor) {
  if (renderMode === "k3d") Kryon3D.clear(bgColor);
  else G.fillScreen(bgColor);
}

function endFrame(sliceY) {
  if (renderMode === "sprite") G.pushSprite(0, sliceY | 0);
  else if (renderMode === "k3d") Kryon3D.render(0, 0);
}

function gDrawPixel(x, y, c) {
  x = x | 0;
  y = (y | 0) - curSliceY;
  if (x < 0 || y < 0 || x >= SCREEN_W || y >= curSliceH) return;
  G.drawPixel(x, y, c);
}

function gDrawFastHLine(x, y, w, c) {
  x = x | 0;
  y = (y | 0) - curSliceY;
  w = w | 0;
  if (y < 0 || y >= curSliceH || w <= 0) return;
  if (x < 0) { w += x; x = 0; }
  if (x + w > SCREEN_W) w = SCREEN_W - x;
  if (w <= 0) return;
  if (typeof G.drawFastHLine === "function") {
    G.drawFastHLine(x, y, w, c);
  } else if (typeof G.fillRect === "function") {
    G.fillRect(x, y, w, 1, c);
  } else {
    G.drawLine(x, y, x + w - 1, y, c);
  }
}

function gDrawLine(x0, y0, x1, y1, c) {
  var iy0 = y0 | 0;
  var iy1 = y1 | 0;
  var minY = iy0 < iy1 ? iy0 : iy1;
  var maxY = iy0 > iy1 ? iy0 : iy1;
  if (maxY < curSliceY || minY >= curSliceY + curSliceH) return;
  G.drawLine(x0 | 0, iy0 - curSliceY, x1 | 0, iy1 - curSliceY, c);
}

function drawThickLine(x0, y0, x1, y1, thickness, c) {
  gDrawLine(x0, y0, x1, y1, c);
  if (thickness >= 2) {
    gDrawLine(x0 + 1, y0, x1 + 1, y1, c);
    gDrawLine(x0, y0 + 1, x1, y1 + 1, c);
  }
  if (thickness >= 3) {
    gDrawLine(x0 - 1, y0, x1 - 1, y1, c);
    gDrawLine(x0, y0 - 1, x1, y1 - 1, c);
  }
}

function gFillRect(x, y, w, h, c) {
  if (w <= 0 || h <= 0) return;
  var iy = y | 0;
  var ih = h | 0;
  if (iy + ih <= curSliceY || iy >= curSliceY + curSliceH) return;
  G.fillRect(x | 0, iy - curSliceY, w | 0, ih, c);
}

function gDrawRect(x, y, w, h, c) {
  x = x | 0; y = y | 0; w = w | 0; h = h | 0;
  if (w <= 0 || h <= 0) return;
  if (y + h <= curSliceY || y >= curSliceY + curSliceH) return;
  if (typeof G.drawRect === "function") {
    G.drawRect(x, y - curSliceY, w, h, c);
  } else {
    gDrawFastHLine(x, y, w, c);
    gDrawFastHLine(x, y + h - 1, w, c);
    gDrawLine(x, y, x, y + h - 1, c);
    gDrawLine(x + w - 1, y, x + w - 1, y + h - 1, c);
  }
}

function gDrawRoundRect(x, y, w, h, r, c) {
  if (w <= 0 || h <= 0) return;
  var iy = y | 0;
  var ih = h | 0;
  if (iy + ih <= curSliceY || iy >= curSliceY + curSliceH) return;
  if (typeof G.drawRoundRect === "function") {
    G.drawRoundRect(x | 0, iy - curSliceY, w | 0, ih, r | 0, c);
  } else {
    gDrawRect(x, iy, w, ih, c);
  }
}

function gFillRoundRect(x, y, w, h, r, c) {
  if (w <= 0 || h <= 0) return;
  var iy = y | 0;
  var ih = h | 0;
  if (iy + ih <= curSliceY || iy >= curSliceY + curSliceH) return;
  if (typeof G.fillRoundRect === "function") {
    G.fillRoundRect(x | 0, iy - curSliceY, w | 0, ih, r | 0, c);
  } else {
    gFillRect(x, iy, w, ih, c);
  }
}

function gFillCircle(x, y, r, c) {
  r = r | 0;
  if (r <= 0) { gDrawPixel(x, y, c); return; }
  var iy = y | 0;
  if (iy + r < curSliceY || iy - r >= curSliceY + curSliceH) return;
  G.fillCircle(x | 0, iy - curSliceY, r, c);
}

function gDrawText(txt, x, y, fg, bg, font) {
  var f = font || 1;
  var ch = (f === 2) ? 20 : 12;
  var iy = y | 0;
  if (iy + ch < curSliceY || iy >= curSliceY + curSliceH) return;
  if (typeof G.setTextColor === "function") {
    if (typeof bg === "number" && bg >= 0) G.setTextColor(fg, bg);
    else G.setTextColor(fg);
  }
  G.drawString(String(txt), x | 0, iy - curSliceY, f);
}

var _qx = [0, 0, 0, 0];
var _qy = [0, 0, 0, 0];

function fillQuad(x0, y0, x1, y1, x2, y2, x3, y3, color) {
  _qx[0] = x0; _qy[0] = y0;
  _qx[1] = x1; _qy[1] = y1;
  _qx[2] = x2; _qy[2] = y2;
  _qx[3] = x3; _qy[3] = y3;

  var minY = y0, maxY = y0, i;
  for (i = 1; i < 4; i++) {
    if (_qy[i] < minY) minY = _qy[i];
    if (_qy[i] > maxY) maxY = _qy[i];
  }
  if (maxY < curSliceY || minY >= curSliceY + curSliceH) return;

  if (typeof G.fillTriangle === "function") {
    var gy0 = (y0 | 0) - curSliceY;
    var gy1 = (y1 | 0) - curSliceY;
    var gy2 = (y2 | 0) - curSliceY;
    var gy3 = (y3 | 0) - curSliceY;
    G.fillTriangle(x0 | 0, gy0, x1 | 0, gy1, x2 | 0, gy2, color);
    G.fillTriangle(x0 | 0, gy0, x2 | 0, gy2, x3 | 0, gy3, color);
    return;
  }

  var yStart = Math.max(curSliceY, Math.floor(minY));
  var yEnd = Math.min(curSliceY + curSliceH - 1, Math.ceil(maxY));

  var y, j, leftX, rightX, ix, yA, yB, lx, rx;
  for (y = yStart; y <= yEnd; y++) {
    leftX = 99999;
    rightX = -99999;
    for (i = 0; i < 4; i++) {
      j = (i + 1) & 3;
      yA = _qy[i]; yB = _qy[j];
      if ((yA <= y && yB > y) || (yB <= y && yA > y)) {
        ix = _qx[i] + ((y - yA) * (_qx[j] - _qx[i])) / (yB - yA);
        if (ix < leftX) leftX = ix;
        if (ix > rightX) rightX = ix;
      }
    }
    if (leftX <= rightX) {
      if (rightX < 0 || leftX >= SCREEN_W) continue;
      if (leftX < 0) leftX = 0;
      if (rightX >= SCREEN_W) rightX = SCREEN_W - 1;
      lx = Math.round(leftX);
      rx = Math.round(rightX);
      gDrawFastHLine(lx, y, rx - lx + 1, color);
    }
  }
}

function fillTri(x0, y0, x1, y1, x2, y2, color) {
  var minY = Math.min(y0, Math.min(y1, y2));
  var maxY = Math.max(y0, Math.max(y1, y2));
  if (maxY < curSliceY || minY >= curSliceY + curSliceH) return;

  if (typeof G.fillTriangle === "function") {
    G.fillTriangle(
      x0 | 0, (y0 | 0) - curSliceY,
      x1 | 0, (y1 | 0) - curSliceY,
      x2 | 0, (y2 | 0) - curSliceY,
      color
    );
    return;
  }
  fillQuad(x0, y0, x1, y1, x2, y2, x2, y2, color);
}

function drawLimb(ax, ay, bx, by, wA, wB, col) {
  var minY = (ay < by ? ay : by) - Math.max(wA, wB) - 1;
  var maxY = (ay > by ? ay : by) + Math.max(wA, wB) + 1;
  if (maxY < curSliceY || minY >= curSliceY + curSliceH) return;

  var dx = bx - ax;
  var dy = by - ay;
  var len = FM.sqrt(dx * dx + dy * dy);
  if (len < 0.8) {
    gFillCircle(ax, ay, Math.max(1, Math.round(wA)), col);
    return;
  }
  var nx = -dy / len;
  var ny = dx / len;
  fillQuad(
    ax + nx * wA, ay + ny * wA,
    ax - nx * wA, ay - ny * wA,
    bx - nx * wB, by - ny * wB,
    bx + nx * wB, by + ny * wB,
    col
  );
  if (wA >= 1.3) gFillCircle(ax, ay, Math.round(wA), col);
  if (wB >= 1.3) gFillCircle(bx, by, Math.round(wB), col);
}

function fillEllipseFast(cx, cy, rx, ry, color) {
  var irx = Math.max(1, Math.round(rx));
  var iry = Math.max(1, Math.round(ry));
  if (cy + iry < curSliceY || cy - iry >= curSliceY + curSliceH) return;

  if (typeof G.fillEllipse === "function") {
    G.fillEllipse(cx | 0, (cy | 0) - curSliceY, irx, iry, color);
  } else if (typeof G.fillRoundRect === "function") {
    gFillRoundRect(cx - irx, cy - iry, irx * 2, iry * 2, iry, color);
  } else {
    gFillCircle(cx, cy, Math.max(2, Math.round(ry * 1.2)), color);
  }
}

function drawCircleOutline(cx, cy, r, color) {
  if (cy + r < curSliceY - 1 || cy - r >= curSliceY + curSliceH + 1) return;
  var steps = 16;
  var step = 6.2831853 / steps;
  var prevX = cx + r;
  var prevY = cy;
  var i, a, nx, ny;
  for (i = 1; i <= steps; i++) {
    a = i * step;
    nx = cx + r * FM.cos(a);
    ny = cy + r * FM.sin(a);
    gDrawLine(prevX, prevY, nx, ny, color);
    prevX = nx;
    prevY = ny;
  }
}

/* ---------------------------------------------------------
   3. PERSISTENT BEST SCORE
   --------------------------------------------------------- */
var BEST_FILE = "penalty_best.txt";
var bestScore = 0;

function loadBestScore() {
  try {
    if (typeof FS !== "undefined" && FS.exists(BEST_FILE)) {
      var raw = FS.readTextFile(BEST_FILE);
      if (raw !== null) {
        var parsed = parseInt(raw, 10);
        if (!isNaN(parsed) && parsed >= 0) bestScore = parsed;
      }
    }
  } catch (e) {}
}

function saveBestScore() {
  try {
    if (typeof FS !== "undefined") FS.writeTextFile(BEST_FILE, String(bestScore));
  } catch (e) {}
}

/* ---------------------------------------------------------
   4. 2D <-> 3D PERSPECTIVE CAMERA
   --------------------------------------------------------- */
var HUD_H = 22;
var is3DMode = true;
var camTilt = 1.0;
var camPanX = 0;
var camShake = 0;
var camShakeX = 0;
var camShakeY = 0;
var modeToastText = "";
var modeToastUntil = 0;

function toggle2D3D(now) {
  is3DMode = !is3DMode;
  modeToastText = is3DMode ? "3D Mode" : "2D Mode";
  modeToastUntil = now + 1500;
}

function projectWorld(wx, wy, wz, out) {
  var top2D = HUD_H + Math.round(SCREEN_H * 0.25);
  var top3D = HUD_H + Math.round(SCREEN_H * 0.34);
  var botY  = SCREEN_H - 18;

  var topY = lerp(top2D, top3D, camTilt);
  var spanY = botY - topY;

  var depthT = 1.0 - wy;
  var perspS = 1.14 / Math.max(0.42, 1.0 + depthT * 0.88);
  var scale = lerp(1.0, perspS, camTilt);

  var wyPersp = wy * 0.38 + wy * wy * 0.62;
  var wyMapped = lerp(wy, wyPersp, camTilt);

  var halfW = SCREEN_W * 0.36;
  var cx = (SCREEN_W * 0.5) + camPanX * (1.0 - wy * 0.5) * camTilt + camShakeX;

  var zPx = Math.round(SCREEN_H * 0.38);
  out.x = cx + wx * halfW * scale * lerp(1.0, 1.28, camTilt);
  out.groundY = topY + wyMapped * spanY + camShakeY;
  out.y = out.groundY - wz * zPx * scale * lerp(0.55, 1.0, camTilt);
  out.scale = scale;
  return out;
}

/* ---------------------------------------------------------
   5. GAME STATE, WIND, RUN-UP & PHYSICS POOLS
   --------------------------------------------------------- */
var STATE_TITLE = 0;
var STATE_AIM = 1;
var STATE_RUNUP = 2;
var STATE_FLIGHT = 3;
var STATE_RESULT = 4;
var STATE_ROUND_CLEAR = 5;
var STATE_GAME_OVER = 6;

var gameState = STATE_TITLE;
var isPaused = false;
var shouldExit = false;
var showTouchDebug = false;
var shootLockUntil = 0;

var roundNum = 1;
var score = 0;
var streak = 0;
var shotIdx = 0;
var shotMarks = [0, 0, 0, 0, 0];
var goalsInRound = 0;
var goalTarget = 3;

var windX = 0;
var lastShotKmh = 0;

var resultText = "";
var resultColor = C_GOLD;
var resultTimer = 0;
var netRipple = 0;
var netHitWx = 0;
var netHitWz = 0.5;
var postFlash = 0;
var crowdCheerTimer = 0;

var aim = { wx: 0.0, wz: 0.48, dx: 0, dz: 0 };
var powerGauge = { charging: false, val: 0.78, dir: 1 };
var bonusTarget = { active: true, wx: -0.68, wz: 0.74 };
var pendingShot = { wx: 0, wz: 0.5, pwr: 0.8, curve: 0 };

var striker = {
  wx: -0.30, wy: 1.25,
  runTimer: 0,
  kickTimer: 0,
  aimDir: 0
};

var ball = {
  wx: 0, wy: 1.0, wz: 0,
  vwx: 0, vwy: 0, vwz: 0,
  spinSide: 0,
  topSpin: 0,
  spin: 0,
  hitCooldown: 0,
  touchedKeeper: false,
  checkedLine: false,
  scored: false,
  fire: false,
  flightTime: 0
};

var keeper = {
  wx: 0, wz: 0,
  vwz: 0,
  targetWx: 0, targetWz: 0.35,
  diveDir: 0, diveAmt: 0,
  reacted: false, reactTimer: 0,
  idlePhase: 0
};

var MAX_TRAIL = 7;
var trailPool = [];
(function initTrail() {
  var i;
  for (i = 0; i < MAX_TRAIL; i++) {
    trailPool.push({ active: false, wx: 0, wy: 0, wz: 0, px: 0, py: 0, pr: 1 });
  }
})();
var trailTick = 0;

var MAX_FX = 26;
var fxPool = [];
(function initFx() {
  var i;
  for (i = 0; i < MAX_FX; i++) {
    fxPool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, color: C_GOLD });
  }
})();

var _p0 = { x: 0, y: 0, groundY: 0, scale: 1 };
var _p1 = { x: 0, y: 0, groundY: 0, scale: 1 };
var _p2 = { x: 0, y: 0, groundY: 0, scale: 1 };
var _p3 = { x: 0, y: 0, groundY: 0, scale: 1 };

function makeSkeletonPool() {
  return {
    s: 1, gx: 0, gy: 0, shCx: 0, shW: 8, headR: 4,
    ux: 0, uy: -1, rx: 1, ry: 0, midTx: 0, midTy: 0,
    minY: 0, maxY: 0,
    px: 0, py: 0, nx: 0, ny: 0, hx: 0, hy: 0,
    shLx: 0, shLy: 0, shRx: 0, shRy: 0,
    elLx: 0, elLy: 0, elRx: 0, elRy: 0,
    haLx: 0, haLy: 0, haRx: 0, haRy: 0,
    hpLx: 0, hpLy: 0, hpRx: 0, hpRy: 0,
    knLx: 0, knLy: 0, knRx: 0, knRy: 0,
    ftLx: 0, ftLy: 0, ftRx: 0, ftRy: 0
  };
}
var _gkSk = makeSkeletonPool();
var _stSk = makeSkeletonPool();

function spawnFx(x, y, color, count) {
  var i, s = 0, a, sp, pt;
  for (i = 0; i < MAX_FX && s < count; i++) {
    pt = fxPool[i];
    if (!pt.active) {
      a = (6.2831853 * s) / count + FM.random() * 0.5;
      sp = 1.2 + FM.random() * 3.0;
      pt.active = true;
      pt.x = x; pt.y = y;
      pt.vx = FM.cos(a) * sp;
      pt.vy = FM.sin(a) * sp;
      pt.life = 1.0;
      pt.color = color;
      s++;
    }
  }
}

function addScore(pts) {
  score += pts;
  if (score > bestScore) {
    bestScore = score;
    saveBestScore();
  }
}

function spawnBonusTarget() {
  var side = (FM.random() < 0.5) ? -1 : 1;
  bonusTarget.active = true;
  bonusTarget.wx = side * (0.56 + FM.random() * 0.22);
  bonusTarget.wz = 0.58 + FM.random() * 0.24;
}

function clearTrail() {
  var i;
  for (i = 0; i < MAX_TRAIL; i++) trailPool[i].active = false;
}

function setupShot() {
  gameState = STATE_AIM;
  ball.wx = 0; ball.wy = 1.0; ball.wz = 0;
  ball.vwx = 0; ball.vwy = 0; ball.vwz = 0;
  ball.spinSide = 0;
  ball.topSpin = 0;
  ball.hitCooldown = 0;
  ball.touchedKeeper = false;
  ball.checkedLine = false;
  ball.scored = false;
  ball.fire = (streak >= 2);
  clearTrail();

  striker.wx = -0.30;
  striker.wy = 1.25;
  striker.runTimer = 0;
  striker.kickTimer = 0;

  keeper.wx = 0; keeper.wz = 0; keeper.vwz = 0;
  keeper.diveDir = 0; keeper.diveAmt = 0;
  keeper.reacted = false;

  powerGauge.charging = false;
  powerGauge.val = 0.78;
  powerGauge.dir = 1;

  windX = (roundNum === 1) ? 0 : ((FM.random() * 2 - 1) * Math.min(0.9, 0.35 + (roundNum - 2) * 0.2));

  aim.wx = clamp(aim.wx, -1.05, 1.05);
  aim.wz = clamp(aim.wz, 0.10, 1.06);
  spawnBonusTarget();
}

function setupRound(rnd) {
  roundNum = rnd;
  shotIdx = 0;
  goalsInRound = 0;
  goalTarget = Math.min(5, 2 + rnd);
  var i;
  for (i = 0; i < 5; i++) shotMarks[i] = 0;
  for (i = 0; i < MAX_FX; i++) fxPool[i].active = false;
  aim.wx = 0;
  aim.wz = 0.45;
  lastShotKmh = 0;
  setupShot();
}

function startNewGame() {
  score = 0;
  streak = 0;
  isPaused = false;
  shootLockUntil = nowMs() + 260;
  setupRound(1);
}

function startRunUp(targetWx, targetWz, pwr, curveHint) {
  if (gameState !== STATE_AIM || isPaused) return;
  gameState = STATE_RUNUP;
  powerGauge.charging = false;
  pendingShot.wx = targetWx;
  pendingShot.wz = targetWz;
  pendingShot.pwr = pwr;
  pendingShot.curve = curveHint || 0;
  striker.runTimer = 0.32;
  striker.aimDir = clamp(targetWx, -1, 1);
}

function launchBall() {
  gameState = STATE_FLIGHT;
  striker.kickTimer = 0.42;

  var p = clamp(pendingShot.pwr, 0.40, 1.0);
  lastShotKmh = Math.round(lerp(68, 126, p));

  var speedWy = lerp(1.38, 2.45, p);
  var flightT = 1.0 / speedWy;
  var grav = 2.65;

  var loftExtra = (p > 0.90 && pendingShot.wz > 0.72) ? (p - 0.90) * 1.15 : 0;
  var finalWz = clamp(pendingShot.wz + loftExtra, 0.08, 1.18);

  ball.wx = 0;
  ball.wy = 1.0;
  ball.wz = 0.02;
  ball.vwy = -speedWy;
  ball.spinSide = pendingShot.curve;
  ball.topSpin = (p > 0.75) ? 0.35 : 0;
  ball.vwx = (pendingShot.wx - ball.wx - 0.5 * ball.spinSide * flightT * flightT) / flightT;
  ball.vwz = (finalWz + 0.5 * (grav + ball.topSpin) * flightT * flightT) / flightT;
  ball.flightTime = 0;

  projectWorld(0, 1.0, 0, _p0);
  spawnFx(_p0.x, _p0.groundY, C_TURF_LINE, 5);
  spawnFx(_p0.x, _p0.groundY, C_TURF_WORN, 4);

  keeper.reacted = false;
  keeper.reactTimer = Math.max(0.07, 0.20 - (roundNum - 1) * 0.032);
  var noise = (FM.random() - 0.5) * Math.max(0.42, 1.32 - (roundNum - 1) * 0.22);
  keeper.targetWx = clamp(pendingShot.wx + noise, -0.82, 0.82);
  keeper.targetWz = clamp(finalWz * 0.76, 0.14, 0.76);
}

function finishShot(isGoal, msg, col) {
  resultText = msg;
  resultColor = col;
  resultTimer = 1.45;
  shotMarks[shotIdx] = isGoal ? 1 : -1;
  if (isGoal) {
    goalsInRound++;
    streak++;
    crowdCheerTimer = 1.3;
    camShake = 0.22;
  } else {
    streak = 0;
  }
  gameState = STATE_RESULT;
}

/* ---------------------------------------------------------
   6. REALISTIC SIMULATION STEP
   --------------------------------------------------------- */
function stepBallContainment(dt, grav) {
  ball.vwx *= (1.0 - 0.18 * dt);
  ball.vwy *= (1.0 - 0.15 * dt);
  ball.vwz -= grav * dt;

  ball.wx += ball.vwx * dt;
  ball.wy += ball.vwy * dt;
  ball.wz += ball.vwz * dt;
  ball.spin += (ball.vwy * -9 + ball.spinSide * 6) * dt;

  if (ball.wz <= 0) {
    ball.wz = 0;
    if (ball.vwz < -0.25) {
      ball.vwz = -ball.vwz * 0.52;
      ball.vwx *= 0.80;
      ball.vwy *= 0.78;
      projectWorld(ball.wx, ball.wy, 0, _p0);
      spawnFx(_p0.x, _p0.groundY, C_TURF_WORN, 3);
    } else {
      ball.vwz = 0;
      ball.vwx *= (1.0 - 2.4 * dt);
      ball.vwy *= (1.0 - 2.4 * dt);
    }
  }

  if (ball.scored) {
    if (ball.wy < -0.20) {
      ball.wy = -0.20;
      ball.vwy = Math.abs(ball.vwy) * 0.20;
      ball.vwx *= 0.45;
      ball.vwz *= 0.50;
    }
    if (ball.wx < -0.90) {
      ball.wx = -0.90;
      ball.vwx = Math.abs(ball.vwx) * 0.35;
    } else if (ball.wx > 0.90) {
      ball.wx = 0.90;
      ball.vwx = -Math.abs(ball.vwx) * 0.35;
    }
  }
}

function updateKeeperDive(dt) {
  if (!keeper.reacted) {
    keeper.reactTimer -= dt;
    if (keeper.reactTimer <= 0) {
      keeper.reacted = true;
      keeper.diveDir = (keeper.targetWx > keeper.wx) ? 1 : ((keeper.targetWx < keeper.wx) ? -1 : 0);
      keeper.vwz = clamp(keeper.targetWz * 2.8, 0.6, 1.8);
    }
  } else {
    var kSpeed = 1.25 + (roundNum - 1) * 0.24;
    var kDiff = keeper.targetWx - keeper.wx;
    if (Math.abs(kDiff) > 0.02) {
      keeper.wx += clamp(kDiff * 6.2, -kSpeed, kSpeed) * dt;
    }
    keeper.wz += keeper.vwz * dt;
    keeper.vwz -= 2.8 * dt;
    if (keeper.wz <= 0) {
      keeper.wz = 0;
      keeper.vwz = 0;
    }
    keeper.diveAmt = Math.min(1.0, keeper.diveAmt + dt * 5.6);
  }
}

function updateSimulation(dt) {
  var i, pt;
  for (i = 0; i < MAX_FX; i++) {
    pt = fxPool[i];
    if (!pt.active) continue;
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.vy += 2.2 * dt;
    pt.life -= dt * 1.8;
    if (pt.life <= 0) pt.active = false;
  }

  var targetTilt = is3DMode ? 1.0 : 0.0;
  camTilt += (targetTilt - camTilt) * Math.min(1, dt * 8.0);
  if (Math.abs(targetTilt - camTilt) < 0.005) camTilt = targetTilt;

  if (netRipple > 0) netRipple = Math.max(0, netRipple - dt * 1.45);
  if (postFlash > 0) postFlash = Math.max(0, postFlash - dt * 2.5);
  if (crowdCheerTimer > 0) crowdCheerTimer = Math.max(0, crowdCheerTimer - dt);
  if (striker.kickTimer > 0) striker.kickTimer = Math.max(0, striker.kickTimer - dt);

  if (camShake > 0) {
    camShake = Math.max(0, camShake - dt);
    var mag = camShake * 15;
    camShakeX = (FM.random() - 0.5) * mag;
    camShakeY = (FM.random() - 0.5) * mag;
  } else {
    camShakeX = 0;
    camShakeY = 0;
  }

  if (isPaused) return;

  if (gameState === STATE_ROUND_CLEAR) {
    resultTimer -= dt;
    if (resultTimer <= 0) setupRound(roundNum + 1);
    return;
  }

  if (gameState === STATE_RESULT) {
    stepBallContainment(dt, 2.65);
    if (keeper.wz > 0) updateKeeperDive(dt);

    resultTimer -= dt;
    if (resultTimer <= 0) {
      shotIdx++;
      if (shotIdx >= 5) {
        if (goalsInRound >= goalTarget) {
          addScore(100 * roundNum);
          resultText = "ROUND " + roundNum + " WON!";
          resultColor = C_GOLD;
          resultTimer = 1.5;
          gameState = STATE_ROUND_CLEAR;
        } else {
          gameState = STATE_GAME_OVER;
        }
      } else {
        setupShot();
      }
    }
    return;
  }

  if (gameState === STATE_AIM) {
    aim.wx = clamp(aim.wx + aim.dx * 1.25 * dt, -1.08, 1.08);
    aim.wz = clamp(aim.wz + aim.dz * 1.05 * dt, 0.08, 1.08);
    camPanX += (-aim.wx * 18 - camPanX) * Math.min(1, dt * 5.0);

    keeper.idlePhase += dt * (2.6 + roundNum * 0.45);
    keeper.wx = FM.sin(keeper.idlePhase) * 0.24;

    if (powerGauge.charging) {
      powerGauge.val += powerGauge.dir * 1.35 * dt;
      if (powerGauge.val >= 1.0) { powerGauge.val = 1.0; powerGauge.dir = -1; }
      else if (powerGauge.val <= 0.35) { powerGauge.val = 0.35; powerGauge.dir = 1; }
    }
    return;
  }

  if (gameState === STATE_RUNUP) {
    striker.runTimer -= dt;
    var rProg = 1.0 - clamp(striker.runTimer / 0.32, 0, 1);
    striker.wx = lerp(-0.30, -0.14, rProg);
    striker.wy = lerp(1.25, 1.03, rProg);
    if (striker.runTimer <= 0) {
      launchBall();
    }
    return;
  }

  if (gameState === STATE_FLIGHT) {
    var grav = 2.65;
    ball.flightTime += dt;
    if (ball.hitCooldown > 0) ball.hitCooldown = Math.max(0, ball.hitCooldown - dt);

    if (ball.wy > 0.50 && aim.dx !== 0) {
      ball.spinSide = clamp(ball.spinSide + aim.dx * 2.0 * dt, -1.5, 1.5);
    }
    var windPush = (ball.wz > 0.25) ? (windX * 0.38) : 0;
    ball.vwx += (ball.spinSide + windPush) * dt;
    ball.vwz -= ball.topSpin * dt;

    stepBallContainment(dt, grav);

    trailTick++;
    if ((trailTick & 1) === 0) {
      for (i = MAX_TRAIL - 1; i > 0; i--) {
        trailPool[i].active = trailPool[i - 1].active;
        trailPool[i].wx = trailPool[i - 1].wx;
        trailPool[i].wy = trailPool[i - 1].wy;
        trailPool[i].wz = trailPool[i - 1].wz;
      }
      trailPool[0].active = true;
      trailPool[0].wx = ball.wx;
      trailPool[0].wy = ball.wy;
      trailPool[0].wz = ball.wz;
    }

    camPanX += (-ball.wx * 26 - camPanX) * Math.min(1, dt * 6.0);
    updateKeeperDive(dt);

    if (!ball.touchedKeeper && ball.wy <= 0.07 && ball.wy >= -0.02 && ball.vwy < 0) {
      var kCenterZ = keeper.wz * 0.65 + 0.24;
      var kReachX = 0.24 + keeper.diveAmt * 0.13;
      var kReachZ = 0.44;
      var dxK = ball.wx - keeper.wx;
      var dzK = ball.wz - kCenterZ;

      if (Math.abs(dxK) <= kReachX && Math.abs(dzK) <= kReachZ) {
        ball.touchedKeeper = true;
        projectWorld(ball.wx, 0.04, ball.wz, _p0);
        spawnFx(_p0.x, _p0.y, C_GK_GLOVE, 12);
        camShake = 0.14;

        if (Math.abs(dxK) > kReachX * 0.72) {
          ball.vwx += (dxK >= 0 ? 0.55 : -0.55);
          ball.vwy *= 0.62;
          ball.vwz += 0.35;
        } else {
          ball.vwy = 0.85;
          ball.vwx = (dxK >= 0 ? 0.55 : -0.55);
          ball.vwz = 0.55;
          finishShot(false, "SAVED!", C_RED);
          return;
        }
      }
    }

    if (ball.hitCooldown <= 0 && Math.abs(ball.wy) < 0.09) {
      var pIdx, postWx, dxP, dyP, dSqP, dP, nxP, nyP, dotP;
      for (pIdx = -1; pIdx <= 1; pIdx += 2) {
        postWx = pIdx * 0.95;
        if (ball.wz <= 1.03) {
          dxP = ball.wx - postWx;
          dyP = ball.wy;
          dSqP = dxP * dxP + dyP * dyP;
          if (dSqP < 0.068 * 0.068 && dSqP > 0.00001) {
            dP = FM.sqrt(dSqP);
            nxP = dxP / dP;
            nyP = dyP / dP;
            dotP = ball.vwx * nxP + ball.vwy * nyP;
            if (dotP < 0) {
              ball.vwx = (ball.vwx - 2 * dotP * nxP) * 0.72;
              ball.vwy = (ball.vwy - 2 * dotP * nyP) * 0.72;
              ball.hitCooldown = 0.15;
              postFlash = 0.55;
              camShake = 0.28;
              projectWorld(postWx, 0.0, ball.wz, _p0);
              spawnFx(_p0.x, _p0.y, C_WHITE, 14);
            }
          }
        }
      }

      if (Math.abs(ball.wx) <= 1.01) {
        var dyB = ball.wy;
        var dzB = ball.wz - 0.98;
        var dSqB = dyB * dyB + dzB * dzB;
        if (dSqB < 0.062 * 0.062 && dSqB > 0.00001) {
          var dB = FM.sqrt(dSqB);
          var nyB = dyB / dB;
          var nzB = dzB / dB;
          var dotB = ball.vwy * nyB + ball.vwz * nzB;
          if (dotB < 0) {
            ball.vwy = (ball.vwy - 2 * dotB * nyB) * 0.72;
            ball.vwz = (ball.vwz - 2 * dotB * nzB) * 0.72;
            ball.hitCooldown = 0.15;
            postFlash = 0.55;
            camShake = 0.28;
            projectWorld(ball.wx, 0.0, 0.98, _p0);
            spawnFx(_p0.x, _p0.y, C_WHITE, 14);
          }
        }
      }
    }

    if (!ball.scored && ball.wy <= -0.04 && Math.abs(ball.wx) < 0.91 && ball.wz >= 0 && ball.wz < 0.95) {
      ball.scored = true;
      netRipple = 1.0;
      netHitWx = ball.wx;
      netHitWz = ball.wz;
      var isTopBin = bonusTarget.active &&
        (Math.abs(ball.wx - bonusTarget.wx) < 0.28) &&
        (Math.abs(ball.wz - bonusTarget.wz) < 0.28);
      var pts = isTopBin ? 150 : 50;
      if (streak > 0) pts += streak * 25;
      if (ball.hitCooldown > 0) pts += 40;
      addScore(pts);

      projectWorld(ball.wx, -0.04, ball.wz, _p0);
      spawnFx(_p0.x, _p0.y, isTopBin ? C_GOLD : C_GREEN, 22);
      var gMsg = (ball.hitCooldown > 0 ? "IN OFF POST +" : (isTopBin ? "TOP BIN +" : "GOAL +")) + pts;
      finishShot(true, gMsg, isTopBin ? C_GOLD : C_GREEN);
      return;
    }

    if (!ball.scored) {
      if (ball.wy <= -0.26 || Math.abs(ball.wx) > 1.65) {
        finishShot(false, ball.wz >= 0.94 ? "OVER BAR!" : "WIDE!", C_RED);
        return;
      }
      if (ball.vwy > 0.08 && ball.wy > 0.15) {
        finishShot(false, (postFlash > 0) ? "OFF THE WOODWORK!" : "SAVED!", (postFlash > 0) ? C_GOLD : C_RED);
        return;
      }
      if (ball.flightTime > 2.2) {
        finishShot(false, "MISS!", C_RED);
      }
    }
  }
}

/* ---------------------------------------------------------
   7. PRE-PROJECTED SLICED STADIUM, GOAL, KEEPER & STRIKER
   --------------------------------------------------------- */
var _bd = { horizonY: 100, skyH: 50, bandH: 8, standTop: 76, adY: 94, adScroll: 0, jumpAmp: 0.6, flTop: 27, flX0: 44, flX1: 275 };

var TURF_BANDS = 9;
var _turf = [];
(function initTurf() {
  var b;
  for (b = 0; b < TURF_BANDS; b++) {
    _turf.push({ y0: 0, y1: 0, col: C_TURF_A });
  }
})();

var _pitchPts = {
  wornX: 0, wornY: 0, wornRx: 20, wornRy: 4,
  sh0x: 0, sh0y: 0, sh1x: 0, sh1y: 0, sh2x: 0, sh2y: 0, sh3x: 0, sh3y: 0,
  gl0x: 0, gl0y: 0, gl1x: 0, gl1y: 0,
  b6: [0, 0, 0, 0, 0, 0, 0, 0],
  b18: [0, 0, 0, 0, 0, 0, 0, 0],
  arcX: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  arcY: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  psX: 0, psY: 0,
  cf0x: 0, cf0y: 0, cf0ty: 0,
  cf1x: 0, cf1y: 0, cf1ty: 0,
  flagBias: 6, fWave: 0
};

var _gp = [];
(function initGp() {
  var i;
  for (i = 0; i < 8; i++) _gp.push({ x: 0, y: 0 });
})();

var _goalScr = {
  minY: 0, maxY: 0, ripOsc: 0, postC: C_POST_HI, postRim: C_POST_SHD,
  bx: 0, by: 0, br: 6
};

var _ballScr = {
  px: 0, py: 0, pgy: 0, pr: 8, shRx: 8, shRy: 3, minY: 0, maxY: 0,
  spX: 0, spY: 0, sp2X: 0, sp2Y: 0, sp3X: 0, sp3Y: 0
};

var _aimScr = { px: 0, py: 0, r: 8, col: C_CYAN };

function prepareGoalkeeper(now) {
  projectWorld(keeper.wx, 0.04, keeper.wz, _p0);
  var s = _p0.scale * (SCREEN_H / 240);
  var gx = _p0.x;
  var gy = _p0.groundY;
  var feetBaseY = _p0.y;

  var dive = keeper.diveAmt;
  var dDir = keeper.diveDir || 1;
  var crouch = (gameState === STATE_AIM) ? Math.abs(FM.sin(now * 0.009)) * 1.8 * s : 0;

  var legLen = 13.0 * s;
  var pelvisY = feetBaseY - lerp(legLen - 2.0 * s - crouch, 5.5 * s, dive);
  var pelvisX = gx;

  var idleSway = (gameState === STATE_AIM) ? FM.sin(now * 0.005) * 0.06 : 0;
  var bodyRot = lerp(idleSway, dDir * 1.36, dive);

  var spAng = bodyRot - 1.5707963;
  var ux = FM.cos(spAng), uy = FM.sin(spAng);
  var rx = -uy, ry = ux;

  var sk = _gkSk;
  sk.s = s; sk.gx = gx; sk.gy = gy;
  sk.ux = ux; sk.uy = uy; sk.rx = rx; sk.ry = ry;

  var spineLen = 13.5 * s;
  sk.px = pelvisX; sk.py = pelvisY;
  sk.nx = pelvisX + ux * spineLen;
  sk.ny = pelvisY + uy * spineLen;
  sk.hx = sk.nx + ux * (5.2 * s);
  sk.hy = sk.ny + uy * (5.2 * s);

  var shHalf = 5.8 * s;
  var hpHalf = 3.6 * s;
  sk.shLx = sk.nx - rx * shHalf; sk.shLy = sk.ny - ry * shHalf;
  sk.shRx = sk.nx + rx * shHalf; sk.shRy = sk.ny + ry * shHalf;
  sk.hpLx = sk.px - rx * hpHalf; sk.hpLy = sk.py - ry * hpHalf;
  sk.hpRx = sk.px + rx * hpHalf; sk.hpRy = sk.py + ry * hpHalf;

  var thighLen = 7.0 * s;
  var shinLen  = 6.8 * s;
  var downAng = bodyRot + 1.5707963;

  var thLAng = lerp(downAng + 0.36, downAng + dDir * 0.14, dive);
  var shLAng = lerp(downAng - 0.18, downAng + dDir * 0.36, dive);
  var thRAng = lerp(downAng - 0.36, downAng - dDir * 0.12, dive);
  var shRAng = lerp(downAng + 0.18, downAng - dDir * 0.08, dive);

  sk.knLx = sk.hpLx + FM.cos(thLAng) * thighLen;
  sk.knLy = sk.hpLy + FM.sin(thLAng) * thighLen;
  sk.ftLx = sk.knLx + FM.cos(shLAng) * shinLen;
  sk.ftLy = sk.knLy + FM.sin(shLAng) * shinLen;

  sk.knRx = sk.hpRx + FM.cos(thRAng) * thighLen;
  sk.knRy = sk.hpRy + FM.sin(thRAng) * thighLen;
  sk.ftRx = sk.knRx + FM.cos(shRAng) * shinLen;
  sk.ftRy = sk.knRy + FM.sin(shRAng) * shinLen;

  var uArmLen = 6.8 * s;
  var fArmLen = 6.4 * s;
  var uArmLAng = lerp(downAng + 0.72, spAng - 0.20, dive);
  var fArmLAng = lerp(spAng + 0.35,   spAng - 0.06, dive);
  var uArmRAng = lerp(downAng - 0.72, spAng + 0.20, dive);
  var fArmRAng = lerp(spAng - 0.35,   spAng + 0.06, dive);

  sk.elLx = sk.shLx + FM.cos(uArmLAng) * uArmLen;
  sk.elLy = sk.shLy + FM.sin(uArmLAng) * uArmLen;
  sk.haLx = sk.elLx + FM.cos(fArmLAng) * fArmLen;
  sk.haLy = sk.elLy + FM.sin(fArmLAng) * fArmLen;

  sk.elRx = sk.shRx + FM.cos(uArmRAng) * uArmLen;
  sk.elRy = sk.shRy + FM.sin(uArmRAng) * uArmLen;
  sk.haRx = sk.elRx + FM.cos(fArmRAng) * fArmLen;
  sk.haRy = sk.elRy + FM.sin(fArmRAng) * fArmLen;

  sk.shCx = (sk.hx + sk.ftLx + sk.ftRx) / 3;
  sk.shW = Math.max(8, Math.round(lerp(9 * s, 21 * s, dive)));
  sk.headR = Math.max(3, Math.round(4.6 * s));

  sk.minY = Math.min(sk.hy - sk.headR - 2, Math.min(sk.haLy, sk.haRy) - 5 * s) - 2;
  sk.maxY = Math.max(gy + 5 * s, Math.max(sk.ftLy, sk.ftRy) + 4 * s) + 2;
}

function prepareStriker() {
  projectWorld(striker.wx, striker.wy, 0.0, _p0);
  var s = _p0.scale * (SCREEN_H / 240);
  var gx = _p0.x;
  var gy = _p0.groundY;

  var bodyRot = 0;
  var thLAng, shLAng, thRAng, shRAng;
  var uArmLAng, fArmLAng, uArmRAng, fArmRAng;
  var pelvLift = 0;
  var downAng = 1.5707963;

  if (gameState === STATE_RUNUP) {
    var rp = 1.0 - clamp(striker.runTimer / 0.32, 0, 1);
    var stride = FM.sin(rp * 9.42);
    pelvLift = Math.abs(stride) * 2.2 * s;
    bodyRot = striker.aimDir * 0.16;
    downAng = bodyRot + 1.5707963;

    if (rp > 0.72) {
      var back = (rp - 0.72) / 0.28;
      thLAng = downAng + 0.12; shLAng = downAng + 0.15;
      thRAng = downAng + 0.55 * back; shRAng = downAng + 1.25 * back;
      uArmLAng = downAng + 0.75 * back; fArmLAng = uArmLAng - 0.55;
      uArmRAng = downAng - 0.35; fArmRAng = uArmRAng - 0.45;
    } else {
      thLAng = downAng - stride * 0.48; shLAng = thLAng + 0.35;
      thRAng = downAng + stride * 0.48; shRAng = thRAng + 0.35;
      uArmLAng = downAng + stride * 0.55 + 0.25; fArmLAng = uArmLAng - 0.65;
      uArmRAng = downAng - stride * 0.55 - 0.25; fArmRAng = uArmRAng - 0.65;
    }
  } else if (striker.kickTimer > 0) {
    var kp = 1.0 - (striker.kickTimer / 0.42);
    var whip = FM.sin(kp * 3.14159);
    bodyRot = -0.22 + striker.aimDir * 0.18;
    downAng = bodyRot + 1.5707963;
    pelvLift = whip * 1.5 * s;

    thLAng = downAng + 0.18; shLAng = downAng + 0.08;
    thRAng = downAng - 0.85 * whip;
    shRAng = thRAng + 0.22 * (1.0 - whip);

    uArmLAng = downAng + 0.95 * whip + 0.35; fArmLAng = uArmLAng - 0.25;
    uArmRAng = downAng - 0.45; fArmRAng = uArmRAng - 0.55;
  } else {
    bodyRot = striker.aimDir * 0.06;
    downAng = bodyRot + 1.5707963;
    thLAng = downAng + 0.22; shLAng = downAng - 0.08;
    thRAng = downAng - 0.22; shRAng = downAng + 0.08;
    uArmLAng = downAng + 0.32; fArmLAng = uArmLAng - 0.35;
    uArmRAng = downAng - 0.32; fArmRAng = uArmRAng - 0.35;
  }

  var spAng = bodyRot - 1.5707963;
  var ux = FM.cos(spAng), uy = FM.sin(spAng);
  var rx = -uy, ry = ux;

  var sk = _stSk;
  sk.s = s; sk.gx = gx; sk.gy = gy;
  sk.ux = ux; sk.uy = uy; sk.rx = rx; sk.ry = ry;

  var legHeight = 13.5 * s;
  sk.px = gx;
  sk.py = gy - legHeight - pelvLift;

  var spineLen = 14.5 * s;
  sk.nx = sk.px + ux * spineLen;
  sk.ny = sk.py + uy * spineLen;
  sk.hx = sk.nx + ux * (5.4 * s);
  sk.hy = sk.ny + uy * (5.4 * s);

  var shHalf = 6.2 * s;
  var hpHalf = 3.8 * s;
  sk.shLx = sk.nx - rx * shHalf; sk.shLy = sk.ny - ry * shHalf;
  sk.shRx = sk.nx + rx * shHalf; sk.shRy = sk.ny + ry * shHalf;
  sk.hpLx = sk.px - rx * hpHalf; sk.hpLy = sk.py - ry * hpHalf;
  sk.hpRx = sk.px + rx * hpHalf; sk.hpRy = sk.py + ry * hpHalf;

  var thighLen = 7.4 * s;
  var shinLen  = 7.2 * s;
  sk.knLx = sk.hpLx + FM.cos(thLAng) * thighLen;
  sk.knLy = sk.hpLy + FM.sin(thLAng) * thighLen;
  sk.ftLx = sk.knLx + FM.cos(shLAng) * shinLen;
  sk.ftLy = sk.knLy + FM.sin(shLAng) * shinLen;

  sk.knRx = sk.hpRx + FM.cos(thRAng) * thighLen;
  sk.knRy = sk.hpRy + FM.sin(thRAng) * thighLen;
  sk.ftRx = sk.knRx + FM.cos(shRAng) * shinLen;
  sk.ftRy = sk.knRy + FM.sin(shRAng) * shinLen;

  var uArmLen = 7.0 * s;
  var fArmLen = 6.6 * s;
  sk.elLx = sk.shLx + FM.cos(uArmLAng) * uArmLen;
  sk.elLy = sk.shLy + FM.sin(uArmLAng) * uArmLen;
  sk.haLx = sk.elLx + FM.cos(fArmLAng) * fArmLen;
  sk.haLy = sk.elLy + FM.sin(fArmLAng) * fArmLen;

  sk.elRx = sk.shRx + FM.cos(uArmRAng) * uArmLen;
  sk.elRy = sk.shRy + FM.sin(uArmRAng) * uArmLen;
  sk.haRx = sk.elRx + FM.cos(fArmRAng) * fArmLen;
  sk.haRy = sk.elRy + FM.sin(fArmRAng) * fArmLen;

  sk.midTx = (sk.nx + sk.px) * 0.5;
  sk.midTy = (sk.ny + sk.py) * 0.5;
  sk.headR = Math.max(3, Math.round(4.8 * s));

  sk.minY = sk.hy - sk.headR - 2;
  sk.maxY = Math.max(gy + 5 * s, Math.max(sk.ftLy, sk.ftRy) + 4 * s) + 2;
}

function prepareSceneFrame(now) {
  // 1. Backdrop
  var top2D = HUD_H + Math.round(SCREEN_H * 0.25);
  var top3D = HUD_H + Math.round(SCREEN_H * 0.34);
  _bd.horizonY = Math.round(lerp(top2D, top3D, camTilt) + camShakeY);
  _bd.skyH = Math.max(0, _bd.horizonY - HUD_H - 22);
  _bd.bandH = Math.max(1, Math.ceil(_bd.skyH / 6));
  _bd.standTop = Math.max(HUD_H, _bd.horizonY - 24);
  _bd.adY = Math.max(HUD_H, _bd.horizonY - 6);
  _bd.adScroll = ((now * 0.03) | 0) % 48;
  _bd.jumpAmp = (crowdCheerTimer > 0) ? 2.6 : 0.6;
  _bd.flTop = HUD_H + 5;
  _bd.flX0 = Math.round(SCREEN_W * 0.14) + ((camPanX * 0.2) | 0);
  _bd.flX1 = Math.round(SCREEN_W * 0.86) + ((camPanX * 0.2) | 0);

  // 2. Pitch stripes & markings
  var b, y0, y1;
  for (b = 0; b < TURF_BANDS; b++) {
    y0 = lerp(-0.24, 1.16, b / TURF_BANDS);
    y1 = lerp(-0.24, 1.16, (b + 1) / TURF_BANDS);
    projectWorld(0, y0, 0, _p0);
    projectWorld(0, y1, 0, _p1);
    _turf[b].y0 = _p0.groundY;
    _turf[b].y1 = _p1.groundY;
    _turf[b].col = (b & 1) ? C_TURF_A : C_TURF_B;
  }

  projectWorld(0, 0.09, 0, _p0);
  _pitchPts.wornX = _p0.x;
  _pitchPts.wornY = _p0.groundY;
  _pitchPts.wornRx = Math.round(28 * _p0.scale);
  _pitchPts.wornRy = Math.max(2, Math.round(5 * _p0.scale));

  projectWorld(-0.95, 0.0, 0.0, _p0);
  projectWorld(-0.82, -0.15, 0.0, _p1);
  projectWorld( 1.08, -0.15, 0.0, _p2);
  projectWorld( 0.95, 0.0, 0.0, _p3);
  _pitchPts.sh0x = _p0.x; _pitchPts.sh0y = _p0.groundY;
  _pitchPts.sh1x = _p1.x; _pitchPts.sh1y = _p1.groundY;
  _pitchPts.sh2x = _p2.x; _pitchPts.sh2y = _p2.groundY;
  _pitchPts.sh3x = _p3.x; _pitchPts.sh3y = _p3.groundY;

  projectWorld(-2.3, 0.0, 0, _p0);
  projectWorld( 2.3, 0.0, 0, _p1);
  _pitchPts.gl0x = _p0.x; _pitchPts.gl0y = _p0.groundY;
  _pitchPts.gl1x = _p1.x; _pitchPts.gl1y = _p1.groundY;

  projectWorld(-1.25, 0.0, 0, _p0);
  projectWorld(-1.25, 0.34, 0, _p1);
  projectWorld( 1.25, 0.34, 0, _p2);
  projectWorld( 1.25, 0.0, 0, _p3);
  _pitchPts.b6[0] = _p0.x; _pitchPts.b6[1] = _p0.groundY;
  _pitchPts.b6[2] = _p1.x; _pitchPts.b6[3] = _p1.groundY;
  _pitchPts.b6[4] = _p2.x; _pitchPts.b6[5] = _p2.groundY;
  _pitchPts.b6[6] = _p3.x; _pitchPts.b6[7] = _p3.groundY;

  projectWorld(-1.85, 0.0, 0, _p0);
  projectWorld(-1.85, 0.92, 0, _p1);
  projectWorld( 1.85, 0.92, 0, _p2);
  projectWorld( 1.85, 0.0, 0, _p3);
  _pitchPts.b18[0] = _p0.x; _pitchPts.b18[1] = _p0.groundY;
  _pitchPts.b18[2] = _p1.x; _pitchPts.b18[3] = _p1.groundY;
  _pitchPts.b18[4] = _p2.x; _pitchPts.b18[5] = _p2.groundY;
  _pitchPts.b18[6] = _p3.x; _pitchPts.b18[7] = _p3.groundY;

  var a, ang;
  for (a = 0; a <= 8; a++) {
    ang = lerp(-1.1, 1.1, a / 8);
    projectWorld(FM.sin(ang) * 0.65, 0.92 + FM.cos(ang) * 0.16, 0, _p0);
    _pitchPts.arcX[a] = _p0.x;
    _pitchPts.arcY[a] = _p0.groundY;
  }

  projectWorld(0, 1.0, 0, _p0);
  _pitchPts.psX = _p0.x;
  _pitchPts.psY = _p0.groundY;

  _pitchPts.flagBias = (windX === 0) ? 6 : (windX > 0 ? 7 : -7);
  _pitchPts.fWave = FM.sin(now * (0.008 + Math.abs(windX) * 0.01)) * 2.5;
  projectWorld(-1.98, 0.0, 0.0, _p0);
  projectWorld(-1.98, 0.0, 0.25, _p1);
  _pitchPts.cf0x = _p0.x; _pitchPts.cf0y = _p0.groundY; _pitchPts.cf0ty = _p1.y;
  projectWorld(1.98, 0.0, 0.0, _p0);
  projectWorld(1.98, 0.0, 0.25, _p1);
  _pitchPts.cf1x = _p0.x; _pitchPts.cf1y = _p0.groundY; _pitchPts.cf1ty = _p1.y;

  // 3. Goal Cage
  _goalScr.ripOsc = (netRipple > 0) ? FM.sin(now * 0.045) * netRipple * 5.0 : 0;
  var flash = (postFlash > 0 && (((now / 60) | 0) & 1));
  _goalScr.postC = flash ? C_GOLD : C_POST_HI;
  _goalScr.postRim = flash ? C_RED : C_POST_SHD;

  projectWorld(-0.95, 0.0,  0.0, _gp[0]);
  projectWorld(-0.95, 0.0,  1.0, _gp[1]);
  projectWorld( 0.95, 0.0,  1.0, _gp[2]);
  projectWorld( 0.95, 0.0,  0.0, _gp[3]);
  projectWorld(-0.95, -0.22, 0.0, _gp[4]);
  projectWorld(-0.95, -0.22, 0.96, _gp[5]);
  projectWorld( 0.95, -0.22, 0.96, _gp[6]);
  projectWorld( 0.95, -0.22, 0.0, _gp[7]);

  _goalScr.minY = Math.min(_gp[1].y, _gp[5].y) - 6;
  _goalScr.maxY = Math.max(_gp[0].y, _gp[4].y) + 6;

  if (bonusTarget.active && gameState === STATE_AIM) {
    projectWorld(bonusTarget.wx, -0.02, bonusTarget.wz, _p0);
    _goalScr.bx = _p0.x;
    _goalScr.by = _p0.y;
    _goalScr.br = Math.max(5, Math.round((8 + FM.sin(now * 0.008) * 1.5) * _p0.scale));
  }

  // 4. Keeper, Striker, Ball, Trail, Aim
  prepareGoalkeeper(now);
  prepareStriker();

  var i, tr;
  if (gameState === STATE_FLIGHT) {
    for (i = 0; i < MAX_TRAIL; i++) {
      tr = trailPool[i];
      if (!tr.active) continue;
      projectWorld(tr.wx, tr.wy, tr.wz, _p0);
      tr.px = _p0.x;
      tr.py = _p0.y;
      tr.pr = Math.max(1, Math.round((8 - i) * _p0.scale));
    }
  }

  projectWorld(ball.wx, ball.wy, ball.wz, _p0);
  var bs = _p0.scale;
  var br = Math.max(3, Math.round(9.5 * bs));
  var shS = clamp(1.0 - ball.wz * 0.45, 0.32, 1.0);
  _ballScr.px = _p0.x;
  _ballScr.py = _p0.y;
  _ballScr.pgy = _p0.groundY;
  _ballScr.pr = br;
  _ballScr.shRx = Math.max(2, br * 1.05 * shS);
  _ballScr.shRy = Math.max(2, br * 0.45 * shS);
  _ballScr.spX = _p0.x + FM.cos(ball.spin) * (br * 0.34);
  _ballScr.spY = _p0.y + FM.sin(ball.spin) * (br * 0.34);
  _ballScr.sp2X = _p0.x + FM.cos(ball.spin + 2.1) * (br * 0.56);
  _ballScr.sp2Y = _p0.y + FM.sin(ball.spin + 2.1) * (br * 0.56);
  _ballScr.sp3X = _p0.x + FM.cos(ball.spin - 2.1) * (br * 0.56);
  _ballScr.sp3Y = _p0.y + FM.sin(ball.spin - 2.1) * (br * 0.56);
  _ballScr.minY = _ballScr.py - br - 4;
  _ballScr.maxY = Math.max(_ballScr.pgy + _ballScr.shRy, _ballScr.py + br) + 4;

  if (gameState === STATE_AIM || gameState === STATE_RUNUP) {
    projectWorld(aim.wx, 0.0, aim.wz, _p0);
    _aimScr.px = _p0.x;
    _aimScr.py = _p0.y;
    _aimScr.col = (gameState === STATE_RUNUP || powerGauge.charging) ? C_GOLD : C_CYAN;
  }
}

function drawStadiumBackdropSlice(now) {
  if (curSliceY >= _bd.horizonY) return;

  var b, by;
  for (b = 0; b < 6; b++) {
    by = HUD_H + b * _bd.bandH;
    if (by >= _bd.horizonY - 22) break;
    gFillRect(0, by, SCREEN_W, Math.min(_bd.bandH + 1, _bd.horizonY - 22 - by), SKY_BANDS[b]);
  }

  var flX = [_bd.flX0, _bd.flX1];
  var flTop = _bd.flTop;
  var i, lx;
  for (i = 0; i < 2; i++) {
    lx = flX[i];
    fillTri(lx, flTop + 4, lx - 34, _bd.horizonY - 20, lx + 34, _bd.horizonY - 20, C_FLOOD_BEAM);
    gFillRect(lx - 1, flTop + 6, 3, Math.max(6, _bd.horizonY - 24 - flTop), C_FLOOD_POLE);
    gFillRect(lx - 10, flTop, 20, 7, C_FLOOD_POLE);
    gFillRect(lx - 8, flTop + 1, 16, 5, C_FLOOD_GLOW);
  }

  var standTop = _bd.standTop;
  if (standTop + 26 >= curSliceY && standTop < curSliceY + curSliceH) {
    gFillRect(0, standTop, SCREEN_W, 4, C_STAND_ROOF);
    gFillRect(0, standTop + 4, SCREEN_W, 9, C_STAND_UPPER);
    gFillRect(0, standTop + 13, SCREEN_W, 6, C_STAND_LOWER);

    var cx, colIdx, jy;
    for (cx = 4; cx < SCREEN_W - 4; cx += 7) {
      colIdx = ((cx / 7) | 0);
      jy = Math.round(FM.sin(now * 0.015 + colIdx * 1.7) * _bd.jumpAmp);
      gFillRect(cx, standTop + 6 + jy, 4, 4, C_CROWD_COLS[colIdx % 5]);
      gFillRect(cx + 2, standTop + 13 - jy, 4, 4, C_CROWD_COLS[(colIdx + 2) % 5]);
    }
  }

  var adY = _bd.adY;
  if (adY + 6 >= curSliceY && adY < curSliceY + curSliceH) {
    var adCols = (crowdCheerTimer > 0) ? [C_GREEN, C_GOLD, C_GREEN] : [C_AD_BLUE, C_AD_RED, C_AD_GOLD];
    var ax;
    for (ax = -_bd.adScroll; ax < SCREEN_W; ax += 48) {
      gFillRect(Math.max(0, ax), adY, Math.min(48, SCREEN_W - ax), 6, adCols[((ax + _bd.adScroll) / 48 | 0) % 3]);
      gDrawFastHLine(Math.max(0, ax), adY, Math.min(48, SCREEN_W - ax), C_WHITE);
    }
  }
}

function drawPitchAndMarkingsSlice() {
  var b, tb, sliceBot = curSliceY + curSliceH;
  for (b = 0; b < TURF_BANDS; b++) {
    tb = _turf[b];
    if (tb.y1 < curSliceY || tb.y0 >= sliceBot) continue;
    gFillRect(0, Math.floor(tb.y0), SCREEN_W, Math.ceil(tb.y1) - Math.floor(tb.y0) + 1, tb.col);
  }

  var pp = _pitchPts;
  fillEllipseFast(pp.wornX, pp.wornY, pp.wornRx, pp.wornRy, C_TURF_WORN);

  gDrawLine(pp.sh0x, pp.sh0y, pp.sh1x, pp.sh1y, C_SHADOW_SOFT);
  gDrawLine(pp.sh1x, pp.sh1y, pp.sh2x, pp.sh2y, C_SHADOW_SOFT);
  gDrawLine(pp.sh3x, pp.sh3y, pp.sh2x, pp.sh2y, C_SHADOW_SOFT);

  gDrawLine(pp.gl0x, pp.gl0y, pp.gl1x, pp.gl1y, C_TURF_LINE);

  gDrawLine(pp.b6[0], pp.b6[1], pp.b6[2], pp.b6[3], C_TURF_LINE);
  gDrawLine(pp.b6[2], pp.b6[3], pp.b6[4], pp.b6[5], C_TURF_LINE);
  gDrawLine(pp.b6[4], pp.b6[5], pp.b6[6], pp.b6[7], C_TURF_LINE);

  gDrawLine(pp.b18[0], pp.b18[1], pp.b18[2], pp.b18[3], C_TURF_LINE);
  gDrawLine(pp.b18[2], pp.b18[3], pp.b18[4], pp.b18[5], C_TURF_LINE);
  gDrawLine(pp.b18[4], pp.b18[5], pp.b18[6], pp.b18[7], C_TURF_LINE);

  var a;
  for (a = 1; a <= 8; a++) {
    gDrawLine(pp.arcX[a - 1], pp.arcY[a - 1], pp.arcX[a], pp.arcY[a], C_TURF_LINE);
  }

  fillEllipseFast(pp.psX, pp.psY, 4, 2, C_TURF_LINE);

  gDrawLine(pp.cf0x, pp.cf0y, pp.cf0x, pp.cf0ty, C_WHITE);
  fillTri(pp.cf0x, pp.cf0ty, pp.cf0x, pp.cf0ty + 4, pp.cf0x + pp.flagBias + pp.fWave, pp.cf0ty + 2, C_RED);

  gDrawLine(pp.cf1x, pp.cf1y, pp.cf1x, pp.cf1ty, C_WHITE);
  fillTri(pp.cf1x, pp.cf1ty, pp.cf1x, pp.cf1ty + 4, pp.cf1x + pp.flagBias + pp.fWave, pp.cf1ty + 2, C_RED);
}

function drawGoalCageSlice() {
  if (_goalScr.maxY < curSliceY || _goalScr.minY >= curSliceY + curSliceH) return;

  var p0 = _gp[0], p1 = _gp[1], p2 = _gp[2], p3 = _gp[3];
  var p4 = _gp[4], p5 = _gp[5], p6 = _gp[6], p7 = _gp[7];
  var ripOsc = _goalScr.ripOsc;
  var postC = _goalScr.postC;
  var postRim = _goalScr.postRim;

  var i, frac, bx, tx, by, ty, ripX, ripY, distF;
  for (i = 1; i < 8; i++) {
    frac = i / 8;
    distF = Math.max(0, 1.0 - Math.abs((frac * 1.9 - 0.95) - netHitWx) * 1.1);
    ripX = ripOsc * distF;
    bx = lerp(p4.x, p7.x, frac) + ripX;
    by = lerp(p4.y, p7.y, frac) - Math.abs(ripX) * 0.3;
    tx = lerp(p5.x, p6.x, frac) + ripX;
    ty = lerp(p5.y, p6.y, frac) - Math.abs(ripX) * 0.3;
    gDrawLine(bx, by, tx, ty, C_NET_BACK);
  }
  for (i = 1; i < 5; i++) {
    frac = i / 5;
    distF = Math.max(0, 1.0 - Math.abs(frac - netHitWz) * 1.4);
    ripY = -Math.abs(ripOsc) * distF * 0.5;
    gDrawLine(lerp(p4.x, p5.x, frac), lerp(p4.y, p5.y, frac) + ripY,
              lerp(p7.x, p6.x, frac), lerp(p7.y, p6.y, frac) + ripY, C_NET_BACK);
    gDrawLine(lerp(p0.x, p1.x, frac), lerp(p0.y, p1.y, frac),
              lerp(p4.x, p5.x, frac), lerp(p4.y, p5.y, frac), C_NET_MESH);
    gDrawLine(lerp(p3.x, p2.x, frac), lerp(p3.y, p2.y, frac),
              lerp(p7.x, p6.x, frac), lerp(p7.y, p6.y, frac), C_NET_MESH);
    gDrawLine(lerp(p1.x, p2.x, frac), lerp(p1.y, p2.y, frac),
              lerp(p5.x, p6.x, frac), lerp(p5.y, p6.y, frac), C_NET_MESH);
  }

  gDrawLine(p4.x, p4.y, p7.x, p7.y, C_NET_SHADOW);
  gDrawLine(p4.x, p4.y, p5.x, p5.y, C_POST_SHD);
  gDrawLine(p5.x, p5.y, p6.x, p6.y, C_POST_SHD);
  gDrawLine(p6.x, p6.y, p7.x, p7.y, C_POST_SHD);
  gDrawLine(p1.x, p1.y, p5.x, p5.y, C_POST_MID);
  gDrawLine(p2.x, p2.y, p6.x, p6.y, C_POST_MID);

  if (bonusTarget.active && gameState === STATE_AIM) {
    var br = _goalScr.br;
    drawCircleOutline(_goalScr.bx, _goalScr.by, br, C_GOLD);
    drawCircleOutline(_goalScr.bx, _goalScr.by, Math.max(3, (br * 0.6) | 0), C_RED);
    gFillCircle(_goalScr.bx, _goalScr.by, Math.max(2, br >> 2), C_GOLD);
  }

  drawThickLine(p0.x - 1, p0.y, p1.x - 1, p1.y, 2, postRim);
  drawThickLine(p0.x + 1, p0.y, p1.x + 1, p1.y, 2, postC);
  drawThickLine(p3.x + 1, p3.y, p2.x + 1, p2.y, 2, postRim);
  drawThickLine(p3.x - 1, p3.y, p2.x - 1, p2.y, 2, postC);
  drawThickLine(p1.x, p1.y - 1, p2.x, p2.y - 1, 2, postRim);
  drawThickLine(p1.x, p1.y + 1, p2.x, p2.y + 1, 2, postC);
}

function drawGoalkeeperSlice() {
  var sk = _gkSk;
  if (sk.maxY < curSliceY || sk.minY >= curSliceY + curSliceH) return;
  var s = sk.s;

  fillEllipseFast(sk.shCx, sk.gy + 1, sk.shW, Math.max(2, Math.round(3.2 * s)), C_SHADOW);

  drawLimb(sk.hpLx, sk.hpLy, sk.knLx, sk.knLy, 2.3 * s, 1.9 * s, C_GK_SHORT);
  drawLimb(sk.knLx, sk.knLy, sk.ftLx, sk.ftLy, 1.7 * s, 1.3 * s, C_WHITE);
  gFillCircle(sk.knLx, sk.knLy, Math.max(1, Math.round(1.8 * s)), C_GK_SKIN_DK);
  gFillCircle(sk.ftLx, sk.ftLy, Math.max(2, Math.round(2.0 * s)), C_CLEAT);

  drawLimb(sk.hpRx, sk.hpRy, sk.knRx, sk.knRy, 2.3 * s, 1.9 * s, C_GK_SHORT);
  drawLimb(sk.knRx, sk.knRy, sk.ftRx, sk.ftRy, 1.7 * s, 1.3 * s, C_WHITE);
  gFillCircle(sk.knRx, sk.knRy, Math.max(1, Math.round(1.8 * s)), C_GK_SKIN_DK);
  gFillCircle(sk.ftRx, sk.ftRy, Math.max(2, Math.round(2.0 * s)), C_CLEAT);

  fillQuad(sk.shLx, sk.shLy, sk.shRx, sk.shRy, sk.hpRx, sk.hpRy, sk.hpLx, sk.hpLy, C_GK_SHIRT);
  gDrawLine(sk.shRx, sk.shRy, sk.hpRx, sk.hpRy, C_GK_SHIRT_DK);
  gDrawLine(sk.nx, sk.ny, sk.px, sk.py, C_GK_SHIRT_DK);

  drawLimb(sk.nx, sk.ny, sk.hx, sk.hy, 1.8 * s, 1.8 * s, C_GK_SKIN_DK);
  gFillCircle(sk.hx, sk.hy, sk.headR, C_GK_SKIN);
  gFillCircle(sk.hx + sk.ux * (sk.headR * 0.42), sk.hy + sk.uy * (sk.headR * 0.42), Math.max(2, sk.headR - 1), C_GK_HAIR);
  gDrawPixel(sk.hx - sk.rx * 1.6, sk.hy - sk.ry * 1.6, C_BLACK);
  gDrawPixel(sk.hx + sk.rx * 1.6, sk.hy + sk.ry * 1.6, C_BLACK);

  drawLimb(sk.shLx, sk.shLy, sk.elLx, sk.elLy, 2.0 * s, 1.6 * s, C_GK_SHIRT);
  drawLimb(sk.elLx, sk.elLy, sk.haLx, sk.haLy, 1.5 * s, 1.3 * s, C_GK_SKIN);
  gFillCircle(sk.haLx, sk.haLy, Math.max(2, Math.round(3.1 * s)), C_GK_GLOVE_DK);
  gFillCircle(sk.haLx, sk.haLy, Math.max(2, Math.round(2.4 * s)), C_GK_GLOVE);

  drawLimb(sk.shRx, sk.shRy, sk.elRx, sk.elRy, 2.0 * s, 1.6 * s, C_GK_SHIRT);
  drawLimb(sk.elRx, sk.elRy, sk.haRx, sk.haRy, 1.5 * s, 1.3 * s, C_GK_SKIN);
  gFillCircle(sk.haRx, sk.haRy, Math.max(2, Math.round(3.1 * s)), C_GK_GLOVE_DK);
  gFillCircle(sk.haRx, sk.haRy, Math.max(2, Math.round(2.4 * s)), C_GK_GLOVE);
}

function drawStrikerSlice() {
  var sk = _stSk;
  if (sk.maxY < curSliceY || sk.minY >= curSliceY + curSliceH) return;
  var s = sk.s;

  fillEllipseFast(sk.gx, sk.gy + 1, Math.max(5, Math.round(10 * s)), Math.max(2, Math.round(3.2 * s)), C_SHADOW);

  drawLimb(sk.hpLx, sk.hpLy, sk.knLx, sk.knLy, 2.5 * s, 2.0 * s, C_STR_SHORT);
  drawLimb(sk.knLx, sk.knLy, sk.ftLx, sk.ftLy, 1.8 * s, 1.4 * s, C_STR_SOCK);
  gFillCircle(sk.knLx, sk.knLy, Math.max(1, Math.round(1.9 * s)), C_STR_SKIN);
  gFillCircle(sk.ftLx, sk.ftLy, Math.max(2, Math.round(2.1 * s)), C_CLEAT);

  drawLimb(sk.hpRx, sk.hpRy, sk.knRx, sk.knRy, 2.5 * s, 2.0 * s, C_STR_SHORT);
  drawLimb(sk.knRx, sk.knRy, sk.ftRx, sk.ftRy, 1.8 * s, 1.4 * s, C_STR_SOCK);
  gFillCircle(sk.knRx, sk.knRy, Math.max(1, Math.round(1.9 * s)), C_STR_SKIN);
  gFillCircle(sk.ftRx, sk.ftRy, Math.max(2, Math.round(2.1 * s)), C_CLEAT);

  drawLimb(sk.shLx, sk.shLy, sk.elLx, sk.elLy, 2.0 * s, 1.6 * s, C_STR_SHIRT);
  drawLimb(sk.elLx, sk.elLy, sk.haLx, sk.haLy, 1.5 * s, 1.3 * s, C_STR_SKIN);

  drawLimb(sk.shRx, sk.shRy, sk.elRx, sk.elRy, 2.0 * s, 1.6 * s, C_STR_SHIRT);
  drawLimb(sk.elRx, sk.elRy, sk.haRx, sk.haRy, 1.5 * s, 1.3 * s, C_STR_SKIN);

  fillQuad(sk.shLx, sk.shLy, sk.shRx, sk.shRy, sk.hpRx, sk.hpRy, sk.hpLx, sk.hpLy, C_STR_SHIRT);
  gDrawLine(sk.shRx, sk.shRy, sk.hpRx, sk.hpRy, C_STR_SHIRT2);
  gFillRect(sk.midTx - 2, sk.midTy - 3, 4, 6, C_WHITE);

  drawLimb(sk.nx, sk.ny, sk.hx, sk.hy, 1.9 * s, 1.9 * s, C_STR_SKIN);
  gFillCircle(sk.hx, sk.hy, sk.headR, C_STR_SKIN);
  gFillCircle(sk.hx, sk.hy - Math.max(1, (sk.headR * 0.15) | 0), sk.headR, C_STR_HAIR);
}

function drawSoccerBallSlice() {
  var i, tr;
  if (gameState === STATE_FLIGHT) {
    for (i = MAX_TRAIL - 1; i >= 0; i--) {
      tr = trailPool[i];
      if (!tr.active) continue;
      gFillCircle(tr.px, tr.py, tr.pr, ball.fire ? C_FIRE : C_RING_BG);
    }
  }

  var b = _ballScr;
  if (b.maxY < curSliceY || b.minY >= curSliceY + curSliceH) return;
  var r = b.pr;

  fillEllipseFast(b.px + 2, b.pgy + 1, b.shRx, b.shRy, C_SHADOW);

  if (ball.fire && gameState === STATE_FLIGHT) {
    gFillCircle(b.px, b.py, r + 3, C_FIRE);
  }

  gFillCircle(b.px, b.py, r, C_BALL_SHD);
  gFillCircle(b.px - r * 0.10, b.py - r * 0.10, Math.max(2, r * 0.86), C_BALL_MID);
  gFillCircle(b.px - r * 0.22, b.py - r * 0.22, Math.max(1, r * 0.60), C_BALL_W);

  gFillCircle(b.spX, b.spY, Math.max(1, (r * 0.28) | 0), C_BALL_PENTA);
  if (r >= 5) {
    gDrawLine(b.spX, b.spY, b.sp2X, b.sp2Y, C_BALL_PENTA);
    gDrawLine(b.spX, b.spY, b.sp3X, b.sp3Y, C_BALL_PENTA);
    gFillCircle(b.sp2X, b.sp2Y, Math.max(1, (r * 0.18) | 0), C_BALL_PENTA);
    gFillCircle(b.sp3X, b.sp3Y, Math.max(1, (r * 0.18) | 0), C_BALL_PENTA);
  }
}

function drawAimReticleSlice() {
  if (gameState !== STATE_AIM && gameState !== STATE_RUNUP) return;
  var r = _aimScr.r;
  if (_aimScr.py + r + 3 < curSliceY || _aimScr.py - r - 3 >= curSliceY + curSliceH) return;
  var col = _aimScr.col;
  drawCircleOutline(_aimScr.px, _aimScr.py, r, col);
  gDrawLine(_aimScr.px - r - 3, _aimScr.py, _aimScr.px + r + 3, _aimScr.py, col);
  gDrawLine(_aimScr.px, _aimScr.py - r - 3, _aimScr.px, _aimScr.py + r + 3, col);
}

function drawHoldIndicator(now) {
  if (!isHolding || holdTriggered) return;
  var elapsed = now - holdStartTime;
  if (elapsed < 350) return;
  var rad = 16;
  if (holdY + rad < curSliceY || holdY - rad >= curSliceY + curSliceH) return;
  var progress = Math.min(1, elapsed / HOLD_DURATION);
  var segs = 12, i, a0, a1;
  var active = Math.floor(segs * progress);
  for (i = 0; i < segs; i++) {
    a0 = -1.5708 + (i * 6.2832) / segs;
    a1 = a0 + 6.2832 / segs;
    gDrawLine(holdX + rad * FM.cos(a0), holdY + rad * FM.sin(a0), holdX + rad * FM.cos(a1), holdY + rad * FM.sin(a1), i < active ? C_CYAN : C_RING_BG);
  }
}

function drawHUD(now) {
  if (curSliceY < HUD_H) {
    gFillRect(0, 0, SCREEN_W, HUD_H, C_HUD_BG);
    gDrawFastHLine(0, HUD_H - 1, SCREEN_W, C_HUD_BDR);

    gFillRoundRect(4, 3, 18, 16, 4, C_HUD_BDR);
    gDrawText("X", 10, 7, C_WHITE, C_HUD_BDR, 1);

    gFillRoundRect(25, 3, 24, 16, 4, C_HUD_BDR);
    gDrawText(is3DMode ? "3D" : "2D", 31, 7, C_GOLD, C_HUD_BDR, 1);

    gFillRoundRect(52, 3, 16, 16, 4, showTouchDebug ? C_RED : C_HUD_BDR);
    gDrawText("?", 57, 7, C_WHITE, showTouchDebug ? C_RED : C_HUD_BDR, 1);

    var i, mc;
    for (i = 0; i < 5; i++) {
      mc = (shotMarks[i] === 1) ? C_GREEN : ((shotMarks[i] === -1) ? C_RED : C_HUD_BDR);
      gFillCircle(76 + i * 10, 10, 3, mc);
    }

    gDrawText("R" + roundNum, 128, 7, C_CYAN, C_HUD_BG, 1);

    var scTxt = "S:" + score + " B:" + bestScore;
    gDrawText(scTxt, SCREEN_W - scTxt.length * 6 - 5, 7, C_WHITE, C_HUD_BG, 1);
  }

  if (Math.abs(windX) >= 0.1) {
    var wStr = (windX > 0 ? "W>" : "<W") + Math.round(Math.abs(windX) * 9);
    gDrawText(wStr, 6, HUD_H + 4, C_WHITE, -1, 1);
  }

  if (lastShotKmh > 0 && (gameState === STATE_FLIGHT || gameState === STATE_RESULT)) {
    var kmTxt = lastShotKmh + "km/h";
    gDrawText(kmTxt, SCREEN_W - kmTxt.length * 6 - 6, HUD_H + 4, C_GOLD, -1, 1);
  }

  if (modeToastText && now < modeToastUntil) {
    gFillRoundRect(25, HUD_H + 4, 56, 16, 6, C_HUD_BG);
    gDrawText(modeToastText, 32, HUD_H + 8, C_GOLD, C_HUD_BG, 1);
  }

  if (gameState === STATE_AIM && curSliceY + curSliceH > SCREEN_H - 34) {
    var pwX = 8, pwY = SCREEN_H - 22, pwW = 64, pwH = 12;
    gFillRect(pwX, pwY, pwW, pwH, C_HUD_BG);
    gDrawRect(pwX, pwY, pwW, pwH, C_WHITE);
    var fillW = Math.round((pwW - 2) * powerGauge.val);
    var barC = (powerGauge.val > 0.88) ? C_RED : ((powerGauge.val > 0.65) ? C_GOLD : C_GREEN);
    if (fillW > 0) gFillRect(pwX + 1, pwY + 1, fillW, pwH - 2, barC);
    gDrawText("PWR", pwX + 2, pwY - 10, C_WHITE, -1, 1);

    var sbCol = powerGauge.charging ? C_GOLD : C_RED;
    gFillRoundRect(SCREEN_W - 58, SCREEN_H - 26, 52, 20, 6, sbCol);
    gDrawRoundRect(SCREEN_W - 58, SCREEN_H - 26, 52, 20, 6, C_WHITE);
    gDrawText("SHOOT", SCREEN_W - 47, SCREEN_H - 20, powerGauge.charging ? C_BLACK : C_WHITE, sbCol, 1);
  }
}

var lastRawTouch = { down: false, x: 0, y: 0 };

function renderSceneSlice(now) {
  drawStadiumBackdropSlice(now);
  drawPitchAndMarkingsSlice();
  drawGoalCageSlice();

  if (ball.wy < 0.04) {
    drawSoccerBallSlice();
    drawGoalkeeperSlice();
  } else {
    drawGoalkeeperSlice();
    drawSoccerBallSlice();
  }

  drawStrikerSlice();
  drawAimReticleSlice();

  var i, pt;
  for (i = 0; i < MAX_FX; i++) {
    pt = fxPool[i];
    if (pt.active) gFillCircle(pt.x, pt.y, Math.max(1, (pt.life * 2.5) | 0), pt.color);
  }

  drawHUD(now);
  drawHoldIndicator(now);

  if (gameState === STATE_TITLE) {
    var tw = Math.min(SCREEN_W - 20, 234);
    var tx = (SCREEN_W - tw) >> 1;
    var ty = (SCREEN_H - 96) >> 1;
    if (ty + 96 > curSliceY && ty < curSliceY + curSliceH) {
      gFillRoundRect(tx, ty, tw, 96, 10, C_HUD_BG);
      gDrawRoundRect(tx, ty, tw, 96, 10, C_GOLD);
      gDrawText("PENALTY STRIKE PRO", tx + ((tw - 144) >> 1), ty + 10, C_GOLD, C_HUD_BG, 2);
      gDrawText("Tap Goal or Flick to Shoot!", tx + ((tw - 168) >> 1), ty + 34, C_WHITE, C_HUD_BG, 1);
      gDrawText("Keys/Trackball + 5/Space to Kick", tx + ((tw - 192) >> 1), ty + 48, C_CYAN, C_HUD_BG, 1);
      gDrawText("Press 0 / Hold for 2D or 3D Mode", tx + ((tw - 192) >> 1), ty + 62, C_GOLD, C_HUD_BG, 1);
      gDrawText(touchModeLabel, tx + 10, ty + 80, C_NET_BACK, C_HUD_BG, 1);
    }
  } else if (gameState === STATE_RESULT || gameState === STATE_ROUND_CLEAR) {
    var rw = Math.min(SCREEN_W - 18, 214);
    var rx = (SCREEN_W - rw) >> 1;
    var ry = (SCREEN_H - 36) >> 1;
    if (ry + 36 > curSliceY && ry < curSliceY + curSliceH) {
      gFillRoundRect(rx, ry, rw, 36, 8, C_HUD_BG);
      gDrawRoundRect(rx, ry, rw, 36, 8, resultColor);
      gDrawText(resultText, rx + Math.max(8, ((rw - resultText.length * 8) >> 1)), ry + 11, resultColor, C_HUD_BG, 2);
    }
  } else if (isPaused) {
    var pw = 110;
    var px = (SCREEN_W - pw) >> 1;
    var py = (SCREEN_H - 34) >> 1;
    if (py + 34 > curSliceY && py < curSliceY + curSliceH) {
      gFillRoundRect(px, py, pw, 34, 8, C_HUD_BG);
      gDrawRoundRect(px, py, pw, 34, 8, C_WHITE);
      gDrawText("PAUSED", px + 30, py + 10, C_WHITE, C_HUD_BG, 2);
    }
  } else if (gameState === STATE_GAME_OVER) {
    var gw = Math.min(SCREEN_W - 24, 214);
    var gx2 = (SCREEN_W - gw) >> 1;
    var gy2 = (SCREEN_H - 70) >> 1;
    if (gy2 + 70 > curSliceY && gy2 < curSliceY + curSliceH) {
      gFillRoundRect(gx2, gy2, gw, 70, 10, C_HUD_BG);
      gDrawRoundRect(gx2, gy2, gw, 70, 10, C_RED);
      gDrawText("NEEDED " + goalTarget + " GOALS! SCORE: " + score, gx2 + ((gw - 168) >> 1), gy2 + 14, C_WHITE, C_HUD_BG, 1);
      gFillRoundRect(gx2 + ((gw - 96) >> 1), gy2 + 36, 96, 22, 6, C_GOLD);
      gDrawText("PLAY AGAIN", gx2 + ((gw - 60) >> 1), gy2 + 43, C_BLACK, C_GOLD, 1);
    }
  }

  if (showTouchDebug) {
    gFillRect(4, HUD_H + 2, SCREEN_W - 8, 28, C_HUD_BG);
    gDrawRect(4, HUD_H + 2, SCREEN_W - 8, 28, C_GOLD);
    gDrawText(SCREEN_W + "x" + SCREEN_H + " " + renderMode + " " + touchModeLabel, 8, HUD_H + 5, C_WHITE, C_HUD_BG, 1);
    var dbg = "D:" + (lastRawTouch.down ? 1 : 0) + " X:" + lastRawTouch.x + " Y:" + lastRawTouch.y + " " + touchDiscoveredKeys;
    gDrawText(dbg.slice(0, 48), 8, HUD_H + 17, C_CYAN, C_HUD_BG, 1);
  }
}

function drawScene(now) {
  prepareSceneFrame(now);

  if (renderMode === "sprite") {
    for (curSliceY = 0; curSliceY < SCREEN_H; curSliceY += SLICE_H) {
      curSliceH = Math.min(SLICE_H, SCREEN_H - curSliceY);
      beginFrame(SKY_BANDS[0]);
      renderSceneSlice(now);
      endFrame(curSliceY);
    }
  } else {
    curSliceY = 0;
    curSliceH = SCREEN_H;
    beginFrame(SKY_BANDS[0]);
    renderSceneSlice(now);
    endFrame(0);
  }
}

/* ---------------------------------------------------------
   8. INPUT HANDLING
   --------------------------------------------------------- */
var touchWasDown = false;
var touchConsumed = false;
var lastTouchDownTime = 0;
var touchStartX = 0, touchStartY = 0;
var touchDownTime = 0;
var touchOnShootBtn = false;
var touchFlicked = false;
var keyMoveTimer = 0;

var isHolding = false;
var holdTriggered = false;
var holdStartTime = 0;
var holdX = 0, holdY = 0;
var HOLD_DURATION = 1200;

function screenTapToGoalAim(tx, ty) {
  projectWorld(-0.95, 0.0, 0.0, _p0);
  projectWorld( 0.95, 0.0, 1.0, _p1);
  var goalLeft = _p0.x;
  var goalRight = _p1.x;
  var goalBot = _p0.groundY;
  var goalTop = _p1.y;

  var wx = ((tx - (goalLeft + goalRight) * 0.5) / Math.max(20, (goalRight - goalLeft) * 0.5)) * 0.95;
  var wz = (goalBot - ty) / Math.max(16, goalBot - goalTop);
  aim.wx = clamp(wx, -1.08, 1.08);
  aim.wz = clamp(wz, 0.08, 1.08);
}

function handleInput(now, dt) {
  if (keyMoveTimer > 0) {
    keyMoveTimer -= dt;
    if (keyMoveTimer <= 0) { aim.dx = 0; aim.dz = 0; }
  }

  if (isHolding && !holdTriggered && (now - holdStartTime >= HOLD_DURATION)) {
    holdTriggered = true;
    isHolding = false;
    touchConsumed = true;
    toggle2D3D(now);
  }

  var ts = halReadTouch(now);
  lastRawTouch.down = ts.pressed;
  if (ts.pressed) {
    lastRawTouch.x = ts.x | 0;
    lastRawTouch.y = ts.y | 0;
    lastTouchDownTime = now;

    var tx = ts.x;
    var ty = ts.y;

    if (!touchWasDown) {
      touchWasDown = true;
      touchConsumed = false;
      touchStartX = tx;
      touchStartY = ty;
      touchDownTime = now;
      touchOnShootBtn = false;
      touchFlicked = false;

      isHolding = true;
      holdTriggered = false;
      holdStartTime = now;
      holdX = tx;
      holdY = ty;

      if (ty <= HUD_H + 4) {
        isHolding = false;
        touchConsumed = true;
        if (tx <= 23) { shouldExit = true; return; }
        if (tx <= 50) { toggle2D3D(now); return; }
        if (tx <= 69) { showTouchDebug = !showTouchDebug; return; }
        if (gameState === STATE_AIM || gameState === STATE_RUNUP || gameState === STATE_FLIGHT) {
          isPaused = !isPaused;
          if (!isPaused) shootLockUntil = now + 260;
          return;
        }
      }

      if (gameState === STATE_TITLE || gameState === STATE_GAME_OVER) {
        isHolding = false;
        touchConsumed = true;
        startNewGame();
        return;
      }
      if (isPaused) {
        isHolding = false;
        touchConsumed = true;
        isPaused = false;
        shootLockUntil = now + 260;
        return;
      }
      if (gameState !== STATE_AIM) {
        touchConsumed = true;
        return;
      }

      if (tx >= SCREEN_W - 62 && ty >= SCREEN_H - 30) {
        isHolding = false;
        if (now < shootLockUntil) { touchConsumed = true; return; }
        touchOnShootBtn = true;
        powerGauge.charging = true;
        powerGauge.val = 0.55;
        return;
      }
    }

    if (isHolding && (Math.abs(tx - holdX) > 10 || Math.abs(ty - holdY) > 10)) {
      isHolding = false;
    }

    if (!touchConsumed && gameState === STATE_AIM && !isPaused && !touchOnShootBtn &&
        now >= shootLockUntil && ty > HUD_H + 4 && ty < SCREEN_H - 30) {
      if (touchStartY - ty >= 26 && !touchFlicked) {
        touchFlicked = true;
        var dx = tx - touchStartX;
        var dy = touchStartY - ty;
        var flickWx = clamp(dx / (SCREEN_W * 0.30), -1.05, 1.05);
        var flickWz = clamp((dy - 18) / (SCREEN_H * 0.36), 0.12, 1.04);
        var flickPwr = clamp(0.55 + dy / (SCREEN_H * 0.45), 0.55, 0.96);
        aim.wx = flickWx;
        aim.wz = flickWz;
        startRunUp(flickWx, flickWz, flickPwr, clamp(dx * 0.005, -0.9, 0.9));
        return;
      }
      if (ty < SCREEN_H * 0.65) {
        screenTapToGoalAim(tx, ty);
      }
    }
  } else if (touchWasDown && (now - lastTouchDownTime > 45)) {
    var heldMs = now - touchDownTime;
    if (!touchConsumed && gameState === STATE_AIM && !isPaused && !holdTriggered && now >= shootLockUntil) {
      if (touchOnShootBtn) {
        startRunUp(aim.wx, aim.wz, powerGauge.val, 0);
      } else if (!touchFlicked && heldMs < 550 && lastRawTouch.y > HUD_H + 6 && lastRawTouch.y < SCREEN_H * 0.65) {
        screenTapToGoalAim(lastRawTouch.x, lastRawTouch.y);
        startRunUp(aim.wx, aim.wz, 0.80, 0);
      }
    }
    touchWasDown = false;
    touchConsumed = false;
    isHolding = false;
    touchOnShootBtn = false;
  }

  var tb = halReadTrackball();
  if (tb.dx !== 0 || tb.dy !== 0 || tb.click) {
    if (tb.dx !== 0 || tb.dy !== 0) {
      aim.dx = tb.dx;
      aim.dz = -tb.dy;
      keyMoveTimer = 0.12;
    }
    if (tb.click) {
      if (gameState === STATE_TITLE || gameState === STATE_GAME_OVER) startNewGame();
      else if (isPaused) { isPaused = false; shootLockUntil = now + 260; }
      else if (gameState === STATE_AIM && now >= shootLockUntil) startRunUp(aim.wx, aim.wz, powerGauge.val, 0);
    }
  }

  var key = halReadKey();
  if (key) {
    var low = key.toLowerCase();
    if (low === "q" || low === "escape" || low === "esc" || key === "\x1b") {
      shouldExit = true; return;
    }
    if (key === "0" || low === "m") {
      toggle2D3D(now); return;
    }
    if (low === "i") {
      showTouchDebug = !showTouchDebug; return;
    }
    if (low === "p") {
      if (gameState === STATE_AIM || gameState === STATE_RUNUP || gameState === STATE_FLIGHT) {
        isPaused = !isPaused;
        if (!isPaused) shootLockUntil = now + 260;
      }
      return;
    }

    if (key === "4" || low === "a" || low === "left" || low === "arrowleft" || low === "key_left") {
      aim.dx = -1; keyMoveTimer = 0.14;
    } else if (key === "6" || low === "d" || low === "right" || low === "arrowright" || low === "key_right") {
      aim.dx = 1; keyMoveTimer = 0.14;
    } else if (key === "2" || low === "w" || low === "up" || low === "arrowup" || low === "key_up") {
      aim.dz = 1; keyMoveTimer = 0.14;
    } else if (key === "8" || low === "s" || low === "down" || low === "arrowdown" || low === "key_down") {
      aim.dz = -1; keyMoveTimer = 0.14;
    } else if (key === "5" || low === "enter" || low === "return" || low === "space" || key === "\n" || key === "\r" || key === " " || key === "*") {
      if (gameState === STATE_TITLE || gameState === STATE_GAME_OVER) startNewGame();
      else if (isPaused) { isPaused = false; shootLockUntil = now + 260; }
      else if (gameState === STATE_AIM && now >= shootLockUntil) startRunUp(aim.wx, aim.wz, 0.82, 0);
    } else if (low === "r" || key === "#") {
      startNewGame();
    }
  }
}

/* ---------------------------------------------------------
   9. MAIN LOOP
   --------------------------------------------------------- */
function main() {
  discoverHAL();
  loadBestScore();
  initDoubleBuffer();
  setupRound(1);

  var prevTime = nowMs();
  var now, dt, frameTime;

  while (!shouldExit) {
    now = nowMs();
    dt = (now - prevTime) * 0.001;
    prevTime = now;
    if (dt < 0) dt = 0;
    if (dt > 0.08) dt = 0.08;

    handleInput(now, dt);
    if (shouldExit) break;

    updateSimulation(dt);
    drawScene(now);

    frameTime = nowMs() - now;
    System.delay((frameTime >= 0 && frameTime < 16) ? (16 - frameTime) : 1);
  }

  releaseDoubleBuffer();
  if (typeof System !== "undefined" && typeof System.exit === "function") {
    System.exit();
  }
}

main();
