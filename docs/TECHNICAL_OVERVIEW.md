# KryonOS App Store — Technical Overview & Integration Guide

This document explains how the `KryonOS-AppStore` repository is structured, how its automated registry pipeline works, and the exact schema of every JSON file so you can integrate the App Store client into **KryonOS**.

---

## 1. Repository Architecture

The store is backed by static JSON and app files served over GitHub Raw URLs from the `main` branch (`https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/`).

```text
KryonOS-AppStore/
├── .github/workflows/update-registry.yml   # CI workflow that runs generate-registry.js on push
├── scripts/generate-registry.js            # Generates root + category index.json, hashes, sizes, metaUrls
├── index.json                              # Root entry point listing runtimes & category index URLs
└── runtimes/
    ├── js/                                 # JavaScript runtime apps (entry: main.js / app.json "main")
    │   ├── ai/
    │   ├── demos/
    │   ├── games/
    │   ├── hardware/
    │   ├── media/
    │   ├── simulation/
    │   └── utilities/
    └── wamr/                               # WebAssembly Micro Runtime apps (entry: .wasm or .aot)
        ├── ai/
        ├── demos/
        ├── games/
        ├── hardware/
        ├── media/
        ├── simulation/
        └── utilities/
```

Every category folder is lowercase (`ai`, `demos`, `games`, `hardware`, `media`, `simulation`, `utilities`), and each app lives in its own folder: `runtimes/<runtime>/<category>/<app_folder>/`.

---

## 2. How the App Store Works (Client Discovery & Download Flow)

1. **Fetch Root Registry (`index.json`):**
   KryonOS fetches the root `index.json` to discover available runtimes (`js`, `wamr`) and the URL of each category's `index.json`.
2. **Fetch Category Registry (`runtimes/<runtime>/<category>/index.json`):**
   For the selected runtime and category, KryonOS fetches that category's `index.json`, which lists all apps in that category along with their `baseUrl`, entry filenames (`meta`, `app`), API level, and full `files[]` manifest.
3. **Filter & Display Apps:**
   KryonOS can filter apps by `runtime` (`js` vs `wamr`) and `api` level (comparing against the OS's supported API version) before even downloading individual app files.
4. **Fetch App Metadata (`baseUrl + meta` → `app.json`):**
   To display full store details (`version`, `author`, `description`, `changelog`, etc.), KryonOS downloads `baseUrl + appEntry.meta` (e.g., `baseUrl + "app.json"`) and verifies its byte `size` and `meta_sha256`.
5. **Download & Verify App Files (`baseUrl + file.path`):**
   - For single-file or multi-file apps, KryonOS iterates through `files[]`, downloading each file from `baseUrl + file.path`.
   - For each downloaded file, KryonOS verifies both its exact byte length against `file.size` and its SHA-256 digest against `file.sha256`.
   - The main executable entry point to launch is `appEntry.app` (e.g., `"main.js"` for `js`, or `"main.wasm"` / `"main.aot"` for `wamr`).

---

## 3. JSON Schemas & Field Reference

### 3.1 Root `index.json`
**Location:** `index.json`  
**Purpose:** Top-level catalog mapping each runtime to its categories and their `index.json` URLs.

```json
{
  "runtimes": {
    "js": {
      "categories": {
        "AI": "https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/runtimes/js/ai/index.json",
        "Demos": "https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/runtimes/js/demos/index.json",
        "Games": "https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/runtimes/js/games/index.json",
        "Hardware": "https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/runtimes/js/hardware/index.json",
        "Media": "https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/runtimes/js/media/index.json",
        "Simulation": "https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/runtimes/js/simulation/index.json",
        "Utilities": "https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/runtimes/js/utilities/index.json"
      }
    },
    "wamr": {
      "categories": {
        "AI": "https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/runtimes/wamr/ai/index.json",
        ...
      }
    }
  }
}
```

| Field | Type | Description |
| --- | --- | --- |
| `runtimes` | `object` | Map of runtime IDs (`"js"`, `"wamr"`). |
| `runtimes.<runtime>.categories` | `object` | Map of display category names (e.g., `"AI"`, `"Utilities"`) to their raw `index.json` URLs. |

---

### 3.2 Category `index.json`
**Location:** `runtimes/<runtime>/<category>/index.json`  
**Purpose:** Lists every app in a runtime+category, its entry filenames, base URL, and complete file integrity manifest.

```json
{
  "apps": {
    "Calculator": {
      "packageName": "com.kryonos.calculator",
      "api": 1,
      "meta": "app.json",
      "meta_sha256": "3ba45a07b7e130891060c965f315a27d2bed2abc398e958635c...",
      "app": "main.js",
      "app_sha256": "b6dde8a512898b453c600722317d3ced37306b29240dbc5330f552810cb55dd6",
      "runtime": "js",
      "baseUrl": "https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/runtimes/js/utilities/Calculator/",
      "files": [
        {
          "path": "app.json",
          "size": 571,
          "sha256": "3ba45a07b7e130891060c965f315a27d2bed2abc398e958635c..."
        },
        {
          "path": "main.js",
          "size": 4820,
          "sha256": "b6dde8a512898b453c600722317d3ced37306b29240dbc5330f552810cb55dd6"
        }
      ]
    }
  }
}
```

| Field | Type | Description |
| --- | --- | --- |
| `apps` | `object` | Map keyed by app display name (`app.json` `"name"` or folder name). |
| `packageName` | `string` | Unique reverse-DNS identifier (e.g., `"com.kryonos.calculator"`). |
| `api` | `number` | Minimum KryonOS API level required by the app. |
| `runtime` | `string` | Target runtime (`"js"` or `"wamr"`). |
| `baseUrl` | `string` | Raw base URL for the app folder (always ends with `/`). |
| `meta` | `string` | Metadata filename relative to `baseUrl` (always `"app.json"`). |
| `meta_sha256` | `string` | SHA-256 hex digest of `app.json`. |
| `app` | `string` | Entry executable filename relative to `baseUrl` (e.g., `"main.js"`, `"main.wasm"`, `"main.aot"`). |
| `app_sha256` | `string` | SHA-256 hex digest of the entry executable file. |
| `files` | `array` | Complete list of all files in the app directory (including subdirectories). |
| `files[].path` | `string` | POSIX relative path from the app root (e.g., `"main.js"`, `"assets/icon.png"`). |
| `files[].size` | `number` | Exact file size in bytes on disk. |
| `files[].sha256` | `string` | SHA-256 hex digest of the file. |

---

### 3.3 App Manifest `app.json`
**Location:** `runtimes/<runtime>/<category>/<app_folder>/app.json`  
**Purpose:** Detailed developer-provided metadata for the app.

```json
{
  "name": "OmniDict",
  "packageName": "com.shifat100.omnidict",
  "version": "1.1.0",
  "metaUrl": "https://raw.githubusercontent.com/Haris16-code/KryonOS-AppStore/refs/heads/main/runtimes/js/utilities/OmniDict/app.json",
  "api": 2,
  "main": "main.js",
  "author": "shifat100",
  "type": "Utility",
  "category": "Tools",
  "description": "Universal offline/online dictionary with GitHub catalog pack installer, live search, and multi-language packs.",
  "changelog": "Added responsive portrait/landscape/compact layouts..."
}
```

| Field | Type | Description |
| --- | --- | --- |
| `name` | `string` | Public title shown in the App Store (used as the key in category `index.json`). |
| `packageName` | `string` | Unique package ID used by KryonOS for installation & updates. |
| `version` | `string` | Semantic version string (e.g., `"1.1.0"`) used for update detection. |
| `api` | `number` | Required KryonOS API level. |
| `main` | `string` | Entry filename. For `js`, typically `"main.js"`; for `wamr`, may be a `.wasm` or `.aot` file (e.g., `"main.wasm"`, `"app.aot"`). |
| `metaUrl` | `string` | Auto-populated raw URL to this `app.json` (used for self-update checks). |
| `author` | `string` | Developer or team name. |
| `type` | `string` | App classification (e.g., `"App"`, `"Utility"`, `"Game"`). |
| `category` | `string` | Display category label. |
| `description` | `string` | Store description text. |
| `changelog` | `string` | Release notes for the current version (optional). |

---

## 4. Automated Registry Pipeline

1. **Trigger:** Pushing changes under `runtimes/**` or `scripts/generate-registry.js` to `main` triggers `.github/workflows/update-registry.yml` (or it can be run manually via `workflow_dispatch` or `node scripts/generate-registry.js`).
2. **Line-Ending & Binary Handling:**
   - Text files (`.json`, `.js`, `.txt`, `.md`, `.css`, `.html`, `.svg`, `.xml`, `.yml`, etc.) are normalized to LF with no trailing newline before computing `size` and `sha256`.
   - Binary files (`.wasm`, `.aot`, images, etc.) are read as raw `Buffer` bytes without modification so binaries remain intact and `size` / `sha256` match GitHub Raw downloads byte-for-byte.
3. **Auto-Commit:** The workflow commits updated `index.json` files and normalized `app.json` / text files back to `main`.

---

## 5. KryonOS Integration Checklist

- **URL Construction:** Always resolve file URLs as `entry.baseUrl + file.path` (or `entry.baseUrl + entry.app` / `entry.baseUrl + entry.meta`).
- **Runtime Dispatch:** Inspect `entry.runtime` (`"js"` or `"wamr"`) to route the downloaded package to the JS engine or WAMR engine. For `"wamr"`, load `entry.app` (which may be `.wasm` or `.aot`).
- **Integrity Verification:** After downloading each file in `entry.files`, verify `downloadedBytes.length === file.size` and `sha256(downloadedBytes) === file.sha256` before installing or executing.
- **Update Checks:** Compare installed `version` (from local `app.json`) against remote `app.json` (fetched via `metaUrl` or `baseUrl + meta`), or compare local `files[]` hashes against remote `files[]` hashes to support incremental/multi-file updates.
