const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Repository Configuration
const REPO_OWNER = 'Haris16-code';
const REPO_NAME = 'KryonOS-AppStore';
const BRANCH = 'v4.0.0-beta';
const BASE_RAW_URL = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/refs/heads/${BRANCH}`;

const runtimesDir = path.join(__dirname, '..', 'runtimes');
const rootIndexPath = path.join(__dirname, '..', 'index.json');

const TEXT_EXTENSIONS = new Set([
    '.json', '.js', '.mjs', '.cjs', '.ts', '.txt', '.md',
    '.css', '.html', '.htm', '.svg', '.xml', '.yml', '.yaml', '.csv'
]);

const rootRegistry = { runtimes: {} };

/**
 * Formats a lowercase category folder name into its display title.
 */
function formatCategoryName(folderName) {
    if (folderName.toLowerCase() === 'ai') {
        return 'AI';
    }
    return folderName
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

/**
 * Normalizes text files (CRLF -> LF, no trailing newlines) before hashing,
 * and hashes binary files (.wasm, .aot, images, etc.) from raw bytes.
 * Returns the exact byte size and SHA-256 hex digest.
 */
function processAndHashFile(filePath) {
    if (!fs.existsSync(filePath)) {
        return { size: 0, sha256: '' };
    }

    const ext = path.extname(filePath).toLowerCase();
    let buffer;

    if (TEXT_EXTENSIONS.has(ext)) {
        const rawContent = fs.readFileSync(filePath, 'utf8');
        const cleanedContent = rawContent.replace(/\r\n/g, '\n').replace(/[\r\n]+$/, '');
        if (rawContent !== cleanedContent) {
            fs.writeFileSync(filePath, cleanedContent, 'utf8');
        }
        buffer = Buffer.from(cleanedContent, 'utf8');
    } else {
        buffer = fs.readFileSync(filePath);
    }

    return {
        size: buffer.length,
        sha256: crypto.createHash('sha256').update(buffer).digest('hex')
    };
}

/**
 * Recursively collects all file paths inside an app directory as sorted POSIX relative paths.
 */
function collectAppFiles(appPath, currentDir = appPath) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true })
        .sort((a, b) => a.name.localeCompare(b.name));
    const files = [];

    for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        if (entry.isDirectory()) {
            files.push(...collectAppFiles(appPath, fullPath));
        } else if (entry.isFile()) {
            files.push(path.relative(appPath, fullPath).replace(/\\/g, '/'));
        }
    }

    return files;
}

/**
 * Resolves the app's main entry file from appJson.main, with runtime-specific fallbacks.
 */
function resolveEntryFile(appJson, runtime, relativeFiles) {
    if (typeof appJson.main === 'string' && appJson.main.trim()) {
        return appJson.main.trim().replace(/\\/g, '/');
    }
    if (runtime === 'wamr') {
        if (relativeFiles.includes('main.wasm')) return 'main.wasm';
        if (relativeFiles.includes('main.aot')) return 'main.aot';
        const binaryEntry = relativeFiles.find(f => f.endsWith('.wasm') || f.endsWith('.aot'));
        return binaryEntry || 'main.wasm';
    }
    return 'main.js';
}

function getSortedSubdirs(dirPath) {
    if (!fs.existsSync(dirPath)) return [];
    return fs.readdirSync(dirPath)
        .filter(name => fs.statSync(path.join(dirPath, name)).isDirectory())
        .sort((a, b) => a.localeCompare(b));
}

for (const runtime of getSortedSubdirs(runtimesDir)) {
    const runtimePath = path.join(runtimesDir, runtime);
    rootRegistry.runtimes[runtime] = { categories: {} };

    for (const category of getSortedSubdirs(runtimePath)) {
        const categoryPath = path.join(runtimePath, category);
        const categoryIndexPath = path.join(categoryPath, 'index.json');

        // Load existing category index.json to preserve custom/extra fields
        let existingCategoryData = { apps: {} };
        if (fs.existsSync(categoryIndexPath)) {
            try {
                existingCategoryData = JSON.parse(fs.readFileSync(categoryIndexPath, 'utf8'));
                if (!existingCategoryData.apps || typeof existingCategoryData.apps !== 'object') {
                    existingCategoryData.apps = {};
                }
            } catch {
                existingCategoryData = { apps: {} };
            }
        }

        const categoryApps = { apps: {} };

        for (const appDir of getSortedSubdirs(categoryPath)) {
            const appPath = path.join(categoryPath, appDir);
            const appJsonPath = path.join(appPath, 'app.json');

            if (!fs.existsSync(appJsonPath)) {
                continue;
            }

            try {
                const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
                const appName = appJson.name || appDir;
                const baseUrl = `${BASE_RAW_URL}/runtimes/${runtime}/${category}/${appDir}/`;

                // Sync metaUrl in app.json and write back before hashing
                appJson.metaUrl = `${baseUrl}app.json`;
                fs.writeFileSync(appJsonPath, JSON.stringify(appJson, null, 2), 'utf8');

                const relativePaths = collectAppFiles(appPath);
                const fileMap = new Map();
                const files = [];

                for (const relPath of relativePaths) {
                    const { size, sha256 } = processAndHashFile(path.join(appPath, relPath));
                    fileMap.set(relPath, { size, sha256 });
                    files.push({ path: relPath, size, sha256 });
                }

                const entryFile = resolveEntryFile(appJson, runtime, relativePaths);
                const metaInfo = fileMap.get('app.json') || processAndHashFile(appJsonPath);
                const appInfo = fileMap.get(entryFile) || processAndHashFile(path.join(appPath, entryFile));

                const previousEntry = existingCategoryData.apps[appName] || {};
                const packageName = appJson.packageName || appJson.package || previousEntry.packageName;
                const apiVersion = appJson.api !== undefined ? appJson.api : previousEntry.api;

                categoryApps.apps[appName] = {
                    ...previousEntry,
                    ...(packageName ? { packageName } : {}),
                    ...(apiVersion !== undefined ? { api: apiVersion } : {}),
                    runtime,
                    baseUrl,
                    meta: 'app.json',
                    meta_sha256: metaInfo.sha256,
                    app: entryFile,
                    app_sha256: appInfo.sha256,
                    files
                };
            } catch (error) {
                console.error(`Error processing ${appJsonPath}:`, error);
            }
        }

        fs.writeFileSync(categoryIndexPath, JSON.stringify(categoryApps, null, 2), 'utf8');
        const categoryTitle = formatCategoryName(category);
        rootRegistry.runtimes[runtime].categories[categoryTitle] =
            `${BASE_RAW_URL}/runtimes/${runtime}/${category}/index.json`;
    }
}

fs.writeFileSync(rootIndexPath, JSON.stringify(rootRegistry, null, 2), 'utf8');
console.log('KryonOS App Store registry, app.json, app entries, and SHA-256 hashes successfully updated.');
