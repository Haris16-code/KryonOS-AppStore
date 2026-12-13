/* ============================================================================
   MusicDJ for KryonOS (ES5 / Duktape)
   Compliant with https://kryonos.harislab.tech/docs/app-development
   - Fixes LittleFS "data/" scan so MP3, WAV & silence.mp3 load reliably
   - WAV files (or Synth) -> Mixes all 4 tracks simultaneously into rendered.wav
   - MP3-only -> Plays MP3 tracks cleanly + Option to Render 4-Track Synth WAV
============================================================================ */

var SW = System.screenWidth();
var SH = System.screenHeight();

// RGB565 Color Palette
var C_BLACK     = 0x0000;
var C_WHITE     = 0xFFFF;
var C_BG        = 0x0841; // #0A0B0C
var C_HEADER    = 0x18E3; // #1A1C20
var C_PANEL     = 0x10A2; // #121417
var C_CELL      = 0x1082; // #101112
var C_BORDER    = 0x39E7; // #383C42
var C_TEXT      = 0xDEFB; // #DDDDDD
var C_MUTED     = 0x8410; // #808080
var C_ORANGE    = 0xFCC2; // #FF9B10
var C_ORANGE_DK = 0xC320; // #C06400
var C_ORANGE_BG = 0x28A1; // #251508
var C_BLUE      = 0x5E3F; // #5FC6FF
var C_BLUE_BG   = 0x0926; // #092535
var C_RED       = 0xE186;

// Hardware Handles
var spk = (typeof Speaker !== "undefined") ? Speaker :
          ((typeof Audio !== "undefined") ? Audio : (System.speaker || null));
var kb  = (typeof Keyboard !== "undefined") ? Keyboard : (System.keyboard || null);
var tb  = (typeof Trackball !== "undefined") ? Trackball : (System.trackball || null);

// Constants
var TRACK_COUNT = 4;
var INITIAL_STEPS = 16;
var MAX_SOUND_POINTS = 32;
var BASE_BPM = 80;
var HEADER_H = 26;
var SOFTKEY_H = 24;
var SLICE_H = 40;
var NUM_SLICES = Math.ceil(SH / SLICE_H);

var TRACK_INFO = [
    { short: "DRM", name: "Drums",   color: 0xFCC2 },
    { short: "BAS", name: "Bass",    color: 0xFD64 },
    { short: "CHD", name: "Chords",  color: 0x5E3F },
    { short: "ACC", name: "Accents", color: 0xAEBC }
];

var SOUND_POINTS = [
    { id: 0,  cat: "General", name: "Clear point" },
    { id: 1,  cat: "Intro",   name: "Intro 1" },
    { id: 2,  cat: "Intro",   name: "Intro 2" },
    { id: 3,  cat: "Intro",   name: "Intro 3" },
    { id: 4,  cat: "Intro",   name: "Intro 4" },
    { id: 5,  cat: "Intro",   name: "Intro 5" },
    { id: 6,  cat: "Verse",   name: "Verse 1" },
    { id: 7,  cat: "Verse",   name: "Verse 2" },
    { id: 8,  cat: "Verse",   name: "Verse 3" },
    { id: 9,  cat: "Verse",   name: "Verse 4" },
    { id: 10, cat: "Verse",   name: "Verse 5" },
    { id: 11, cat: "Verse",   name: "Verse 6" },
    { id: 12, cat: "Verse",   name: "Verse 7" },
    { id: 13, cat: "Verse",   name: "Verse 8" },
    { id: 14, cat: "Chorus",  name: "Chorus 1" },
    { id: 15, cat: "Chorus",  name: "Chorus 2" },
    { id: 16, cat: "Chorus",  name: "Chorus 3" },
    { id: 17, cat: "Chorus",  name: "Chorus 4" },
    { id: 18, cat: "Chorus",  name: "Chorus 5" },
    { id: 19, cat: "Chorus",  name: "Chorus 6" },
    { id: 20, cat: "Chorus",  name: "Chorus 7" },
    { id: 21, cat: "Chorus",  name: "Chorus 8" },
    { id: 22, cat: "Break",   name: "Break 1" },
    { id: 23, cat: "Break",   name: "Break 2" },
    { id: 24, cat: "Break",   name: "Break 3" },
    { id: 25, cat: "Break",   name: "Break 4" },
    { id: 26, cat: "Break",   name: "Break 5" },
    { id: 27, cat: "Break",   name: "Break 6" },
    { id: 28, cat: "Outro",   name: "Outro 1" },
    { id: 29, cat: "Outro",   name: "Outro 2" },
    { id: 30, cat: "Outro",   name: "Outro 3" },
    { id: 31, cat: "Outro",   name: "Outro 4" },
    { id: 32, cat: "Outro",   name: "Outro 5" }
];

var TEMPLATES = [
    {
        name: "Default Groove",
        desc: "Classic MusicDJ preset (80 BPM)",
        bpm: 80,
        data: [
            [16,15,15,16,16,16,23,23,23,16,16,16,0,23,23,23,23,0,0,23,23,0,23,0,32,32,0,0],
            [0,15,15,15,15,15,15,23,23,23,23,23,23,15,15,15,15,0,0,15,15,0,15,0,32,32,0,0],
            [15,15,15,23,23,15,15,15,0,0,0,0,0,15,15,16,16,0,0,16,16,0,16,0,31,0,0,0],
            [8,8,8,0,0,0,7,7,7,0,24,24,0,0,0,0,0,7,7,8,8,7,7,8,0,0,0,0]
        ]
    },
    {
        name: "Dance Anthem",
        desc: "Upbeat club rhythm (125 BPM)",
        bpm: 125,
        data: [
            [1,1,6,6,7,7,14,14,15,15,22,23,14,14,28,29],
            [0,1,6,6,7,7,14,14,15,15,22,22,14,14,28,0],
            [0,0,6,6,8,8,14,14,16,16,0,0,14,14,28,0],
            [0,0,0,1,7,8,15,16,15,16,24,24,15,16,0,0]
        ]
    },
    {
        name: "Hip Hop Flow",
        desc: "Heavy beat & bass (50 BPM)",
        bpm: 50,
        data: [
            [8,8,8,16,16,16,16,24,24,24,32,32,32,0,0,0],
            [7,7,8,8,8,15,15,16,16,16,23,31,32,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
        ]
    },
    {
        name: "Funky Electro",
        desc: "Energetic synth & bass (110 BPM)",
        bpm: 110,
        data: [
            [3,3,10,10,11,11,18,18,19,19,25,26,18,18,31,31],
            [0,3,10,10,11,11,18,18,19,19,25,25,18,18,31,0],
            [0,0,10,11,10,11,18,19,18,19,0,0,18,19,31,0],
            [0,0,0,3,11,12,19,20,19,20,26,26,19,20,0,0]
        ]
    },
    {
        name: "Sunset Chill",
        desc: "Mellow progression (75 BPM)",
        bpm: 75,
        data: [
            [4,4,12,12,13,13,20,20,21,21,26,27,20,20,32,32],
            [0,4,12,12,13,13,20,20,21,21,0,26,20,20,32,0],
            [0,0,12,13,12,13,20,21,20,21,26,26,20,21,0,0],
            [0,0,0,4,13,6,21,14,21,14,27,27,21,14,0,0]
        ]
    }
];

var MAIN_MENU = [
    "Start new",
    "My songs",
    "Templates",
    "Import .mdj",
    "Help",
    "Exit"
];

var OPTIONS_MENU = [
    "Render 4-Track WAV",
    "Play MP3 Tracks",
    "Save song",
    "Templates",
    "Export .mdj",
    "Import .mdj",
    "Song information",
    "Clear current track",
    "Clear song",
    "Tempo"
];

var KB_ROWS = [
    ["1","2","3","4","5","6","7","8","9","0"],
    ["q","w","e","r","t","y","u","i","o","p"],
    ["a","s","d","f","g","h","j","k","l","<"],
    ["z","x","c","v","b","n","m"," ","_","OK"]
];

// Precomputed 256-entry Sine Lookup Table (-127..127)
var SIN_LUT = [];
(function() {
    for (var i = 0; i < 256; i++) {
        SIN_LUT[i] = Math.round(Math.sin((i * 2 * Math.PI) / 256) * 127);
    }
})();

// App State
var state = {
    running: true,
    dirty: true,
    screen: "splash",
    menuIndex: 0,
    menuScroll: 0,
    templateIndex: 0,
    templateScroll: 0,
    templateCaller: "main",
    pointIndex: 0,
    pointScroll: 0,
    cursorTrack: 0,
    cursorStep: 0,
    scrollStep: 0,
    currentStep: 0,
    playing: false,
    nextStepAt: 0,
    subTick: 0,
    nextSubAt: 0,
    stepMp3List: [],
    stepMp3Idx: 0,
    stepSliceMs: 0,
    usingSynthLive: false,
    bpm: 80,
    format: 1,
    songName: "Default Groove",
    editName: "",
    data: cloneData(TEMPLATES[0].data),
    wavCount: 0,
    mp3Count: 0,
    wavMap: {},
    mp3Map: {},
    silenceSample: null,
    renderedPath: null,
    renderedMode: "4-Track Mix",
    renderedDurationMs: 0,
    playerPlaying: false,
    playerStartAt: 0,
    playerElapsedMs: 0,
    previewQueue: [],
    previewNextAt: 0,
    importFiles: [],
    importIndex: 0,
    importScroll: 0,
    dialogTitle: "",
    dialogMsg: "",
    dialogReturn: "composer",
    toastText: "",
    toastUntil: 0
};

// Sprite & Rendering State
var useSprite = false;
var sliceY = 0;
var activeSliceH = SLICE_H;

function initSprite() {
    try {
        useSprite = System.createSprite(SW, SLICE_H) ? true : false;
    } catch (e) {
        useSprite = false;
    }
}

function flushKeyboard() {
    if (kb && kb.clear) {
        try { kb.clear(); } catch (e) {}
    }
}

/* ============================================================================
   HELPERS & DATA UTILITIES
============================================================================ */

function nowMs() {
    return new Date().getTime();
}

function cloneData(d) {
    return JSON.parse(JSON.stringify(d));
}

function createEmptySong(stepCount) {
    var steps = stepCount || INITIAL_STEPS;
    var d = [];
    for (var t = 0; t < TRACK_COUNT; t++) {
        d[t] = [];
        for (var s = 0; s < steps; s++) d[t][s] = 0;
    }
    return d;
}

function getStepCount() {
    return (state.data && state.data[0]) ? state.data[0].length : INITIAL_STEPS;
}

function ensureStepCapacity(minSteps) {
    for (var t = 0; t < TRACK_COUNT; t++) {
        if (!state.data[t]) state.data[t] = [];
        while (state.data[t].length < minSteps) state.data[t].push(0);
    }
}

function normalizeSongData(importedData) {
    if (!Array.isArray(importedData)) return createEmptySong(INITIAL_STEPS);
    var maxLen = INITIAL_STEPS;
    for (var t = 0; t < TRACK_COUNT; t++) {
        if (Array.isArray(importedData[t]) && importedData[t].length > maxLen) {
            maxLen = importedData[t].length;
        }
    }
    var newData = createEmptySong(maxLen);
    for (var tr = 0; tr < TRACK_COUNT; tr++) {
        if (!Array.isArray(importedData[tr])) continue;
        for (var s = 0; s < maxLen; s++) {
            var v = Math.floor(Number(importedData[tr][s]) || 0);
            if (v < 0 || v > MAX_SOUND_POINTS) v = 0;
            newData[tr][s] = v;
        }
    }
    return newData;
}

function getLastOccupiedStep() {
    var last = -1;
    var total = getStepCount();
    for (var t = 0; t < TRACK_COUNT; t++) {
        for (var s = 0; s < total; s++) {
            if (state.data[t][s] > 0 && s > last) last = s;
        }
    }
    return last;
}

function sanitizeFilename(name) {
    return String(name || "musicdj").replace(/[\\\/:*?"<>|\s]/g, "_");
}

function formatTimeMs(ms) {
    if (!ms || ms < 0) ms = 0;
    var sec = Math.floor(ms / 1000);
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? "0" + m : m) + ":" + (s < 10 ? "0" + s : s);
}

function showToast(msg) {
    state.toastText = String(msg);
    state.toastUntil = nowMs() + 1800;
    state.dirty = true;
}

function showDialog(title, msg, returnScreen) {
    flushKeyboard();
    state.dialogTitle = title;
    state.dialogMsg = msg;
    state.dialogReturn = returnScreen || state.screen;
    state.screen = "dialog";
    state.dirty = true;
}

/* ============================================================================
   FILESYSTEM (.MDJ SAVE / LOAD / IMPORT / EXPORT)
============================================================================ */

function getSavePath() {
    return "saved_song.mdj";
}

function buildSongJson() {
    return JSON.stringify({
        data: state.data,
        format: state.format,
        bpm: state.bpm,
        name: state.songName
    });
}

function applySongData(song) {
    if (!song || !Array.isArray(song.data)) return false;
    state.data = normalizeSongData(song.data);
    state.format = Number(song.format) || 1;
    state.bpm = Number(song.bpm) || 80;
    if (state.bpm < 30) state.bpm = 30;
    if (state.bpm > 300) state.bpm = 300;
    if (song.name) state.songName = String(song.name).substring(0, 24);
    state.cursorTrack = 0;
    state.cursorStep = 0;
    state.scrollStep = 0;
    state.currentStep = 0;
    return true;
}

function saveLocalSong() {
    try {
        if (typeof FS === "undefined") { showToast("FS unavailable"); return; }
        FS.writeTextFile(getSavePath(), buildSongJson());
        showToast("Saved: " + state.songName);
    } catch (e) {
        showToast("Save error");
    }
}

function loadLocalSong() {
    try {
        if (typeof FS === "undefined" || !FS.exists(getSavePath())) {
            showToast("No saved song");
            return false;
        }
        var raw = FS.readTextFile(getSavePath());
        var song = JSON.parse(raw);
        if (!applySongData(song)) throw new Error("Invalid");
        showToast("Loaded: " + state.songName);
        return true;
    } catch (e) {
        showToast("Load error");
        return false;
    }
}

function exportMDJ() {
    try {
        if (typeof FS === "undefined") { showToast("FS unavailable"); return; }
        var dir = "exports";
        if (FS.isSDMounted && FS.isSDMounted()) dir = "/sd/MusicDJ";
        if (FS.mkdir && !FS.exists(dir)) FS.mkdir(dir);
        var path = dir + "/" + sanitizeFilename(state.songName) + ".mdj";
        FS.writeTextFile(path, buildSongJson());
        showDialog("Exported .mdj", "Saved to:\n" + path, "composer");
    } catch (e) {
        showDialog("Export Error", "Could not write .mdj file.", "composer");
    }
}

function scanMdjDirectory(dir, outList) {
    try {
        if (!FS.exists(dir)) return;
        var entries = FS.listDir(dir);
        if (!Array.isArray(entries)) return;
        for (var i = 0; i < entries.length; i++) {
            var item = entries[i];
            var name = (typeof item === "string") ? item : (item.name || "");
            if (name.toLowerCase().indexOf(".mdj") !== -1) {
                var full = (name.charAt(0) === "/") ? name : (dir + "/" + name);
                outList.push({ name: name, path: full });
            }
        }
    } catch (e) {}
}

function openImportList(caller) {
    state.importFiles = [];
    state.importIndex = 0;
    state.importScroll = 0;
    state.templateCaller = caller || "main";

    if (typeof FS !== "undefined") {
        scanMdjDirectory("exports", state.importFiles);
        if (FS.exists(getSavePath())) {
            state.importFiles.push({ name: "saved_song.mdj (Local)", path: getSavePath() });
        }
        if (FS.isSDMounted && FS.isSDMounted()) {
            scanMdjDirectory("/sd/MusicDJ", state.importFiles);
            scanMdjDirectory("/sd", state.importFiles);
        }
    }

    if (state.importFiles.length === 0) {
        showDialog("Import .mdj", "No .mdj files found in\n/sd/MusicDJ, /sd, or exports/.", state.templateCaller);
        return;
    }
    state.screen = "importList";
    state.dirty = true;
}

function loadSelectedImport() {
    var entry = state.importFiles[state.importIndex];
    if (!entry) return;
    try {
        var raw = FS.readTextFile(entry.path);
        var song = JSON.parse(raw);
        if (!applySongData(song)) throw new Error("Bad format");
        state.screen = "composer";
        showToast("Imported: " + state.songName);
    } catch (e) {
        showDialog("Import Error", "Invalid .mdj file:\n" + entry.name, "composer");
    }
}

/* ============================================================================
   AUDIO SCAN & PREVIEW (FIXED FOR LITTLEFS & SD)
============================================================================ */

var DRUM_PATTERNS = [
    [1,0,3,0,2,0,3,0],
    [1,3,1,3,2,3,1,2],
    [1,0,1,3,2,0,4,3],
    [1,3,2,3,1,1,2,4],
    [1,4,2,3,1,4,2,2]
];

var BASS_RIFFS = [
    [65,65,98,65,78,98,87,98],
    [65,131,65,131,87,175,98,196],
    [73,73,110,73,98,98,147,110],
    [82,82,123,82,98,123,110,98],
    [65,0,98,87,78,0,98,117]
];

var CHORD_TRIADS = [
    [262,311,392],
    [262,330,392],
    [294,349,440],
    [349,440,523],
    [392,494,587]
];

var ACCENT_LEADS = [
    [523,0,622,587,523,0,784,0],
    [659,784,880,784,659,0,523,587],
    [784,0,698,659,587,523,587,0],
    [1047,0,880,784,880,0,659,0],
    [523,659,784,1047,784,659,523,0]
];

function scanSampleLibrary() {
    state.wavMap = {};
    state.mp3Map = {};
    state.wavCount = 0;
    state.mp3Count = 0;
    state.silenceSample = null;
    if (typeof FS === "undefined") return;

    // Always include "data" directly (FS.exists("data") can be false on LittleFS for directories)
    var bases = ["data"];
    try {
        if (FS.isSDMounted && FS.isSDMounted()) {
            if (FS.exists("/sd/MusicDJ/data/0/1.mp3") || FS.exists("/sd/MusicDJ/data/0/1.wav") ||
                FS.exists("/sd/MusicDJ/data/silence.mp3") || FS.exists("/sd/MusicDJ/data")) {
                bases.push("/sd/MusicDJ/data");
            }
        }
    } catch (eSD) {}

    for (var sIdx = 0; sIdx < bases.length; sIdx++) {
        var silMp3 = bases[sIdx] + "/silence.mp3";
        if (FS.exists(silMp3)) { state.silenceSample = silMp3; break; }
        var silWav = bases[sIdx] + "/silence.wav";
        if (FS.exists(silWav)) { state.silenceSample = silWav; break; }
    }

    for (var t = 0; t < TRACK_COUNT; t++) {
        for (var p = 1; p <= MAX_SOUND_POINTS; p++) {
            var key = t + "_" + p;
            for (var b = 0; b < bases.length; b++) {
                var wavPath = bases[b] + "/" + t + "/" + p + ".wav";
                if (!state.wavMap[key] && FS.exists(wavPath)) {
                    state.wavMap[key] = wavPath;
                    state.wavCount++;
                }
                var mp3Path = bases[b] + "/" + t + "/" + p + ".mp3";
                if (!state.mp3Map[key] && FS.exists(mp3Path)) {
                    state.mp3Map[key] = mp3Path;
                    state.mp3Count++;
                }
            }
        }
        drawSplashProgress(Math.floor(((t + 1) / TRACK_COUNT) * 100));
        System.delay(8);
    }
}

function stopAudio() {
    if (!spk) return;
    try {
        if (spk.stop) spk.stop();
        else if (spk.stopTone) spk.stopTone();
    } catch (e) {}
}

function playToneSafe(freq, dur) {
    if (!spk || !spk.playTone || freq <= 0) return;
    try { spk.playTone(freq, dur, 80); } catch (e) {}
}

function playFileSafe(path) {
    if (!spk || !path) return;
    if (spk.play) { spk.play(path); return; }
    if (path.indexOf(".wav") !== -1 && spk.playWav) { spk.playWav(path); return; }
    if (path.indexOf(".mp3") !== -1 && spk.playMp3) { spk.playMp3(path); return; }
}

function playSilenceSample() {
    state.previewQueue = [];
    stopAudio();
    if (spk && state.silenceSample) {
        try { playFileSafe(state.silenceSample); } catch (e) {}
    }
}

function getPreviewNote(track, point, slot) {
    if (!point || point <= 0) return null;
    var idx = (point - 1) % 5;
    var s = slot % 8;
    if (track === 0) {
        var h = DRUM_PATTERNS[idx][s];
        if (h === 1) return { f: 75, d: 70 };
        if (h === 2) return { f: 215, d: 55 };
        if (h === 3) return { f: 700, d: 28 };
        if (h === 4) return { f: 135, d: 65 };
        return null;
    }
    if (track === 1) {
        var bf = BASS_RIFFS[idx][s];
        return bf ? { f: bf, d: 115 } : null;
    }
    if (track === 2) {
        return { f: CHORD_TRIADS[idx][s % 3], d: 105 };
    }
    if (track === 3) {
        var af = ACCENT_LEADS[idx][s];
        return af ? { f: af, d: 110 } : null;
    }
    return null;
}

function previewPoint(track, point) {
    state.previewQueue = [];
    if (!point || point <= 0) {
        playSilenceSample();
        return;
    }
    stopAudio();
    if (!spk) return;

    var key = track + "_" + point;
    var sample = state.mp3Map[key] || state.wavMap[key];
    if (sample) {
        try { playFileSafe(sample); return; } catch (e) {}
    }

    for (var i = 0; i < 4; i++) {
        var n = getPreviewNote(track, point, i);
        state.previewQueue.push(n || { f: 0, d: 80 });
    }
    state.previewNextAt = nowMs();
}

function updatePreviewTune() {
    if (state.previewQueue.length === 0 || state.playing || state.screen === "player") return;
    var now = nowMs();
    if (now >= state.previewNextAt) {
        var note = state.previewQueue.shift();
        state.previewNextAt = now + 135;
        if (note && note.f > 0) playToneSafe(note.f, note.d);
    }
}

/* ============================================================================
   SMART PLAY HANDLER
   - If .wav samples exist OR no MP3s exist -> Renders 4-Track simultaneous WAV
   - If ONLY .mp3 samples exist -> Plays MP3 tracks across each bar (since ESP32
     JS cannot decode MP3 to PCM for software mixing; convert to WAV to mix all 4!)
============================================================================ */

function handlePlayAction() {
    var lastStep = getLastOccupiedStep();
    if (lastStep === -1) {
        playSilenceSample();
        showToast("Track is empty");
        return;
    }
    if (state.wavCount > 0 || state.mp3Count === 0) {
        renderAndPlaySong();
    } else {
        startMp3OrLivePlayback();
    }
}

/* ============================================================================
   4-TRACK OFFLINE WAV MIXER & RENDERER
============================================================================ */

function readU16LE(buf, off) {
    return buf[off] | (buf[off + 1] << 8);
}

function readU32LE(buf, off) {
    return (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0;
}

function writeU16LE(buf, off, v) {
    buf[off] = v & 0xFF;
    buf[off + 1] = (v >> 8) & 0xFF;
}

function writeU32LE(buf, off, v) {
    buf[off] = v & 0xFF;
    buf[off + 1] = (v >> 8) & 0xFF;
    buf[off + 2] = (v >> 16) & 0xFF;
    buf[off + 3] = (v >> 24) & 0xFF;
}

function loadWavSampleResampled(path, targetRate) {
    try {
        if (typeof FS === "undefined" || !FS.readBinary) return null;
        var st = FS.stat ? FS.stat(path) : null;
        if (st && st.size > 260000) return null;
        var raw = FS.readBinary(path);
        if (!raw || raw.length < 44) return null;

        if (raw[0] !== 0x52 || raw[1] !== 0x49 || raw[8] !== 0x57 || raw[9] !== 0x41) return null;

        var pos = 12;
        var audioFmt = 1;
        var channels = 1;
        var inRate = 22050;
        var bits = 16;
        var dataOffset = -1;
        var dataSize = 0;

        while (pos + 8 <= raw.length) {
            var c0 = raw[pos], c1 = raw[pos + 1], c2 = raw[pos + 2], c3 = raw[pos + 3];
            var chunkSize = readU32LE(raw, pos + 4);
            if (c0 === 0x66 && c1 === 0x6D && c2 === 0x74 && c3 === 0x20) {
                audioFmt = readU16LE(raw, pos + 8);
                channels = readU16LE(raw, pos + 10);
                inRate = readU32LE(raw, pos + 12);
                bits = readU16LE(raw, pos + 22);
            } else if (c0 === 0x64 && c1 === 0x61 && c2 === 0x74 && c3 === 0x61) {
                dataOffset = pos + 8;
                dataSize = Math.min(chunkSize, raw.length - dataOffset);
                break;
            }
            pos += 8 + chunkSize + (chunkSize & 1);
        }

        if (audioFmt !== 1 || dataOffset < 0 || dataSize <= 0) return null;

        var bytesPerSample = (bits === 8) ? 1 : 2;
        var frameSize = channels * bytesPerSample;
        var inFrames = Math.floor(dataSize / frameSize);
        if (inFrames <= 0) return null;

        var outFrames = Math.floor((inFrames * targetRate) / inRate);
        var out = new Int16Array(outFrames);
        var ratio = inFrames / outFrames;

        for (var i = 0; i < outFrames; i++) {
            var srcIdx = Math.floor(i * ratio);
            var bytePos = dataOffset + (srcIdx * frameSize);
            var s = 0;
            if (bits === 16) {
                s = raw[bytePos] | (raw[bytePos + 1] << 8);
                if (s >= 32768) s -= 65536;
            } else {
                s = (raw[bytePos] - 128) << 8;
            }
            out[i] = s;
        }
        return out;
    } catch (e) {
        return null;
    }
}

function drawRenderProgress(pct, label) {
    if (useSprite) {
        for (var s = 0; s < NUM_SLICES; s++) {
            sliceY = s * SLICE_H;
            activeSliceH = Math.min(SLICE_H, SH - sliceY);
            System.bindSprite(true);
            System.fillScreen(C_BG);
            drawChrome("Rendering...", "", "");
            var cy = Math.floor(SH / 2);
            var barW = Math.min(SW - 40, 220);
            var bx = Math.floor((SW - barW) / 2);
            gDrawString(state.songName, bx, cy - 36, 2, C_WHITE, C_BG);
            gDrawString(label, bx, cy - 16, 1, C_MUTED, C_BG);
            gDrawRect(bx, cy + 2, barW, 14, C_BORDER);
            var fw = Math.floor(((barW - 4) * pct) / 100);
            if (fw > 0) gFillRect(bx + 2, cy + 4, fw, 10, C_ORANGE);
            gDrawString(pct + "%", Math.floor(SW / 2) - 12, cy + 22, 2, C_ORANGE, C_BG);
            System.bindSprite(false);
            System.pushSprite(0, sliceY);
        }
    } else {
        System.fillScreen(C_BG);
        System.setTextColor(C_ORANGE, C_BG);
        System.drawString("Rendering " + pct + "%", 40, Math.floor(SH / 2), 2);
    }
}

function renderAndPlaySong() {
    var lastStep = getLastOccupiedStep();
    if (lastStep === -1) {
        playSilenceSample();
        showToast("Track is empty");
        return;
    }

    stopAudio();
    state.previewQueue = [];
    state.playing = false;

    if (typeof FS === "undefined" || !FS.writeBinary) {
        startMp3OrLivePlayback();
        return;
    }

    var totalSteps = lastStep + 1;
    var effectiveBpm = state.bpm || BASE_BPM;
    var stepSec = (60 / effectiveBpm) * 4;
    var totalSec = totalSteps * stepSec;

    var sr = (totalSec <= 30) ? 11025 : 8000;
    var stepSamples = Math.floor(stepSec * sr);
    var totalSamples = totalSteps * stepSamples;
    var wavBytes = 44 + (totalSamples * 2);

    var outBuf = null;
    try {
        drawRenderProgress(2, "Allocating " + Math.round(wavBytes / 1024) + " KB...");
        System.delay(5);
        outBuf = new Uint8Array(wavBytes);
    } catch (e1) {
        try {
            sr = 8000;
            stepSamples = Math.floor(stepSec * sr);
            totalSamples = totalSteps * stepSamples;
            wavBytes = 44 + (totalSamples * 2);
            outBuf = new Uint8Array(wavBytes);
        } catch (e2) {
            outBuf = null;
        }
    }

    if (!outBuf) {
        showToast("Low RAM: Live Mode");
        startMp3OrLivePlayback();
        return;
    }

    outBuf[0] = 0x52; outBuf[1] = 0x49; outBuf[2] = 0x46; outBuf[3] = 0x46;
    writeU32LE(outBuf, 4, 36 + (totalSamples * 2));
    outBuf[8] = 0x57; outBuf[9] = 0x41; outBuf[10] = 0x56; outBuf[11] = 0x45;
    outBuf[12] = 0x66; outBuf[13] = 0x6D; outBuf[14] = 0x74; outBuf[15] = 0x20;
    writeU32LE(outBuf, 16, 16);
    writeU16LE(outBuf, 20, 1);
    writeU16LE(outBuf, 22, 1);
    writeU32LE(outBuf, 24, sr);
    writeU32LE(outBuf, 28, sr * 2);
    writeU16LE(outBuf, 32, 2);
    writeU16LE(outBuf, 34, 16);
    outBuf[36] = 0x64; outBuf[37] = 0x61; outBuf[38] = 0x74; outBuf[39] = 0x61;
    writeU32LE(outBuf, 40, totalSamples * 2);

    var wavCache = {};
    var usedWavSamples = false;
    var usedSynthMix = false;

    var freqScale = 65536 / sr;
    var slotSamples = Math.floor(stepSamples / 8);
    var rng = 1234567;

    for (var step = 0; step < totalSteps; step++) {
        var pct = Math.floor(((step + 1) / totalSteps) * 90);
        drawRenderProgress(pct, "Mixing step " + (step + 1) + "/" + totalSteps);
        System.delay(4);

        var drm = state.data[0][step] || 0;
        var bas = state.data[1][step] || 0;
        var chd = state.data[2][step] || 0;
        var acc = state.data[3][step] || 0;

        var stepWav = [null, null, null, null];
        for (var tr = 0; tr < TRACK_COUNT; tr++) {
            var pt = state.data[tr][step] || 0;
            if (pt > 0) {
                var k = tr + "_" + pt;
                if (state.wavMap[k]) {
                    if (wavCache[k] === undefined) {
                        wavCache[k] = loadWavSampleResampled(state.wavMap[k], sr);
                    }
                    if (wavCache[k]) {
                        stepWav[tr] = wavCache[k];
                        usedWavSamples = true;
                    }
                }
            }
        }

        var needDrmSynth = (drm > 0 && !stepWav[0]);
        var needBasSynth = (bas > 0 && !stepWav[1]);
        var needChdSynth = (chd > 0 && !stepWav[2]);
        var needAccSynth = (acc > 0 && !stepWav[3]);
        if (needDrmSynth || needBasSynth || needChdSynth || needAccSynth) usedSynthMix = true;

        var dIdx = (drm - 1) % 5;
        var bIdx = (bas - 1) % 5;
        var cIdx = (chd - 1) % 5;
        var aIdx = (acc - 1) % 5;

        var pKick = 0, pBass = 0, pCh1 = 0, pCh2 = 0, pCh3 = 0, pAcc = 0;
        var cTriad = needChdSynth ? CHORD_TRIADS[cIdx] : null;
        var cInc1 = cTriad ? Math.floor(cTriad[0] * freqScale) : 0;
        var cInc2 = cTriad ? Math.floor(cTriad[1] * freqScale) : 0;
        var cInc3 = cTriad ? Math.floor(cTriad[2] * freqScale) : 0;

        var baseSample = step * stepSamples;

        for (var n = 0; n < stepSamples; n++) {
            var mix = 0;

            for (var wt = 0; wt < TRACK_COUNT; wt++) {
                var wb = stepWav[wt];
                if (wb) {
                    if (wt < 3) mix += wb[n % wb.length] >> 2;
                    else if (n < wb.length) mix += wb[n] >> 2;
                }
            }

            var slot = Math.floor(n / slotSamples);
            if (slot > 7) slot = 7;
            var slotPos = n - (slot * slotSamples);

            if (needDrmSynth) {
                var hit = DRUM_PATTERNS[dIdx][slot];
                if (hit === 1 && slotPos < 1000) {
                    var kFreq = 135 - Math.floor((slotPos * 85) / 1000);
                    pKick = (pKick + Math.floor(kFreq * freqScale)) & 0xFFFF;
                    mix += Math.floor((SIN_LUT[pKick >> 8] * (1000 - slotPos) * 75) / 127000);
                } else if (hit === 2 && slotPos < 700) {
                    rng = (rng * 1664525 + 1013904223) | 0;
                    mix += Math.floor((((rng >> 24) & 0xFF) - 128) * (700 - slotPos) * 45 / 89600);
                } else if (hit === 3 && slotPos < 250) {
                    rng = (rng * 1664525 + 1013904223) | 0;
                    mix += Math.floor((((rng >> 24) & 0xFF) - 128) * (250 - slotPos) * 25 / 32000);
                } else if (hit === 4 && slotPos < 800) {
                    pKick = (pKick + Math.floor(130 * freqScale)) & 0xFFFF;
                    mix += Math.floor((SIN_LUT[pKick >> 8] * (800 - slotPos) * 55) / 101600);
                }
            }

            if (needBasSynth) {
                var bf = BASS_RIFFS[bIdx][slot];
                if (bf > 0) {
                    pBass = (pBass + Math.floor(bf * freqScale)) & 0xFFFF;
                    var bWave = (pBass < 32768) ? ((pBass >> 7) - 128) : (127 - ((pBass - 32768) >> 7));
                    var bEnv = (slotPos > slotSamples - 200) ? Math.max(0, slotSamples - slotPos) / 200 : 1;
                    mix += Math.floor(bWave * 48 * bEnv);
                }
            }

            if (needChdSynth) {
                pCh1 = (pCh1 + cInc1) & 0xFFFF;
                pCh2 = (pCh2 + cInc2) & 0xFFFF;
                pCh3 = (pCh3 + cInc3) & 0xFFFF;
                mix += Math.floor((SIN_LUT[pCh1 >> 8] + SIN_LUT[pCh2 >> 8] + SIN_LUT[pCh3 >> 8]) * 16);
            }

            if (needAccSynth) {
                var af = ACCENT_LEADS[aIdx][slot];
                if (af > 0) {
                    pAcc = (pAcc + Math.floor(af * freqScale)) & 0xFFFF;
                    var aEnv = (slotPos > slotSamples - 250) ? Math.max(0, slotSamples - slotPos) / 250 : 1;
                    mix += Math.floor(SIN_LUT[pAcc >> 8] * 38 * aEnv);
                }
            }

            if (mix > 32767) mix = 32767;
            else if (mix < -32768) mix = -32768;

            var byteOff = 44 + ((baseSample + n) * 2);
            outBuf[byteOff] = mix & 0xFF;
            outBuf[byteOff + 1] = (mix >> 8) & 0xFF;
        }
    }

    wavCache = null;

    drawRenderProgress(95, "Saving WAV audio...");
    System.delay(5);

    var outPath = "rendered.wav";
    var saved = false;
    try {
        FS.writeBinary(outPath, outBuf);
        saved = true;
    } catch (eSave1) {
        if (FS.isSDMounted && FS.isSDMounted()) {
            try {
                if (FS.mkdir && !FS.exists("/sd/MusicDJ")) FS.mkdir("/sd/MusicDJ");
                outPath = "/sd/MusicDJ/rendered.wav";
                FS.writeBinary(outPath, outBuf);
                saved = true;
            } catch (eSave2) {}
        }
    }
    outBuf = null;

    if (!saved) {
        showToast("Storage full: Live Mode");
        startMp3OrLivePlayback();
        return;
    }

    drawRenderProgress(100, "Done!");
    System.delay(80);

    state.renderedPath = outPath;
    state.renderedDurationMs = Math.floor(totalSec * 1000);
    state.renderedMode = (usedWavSamples && usedSynthMix) ? "WAV + Synth Mix" :
                         (usedWavSamples ? "4-Track WAV Mix" : "4-Track Synth Mix");
    openRenderedPlayer();
}

function openRenderedPlayer() {
    flushKeyboard();
    state.screen = "player";
    state.playerElapsedMs = 0;
    startPlayerAudio();
    state.dirty = true;
}

function startPlayerAudio() {
    stopAudio();
    if (spk && state.renderedPath) {
        try {
            playFileSafe(state.renderedPath);
            state.playerPlaying = true;
            state.playerStartAt = nowMs();
            state.playerElapsedMs = 0;
        } catch (e) {
            state.playerPlaying = false;
            showToast("Play error");
        }
    }
    state.dirty = true;
}

function stopPlayerAudio() {
    stopAudio();
    state.playerPlaying = false;
    state.playerElapsedMs = 0;
    state.dirty = true;
}

function updateRenderedPlayer() {
    if (state.screen !== "player" || !state.playerPlaying) return;
    var elapsed = nowMs() - state.playerStartAt;
    if (elapsed >= state.renderedDurationMs) {
        state.playerPlaying = false;
        state.playerElapsedMs = 0;
        stopAudio();
        state.dirty = true;
    } else if (Math.floor(elapsed / 250) !== Math.floor(state.playerElapsedMs / 250)) {
        state.playerElapsedMs = elapsed;
        state.dirty = true;
    }
}

/* ============================================================================
   LIVE MP3 / SYNTH SEQUENCER PLAYBACK
============================================================================ */

function startMp3OrLivePlayback() {
    var last = getLastOccupiedStep();
    if (last === -1) {
        playSilenceSample();
        showToast("Track is empty");
        return;
    }
    stopAudio();
    state.previewQueue = [];
    state.playing = true;
    state.currentStep = 0;
    state.subTick = 0;
    triggerLiveStep();
    state.dirty = true;
}

function stopLivePlayback() {
    state.playing = false;
    state.currentStep = 0;
    state.subTick = 0;
    state.stepMp3List = [];
    state.usingSynthLive = false;
    stopAudio();
    state.dirty = true;
}

function triggerLiveStep() {
    var step = state.currentStep;
    var stepMs = Math.floor((60 / (state.bpm || BASE_BPM)) * 4000);
    var now = nowMs();
    state.nextStepAt = now + stepMs;
    state.subTick = 0;
    state.stepMp3List = [];
    state.stepMp3Idx = 0;
    state.usingSynthLive = false;

    var activeCount = 0;
    var mp3List = [];
    for (var t = 0; t < TRACK_COUNT; t++) {
        var pt = state.data[t][step] || 0;
        if (pt > 0) {
            activeCount++;
            var k = t + "_" + pt;
            var file = state.mp3Map[k] || state.wavMap[k];
            if (file) mp3List.push(file);
        }
    }

    if (activeCount === 0) {
        playSilenceSample();
        state.nextSubAt = state.nextStepAt + 1000;
        return;
    }

    if (spk && mp3List.length > 0) {
        state.stepMp3List = mp3List;
        state.stepMp3Idx = 0;
        state.stepSliceMs = Math.floor(stepMs / mp3List.length);
        try {
            stopAudio();
            playFileSafe(mp3List[0]);
            state.nextSubAt = (mp3List.length > 1) ? (now + state.stepSliceMs) : (state.nextStepAt + 1000);
            return;
        } catch (e) {}
    }

    state.usingSynthLive = true;
    state.nextSubAt = now + Math.floor(stepMs / 8);
    playLiveSlot(step, 0);
}

function playLiveSlot(step, slot) {
    var active = [];
    for (var t = TRACK_COUNT - 1; t >= 0; t--) {
        if ((state.data[t][step] || 0) > 0) active.push(t);
    }
    if (active.length === 0) return;
    var tr = active[slot % active.length];
    var note = getPreviewNote(tr, state.data[tr][step], slot);
    if (note && note.f > 0) playToneSafe(note.f, note.d);
}

function updateLivePlayback() {
    if (!state.playing) return;
    var now = nowMs();

    if (state.usingSynthLive) {
        if (now >= state.nextSubAt && state.subTick < 7) {
            state.subTick++;
            var stepMs = Math.floor((60 / (state.bpm || BASE_BPM)) * 4000);
            state.nextSubAt = now + Math.floor(stepMs / 8);
            playLiveSlot(state.currentStep, state.subTick);
        }
    } else if (state.stepMp3List.length > 1 && now >= state.nextSubAt) {
        state.stepMp3Idx++;
        if (state.stepMp3Idx < state.stepMp3List.length) {
            try {
                stopAudio();
                playFileSafe(state.stepMp3List[state.stepMp3Idx]);
            } catch (e) {}
            state.nextSubAt = now + state.stepSliceMs;
        } else {
            state.nextSubAt = state.nextStepAt + 1000;
        }
    }

    if (now >= state.nextStepAt) {
        var last = getLastOccupiedStep();
        if (last === -1 || state.currentStep >= last) { stopLivePlayback(); return; }
        state.currentStep++;
        ensureComposerScrollVisible(state.currentStep);
        triggerLiveStep();
        state.dirty = true;
    }
}

/* ============================================================================
   GRAPHICS PRIMITIVES & VECTOR ICONS (SLICE-AWARE)
============================================================================ */

function gFillRect(x, y, w, h, color) {
    if (w <= 0 || h <= 0) return;
    if (y + h <= sliceY || y >= sliceY + activeSliceH) return;
    System.fillRect(x, y - sliceY, w, h, color);
}

function gDrawRect(x, y, w, h, color) {
    if (w <= 0 || h <= 0) return;
    if (y + h <= sliceY || y >= sliceY + activeSliceH) return;
    System.drawRect(x, y - sliceY, w, h, color);
}

function gDrawRoundRect(x, y, w, h, r, color) {
    if (w <= 0 || h <= 0) return;
    if (y + h <= sliceY || y >= sliceY + activeSliceH) return;
    System.drawRoundRect(x, y - sliceY, w, h, r, color);
}

function gFillCircle(x, y, r, color) {
    if (y + r < sliceY || y - r >= sliceY + activeSliceH) return;
    System.fillCircle(x, y - sliceY, r, color);
}

function gDrawString(str, x, y, font, fg, bg) {
    if (y + 28 <= sliceY || y >= sliceY + activeSliceH) return;
    System.setTextColor(fg, bg);
    System.drawString(String(str), x, y - sliceY, font);
}

function drawUpArrowIcon(cx, cy, color) {
    for (var i = 0; i < 6; i++) {
        gFillRect(cx - i, cy - 3 + i, (i * 2) + 1, 1, color);
    }
}

function drawDownArrowIcon(cx, cy, color) {
    for (var i = 0; i < 6; i++) {
        var halfW = 5 - i;
        gFillRect(cx - halfW, cy - 2 + i, (halfW * 2) + 1, 1, color);
    }
}

function drawPlayIcon(cx, cy, color) {
    for (var i = 0; i < 5; i++) {
        gFillRect(cx - 2 + i, cy - 4 + i, 1, 9 - (i * 2), color);
    }
}

function drawStopIcon(cx, cy, color) {
    gFillRect(cx - 4, cy - 4, 8, 8, color);
}

function drawChrome(title, leftLabel, rightLabel) {
    gFillRect(0, 0, SW, HEADER_H, C_HEADER);
    gFillRect(0, HEADER_H - 1, SW, 1, C_ORANGE);
    gDrawString(title, 8, 5, 2, C_TEXT, C_HEADER);

    var sy = SH - SOFTKEY_H;
    gFillRect(0, sy, SW, SOFTKEY_H, C_HEADER);
    gFillRect(0, sy, SW, 1, C_BORDER);
    if (leftLabel) {
        gDrawString(leftLabel, 8, sy + 4, 2, C_ORANGE, C_HEADER);
    }
    if (rightLabel) {
        var rx = SW - (rightLabel.length * 8) - 10;
        if (rx < SW / 2) rx = Math.floor(SW / 2);
        gDrawString(rightLabel, rx, sy + 4, 2, C_TEXT, C_HEADER);
    }
}

/* ============================================================================
   SCREEN RENDERERS
============================================================================ */

function drawSplashProgress(pct) {
    System.fillScreen(C_BG);
    var cx = Math.floor(SW / 2);
    var cy = Math.floor(SH / 2);
    System.setTextColor(C_WHITE, C_BG);
    System.drawString("MusicDJ", cx - 44, cy - 34, 4);
    var barW = Math.min(SW - 48, 200);
    var bx = cx - Math.floor(barW / 2);
    System.drawRect(bx, cy + 8, barW, 12, C_BORDER);
    var fillW = Math.floor(((barW - 4) * pct) / 100);
    if (fillW > 0) System.fillRect(bx + 2, cy + 10, fillW, 8, C_ORANGE);
    System.setTextColor(C_ORANGE, C_BG);
    System.drawString("Loading " + pct + "%", cx - 36, cy + 28, 2);
}

function getListScreenMeta() {
    var availH = SH - HEADER_H - SOFTKEY_H - 4;
    if (state.screen === "main") {
        var ih = 28;
        return { len: MAIN_MENU.length, idx: state.menuIndex, scroll: state.menuScroll, itemH: ih, vis: Math.max(1, Math.floor(availH / ih)) };
    }
    if (state.screen === "options") {
        var ih2 = 28;
        return { len: OPTIONS_MENU.length, idx: state.menuIndex, scroll: state.menuScroll, itemH: ih2, vis: Math.max(1, Math.floor(availH / ih2)) };
    }
    if (state.screen === "pointList") {
        var ih3 = 34;
        return { len: SOUND_POINTS.length, idx: state.pointIndex, scroll: state.pointScroll, itemH: ih3, vis: Math.max(1, Math.floor(availH / ih3)) };
    }
    if (state.screen === "templates") {
        var ih4 = 34;
        return { len: TEMPLATES.length, idx: state.templateIndex, scroll: state.templateScroll, itemH: ih4, vis: Math.max(1, Math.floor(availH / ih4)) };
    }
    if (state.screen === "importList") {
        var ih5 = 34;
        return { len: state.importFiles.length, idx: state.importIndex, scroll: state.importScroll, itemH: ih5, vis: Math.max(1, Math.floor(availH / ih5)) };
    }
    return null;
}

function drawListScreen(title, items, selectedIdx, scrollIdx, leftKey, rightKey, subRenderer) {
    drawChrome(title, leftKey, rightKey);
    var topY = HEADER_H + 2;
    var availH = SH - HEADER_H - SOFTKEY_H - 4;
    var itemH = subRenderer ? 34 : 28;
    var visible = Math.max(1, Math.floor(availH / itemH));
    var hasScroll = items.length > visible;
    var listW = hasScroll ? (SW - 36) : (SW - 8);

    for (var i = 0; i < visible; i++) {
        var idx = scrollIdx + i;
        if (idx >= items.length) break;
        var y = topY + (i * itemH);
        var active = (idx === selectedIdx);
        var bg = active ? C_ORANGE : C_BG;
        var fg = active ? C_BLACK : C_TEXT;

        gFillRect(4, y, listW, itemH - 2, bg);
        if (!active) gDrawRect(4, y, listW, itemH - 2, C_PANEL);

        if (subRenderer) {
            subRenderer(items[idx], idx, y, itemH, active, fg, bg, listW);
        } else {
            gDrawString(items[idx], 12, y + 6, 2, fg, bg);
            if (active) gDrawString(">", listW - 14, y + 6, 2, C_BLACK, bg);
        }
    }

    if (hasScroll) {
        var sbX = SW - 28;
        var sbW = 24;
        var btnH = 26;
        var trackY = topY + btnH + 2;
        var trackH = availH - (btnH * 2) - 4;
        var cx = sbX + Math.floor(sbW / 2);

        gFillRect(sbX, topY, sbW, btnH, C_PANEL);
        gDrawRoundRect(sbX, topY, sbW, btnH, 3, C_ORANGE);
        drawUpArrowIcon(cx, topY + Math.floor(btnH / 2), C_ORANGE);

        if (trackH > 10) {
            gFillRect(sbX, trackY, sbW, trackH, C_CELL);
            gDrawRect(sbX, trackY, sbW, trackH, C_BORDER);
            var thumbH = Math.max(14, Math.floor((trackH * visible) / items.length));
            var maxScroll = Math.max(1, items.length - visible);
            var thumbY = trackY + Math.floor(((trackH - thumbH) * scrollIdx) / maxScroll);
            gFillRect(sbX + 4, thumbY, sbW - 8, thumbH, C_ORANGE);
        }

        var dnY = topY + availH - btnH;
        gFillRect(sbX, dnY, sbW, btnH, C_PANEL);
        gDrawRoundRect(sbX, dnY, sbW, btnH, 3, C_ORANGE);
        drawDownArrowIcon(cx, dnY + Math.floor(btnH / 2), C_ORANGE);
    }
}

function getComposerLayout() {
    var infoY = HEADER_H;
    var infoH = 18;
    var transH = 26;
    var transY = SH - SOFTKEY_H - transH - 2;
    var gridY = infoY + infoH + 2;
    var gridH = transY - gridY - 2;
    var labelW = 34;
    var numH = 15;
    var rowH = Math.floor((gridH - numH - 4) / TRACK_COUNT);
    var colW = (SW >= 300) ? 28 : 29;
    var visCols = Math.floor((SW - labelW - 6) / colW);
    if (visCols < 4) visCols = 4;

    return {
        infoY: infoY, infoH: infoH,
        transY: transY, transH: transH,
        gridY: gridY, gridH: gridH,
        labelW: labelW, numH: numH,
        rowH: rowH, colW: colW, visCols: visCols
    };
}

function ensureComposerScrollVisible(targetStep) {
    var L = getComposerLayout();
    if (targetStep < state.scrollStep) {
        state.scrollStep = targetStep;
    } else if (targetStep >= state.scrollStep + L.visCols) {
        state.scrollStep = targetStep - L.visCols + 1;
    }
    if (state.scrollStep < 0) state.scrollStep = 0;
}

function drawComposerScreen() {
    var trInfo = TRACK_INFO[state.cursorTrack];
    drawChrome("MusicDJ: " + trInfo.name, "Options", "Back");

    var L = getComposerLayout();

    gFillRect(0, L.infoY, SW, L.infoH, C_PANEL);
    gFillRect(0, L.infoY + L.infoH - 1, SW, 1, C_BORDER);
    var shortName = state.songName.length > 13 ? state.songName.substring(0, 13) : state.songName;
    gDrawString(shortName, 4, L.infoY + 4, 1, C_TEXT, C_PANEL);
    gDrawString("St:" + (state.cursorStep + 1), Math.floor(SW / 2) - 18, L.infoY + 4, 1, C_ORANGE, C_PANEL);
    var bpmStr = state.bpm + "BPM";
    gDrawString(bpmStr, SW - (bpmStr.length * 6) - 6, L.infoY + 4, 1, C_BLUE, C_PANEL);

    gFillRect(2, L.gridY, L.labelW - 2, L.numH, C_PANEL);
    gDrawRect(2, L.gridY, L.labelW - 2, L.numH, C_BORDER);
    gDrawString("#", 13, L.gridY + 4, 1, C_MUTED, C_PANEL);

    var totalSteps = getStepCount();
    for (var c = 0; c < L.visCols; c++) {
        var sIdx = state.scrollStep + c;
        if (sIdx >= totalSteps) break;
        var sx = L.labelW + 2 + (c * L.colW);
        var isCurCol = (sIdx === state.cursorStep);
        var isPlayCol = (state.playing && sIdx === state.currentStep);
        var nBg = isPlayCol ? C_BLUE_BG : (isCurCol ? C_ORANGE_BG : C_PANEL);
        var nFg = isPlayCol ? C_BLUE : (isCurCol ? C_ORANGE : C_MUTED);
        gFillRect(sx, L.gridY, L.colW - 2, L.numH, nBg);
        gDrawRect(sx, L.gridY, L.colW - 2, L.numH, isPlayCol ? C_BLUE : (isCurCol ? C_ORANGE : C_BORDER));
        gDrawString(String(sIdx + 1), sx + (sIdx >= 9 ? 7 : 10), L.gridY + 4, 1, nFg, nBg);
    }

    for (var t = 0; t < TRACK_COUNT; t++) {
        var ry = L.gridY + L.numH + 2 + (t * (L.rowH + 1));
        var activeTrack = (t === state.cursorTrack);
        var lBg = activeTrack ? C_ORANGE_BG : C_PANEL;
        var lBorder = activeTrack ? C_ORANGE : C_BORDER;

        gFillRect(2, ry, L.labelW - 2, L.rowH - 1, lBg);
        gDrawRect(2, ry, L.labelW - 2, L.rowH - 1, lBorder);
        gDrawString(TRACK_INFO[t].short, 7, ry + Math.floor(L.rowH / 2) - 4, 1, TRACK_INFO[t].color, lBg);

        for (var col = 0; col < L.visCols; col++) {
            var step = state.scrollStep + col;
            if (step >= totalSteps) break;
            var cx = L.labelW + 2 + (col * L.colW);
            var val = state.data[t][step] || 0;
            var isCur = (t === state.cursorTrack && step === state.cursorStep);
            var isPlay = (state.playing && step === state.currentStep);

            var cBg = (val > 0) ? C_ORANGE : C_CELL;
            if (isPlay) cBg = (val > 0) ? C_BLUE : C_BLUE_BG;
            var cFg = (val > 0) ? C_BLACK : C_MUTED;

            gFillRect(cx, ry, L.colW - 2, L.rowH - 1, cBg);
            if (isCur) {
                gDrawRect(cx, ry, L.colW - 2, L.rowH - 1, C_WHITE);
                gDrawRect(cx + 1, ry + 1, L.colW - 4, L.rowH - 3, C_WHITE);
            } else if (isPlay) {
                gDrawRect(cx, ry, L.colW - 2, L.rowH - 1, C_BLUE);
            } else {
                gDrawRect(cx, ry, L.colW - 2, L.rowH - 1, C_BORDER);
            }

            if (val > 0) {
                var tx = cx + (val >= 10 ? 7 : 10);
                var ty = ry + Math.floor(L.rowH / 2) - 4;
                gDrawString(String(val), tx, ty, 1, cFg, cBg);
            }
        }
    }

    var btnW = Math.floor((SW - 20) / 4);
    for (var b = 0; b < 4; b++) {
        var bx = 4 + b * (btnW + 4);
        var bBg = (b === 0 && state.playing) ? C_ORANGE_DK : C_PANEL;
        var bBorder = (b === 0 && state.playing) ? C_ORANGE : C_BORDER;
        gFillRect(bx, L.transY, btnW, L.transH, bBg);
        gDrawRoundRect(bx, L.transY, btnW, L.transH, 3, bBorder);

        var midX = bx + Math.floor(btnW / 2);
        var midY = L.transY + Math.floor(L.transH / 2);
        if (b === 0) {
            if (state.playing) drawStopIcon(midX, midY, C_WHITE);
            else drawPlayIcon(midX, midY, C_ORANGE);
        } else if (b === 1) {
            drawStopIcon(midX, midY, C_TEXT);
        } else {
            var lbl = (b === 2) ? "BPM-" : "BPM+";
            gDrawString(lbl, bx + Math.floor((btnW - (lbl.length * 6)) / 2), L.transY + 9, 1, C_TEXT, bBg);
        }
    }
}

function drawPlayerScreen() {
    drawChrome("Now Playing", state.playerPlaying ? "Stop" : "Play", "Back");

    var cx = Math.floor(SW / 2);
    var topY = HEADER_H + 8;

    var discR = (SH >= 280) ? 28 : 20;
    var discY = topY + discR + 4;
    gFillCircle(cx, discY, discR, C_ORANGE_BG);
    gFillCircle(cx, discY, discR - 5, state.playerPlaying ? C_ORANGE : C_PANEL);
    gFillCircle(cx, discY, 6, C_BG);

    var infoY = discY + discR + 8;
    gDrawString(state.songName, Math.max(8, cx - (state.songName.length * 4)), infoY, 2, C_WHITE, C_BG);
    var sub = state.renderedMode + " | " + state.bpm + " BPM";
    gDrawString(sub, Math.max(8, cx - (sub.length * 3)), infoY + 20, 1, C_ORANGE, C_BG);

    var barY = infoY + 38;
    var barW = SW - 32;
    gFillRect(16, barY, barW, 10, C_PANEL);
    gDrawRect(16, barY, barW, 10, C_BORDER);
    if (state.renderedDurationMs > 0) {
        var pct = Math.min(1, state.playerElapsedMs / state.renderedDurationMs);
        var fw = Math.floor((barW - 2) * pct);
        if (fw > 0) gFillRect(17, barY + 1, fw, 8, C_ORANGE);
    }

    var tCur = formatTimeMs(state.playerElapsedMs);
    var tDur = formatTimeMs(state.renderedDurationMs);
    gDrawString(tCur, 16, barY + 14, 1, C_TEXT, C_BG);
    gDrawString(tDur, SW - 16 - (tDur.length * 6), barY + 14, 1, C_MUTED, C_BG);

    var ctrlY = SH - SOFTKEY_H - 36;
    var btnW = Math.floor((SW - 36) / 2);
    gFillRect(12, ctrlY, btnW, 28, state.playerPlaying ? C_ORANGE_DK : C_ORANGE);
    gDrawRoundRect(12, ctrlY, btnW, 28, 4, C_WHITE);
    var pLbl = state.playerPlaying ? "RESTART" : "PLAY";
    gDrawString(pLbl, 12 + Math.floor((btnW - (pLbl.length * 8)) / 2), ctrlY + 6, 2, C_BLACK, state.playerPlaying ? C_ORANGE_DK : C_ORANGE);

    var sX = 24 + btnW;
    gFillRect(sX, ctrlY, btnW, 28, C_PANEL);
    gDrawRoundRect(sX, ctrlY, btnW, 28, 4, C_BORDER);
    gDrawString("STOP", sX + Math.floor((btnW - 32) / 2), ctrlY + 6, 2, C_TEXT, C_PANEL);
}

function drawPointListScreen() {
    var trName = TRACK_INFO[state.cursorTrack].name;
    drawListScreen("Point: " + trName, SOUND_POINTS, state.pointIndex, state.pointScroll, "Select", "Back",
        function(pt, idx, y, h, active, fg, bg, listW) {
            var numStr = (pt.id === 0) ? "--" : (pt.id < 10 ? "0" + pt.id : String(pt.id));
            gDrawString(numStr, 10, y + 9, 2, active ? C_BLACK : C_ORANGE, bg);
            gDrawString(pt.name, 42, y + 9, 2, fg, bg);
            gDrawString(pt.cat, listW - (pt.cat.length * 6) - 6, y + 13, 1, active ? C_BLACK : C_MUTED, bg);
        }
    );
}

function drawTemplatesScreen() {
    drawListScreen("Templates", TEMPLATES, state.templateIndex, state.templateScroll, "Load", "Back",
        function(tpl, idx, y, h, active, fg, bg, listW) {
            gDrawString(tpl.name, 10, y + 3, 2, fg, bg);
            gDrawString(tpl.desc, 10, y + 21, 1, active ? C_BLACK : C_MUTED, bg);
        }
    );
}

function drawImportListScreen() {
    drawListScreen("Import .mdj", state.importFiles, state.importIndex, state.importScroll, "Load", "Back",
        function(entry, idx, y, h, active, fg, bg, listW) {
            gDrawString(entry.name, 10, y + 8, 2, fg, bg);
        }
    );
}

function drawSongInfoScreen() {
    drawChrome("Song Name", "Save", "Back");
    var y0 = HEADER_H + 6;
    gDrawString("Name (Keyboard or Tap):", 8, y0, 1, C_MUTED, C_BG);
    gFillRect(8, y0 + 14, SW - 16, 26, C_PANEL);
    gDrawRect(8, y0 + 14, SW - 16, 26, C_ORANGE);
    gDrawString(state.editName + "_", 14, y0 + 19, 2, C_WHITE, C_PANEL);

    gDrawString("Tempo: " + state.bpm + " BPM   Steps: " + getStepCount(), 8, y0 + 46, 1, C_TEXT, C_BG);

    var kbY = y0 + 62;
    var kbH = SH - SOFTKEY_H - kbY - 4;
    var rowH = Math.floor(kbH / 4);
    var keyW = Math.floor((SW - 12) / 10);

    for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 10; c++) {
            var ch = KB_ROWS[r][c];
            var kx = 6 + (c * keyW);
            var ky = kbY + (r * rowH);
            var kBg = (ch === "OK") ? C_ORANGE_DK : ((ch === "<") ? C_RED : C_PANEL);
            gFillRect(kx + 1, ky + 1, keyW - 2, rowH - 2, kBg);
            gDrawRect(kx + 1, ky + 1, keyW - 2, rowH - 2, C_BORDER);
            var disp = (ch === " ") ? "_" : ch;
            var dx = kx + Math.floor((keyW - (disp.length * 6)) / 2);
            var dy = ky + Math.floor(rowH / 2) - 4;
            gDrawString(disp, dx, dy, 1, C_WHITE, kBg);
        }
    }
}

function drawTempoScreen() {
    drawChrome("Set Tempo", "OK", "Back");
    var cy = Math.floor(SH / 2) - 18;
    var bpmTxt = state.bpm + " BPM";
    gDrawString(bpmTxt, Math.floor(SW / 2) - (bpmTxt.length * 6), cy - 28, 4, C_ORANGE, C_BG);

    var steps = ["-10", "-5", "+5", "+10"];
    var bw = Math.floor((SW - 28) / 4);
    for (var i = 0; i < 4; i++) {
        var bx = 8 + i * (bw + 4);
        gFillRect(bx, cy + 16, bw, 32, C_PANEL);
        gDrawRoundRect(bx, cy + 16, bw, 32, 4, C_ORANGE);
        gDrawString(steps[i], bx + Math.floor((bw - steps[i].length * 8) / 2), cy + 24, 2, C_WHITE, C_PANEL);
    }
}

function drawHelpScreen() {
    drawChrome("Help", "", "Back");
    var y = HEADER_H + 8;
    var lines = [
        "WAV loops: Mixes all 4 tracks",
        "into 1 WAV (data/0..3/*.wav).",
        "MP3 loops: Plays MP3 per track.",
        "Touch: Swipe lists, Tap arrows",
        "Point List: 1st tap=Preview, 2nd=OK",
        "Keys: 2/8/4/6=Move, 5=OK, 1=Play",
        "WAV: " + state.wavCount + "/128  MP3: " + state.mp3Count + "/128",
        "Silence file: " + (state.silenceSample ? "OK" : "None")
    ];
    for (var i = 0; i < lines.length; i++) {
        if (y + (i * 18) < SH - SOFTKEY_H - 12) {
            gDrawString(lines[i], 8, y + (i * 18), 1, (i >= 6) ? C_ORANGE : C_TEXT, C_BG);
        }
    }
}

function drawDialogScreen() {
    drawChrome(state.dialogTitle, "OK", "Back");
    var boxW = SW - 28;
    var boxH = 100;
    var bx = 14;
    var by = Math.floor(SH / 2) - 54;
    gFillRect(bx, by, boxW, boxH, C_PANEL);
    gDrawRoundRect(bx, by, boxW, boxH, 4, C_ORANGE);

    var parts = state.dialogMsg.split("\n");
    for (var i = 0; i < parts.length; i++) {
        gDrawString(parts[i], bx + 10, by + 16 + (i * 18), 1, C_TEXT, C_PANEL);
    }
    gFillRect(bx + 20, by + boxH - 30, boxW - 40, 22, C_ORANGE);
    gDrawString("OK", Math.floor(SW / 2) - 8, by + boxH - 27, 2, C_BLACK, C_ORANGE);
}

function drawToastOverlay() {
    if (!state.toastText || nowMs() > state.toastUntil) return;
    var tw = Math.min(SW - 20, state.toastText.length * 7 + 16);
    var tx = Math.floor((SW - tw) / 2);
    var ty = SH - SOFTKEY_H - 24;
    gFillRect(tx, ty, tw, 18, C_ORANGE_DK);
    gDrawRect(tx, ty, tw, 18, C_WHITE);
    gDrawString(state.toastText, tx + 8, ty + 5, 1, C_WHITE, C_ORANGE_DK);
}

function drawCurrentScreen() {
    if (state.screen === "main") {
        drawListScreen("MusicDJ", MAIN_MENU, state.menuIndex, state.menuScroll, "Select", "Exit", null);
    } else if (state.screen === "composer") {
        drawComposerScreen();
    } else if (state.screen === "player") {
        drawPlayerScreen();
    } else if (state.screen === "pointList") {
        drawPointListScreen();
    } else if (state.screen === "templates") {
        drawTemplatesScreen();
    } else if (state.screen === "options") {
        drawListScreen("Options", OPTIONS_MENU, state.menuIndex, state.menuScroll, "Select", "Back", null);
    } else if (state.screen === "importList") {
        drawImportListScreen();
    } else if (state.screen === "songInfo") {
        drawSongInfoScreen();
    } else if (state.screen === "tempo") {
        drawTempoScreen();
    } else if (state.screen === "help") {
        drawHelpScreen();
    } else if (state.screen === "dialog") {
        drawDialogScreen();
    }
    drawToastOverlay();
}

function renderFrame() {
    if (useSprite) {
        for (var s = 0; s < NUM_SLICES; s++) {
            sliceY = s * SLICE_H;
            activeSliceH = Math.min(SLICE_H, SH - sliceY);
            System.bindSprite(true);
            System.fillScreen(C_BG);
            drawCurrentScreen();
            System.bindSprite(false);
            System.pushSprite(0, sliceY);
        }
    } else {
        sliceY = 0;
        activeSliceH = SH;
        System.fillScreen(C_BG);
        drawCurrentScreen();
    }
    state.dirty = false;
}

/* ============================================================================
   NAVIGATION & ACTIONS
============================================================================ */

function adjustListScroll(idx, scroll, listLen, itemH) {
    var availH = SH - HEADER_H - SOFTKEY_H - 4;
    var vis = Math.max(1, Math.floor(availH / itemH));
    if (idx < scroll) return idx;
    if (idx >= scroll + vis) return idx - vis + 1;
    return scroll;
}

function scrollListBy(delta) {
    var m = getListScreenMeta();
    if (!m || m.len <= m.vis) return;
    var maxScroll = Math.max(0, m.len - m.vis);
    var next = m.scroll + delta;
    if (next < 0) next = 0;
    if (next > maxScroll) next = maxScroll;

    if (state.screen === "main") state.menuScroll = next;
    else if (state.screen === "options") state.menuScroll = next;
    else if (state.screen === "pointList") state.pointScroll = next;
    else if (state.screen === "templates") state.templateScroll = next;
    else if (state.screen === "importList") state.importScroll = next;
    state.dirty = true;
}

function setListScrollAbsolute(targetScroll) {
    var m = getListScreenMeta();
    if (!m || m.len <= m.vis) return;
    var maxScroll = Math.max(0, m.len - m.vis);
    var next = Math.max(0, Math.min(maxScroll, targetScroll));
    if (state.screen === "main") state.menuScroll = next;
    else if (state.screen === "options") state.menuScroll = next;
    else if (state.screen === "pointList") state.pointScroll = next;
    else if (state.screen === "templates") state.templateScroll = next;
    else if (state.screen === "importList") state.importScroll = next;
    state.dirty = true;
}

function openPointList() {
    flushKeyboard();
    stopLivePlayback();
    ensureStepCapacity(state.cursorStep + 1);
    state.pointIndex = state.data[state.cursorTrack][state.cursorStep] || 0;
    state.pointScroll = adjustListScroll(state.pointIndex, 0, SOUND_POINTS.length, 34);
    state.screen = "pointList";
    previewPoint(state.cursorTrack, state.pointIndex);
    state.dirty = true;
}

function confirmPointSelection() {
    ensureStepCapacity(state.cursorStep + 1);
    state.data[state.cursorTrack][state.cursorStep] = state.pointIndex;
    previewPoint(state.cursorTrack, state.pointIndex);
    state.screen = "composer";
    state.dirty = true;
}

function changeBpm(delta) {
    state.bpm += delta;
    if (state.bpm < 30) state.bpm = 30;
    if (state.bpm > 300) state.bpm = 300;
    showToast("Tempo: " + state.bpm + " BPM");
    state.dirty = true;
}

function handleMainMenuSelect() {
    flushKeyboard();
    if (state.menuIndex === 0) {
        stopLivePlayback();
        state.data = createEmptySong(INITIAL_STEPS);
        state.bpm = 80;
        state.songName = "My song";
        state.cursorTrack = 0;
        state.cursorStep = 0;
        state.scrollStep = 0;
        state.screen = "composer";
    } else if (state.menuIndex === 1) {
        if (loadLocalSong()) state.screen = "composer";
    } else if (state.menuIndex === 2) {
        state.templateCaller = "main";
        state.templateIndex = 0;
        state.templateScroll = 0;
        state.screen = "templates";
    } else if (state.menuIndex === 3) {
        openImportList("main");
    } else if (state.menuIndex === 4) {
        state.screen = "help";
    } else if (state.menuIndex === 5) {
        state.running = false;
    }
    state.dirty = true;
}

function handleOptionSelect() {
    flushKeyboard();
    if (state.menuIndex === 0) {
        renderAndPlaySong();
    } else if (state.menuIndex === 1) {
        state.screen = "composer";
        startMp3OrLivePlayback();
    } else if (state.menuIndex === 2) {
        saveLocalSong();
        state.screen = "composer";
    } else if (state.menuIndex === 3) {
        state.templateCaller = "options";
        state.templateIndex = 0;
        state.templateScroll = 0;
        state.screen = "templates";
    } else if (state.menuIndex === 4) {
        exportMDJ();
    } else if (state.menuIndex === 5) {
        openImportList("options");
    } else if (state.menuIndex === 6) {
        state.editName = state.songName;
        state.screen = "songInfo";
    } else if (state.menuIndex === 7) {
        var len = getStepCount();
        for (var s = 0; s < len; s++) state.data[state.cursorTrack][s] = 0;
        state.screen = "composer";
        showToast("Track cleared");
    } else if (state.menuIndex === 8) {
        state.data = createEmptySong(INITIAL_STEPS);
        state.cursorTrack = 0;
        state.cursorStep = 0;
        state.scrollStep = 0;
        state.screen = "composer";
        showToast("Song cleared");
    } else if (state.menuIndex === 9) {
        state.screen = "tempo";
    }
    state.dirty = true;
}

function applyTemplate() {
    var tpl = TEMPLATES[state.templateIndex];
    if (!tpl) return;
    stopLivePlayback();
    state.data = cloneData(tpl.data);
    state.bpm = tpl.bpm;
    state.songName = tpl.name;
    state.cursorTrack = 0;
    state.cursorStep = 0;
    state.scrollStep = 0;
    state.screen = "composer";
    showToast("Loaded: " + tpl.name);
}

function saveSongName() {
    var trimmed = state.editName.replace(/^\s+|\s+$/g, "");
    if (trimmed.length > 0) state.songName = trimmed.substring(0, 24);
    state.screen = "composer";
    showToast("Name updated");
}

function doUp() {
    if (state.screen === "main") {
        state.menuIndex = (state.menuIndex - 1 + MAIN_MENU.length) % MAIN_MENU.length;
        state.menuScroll = adjustListScroll(state.menuIndex, state.menuScroll, MAIN_MENU.length, 28);
    } else if (state.screen === "options") {
        state.menuIndex = (state.menuIndex - 1 + OPTIONS_MENU.length) % OPTIONS_MENU.length;
        state.menuScroll = adjustListScroll(state.menuIndex, state.menuScroll, OPTIONS_MENU.length, 28);
    } else if (state.screen === "templates") {
        state.templateIndex = (state.templateIndex - 1 + TEMPLATES.length) % TEMPLATES.length;
        state.templateScroll = adjustListScroll(state.templateIndex, state.templateScroll, TEMPLATES.length, 34);
    } else if (state.screen === "importList") {
        state.importIndex = (state.importIndex - 1 + state.importFiles.length) % state.importFiles.length;
        state.importScroll = adjustListScroll(state.importIndex, state.importScroll, state.importFiles.length, 34);
    } else if (state.screen === "pointList") {
        state.pointIndex = (state.pointIndex - 1 + SOUND_POINTS.length) % SOUND_POINTS.length;
        state.pointScroll = adjustListScroll(state.pointIndex, state.pointScroll, SOUND_POINTS.length, 34);
        previewPoint(state.cursorTrack, state.pointIndex);
    } else if (state.screen === "composer") {
        state.cursorTrack = (state.cursorTrack - 1 + TRACK_COUNT) % TRACK_COUNT;
    }
    state.dirty = true;
}

function doDown() {
    if (state.screen === "main") {
        state.menuIndex = (state.menuIndex + 1) % MAIN_MENU.length;
        state.menuScroll = adjustListScroll(state.menuIndex, state.menuScroll, MAIN_MENU.length, 28);
    } else if (state.screen === "options") {
        state.menuIndex = (state.menuIndex + 1) % OPTIONS_MENU.length;
        state.menuScroll = adjustListScroll(state.menuIndex, state.menuScroll, OPTIONS_MENU.length, 28);
    } else if (state.screen === "templates") {
        state.templateIndex = (state.templateIndex + 1) % TEMPLATES.length;
        state.templateScroll = adjustListScroll(state.templateIndex, state.templateScroll, TEMPLATES.length, 34);
    } else if (state.screen === "importList") {
        state.importIndex = (state.importIndex + 1) % state.importFiles.length;
        state.importScroll = adjustListScroll(state.importIndex, state.importScroll, state.importFiles.length, 34);
    } else if (state.screen === "pointList") {
        state.pointIndex = (state.pointIndex + 1) % SOUND_POINTS.length;
        state.pointScroll = adjustListScroll(state.pointIndex, state.pointScroll, SOUND_POINTS.length, 34);
        previewPoint(state.cursorTrack, state.pointIndex);
    } else if (state.screen === "composer") {
        state.cursorTrack = (state.cursorTrack + 1) % TRACK_COUNT;
    }
    state.dirty = true;
}

function doLeft() {
    if (state.screen === "composer" && state.cursorStep > 0) {
        state.cursorStep--;
        ensureComposerScrollVisible(state.cursorStep);
        state.dirty = true;
    } else if (state.screen === "tempo") {
        changeBpm(-5);
    }
}

function doRight() {
    if (state.screen === "composer") {
        state.cursorStep++;
        if (state.cursorStep >= getStepCount()) ensureStepCapacity(state.cursorStep + 4);
        ensureComposerScrollVisible(state.cursorStep);
        state.dirty = true;
    } else if (state.screen === "tempo") {
        changeBpm(5);
    }
}

function doSelect() {
    if (state.screen === "main") handleMainMenuSelect();
    else if (state.screen === "composer") openPointList();
    else if (state.screen === "player") {
        if (state.playerPlaying) stopPlayerAudio(); else startPlayerAudio();
    }
    else if (state.screen === "pointList") confirmPointSelection();
    else if (state.screen === "templates") applyTemplate();
    else if (state.screen === "importList") loadSelectedImport();
    else if (state.screen === "options") handleOptionSelect();
    else if (state.screen === "songInfo") saveSongName();
    else if (state.screen === "tempo") { state.screen = "composer"; state.dirty = true; }
    else if (state.screen === "dialog") { state.screen = state.dialogReturn; state.dirty = true; }
}

function doLeftSoft() {
    if (state.screen === "composer") {
        flushKeyboard();
        state.menuIndex = 0;
        state.menuScroll = 0;
        state.screen = "options";
        state.dirty = true;
    } else {
        doSelect();
    }
}

function doBack() {
    flushKeyboard();
    state.previewQueue = [];
    stopAudio();
    if (state.screen === "main") {
        state.running = false;
    } else if (state.screen === "composer") {
        stopLivePlayback();
        state.menuIndex = 0;
        state.menuScroll = 0;
        state.screen = "main";
    } else if (state.screen === "player") {
        stopPlayerAudio();
        state.screen = "composer";
    } else if (state.screen === "pointList" || state.screen === "options" || state.screen === "songInfo" || state.screen === "tempo") {
        state.screen = "composer";
    } else if (state.screen === "templates" || state.screen === "importList") {
        state.screen = state.templateCaller || "main";
    } else if (state.screen === "help") {
        state.screen = "main";
    } else if (state.screen === "dialog") {
        state.screen = state.dialogReturn;
    }
    state.dirty = true;
}

/* ============================================================================
   INPUT POLLING (TOUCH TAP + SWIPE + ICON SCROLLBAR, TRACKBALL, KEYBOARD)
============================================================================ */

var touchActive = false;
var touchStartX = 0;
var touchStartY = 0;
var touchLastX = 0;
var touchLastY = 0;
var touchDragging = false;
var touchScrollAcc = 0;
var lastTapAt = 0;
var tbAccX = 0;
var tbAccY = 0;
var wasTbClick = false;

function handleTap(x, y) {
    if (y >= SH - SOFTKEY_H) {
        if (x < SW / 2) doLeftSoft();
        else doBack();
        return;
    }

    if (state.screen === "dialog") { doSelect(); return; }
    if (state.screen === "help") { doBack(); return; }

    if (state.screen === "player") {
        var ctrlY = SH - SOFTKEY_H - 36;
        if (y >= ctrlY && y <= ctrlY + 28) {
            if (x < SW / 2) startPlayerAudio();
            else stopPlayerAudio();
        }
        return;
    }

    if (state.screen === "tempo") {
        var cy = Math.floor(SH / 2) - 18;
        if (y >= cy + 12 && y <= cy + 52) {
            var bw = Math.floor((SW - 28) / 4);
            var idx = Math.floor((x - 8) / (bw + 4));
            var deltas = [-10, -5, 5, 10];
            if (idx >= 0 && idx < 4) changeBpm(deltas[idx]);
        }
        return;
    }

    if (state.screen === "songInfo") {
        var kbY = HEADER_H + 68;
        var kbH = SH - SOFTKEY_H - kbY - 4;
        if (y >= kbY && y < SH - SOFTKEY_H) {
            var rowH = Math.floor(kbH / 4);
            var keyW = Math.floor((SW - 12) / 10);
            var r = Math.floor((y - kbY) / rowH);
            var c = Math.floor((x - 6) / keyW);
            if (r >= 0 && r < 4 && c >= 0 && c < 10) {
                var ch = KB_ROWS[r][c];
                if (ch === "OK") saveSongName();
                else if (ch === "<") {
                    if (state.editName.length > 0) {
                        state.editName = state.editName.substring(0, state.editName.length - 1);
                    }
                } else if (state.editName.length < 24) {
                    state.editName += ch;
                }
                state.dirty = true;
            }
        }
        return;
    }

    var meta = getListScreenMeta();
    if (meta) {
        var topY = HEADER_H + 2;
        var availH = SH - HEADER_H - SOFTKEY_H - 4;
        var hasScroll = meta.len > meta.vis;

        if (hasScroll && x >= SW - 32 && y >= topY && y < SH - SOFTKEY_H) {
            var btnH = 26;
            var dnY = topY + availH - btnH;
            var stepAmt = Math.max(1, meta.vis - 2);
            if (y < topY + btnH + 2) {
                scrollListBy(-stepAmt);
            } else if (y >= dnY - 2) {
                scrollListBy(stepAmt);
            } else {
                var trackY = topY + btnH + 2;
                var trackH = Math.max(1, availH - (btnH * 2) - 4);
                var ratio = (y - trackY) / trackH;
                var maxScroll = Math.max(0, meta.len - meta.vis);
                setListScrollAbsolute(Math.round(ratio * maxScroll));
            }
            return;
        }

        if (y >= topY) {
            var row = Math.floor((y - topY) / meta.itemH);
            if (row < 0 || row >= meta.vis) return;
            var targetIdx = meta.scroll + row;
            if (targetIdx >= meta.len) return;

            if (state.screen === "main") {
                state.menuIndex = targetIdx;
                handleMainMenuSelect();
            } else if (state.screen === "options") {
                state.menuIndex = targetIdx;
                handleOptionSelect();
            } else if (state.screen === "pointList") {
                if (targetIdx === state.pointIndex) {
                    confirmPointSelection();
                } else {
                    state.pointIndex = targetIdx;
                    previewPoint(state.cursorTrack, state.pointIndex);
                    state.dirty = true;
                }
            } else if (state.screen === "templates") {
                state.templateIndex = targetIdx;
                applyTemplate();
            } else if (state.screen === "importList") {
                state.importIndex = targetIdx;
                loadSelectedImport();
            }
        }
        return;
    }

    if (state.screen === "composer") {
        var L = getComposerLayout();

        if (y >= L.infoY && y < L.infoY + L.infoH && x > SW - 70) {
            state.screen = "tempo";
            state.dirty = true;
            return;
        }

        if (y >= L.transY && y <= L.transY + L.transH) {
            var btnW = Math.floor((SW - 20) / 4);
            var b = Math.floor((x - 4) / (btnW + 4));
            if (b === 0) {
                if (state.playing) stopLivePlayback();
                else handlePlayAction();
            } else if (b === 1) {
                stopLivePlayback();
                stopAudio();
            } else if (b === 2) {
                changeBpm(-5);
            } else if (b === 3) {
                changeBpm(5);
            }
            return;
        }

        if (y >= L.gridY && y < L.gridY + L.numH && x >= L.labelW + 2) {
            var colH = Math.floor((x - L.labelW - 2) / L.colW);
            var target = state.scrollStep + colH;
            if (target < getStepCount()) {
                state.cursorStep = target;
                state.dirty = true;
            }
            return;
        }

        var gridTop = L.gridY + L.numH + 2;
        if (y >= gridTop && y < L.transY) {
            var tr = Math.floor((y - gridTop) / (L.rowH + 1));
            if (tr >= 0 && tr < TRACK_COUNT) {
                state.cursorTrack = tr;
                if (x >= L.labelW + 2) {
                    var col = Math.floor((x - L.labelW - 2) / L.colW);
                    var step = state.scrollStep + col;
                    if (step >= getStepCount()) ensureStepCapacity(step + 4);
                    state.cursorStep = step;
                    openPointList();
                } else {
                    state.dirty = true;
                }
            }
        }
    }
}

function handleKeyInput(rawKey) {
    if (!rawKey) return;
    var k = String(rawKey);
    var kl = k.toLowerCase();

    if (state.screen === "songInfo") {
        if (k === "\n" || k === "\r" || kl === "enter" || kl === "return") {
            saveSongName();
        } else if (k === "\b" || kl === "backspace") {
            if (state.editName.length > 0) {
                state.editName = state.editName.substring(0, state.editName.length - 1);
                state.dirty = true;
            }
        } else if (k === "\x1b" || kl === "esc" || kl === "escape") {
            doBack();
        } else if (k.length === 1 && k.charCodeAt(0) >= 32 && k.charCodeAt(0) < 127) {
            if (state.editName.length < 24) { state.editName += k; state.dirty = true; }
        }
        return;
    }

    if (k === "2" || kl === "w" || kl === "up") doUp();
    else if (k === "8" || kl === "s" || kl === "down") doDown();
    else if (k === "4" || kl === "a" || kl === "left") doLeft();
    else if (k === "6" || kl === "d" || kl === "right") doRight();
    else if (k === "5" || k === "\n" || k === "\r" || kl === "enter" || kl === "return" || k === " " || kl === "space") doSelect();
    else if (k === "1") {
        if (state.screen === "player") {
            if (state.playerPlaying) stopPlayerAudio(); else startPlayerAudio();
        } else if (state.playing) {
            stopLivePlayback();
        } else {
            handlePlayAction();
        }
    }
    else if (k === "3") changeBpm(-5);
    else if (k === "9") changeBpm(5);
    else if (k === "*" || kl === "o") {
        if (state.screen === "composer") {
            flushKeyboard();
            state.menuIndex = 0; state.menuScroll = 0;
            state.screen = "options"; state.dirty = true;
        }
    }
    else if (k === "#" || kl === "x") {
        if (state.screen === "player") stopPlayerAudio();
        else { stopLivePlayback(); stopAudio(); }
    }
    else if (k === "\b" || k === "\x1b" || kl === "esc" || kl === "escape" || kl === "backspace" || kl === "q") doBack();
}

function pollInputs() {
    var t = System.getTouch();
    if (t && t.touched) {
        if (!touchActive) {
            touchActive = true;
            touchStartX = t.x;
            touchStartY = t.y;
            touchLastX = t.x;
            touchLastY = t.y;
            touchDragging = false;
            touchScrollAcc = 0;
        } else {
            var dx = t.x - touchLastX;
            var dy = t.y - touchLastY;
            touchLastX = t.x;
            touchLastY = t.y;

            if (!touchDragging && (Math.abs(t.y - touchStartY) > 10 || Math.abs(t.x - touchStartX) > 12)) {
                touchDragging = true;
            }

            if (touchDragging) {
                var listMeta = getListScreenMeta();
                if (listMeta) {
                    touchScrollAcc += dy;
                    while (touchScrollAcc <= -24) {
                        scrollListBy(1);
                        touchScrollAcc += 24;
                    }
                    while (touchScrollAcc >= 24) {
                        scrollListBy(-1);
                        touchScrollAcc -= 24;
                    }
                } else if (state.screen === "composer") {
                    touchScrollAcc += dx;
                    while (touchScrollAcc <= -24) {
                        var maxS = getStepCount();
                        if (state.scrollStep + 4 < maxS) {
                            state.scrollStep++;
                            state.dirty = true;
                        }
                        touchScrollAcc += 24;
                    }
                    while (touchScrollAcc >= 24) {
                        if (state.scrollStep > 0) {
                            state.scrollStep--;
                            state.dirty = true;
                        }
                        touchScrollAcc -= 24;
                    }
                }
            }
        }
    } else if (touchActive) {
        touchActive = false;
        if (!touchDragging && (nowMs() - lastTapAt) > 120) {
            lastTapAt = nowMs();
            handleTap(touchStartX, touchStartY);
        }
    }

    if (tb) {
        try {
            if (tb.getDelta) {
                var d = tb.getDelta();
                if (d) {
                    tbAccX += (d.dx || d.x || 0);
                    tbAccY += (d.dy || d.y || 0);
                    if (tbAccY <= -2) { doUp(); tbAccY = 0; }
                    else if (tbAccY >= 2) { doDown(); tbAccY = 0; }
                    if (tbAccX <= -2) { doLeft(); tbAccX = 0; }
                    else if (tbAccX >= 2) { doRight(); tbAccX = 0; }
                }
            }
            if (tb.isClicked) {
                var clk = tb.isClicked();
                if (clk && !wasTbClick) doSelect();
                wasTbClick = clk ? true : false;
            }
        } catch (e) {}
    }

    if (kb) {
        try {
            var avail = kb.isAvailable ? kb.isAvailable() : true;
            if (avail) {
                if (kb.getEvent) {
                    var ev = kb.getEvent();
                    if (ev) {
                        var kVal = (ev.char && ev.char.length > 0) ? ev.char : (ev.name || ev.key || "");
                        if (kVal) handleKeyInput(kVal);
                    }
                } else if (kb.getKey) {
                    var k = kb.getKey();
                    if (k !== null && k !== "") handleKeyInput(k);
                }
            }
        } catch (e) {}
    }
}

/* ============================================================================
   MAIN ENTRYPOINT
============================================================================ */

initSprite();
drawSplashProgress(10);
scanSampleLibrary();
drawSplashProgress(100);
System.delay(250);

flushKeyboard();
state.screen = "main";
state.dirty = true;

while (state.running) {
    pollInputs();
    updatePreviewTune();
    updateLivePlayback();
    updateRenderedPlayer();

    if (state.toastUntil > 0 && nowMs() > state.toastUntil) {
        state.toastUntil = 0;
        state.toastText = "";
        state.dirty = true;
    }

    if (state.dirty) {
        renderFrame();
    }

    System.delay(16);
}

stopLivePlayback();
stopPlayerAudio();
if (useSprite && System.deleteSprite) {
    try { System.deleteSprite(); } catch (e) {}
}
