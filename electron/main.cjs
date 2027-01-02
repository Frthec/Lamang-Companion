const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  globalShortcut,
  protocol,
  net,
  screen,
  shell,
  clipboard,
} = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execFileSync } = require("child_process");
const { pathToFileURL } = require("url");

const SUPPORTED_EXTS = new Set([".md", ".markdown", ".txt"]);
const TODO_FILENAME = "todo.json";
const HIDEOUT_FILENAME = "hideout.json";
const PRODUCTION_QUESTS_FILENAME = "production-quests.json";
const WEAPON_BUILDS_FILENAME = "weapon-builds.json";
const GITHUB_OWNER = "Frthec";
const GITHUB_REPO = "Lamang-Companion";
const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases`;
const GITHUB_API_LATEST = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
const GITHUB_API_RELEASES = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases?per_page=30`;
const ALLOWED_WEBVIEW_HOSTS = new Set(["gzwtacmap.com", "www.gzwtacmap.com"]);

let autoUpdater = null;
try {
  ({ autoUpdater } = require("electron-updater"));
} catch {
  autoUpdater = null;
}

let mainWindow = null;
let spotlightWindow = null;

app.setName("Lamang Companion");

// Enregistrement du protocole personnalisé pour charger les images locales du wiki sans erreur CORS
protocol.registerSchemesAsPrivileged([
  {
    scheme: "wiki-asset",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      bypassCSP: true,
    },
  },
]);

function getConfigPath() {
  return path.join(app.getPath("userData"), "config.json");
}

function getBundledWikiPath() {
  const candidate = app.isPackaged
    ? path.join(process.resourcesPath, "wiki")
    : path.join(__dirname, "..", "wiki");
  try {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      return candidate;
    }
  } catch {
    // ignore
  }
  return "";
}

function isSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isAllowedWebviewUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && ALLOWED_WEBVIEW_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function isPathInsideDir(targetPath, rootDir) {
  const rel = path.relative(rootDir, targetPath);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

async function resolveSafeWikiFile(filePath, allowedExts = null) {
  if (typeof filePath !== "string" || !filePath.trim()) return null;
  const cfg = loadConfig();
  const bundled = getBundledWikiPath();
  const candidates = [cfg.wikiPath, bundled].filter(Boolean);
  if (candidates.length === 0) return null;

  const tryResolveTarget = async (target) => {
    let realTarget;
    try {
      realTarget = await fs.promises.realpath(target);
      const stat = await fs.promises.stat(realTarget);
      if (!stat.isFile()) return null;
    } catch {
      return null;
    }

    if (allowedExts) {
      const ext = path.extname(realTarget).toLowerCase();
      if (!allowedExts.has(ext)) return null;
    }

    for (const root of candidates) {
      try {
        const realRoot = await fs.promises.realpath(root);
        if (isPathInsideDir(realTarget, realRoot)) {
          return realTarget;
        }
      } catch {
        // ignore missing root
      }
    }
    return null;
  };

  const direct = await tryResolveTarget(filePath);
  if (direct) return direct;

  // Fallback: if user configured a custom wikiPath that lacks newly bundled assets (e.g. images/armory/*),
  // look up the same relative path inside the bundled wiki directory.
  if (cfg.wikiPath && bundled && path.resolve(cfg.wikiPath) !== path.resolve(bundled)) {
    const rel = path.relative(cfg.wikiPath, filePath);
    if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) {
      const fallback = await tryResolveTarget(path.join(bundled, rel));
      if (fallback) return fallback;
    }
  }
  return null;
}

async function resolveSafeWikiRelativeFile(relPath, allowedExts = null) {
  if (typeof relPath !== "string" || !relPath.trim()) return null;
  const normalizedRel = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalizedRel || normalizedRel.includes("..")) return null;
  const cfg = loadConfig();
  const roots = [cfg.wikiPath, getBundledWikiPath()].filter(Boolean);
  for (const root of roots) {
    const resolved = await resolveSafeWikiFile(path.join(root, normalizedRel), allowedExts);
    if (resolved) return resolved;
  }
  return null;
}

const fileWriteQueues = new Map();
let atomicWriteSeq = 0;

function writeFileAtomicQueued(filePath, content) {
  const prev = fileWriteQueues.get(filePath) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
      const tmpPath = `${filePath}.tmp-${process.pid}-${++atomicWriteSeq}`;
      try {
        await fs.promises.writeFile(tmpPath, content, "utf-8");
        await fs.promises.rename(tmpPath, filePath);
      } catch (err) {
        await fs.promises.unlink(tmpPath).catch(() => {});
        throw err;
      }
    });
  fileWriteQueues.set(filePath, next);
  next.finally(() => {
    if (fileWriteQueues.get(filePath) === next) {
      fileWriteQueues.delete(filePath);
    }
  });
  return next;
}

function getDataFilePath(_wikiPath, filename) {
  const userDataDir = app.getPath("userData");
  fs.mkdirSync(userDataDir, { recursive: true });
  return path.join(userDataDir, filename);
}

function migrateLegacyUserData() {
  try {
    const appDataDir = app.getPath("appData");
    const currentDir = app.getPath("userData");
    const legacyDirs = ["gzw-companion", "GZW Companion"]
      .map((name) => path.join(appDataDir, name))
      .filter((dir) => path.resolve(dir) !== path.resolve(currentDir));
    const filesToMigrate = [
      "config.json",
      TODO_FILENAME,
      HIDEOUT_FILENAME,
      PRODUCTION_QUESTS_FILENAME,
    ];
    for (const legacyDir of legacyDirs) {
      if (!fs.existsSync(legacyDir)) continue;
      fs.mkdirSync(currentDir, { recursive: true });
      for (const file of filesToMigrate) {
        const src = path.join(legacyDir, file);
        const dst = path.join(currentDir, file);
        if (fs.existsSync(src) && !fs.existsSync(dst)) {
          fs.copyFileSync(src, dst);
        }
      }
    }
  } catch {
    // ignore migration errors
  }
}

let cachedConfig = null;

function loadConfig() {
  if (cachedConfig) return cachedConfig;
  const defaultShortcuts = {
    spotlightGlobal: "Alt+Space",
    spotlightLocal: "Ctrl+K",
    tabWiki: "Ctrl+1",
    tabHideout: "Ctrl+2",
    tabTodo: "Ctrl+3",
    tabTacmap: "Ctrl+4",
    tabProduction: "Ctrl+5",
    tabArmory: "Ctrl+6",
    toggleMode: "Ctrl+M",
    openSettings: "Ctrl+,",
  };
  const defaultCharacters = [
    { id: "PVE", name: "Perso 1", mode: "PVE", faction: "LRI" },
    { id: "PVP", name: "Perso 2", mode: "PVP", faction: "Mithras" },
  ];
  const defaultUpdateChannel = /-/.test(app.getVersion()) ? "prerelease" : "stable";
  const defaults = {
    wikiPath: "",
    spotlightShortcut: "Alt+Space",
    spotlightDisplay: "cursor",
    updateChannel: defaultUpdateChannel,
    shortcuts: defaultShortcuts,
    mode: "PVE",
    characters: defaultCharacters,
    activeCharacterId: "PVE",
    windowBounds: null,
  };
  try {
    const p = getConfigPath();
    if (!fs.existsSync(p)) {
      cachedConfig = { ...defaults, wikiPath: getBundledWikiPath() };
      return cachedConfig;
    }
    const parsed = JSON.parse(fs.readFileSync(p, "utf-8"));
    const raw =
      parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    const mergedShortcuts = {
      ...defaultShortcuts,
      ...(raw.shortcuts && typeof raw.shortcuts === "object" && !Array.isArray(raw.shortcuts)
        ? raw.shortcuts
        : {}),
    };
    if (!raw.shortcuts?.spotlightGlobal && typeof raw.spotlightShortcut === "string") {
      mergedShortcuts.spotlightGlobal = raw.spotlightShortcut;
    }
    const validChars = Array.isArray(raw.characters)
      ? raw.characters
          .filter(
            (c) =>
              c &&
              typeof c === "object" &&
              typeof c.id === "string" &&
              c.id.trim() !== "" &&
              typeof c.name === "string",
          )
          .slice(0, 4)
      : [];
    const characters = validChars.length > 0 ? validChars : defaultCharacters;
    const activeCharacterId = characters.some((c) => c.id === raw.activeCharacterId)
      ? raw.activeCharacterId
      : characters[0].id;
    const updateChannel =
      raw.updateChannel === "prerelease" || raw.updateChannel === "stable"
        ? raw.updateChannel
        : defaultUpdateChannel;
    const bundledWiki = getBundledWikiPath();
    const rawWiki = typeof raw.wikiPath === "string" ? resolveHome(raw.wikiPath) : "";
    const wikiPath = (rawWiki && fs.existsSync(rawWiki) ? rawWiki : "") || bundledWiki;
    cachedConfig = {
      ...defaults,
      ...raw,
      wikiPath,
      updateChannel,
      spotlightShortcut: mergedShortcuts.spotlightGlobal,
      shortcuts: mergedShortcuts,
      characters,
      activeCharacterId,
    };
    return cachedConfig;
  } catch {
    cachedConfig = { ...defaults, wikiPath: getBundledWikiPath() };
    return cachedConfig;
  }
}

function saveConfig(next) {
  const current = loadConfig();
  const patch =
    next && typeof next === "object" && !Array.isArray(next) ? next : {};
  const nextShortcuts = {
    ...current.shortcuts,
    ...(patch.shortcuts && typeof patch.shortcuts === "object" && !Array.isArray(patch.shortcuts)
      ? patch.shortcuts
      : {}),
  };
  if (typeof patch.spotlightShortcut === "string") {
    nextShortcuts.spotlightGlobal = patch.spotlightShortcut;
  }
  const merged = {
    ...current,
    ...patch,
    updateChannel:
      patch.updateChannel === "prerelease" || patch.updateChannel === "stable"
        ? patch.updateChannel
        : current.updateChannel,
    spotlightShortcut: nextShortcuts.spotlightGlobal,
    shortcuts: nextShortcuts,
  };
  if (!Array.isArray(merged.characters) || merged.characters.length === 0) {
    merged.characters = current.characters;
  } else {
    merged.characters = merged.characters.slice(0, 4);
  }
  if (!merged.characters.some((c) => c.id === merged.activeCharacterId)) {
    merged.activeCharacterId = merged.characters[0].id;
  }
  cachedConfig = merged;
  const serialized = JSON.stringify(merged, null, 2);
  writeFileAtomicQueued(getConfigPath(), serialized).catch(() => {});
  return merged;
}

function resolveHome(p) {
  if (!p) return "";
  const trimmed = p.trim();
  if (trimmed === "~") return os.homedir();
  if (trimmed.startsWith("~/") || trimmed.startsWith("~\\")) {
    return path.join(os.homedir(), trimmed.slice(2));
  }
  return trimmed;
}

function getAppUrl(hash = "") {
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    return hash ? `${devUrl}#${hash}` : devUrl;
  }
  const indexPath = path.join(__dirname, "..", "dist", "index.html");
  const base = pathToFileURL(indexPath).href;
  return hash ? `${base}#${hash}` : base;
}

function isInternalAppUrl(targetUrl) {
  try {
    const devUrl = process.env.VITE_DEV_SERVER_URL;
    if (devUrl) {
      return new URL(targetUrl).origin === new URL(devUrl).origin;
    }
    const baseHref = pathToFileURL(path.join(__dirname, "..", "dist", "index.html")).href;
    return targetUrl === baseHref || targetUrl.startsWith(`${baseHref}#`);
  } catch {
    return false;
  }
}

function getSanitizedWindowBounds(rawBounds) {
  const fallback = { width: 1360, height: 880 };
  if (!rawBounds || typeof rawBounds !== "object") return fallback;
  const width = Math.max(960, Number(rawBounds.width) || fallback.width);
  const height = Math.max(640, Number(rawBounds.height) || fallback.height);
  if (typeof rawBounds.x !== "number" || typeof rawBounds.y !== "number") {
    return { width, height };
  }
  const displays = screen.getAllDisplays();
  const visibleOnSomeDisplay = displays.some(({ workArea }) => {
    const overlapW =
      Math.min(rawBounds.x + width, workArea.x + workArea.width) -
      Math.max(rawBounds.x, workArea.x);
    const overlapH =
      Math.min(rawBounds.y + height, workArea.y + workArea.height) -
      Math.max(rawBounds.y, workArea.y);
    return overlapW >= 120 && overlapH >= 80;
  });
  return visibleOnSomeDisplay
    ? { width, height, x: Math.round(rawBounds.x), y: Math.round(rawBounds.y) }
    : { width, height };
}

function attachWindowSecurityGuards(win) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (!isInternalAppUrl(url)) {
      event.preventDefault();
      if (isSafeExternalUrl(url)) {
        shell.openExternal(url);
      }
    }
  });

  win.webContents.on("will-attach-webview", (event, webPreferences, params) => {
    delete webPreferences.preload;
    delete webPreferences.preloadURL;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    if (!isAllowedWebviewUrl(params.src)) {
      event.preventDefault();
    }
  });
}

function createMainWindow() {
  const cfg = loadConfig();
  const bounds = getSanitizedWindowBounds(cfg.windowBounds);

  mainWindow = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: "#0b0d10",
    title: "Lamang Companion",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });

  attachWindowSecurityGuards(mainWindow);

  mainWindow.once("ready-to-show", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.loadURL(getAppUrl(""));

  let boundsTimer = null;
  const saveBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
    if (boundsTimer) clearTimeout(boundsTimer);
    boundsTimer = setTimeout(() => {
      boundsTimer = null;
      if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
      saveConfig({ windowBounds: mainWindow.getBounds() });
    }, 400);
  };
  mainWindow.on("moved", saveBounds);
  mainWindow.on("resized", saveBounds);
  mainWindow.on("closed", () => {
    if (boundsTimer) {
      clearTimeout(boundsTimer);
      boundsTimer = null;
    }
    if (spotlightPrewarmTimer) {
      clearTimeout(spotlightPrewarmTimer);
      spotlightPrewarmTimer = null;
    }
    mainWindow = null;
    if (spotlightWindow && !spotlightWindow.isDestroyed()) {
      spotlightWindow.close();
    }
  });
}

const IS_WAYLAND =
  process.platform === "linux" &&
  (Boolean(process.env.WAYLAND_DISPLAY) ||
    process.env.XDG_SESSION_TYPE === "wayland");

let spotlightReady = false;
let spotlightShown = false;
let spotlightShowPending = false;
let spotlightPrewarmTimer = null;

function getRealCursorPoint() {
  // 1. Sur Hyprland (Wayland), hyprctl donne la vraie position globale du curseur
  if (IS_WAYLAND && process.env.HYPRLAND_INSTANCE_SIGNATURE) {
    try {
      const out = execFileSync("hyprctl", ["cursorpos", "-j"], {
        timeout: 150,
        encoding: "utf-8",
      });
      const pos = JSON.parse(out);
      if (typeof pos.x === "number" && typeof pos.y === "number") {
        return { x: pos.x, y: pos.y, reliable: true };
      }
    } catch {
      // ignore
    }
  }
  // 2. Fallback Electron (exact sur Windows, macOS et Linux X11)
  const pt = screen.getCursorScreenPoint();
  return { x: pt.x, y: pt.y, reliable: !IS_WAYLAND };
}

function getSpotlightDisplayAndBounds() {
  const winW = 720;
  const winH = 540;
  const cfg = loadConfig();
  const pref = cfg.spotlightDisplay || "cursor";
  const allDisplays = screen.getAllDisplays();

  let targetDisplay = null;
  let omitPositionOnWayland = false;

  if (pref === "main" && mainWindow && !mainWindow.isDestroyed()) {
    targetDisplay = screen.getDisplayMatching(mainWindow.getBounds());
  } else if (pref !== "cursor") {
    targetDisplay = allDisplays.find((d) => String(d.id) === String(pref)) || null;
  }

  if (!targetDisplay) {
    const cursor = getRealCursorPoint();
    if (cursor.reliable) {
      targetDisplay = screen.getDisplayNearestPoint({ x: cursor.x, y: cursor.y });
    } else {
      // Sur KDE/GNOME Wayland sans accès au curseur global, on laisse le compositeur placer la fenêtre sur l'écran actif
      omitPositionOnWayland = true;
      targetDisplay = screen.getPrimaryDisplay();
    }
  }

  const { x, y, width, height } = targetDisplay.workArea;
  return {
    omitPositionOnWayland,
    bounds: {
      x: Math.round(x + (width - winW) / 2),
      y: Math.round(y + Math.max(48, (height - winH) / 4)),
      width: winW,
      height: winH,
    },
  };
}

function revealSpotlightWindow(win) {
  if (!win || win.isDestroyed()) return;
  const latest = getSpotlightDisplayAndBounds();
  if (!latest.omitPositionOnWayland) {
    win.setBounds(latest.bounds);
  }
  win.setAlwaysOnTop(true, "screen-saver");
  spotlightShown = true;
  spotlightShowPending = false;
  win.show();
  if (!latest.omitPositionOnWayland) {
    win.setPosition(latest.bounds.x, latest.bounds.y);
  }
  win.focus();
  win.webContents.send("spotlight:focus");
}

function scheduleSpotlightPrewarm() {
  if (!IS_WAYLAND) return;
  if (spotlightPrewarmTimer) {
    clearTimeout(spotlightPrewarmTimer);
  }
  spotlightPrewarmTimer = setTimeout(() => {
    spotlightPrewarmTimer = null;
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!spotlightWindow || spotlightWindow.isDestroyed()) {
      createSpotlightWindow(false);
    }
  }, 150);
}

function closeOrHideSpotlight() {
  spotlightShowPending = false;
  if (!spotlightWindow || spotlightWindow.isDestroyed()) {
    spotlightWindow = null;
    spotlightReady = false;
    spotlightShown = false;
    return;
  }
  const win = spotlightWindow;
  spotlightShown = false;
  if (IS_WAYLAND) {
    spotlightWindow = null;
    spotlightReady = false;
    win.close();
    scheduleSpotlightPrewarm();
  } else {
    win.hide();
  }
}

function createSpotlightWindow(showImmediately = false) {
  if (spotlightPrewarmTimer) {
    clearTimeout(spotlightPrewarmTimer);
    spotlightPrewarmTimer = null;
  }
  if (spotlightWindow && !spotlightWindow.isDestroyed()) {
    const oldWin = spotlightWindow;
    spotlightWindow = null;
    spotlightReady = false;
    spotlightShown = false;
    oldWin.destroy();
  }

  const { bounds, omitPositionOnWayland } = getSpotlightDisplayAndBounds();
  const winOpts = {
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    resizable: false,
    show: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    backgroundColor: "#00000000",
    title: "Lamang Spotlight",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  };
  if (!omitPositionOnWayland) {
    winOpts.x = bounds.x;
    winOpts.y = bounds.y;
  }

  const win = new BrowserWindow(winOpts);
  spotlightWindow = win;
  spotlightReady = false;
  spotlightShown = false;
  spotlightShowPending = showImmediately;
  attachWindowSecurityGuards(win);
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setAlwaysOnTop(true, "screen-saver");
  win.loadURL(getAppUrl("spotlight"));

  win.once("ready-to-show", () => {
    if (win.isDestroyed() || spotlightWindow !== win) return;
    spotlightReady = true;
    if (spotlightShowPending) {
      revealSpotlightWindow(win);
    }
  });

  win.on("blur", () => {
    if (!win.isDestroyed() && (spotlightShown || win.isVisible()) && spotlightWindow === win) {
      closeOrHideSpotlight();
    }
  });

  win.on("closed", () => {
    if (spotlightWindow === win) {
      spotlightWindow = null;
      spotlightReady = false;
      spotlightShown = false;
      spotlightShowPending = false;
    }
  });
}

function toggleSpotlight() {
  if (spotlightPrewarmTimer) {
    clearTimeout(spotlightPrewarmTimer);
    spotlightPrewarmTimer = null;
  }

  if (spotlightWindow && !spotlightWindow.isDestroyed()) {
    if (spotlightShown || spotlightWindow.isVisible()) {
      closeOrHideSpotlight();
      return;
    }
    if (spotlightReady) {
      revealSpotlightWindow(spotlightWindow);
      return;
    }
    // Fenêtre déjà en cours de pré-chargement : afficher dès qu'elle est prête
    spotlightShowPending = true;
    return;
  }

  createSpotlightWindow(true);
}

function registerSpotlightShortcut(shortcut) {
  globalShortcut.unregisterAll();
  const key = (shortcut || "Alt+Space").trim();
  if (!key) return false;
  try {
    return globalShortcut.register(key, () => {
      toggleSpotlight();
    });
  } catch {
    return false;
  }
}

function extractRawLinks(markdown) {
  // Ne remonte en pastilles en haut QUE les liens cachés (<!-- liens: ... -->)
  // Les liens dans le texte ([Texte](...) et [[Page]]) sont déjà cliquables directement dans la page
  const links = [];
  const hiddenRe = /<!--\s*(?:liens?|links?)\s*:\s*(.+?)\s*-->/gi;
  for (const m of markdown.matchAll(hiddenRe)) {
    for (const part of m[1].split(",").map((s) => s.trim()).filter(Boolean)) {
      if (part.includes("/") || part.includes("\\") || part.toLowerCase().endsWith(".md")) {
        links.push(part);
      } else {
        links.push(`wiki:${part}`);
      }
    }
  }
  return Array.from(new Set(links));
}

let wikiScanCache = { rootDir: "", entries: null };
let wikiScanInFlight = null;

async function scanWikiDirectoryAsync(rawRoot) {
  const rootDir = resolveHome(rawRoot);
  if (!rootDir) return [];
  if (wikiScanCache.rootDir === rootDir && wikiScanCache.entries) {
    return wikiScanCache.entries;
  }
  if (wikiScanInFlight && wikiScanInFlight.rootDir === rootDir) {
    return wikiScanInFlight.promise;
  }

  const promise = (async () => {
    try {
      await fs.promises.access(rootDir);
    } catch {
      return [];
    }

    const filePaths = [];
    async function walk(dir) {
      let dirents;
      try {
        dirents = await fs.promises.readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const d of dirents) {
        if (d.name.startsWith(".")) continue;
        const fullPath = path.join(dir, d.name);
        if (d.isDirectory()) {
          if (d.name.toLowerCase() === "images" || d.name === "node_modules") continue;
          await walk(fullPath);
        } else if (d.isFile()) {
          const ext = path.extname(d.name).toLowerCase();
          if (SUPPORTED_EXTS.has(ext)) {
            filePaths.push({ fullPath, name: path.basename(d.name, ext) });
          }
        }
      }
    }

    await walk(rootDir);

    const entries = new Array(filePaths.length);
    const BATCH_SIZE = 64;
    for (let i = 0; i < filePaths.length; i += BATCH_SIZE) {
      const batch = filePaths.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async ({ fullPath, name }, offset) => {
          const relPath = path.relative(rootDir, fullPath).replace(/\\/g, "/");
          const parts = relPath.split("/");
          const category = parts.length > 1 ? parts[0] : "Racine";
          let aliases = "";
          let location = "";
          let frenchTitle = "";
          let searchText = "";
          try {
            const raw = await fs.promises.readFile(fullPath, "utf-8");
            const h1 = raw.match(/^#\s+(.+)$/m);
            if (h1) {
              const cleanedTitle = h1[1].replace(/[*_`]/g, "").trim();
              if (cleanedTitle && cleanedTitle.toLowerCase() !== name.toLowerCase()) {
                frenchTitle = cleanedTitle;
              }
            }
            const aliasMatches = [...raw.matchAll(/<!--\s*alias(?:es)?\s*:\s*([\s\S]*?)-->/gi)];
            if (aliasMatches.length > 0) {
              aliases = aliasMatches.map((m) => m[1].trim()).join(", ");
            }
            const locationMatches = [
              ...raw.matchAll(/<!--\s*(?:lieux?|localisations?|locations?)\s*:\s*([\s\S]*?)-->/gi),
            ];
            if (locationMatches.length > 0) {
              location = locationMatches
                .map((m) => m[1].trim())
                .filter(Boolean)
                .join(", ");
            }
            // Extrait les 2500 premiers caractères utiles (sans balises images/liens) pour la recherche plein texte
            searchText = raw
              .slice(0, 3000)
              .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
              .replace(/<img\b[^>]*>/gi, " ")
              .replace(/<!--[\s\S]*?-->/g, " ")
              .replace(/[|#*_`>\[\]()]/g, " ")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 1500);
          } catch {
            // ignore
          }
          entries[i + offset] = {
            id: relPath,
            name,
            frenchTitle,
            category,
            relativePath: relPath,
            filePath: fullPath,
            aliases,
            location,
            searchText,
          };
        }),
      );
    }

    entries.sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
    wikiScanCache = { rootDir, entries };
    return entries;
  })();

  wikiScanInFlight = { rootDir, promise };
  try {
    return await promise;
  } finally {
    if (wikiScanInFlight && wikiScanInFlight.promise === promise) {
      wikiScanInFlight = null;
    }
  }
}

function resolveRelativeImagesToProtocol(markdown, mdFilePath) {
  const mdDir = path.dirname(mdFilePath);
  const toAssetUrl = (rawPath) => {
    let trimmed = rawPath.trim();
    if (/^file:\/\//i.test(trimmed)) {
      try {
        const { fileURLToPath } = require("url");
        const abs = fileURLToPath(trimmed);
        return `wiki-asset://local/?p=${encodeURIComponent(abs)}`;
      } catch {
        // fallback below
      }
    }
    let decoded = trimmed;
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      // ignore
    }
    const abs = path.resolve(mdDir, decoded);
    return `wiki-asset://local/?p=${encodeURIComponent(abs)}`;
  };

  let res = markdown.replace(
    /(!\[[^\]]*\]\()([^)\n]+)(\))/g,
    (match, prefix, rawPath, suffix) => {
      if (/^(?:https?:|data:|wiki-asset:)/i.test(rawPath.trim())) return match;
      return `${prefix}${toAssetUrl(rawPath)}${suffix}`;
    },
  );

  res = res.replace(
    /(<img\b[^>]*\bsrc=["'])([^"']+)(["'])/gi,
    (match, prefix, rawPath, suffix) => {
      if (/^(?:https?:|data:|wiki-asset:)/i.test(rawPath.trim())) return match;
      return `${prefix}${toAssetUrl(rawPath)}${suffix}`;
    },
  );
  return res;
}

function broadcastState(channel, payload) {
  for (const win of [mainWindow, spotlightWindow]) {
    if (win && !win.isDestroyed()) {
      win.webContents.send(channel, payload);
    }
  }
}

// Empêche les doubles instances + permet `--toggle-spotlight` (pratique sur Linux Wayland)
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    if (argv.includes("--toggle-spotlight")) {
      toggleSpotlight();
      return;
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    protocol.handle("wiki-asset", async (request) => {
      try {
        const url = new URL(request.url);
        const relPath = url.searchParams.get("rel");
        const absPath = url.searchParams.get("p");
        if (!relPath && !absPath) {
          return new Response("Not found", { status: 404 });
        }
        const safePath = relPath
          ? await resolveSafeWikiRelativeFile(relPath)
          : await resolveSafeWikiFile(absPath);
        if (!safePath) {
          return new Response("Forbidden", { status: 403 });
        }
        return net.fetch(pathToFileURL(safePath).href);
      } catch {
        return new Response("Bad request", { status: 400 });
      }
    });

    migrateLegacyUserData();
    const cfg = loadConfig();
    if (cfg.wikiPath) {
      scanWikiDirectoryAsync(cfg.wikiPath).catch(() => {});
    }

    createMainWindow();
    createSpotlightWindow(false);

    let spotlightRegistered = registerSpotlightShortcut(cfg.shortcuts.spotlightGlobal);

    if (process.argv.includes("--toggle-spotlight")) {
      toggleSpotlight();
    }

    // IPC Handlers
    ipcMain.handle("config:get", () => ({
      ...loadConfig(),
      spotlightRegistered,
    }));

    ipcMain.handle("displays:list", () => {
      const primaryId = screen.getPrimaryDisplay().id;
      return screen.getAllDisplays().map((d, idx) => ({
        id: String(d.id),
        label: `Écran ${idx + 1} (${d.size.width}×${d.size.height}${d.id === primaryId ? " — Principal" : ""})`,
        isPrimary: d.id === primaryId,
      }));
    });
    let onUpdateChannelChanged = null;
    ipcMain.handle("config:set", (_e, partial) => {
      const safePartial =
        partial && typeof partial === "object" && !Array.isArray(partial)
          ? partial
          : {};
      const updated = saveConfig(safePartial);
      if (
        typeof safePartial.spotlightShortcut === "string" ||
        (safePartial.shortcuts && typeof safePartial.shortcuts.spotlightGlobal === "string")
      ) {
        spotlightRegistered = registerSpotlightShortcut(
          updated.shortcuts.spotlightGlobal,
        );
      }
      if (
        safePartial.updateChannel === "stable" ||
        safePartial.updateChannel === "prerelease"
      ) {
        onUpdateChannelChanged?.(updated.updateChannel);
      }
      const payload = { ...updated, spotlightRegistered };
      broadcastState("config:updated", payload);
      return payload;
    });

    ipcMain.handle("dialog:pickWikiDir", async () => {
      const parentWin =
        mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
      const res = await dialog.showOpenDialog(parentWin, {
        title: "Choisir le dossier racine de ton Wiki Lamang",
        properties: ["openDirectory"],
      });
      if (res.canceled || !res.filePaths.length) return null;
      const chosen = res.filePaths[0];
      wikiScanCache = { rootDir: "", entries: null };
      const updated = saveConfig({ wikiPath: chosen });
      broadcastState("config:updated", { ...updated, spotlightRegistered });
      return chosen;
    });

    ipcMain.handle("wiki:scan", async (_e, wikiPath) => {
      return scanWikiDirectoryAsync(wikiPath || loadConfig().wikiPath);
    });

    ipcMain.handle("wiki:read", async (_e, filePath) => {
      try {
        const safePath = await resolveSafeWikiFile(filePath, SUPPORTED_EXTS);
        if (!safePath) {
          return { content: "Erreur de lecture : fichier non autorisé ou introuvable.", rawLinks: [] };
        }
        const raw = await fs.promises.readFile(safePath, "utf-8");
        const rawLinks = extractRawLinks(raw);
        const content = resolveRelativeImagesToProtocol(raw, safePath);
        return { content, rawLinks };
      } catch (err) {
        return { content: `Erreur de lecture : ${String(err)}`, rawLinks: [] };
      }
    });

    ipcMain.handle("todos:load", async (_e, wikiPath) => {
      const p = getDataFilePath(wikiPath, TODO_FILENAME);
      try {
        const raw = await fs.promises.readFile(p, "utf-8");
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    });

    ipcMain.handle("todos:save", async (_e, wikiPath, items) => {
      const p = getDataFilePath(wikiPath, TODO_FILENAME);
      const safeItems = Array.isArray(items) ? items : [];
      await writeFileAtomicQueued(p, JSON.stringify(safeItems, null, 2));
      broadcastState("todos:updated", safeItems);
      return true;
    });

    ipcMain.handle("hideout:load", async (_e, wikiPath) => {
      const p = getDataFilePath(wikiPath, HIDEOUT_FILENAME);
      try {
        const raw = await fs.promises.readFile(p, "utf-8");
        return JSON.parse(raw);
      } catch {
        return null;
      }
    });

    ipcMain.handle("hideout:save", async (_e, wikiPath, state) => {
      const p = getDataFilePath(wikiPath, HIDEOUT_FILENAME);
      const safeState =
        state && typeof state === "object" && !Array.isArray(state) ? state : {};
      await writeFileAtomicQueued(p, JSON.stringify(safeState, null, 2));
      broadcastState("hideout:updated", safeState);
      return true;
    });

    ipcMain.handle("productionQuests:load", async (_e, wikiPath) => {
      const p = getDataFilePath(wikiPath, PRODUCTION_QUESTS_FILENAME);
      try {
        const raw = await fs.promises.readFile(p, "utf-8");
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? parsed
          : {};
      } catch {
        return {};
      }
    });

    ipcMain.handle("productionQuests:save", async (_e, wikiPath, state) => {
      const p = getDataFilePath(wikiPath, PRODUCTION_QUESTS_FILENAME);
      const safeState =
        state && typeof state === "object" && !Array.isArray(state) ? state : {};
      await writeFileAtomicQueued(p, JSON.stringify(safeState, null, 2));
      broadcastState("productionQuests:updated", safeState);
      return true;
    });

    ipcMain.handle("weaponBuilds:load", async (_e, wikiPath) => {
      const p = getDataFilePath(wikiPath, WEAPON_BUILDS_FILENAME);
      try {
        const raw = await fs.promises.readFile(p, "utf-8");
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    });

    ipcMain.handle("weaponBuilds:save", async (_e, wikiPath, builds) => {
      const p = getDataFilePath(wikiPath, WEAPON_BUILDS_FILENAME);
      const safeBuilds = Array.isArray(builds) ? builds : [];
      await writeFileAtomicQueued(p, JSON.stringify(safeBuilds, null, 2));
      broadcastState("weaponBuilds:updated", safeBuilds);
      return true;
    });

    ipcMain.handle("spotlight:toggle", () => {
      toggleSpotlight();
    });

    ipcMain.handle("spotlight:hide", () => {
      closeOrHideSpotlight();
    });

    ipcMain.handle("spotlight:openTarget", (_e, target) => {
      closeOrHideSpotlight();
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.webContents.send("app:navigate", target);
      }
    });

    ipcMain.handle("clipboard:write", (_e, text) => {
      clipboard.writeText(String(text));
    });

    ipcMain.handle("external:open", (_e, url) => {
      if (isSafeExternalUrl(url)) {
        shell.openExternal(url);
      }
    });

    // --- Système de mise à jour GitHub (electron-updater + fallback API) ---
    const isPortable = Boolean(process.env.PORTABLE_EXECUTABLE_DIR);
    const canUseNativeUpdater = Boolean(app.isPackaged && autoUpdater && !isPortable);
    let isSilentUpdateCheck = false;
    const getConfiguredUpdateChannel = () =>
      loadConfig().updateChannel === "prerelease" ? "prerelease" : "stable";

    let updateState = {
      status: "idle",
      currentVersion: app.getVersion(),
      latestVersion: undefined,
      channel: getConfiguredUpdateChannel(),
      isPrerelease: false,
      progress: 0,
      message: "",
      releaseUrl: GITHUB_RELEASES_URL,
      canAutoInstall: canUseNativeUpdater,
      isPackaged: app.isPackaged,
      isPortable,
    };

    const setUpdateState = (patch) => {
      updateState = { ...updateState, ...patch };
      broadcastState("update:status", updateState);
      return updateState;
    };

    const parseSemver = (raw) => {
      const cleaned = String(raw || "0").trim().replace(/^v/i, "").split("+")[0];
      const dashIdx = cleaned.indexOf("-");
      const coreStr = dashIdx >= 0 ? cleaned.slice(0, dashIdx) : cleaned;
      const preStr = dashIdx >= 0 ? cleaned.slice(dashIdx + 1) : "";
      const core = coreStr.split(".").map((n) => parseInt(n, 10) || 0);
      while (core.length < 3) core.push(0);
      const pre = preStr ? preStr.split(".").filter(Boolean) : [];
      return { core, pre };
    };

    const compareVersions = (a, b) => {
      const va = parseSemver(a);
      const vb = parseSemver(b);
      const coreLen = Math.max(va.core.length, vb.core.length);
      for (let i = 0; i < coreLen; i++) {
        const diff = (va.core[i] || 0) - (vb.core[i] || 0);
        if (diff !== 0) return diff;
      }
      if (va.pre.length === 0 && vb.pre.length === 0) return 0;
      if (va.pre.length === 0) return 1;
      if (vb.pre.length === 0) return -1;
      const preLen = Math.max(va.pre.length, vb.pre.length);
      for (let i = 0; i < preLen; i++) {
        const pa = va.pre[i];
        const pb = vb.pre[i];
        if (pa === undefined) return -1;
        if (pb === undefined) return 1;
        const aNum = /^\d+$/.test(pa);
        const bNum = /^\d+$/.test(pb);
        if (aNum && bNum) {
          const diff = parseInt(pa, 10) - parseInt(pb, 10);
          if (diff !== 0) return diff;
        } else if (aNum !== bNum) {
          return aNum ? -1 : 1;
        } else if (pa !== pb) {
          return pa < pb ? -1 : 1;
        }
      }
      return 0;
    };

    const isCurrentPrerelease = /-/.test(app.getVersion());

    const getExpectedMetadataFile = () => {
      if (process.platform === "linux") {
        const archSuffix = process.arch === "x64" ? "" : `-${process.arch}`;
        return `latest-linux${archSuffix}.yml`;
      }
      if (process.platform === "darwin") return "latest-mac.yml";
      return "latest.yml";
    };

    const fetchTargetGithubRelease = async (channel, requirePlatformMetadata = false) => {
      const apiUrl = channel === "prerelease" ? GITHUB_API_RELEASES : GITHUB_API_LATEST;
      const res = await net.fetch(apiUrl, {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "Lamang-Companion-Updater",
        },
      });
      if (res.status === 404) {
        return null;
      }
      if (!res.ok) {
        throw new Error(`GitHub HTTP ${res.status}`);
      }

      let targetRelease = null;
      if (channel === "prerelease") {
        const list = await res.json();
        const candidates = Array.isArray(list)
          ? list.filter((r) => r && !r.draft && typeof r.tag_name === "string")
          : [];
        let pool = candidates;
        if (requirePlatformMetadata && candidates.length > 0) {
          const expectedMeta = getExpectedMetadataFile();
          const withMeta = candidates.filter(
            (r) => Array.isArray(r.assets) && r.assets.some((a) => a && a.name === expectedMeta),
          );
          if (withMeta.length > 0) {
            pool = withMeta;
          }
        }
        for (const rel of pool) {
          if (
            !targetRelease ||
            compareVersions(rel.tag_name, targetRelease.tag_name) > 0
          ) {
            targetRelease = rel;
          }
        }
      } else {
        targetRelease = await res.json();
      }

      if (!targetRelease || !targetRelease.tag_name) {
        return null;
      }

      const tag = String(targetRelease.tag_name).trim();
      const version = tag.replace(/^v/i, "");
      const isPrerelease = Boolean(targetRelease.prerelease) || /-/.test(version);
      const releaseUrl = isSafeExternalUrl(targetRelease.html_url)
        ? targetRelease.html_url
        : `${GITHUB_RELEASES_URL}/tag/${encodeURIComponent(tag)}`;

      return {
        tag,
        version,
        isPrerelease,
        releaseUrl,
      };
    };

    const applyUpdaterChannel = (channel) => {
      const normalized = channel === "prerelease" ? "prerelease" : "stable";
      if (canUseNativeUpdater) {
        // Ne pas définir autoUpdater.channel = "latest" : dans electron-updater (GitHubProvider),
        // une valeur de canal non nulle différente de "alpha"/"beta" filtre toutes les pré-releases
        // quand allowPrerelease = true et échoue avec ERR_UPDATER_NO_PUBLISHED_VERSIONS.
        autoUpdater.allowPrerelease = normalized === "prerelease";
        // Autorise le retour vers la dernière release stable lorsqu'on quitte une pré-release
        autoUpdater.allowDowngrade =
          normalized === "stable" && isCurrentPrerelease;
      }
      return normalized;
    };

    let activeUpdateCheckPromise = null;
    let pendingUpdateCheck = null;
    let resolvedTargetReleaseUrl = "";

    onUpdateChannelChanged = (channel) => {
      const normalized = applyUpdaterChannel(channel);
      resolvedTargetReleaseUrl = "";
      setUpdateState({
        status: "idle",
        channel: normalized,
        latestVersion: undefined,
        isPrerelease: false,
        progress: 0,
        releaseUrl: GITHUB_RELEASES_URL,
        message:
          normalized === "prerelease"
            ? "Canal Pré-release (bêta) activé."
            : "Canal Release (stable) activé.",
      });
    };

    if (canUseNativeUpdater) {
      autoUpdater.autoDownload = false;
      autoUpdater.autoInstallOnAppQuit = true;
      applyUpdaterChannel(getConfiguredUpdateChannel());
      try {
        autoUpdater.setFeedURL({
          provider: "github",
          owner: GITHUB_OWNER,
          repo: GITHUB_REPO,
        });
      } catch {
        // app-update.yml embarqué sera utilisé
      }

      autoUpdater.on("checking-for-update", () => {
        if (isSilentUpdateCheck || pendingUpdateCheck) return;
        const ch = getConfiguredUpdateChannel();
        setUpdateState({
          status: "checking",
          channel: ch,
          message:
            ch === "prerelease"
              ? "Vérification des pré-releases sur GitHub..."
              : "Vérification des releases sur GitHub...",
          progress: 0,
        });
      });
      autoUpdater.on("update-available", (info) => {
        if (pendingUpdateCheck) return;
        const ver = info?.version || "";
        const isPre = /-/.test(ver);
        const isDowngrade = Boolean(ver) && compareVersions(ver, app.getVersion()) < 0;
        const fallbackUrl = ver
          ? `${GITHUB_RELEASES_URL}/tag/v${ver}`
          : GITHUB_RELEASES_URL;
        setUpdateState({
          status: "available",
          channel: getConfiguredUpdateChannel(),
          latestVersion: ver,
          isPrerelease: isPre,
          releaseUrl: isSafeExternalUrl(resolvedTargetReleaseUrl)
            ? resolvedTargetReleaseUrl
            : fallbackUrl,
          message: isDowngrade
            ? `Version stable v${ver} disponible (retour en canal Release)`
            : `Nouvelle ${isPre ? "pré-release" : "version"} v${ver} disponible`,
          progress: 0,
        });
      });
      autoUpdater.on("update-not-available", (info) => {
        if (isSilentUpdateCheck || pendingUpdateCheck) return;
        const ch = getConfiguredUpdateChannel();
        setUpdateState({
          status: "not-available",
          channel: ch,
          latestVersion: info?.version || app.getVersion(),
          isPrerelease: false,
          message:
            ch === "prerelease"
              ? "Ton application est à jour (canal Pré-release)."
              : "Ton application est à jour (canal Release).",
          progress: 0,
        });
      });
      autoUpdater.on("download-progress", (prog) => {
        setUpdateState({
          status: "downloading",
          progress: Math.round(prog?.percent || 0),
          message: `Téléchargement : ${Math.round(prog?.percent || 0)} %`,
        });
      });
      autoUpdater.on("update-downloaded", (info) => {
        setUpdateState({
          status: "downloaded",
          latestVersion: info?.version || updateState.latestVersion,
          progress: 100,
          message: `Version v${info?.version || updateState.latestVersion || ""} prête à installer.`,
        });
      });
      autoUpdater.on("error", (err) => {
        if (isSilentUpdateCheck || pendingUpdateCheck) return;
        setUpdateState({
          status: "error",
          message: err?.message ? String(err.message) : "Erreur lors de la vérification.",
        });
      });
    }

    const checkViaGithubApi = async (silent = false) => {
      const channel = getConfiguredUpdateChannel();
      if (!silent) {
        setUpdateState({
          status: "checking",
          channel,
          message:
            channel === "prerelease"
              ? "Vérification des pré-releases sur GitHub..."
              : "Vérification des releases sur GitHub...",
          progress: 0,
        });
      }
      try {
        const target = await fetchTargetGithubRelease(channel, false);
        if (!target || !target.version) {
          if (!silent) {
            return setUpdateState({
              status: "not-available",
              channel,
              message: "Aucune version publiée sur ce canal pour l'instant.",
            });
          }
          return updateState;
        }

        const { version: latest, isPrerelease: isPre, releaseUrl } = target;
        const cmp = latest ? compareVersions(latest, app.getVersion()) : 0;
        const isSwitchingBackToStable =
          channel === "stable" && isCurrentPrerelease && !isPre && cmp < 0;
        if (latest && (cmp > 0 || isSwitchingBackToStable)) {
          return setUpdateState({
            status: "available",
            channel,
            latestVersion: latest,
            isPrerelease: isPre,
            releaseUrl,
            canAutoInstall: false,
            message: isSwitchingBackToStable
              ? `Version stable v${latest} disponible sur GitHub (retour en canal Release).`
              : `Nouvelle ${isPre ? "pré-release" : "version"} v${latest} disponible sur GitHub.`,
          });
        }
        if (!silent) {
          return setUpdateState({
            status: "not-available",
            channel,
            latestVersion: latest || app.getVersion(),
            isPrerelease: isPre,
            releaseUrl,
            message:
              channel === "prerelease"
                ? "Ton application est à jour (canal Pré-release)."
                : "Ton application est à jour (canal Release).",
          });
        }
        return updateState;
      } catch (err) {
        if (!silent) {
          return setUpdateState({
            status: "error",
            channel,
            message: `Impossible de contacter GitHub : ${err?.message || String(err)}`,
          });
        }
        return updateState;
      }
    };

    const executeUpdateCheck = async (silent = false) => {
      const channel = applyUpdaterChannel(getConfiguredUpdateChannel());
      if (canUseNativeUpdater) {
        isSilentUpdateCheck = silent;
        resolvedTargetReleaseUrl = "";
        try {
          if (!silent) {
            setUpdateState({
              status: "checking",
              channel,
              message:
                channel === "prerelease"
                  ? "Vérification des pré-releases sur GitHub..."
                  : "Vérification des releases sur GitHub...",
            });
          }
          // Résout explicitement la release cible par semver (évite l'ordre chronologique du flux Atom
          // de GitHubProvider si une release stable est publiée après une pré-release plus récente).
          let usedExplicitFeed = false;
          try {
            const resolvedTarget = await fetchTargetGithubRelease(channel, true);
            if (resolvedTarget && resolvedTarget.tag) {
              resolvedTargetReleaseUrl = resolvedTarget.releaseUrl;
              autoUpdater.setFeedURL({
                provider: "generic",
                url: `${GITHUB_RELEASES_URL}/download/${encodeURIComponent(resolvedTarget.tag)}`,
                useMultipleRangeRequest: false,
              });
              usedExplicitFeed = true;
            }
          } catch {
            // Repli sur le provider GitHub natif si l'API GitHub est indisponible ou limitée
          }

          if (!usedExplicitFeed) {
            autoUpdater.setFeedURL({
              provider: "github",
              owner: GITHUB_OWNER,
              repo: GITHUB_REPO,
            });
          }

          await autoUpdater.checkForUpdates();
          return updateState;
        } catch (err) {
          if (!silent && !pendingUpdateCheck) {
            setUpdateState({
              status: "error",
              channel,
              message: err?.message ? String(err.message) : "Erreur lors de la vérification.",
            });
          }
          return updateState;
        } finally {
          isSilentUpdateCheck = false;
        }
      }
      return checkViaGithubApi(silent);
    };

    const runUpdateCheck = async (silent = false) => {
      if (activeUpdateCheckPromise) {
        pendingUpdateCheck = {
          silent: pendingUpdateCheck ? pendingUpdateCheck.silent && silent : silent,
        };
        return activeUpdateCheckPromise;
      }
      const loop = (async () => {
        let nextSilent = silent;
        while (true) {
          const result = await executeUpdateCheck(nextSilent);
          if (!pendingUpdateCheck) {
            return result;
          }
          nextSilent = pendingUpdateCheck.silent;
          pendingUpdateCheck = null;
        }
      })().finally(() => {
        if (activeUpdateCheckPromise === loop) {
          activeUpdateCheckPromise = null;
        }
      });
      activeUpdateCheckPromise = loop;
      return loop;
    };

    // Vérification silencieuse quelques secondes après le démarrage
    setTimeout(() => {
      runUpdateCheck(true).catch(() => {});
    }, 5000);

    ipcMain.handle("update:getState", () => updateState);

    ipcMain.handle("update:check", async () => {
      return runUpdateCheck(false);
    });

    ipcMain.handle("update:download", async () => {
      if (canUseNativeUpdater) {
        isSilentUpdateCheck = false;
        try {
          setUpdateState({ status: "downloading", progress: 0, message: "Téléchargement en cours..." });
          await autoUpdater.downloadUpdate();
          return updateState;
        } catch (err) {
          return setUpdateState({
            status: "error",
            message: err?.message ? String(err.message) : "Échec du téléchargement.",
          });
        }
      }
      const targetUrl = isSafeExternalUrl(updateState.releaseUrl)
        ? updateState.releaseUrl
        : GITHUB_RELEASES_URL;
      shell.openExternal(targetUrl);
      return updateState;
    });

    ipcMain.handle("update:install", () => {
      if (canUseNativeUpdater && updateState.status === "downloaded") {
        autoUpdater.quitAndInstall(false, true);
        return true;
      }
      return false;
    });

  });

  app.on("activate", () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      createMainWindow();
    }
  });

  app.on("will-quit", () => {
    globalShortcut.unregisterAll();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
