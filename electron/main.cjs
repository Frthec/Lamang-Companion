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
const GITHUB_OWNER = "Frthec";
const GITHUB_REPO = "gzw-companion-fr";
const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases`;
const GITHUB_API_LATEST = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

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

function isBundledWikiPath(p) {
  if (!p) return false;
  const resolved = path.resolve(p);
  const bundled = getBundledWikiPath();
  if (!bundled) return false;
  const normBundled = path.resolve(bundled);
  return resolved === normBundled || resolved.startsWith(normBundled + path.sep);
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
    toggleMode: "Ctrl+M",
    openSettings: "Ctrl+,",
  };
  const defaultCharacters = [
    { id: "PVE", name: "Perso 1", mode: "PVE", faction: "LRI" },
    { id: "PVP", name: "Perso 2", mode: "PVP", faction: "Mithras" },
  ];
  const defaults = {
    wikiPath: "",
    spotlightShortcut: "Alt+Space",
    spotlightDisplay: "cursor",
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
    const raw = JSON.parse(fs.readFileSync(p, "utf-8"));
    const mergedShortcuts = {
      ...defaultShortcuts,
      ...(raw.shortcuts && typeof raw.shortcuts === "object" ? raw.shortcuts : {}),
    };
    if (!raw.shortcuts?.spotlightGlobal && raw.spotlightShortcut) {
      mergedShortcuts.spotlightGlobal = raw.spotlightShortcut;
    }
    const characters =
      Array.isArray(raw.characters) && raw.characters.length > 0
        ? raw.characters.slice(0, 4)
        : defaultCharacters;
    const activeCharacterId = characters.some((c) => c.id === raw.activeCharacterId)
      ? raw.activeCharacterId
      : characters[0].id;
    const bundledWiki = getBundledWikiPath();
    const rawWiki = typeof raw.wikiPath === "string" ? resolveHome(raw.wikiPath) : "";
    const wikiPath = bundledWiki || (rawWiki && fs.existsSync(rawWiki) ? rawWiki : "");
    cachedConfig = {
      ...defaults,
      ...raw,
      wikiPath,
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
  const nextShortcuts = {
    ...current.shortcuts,
    ...(next.shortcuts && typeof next.shortcuts === "object" ? next.shortcuts : {}),
  };
  if (typeof next.spotlightShortcut === "string") {
    nextShortcuts.spotlightGlobal = next.spotlightShortcut;
  }
  const merged = {
    ...current,
    ...next,
    spotlightShortcut: nextShortcuts.spotlightGlobal,
    shortcuts: nextShortcuts,
  };
  cachedConfig = merged;
  const serialized = JSON.stringify(merged, null, 2);
  fs.promises.writeFile(getConfigPath(), serialized, "utf-8").catch(() => {});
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

function createMainWindow() {
  const cfg = loadConfig();
  const bounds = cfg.windowBounds || { width: 1360, height: 880 };

  mainWindow = new BrowserWindow({
    width: bounds.width || 1360,
    height: bounds.height || 880,
    x: typeof bounds.x === "number" ? bounds.x : undefined,
    y: typeof bounds.y === "number" ? bounds.y : undefined,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: "#0d0f12",
    title: "Lamang Companion",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });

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

function closeOrHideSpotlight() {
  if (!spotlightWindow || spotlightWindow.isDestroyed()) return;
  if (IS_WAYLAND) {
    spotlightWindow.close();
    spotlightWindow = null;
  } else {
    spotlightWindow.hide();
  }
}

function createSpotlightWindow(showImmediately = false) {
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
    hasShadow: true,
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

  spotlightWindow = new BrowserWindow(winOpts);
  spotlightWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  spotlightWindow.setAlwaysOnTop(true, "screen-saver");
  spotlightWindow.loadURL(getAppUrl("spotlight"));

  if (showImmediately) {
    spotlightWindow.once("ready-to-show", () => {
      if (!spotlightWindow || spotlightWindow.isDestroyed()) return;
      const latest = getSpotlightDisplayAndBounds();
      if (!latest.omitPositionOnWayland) {
        spotlightWindow.setBounds(latest.bounds);
      }
      spotlightWindow.show();
      if (!latest.omitPositionOnWayland) {
        spotlightWindow.setPosition(latest.bounds.x, latest.bounds.y);
      }
      spotlightWindow.focus();
      spotlightWindow.webContents.send("spotlight:focus");
    });
  }

  spotlightWindow.on("blur", () => {
    if (spotlightWindow && !spotlightWindow.isDestroyed() && spotlightWindow.isVisible()) {
      closeOrHideSpotlight();
    }
  });

  spotlightWindow.on("closed", () => {
    spotlightWindow = null;
  });
}

function toggleSpotlight() {
  if (spotlightWindow && !spotlightWindow.isDestroyed() && spotlightWindow.isVisible()) {
    closeOrHideSpotlight();
    return;
  }

  if (IS_WAYLAND || !spotlightWindow || spotlightWindow.isDestroyed()) {
    createSpotlightWindow(true);
    return;
  }

  const { bounds } = getSpotlightDisplayAndBounds();
  spotlightWindow.setBounds(bounds);
  spotlightWindow.setAlwaysOnTop(true, "screen-saver");
  spotlightWindow.show();
  spotlightWindow.setPosition(bounds.x, bounds.y);
  spotlightWindow.focus();
  spotlightWindow.webContents.send("spotlight:focus");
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
        const absPath = url.searchParams.get("p");
        if (!absPath) {
          return new Response("Not found", { status: 404 });
        }
        try {
          await fs.promises.access(absPath);
        } catch {
          return new Response("Not found", { status: 404 });
        }
        return net.fetch(pathToFileURL(absPath).href);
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
    if (!IS_WAYLAND) createSpotlightWindow(false);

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
    ipcMain.handle("config:set", (_e, partial) => {
      const updated = saveConfig(partial);
      if (
        typeof partial.spotlightShortcut === "string" ||
        (partial.shortcuts && typeof partial.shortcuts.spotlightGlobal === "string")
      ) {
        spotlightRegistered = registerSpotlightShortcut(
          updated.shortcuts.spotlightGlobal,
        );
      }
      const payload = { ...updated, spotlightRegistered };
      broadcastState("config:updated", payload);
      return payload;
    });

    ipcMain.handle("dialog:pickWikiDir", async () => {
      const res = await dialog.showOpenDialog(mainWindow, {
        title: "Choisir le dossier racine de ton Wiki GZW",
        properties: ["openDirectory"],
      });
      if (res.canceled || !res.filePaths.length) return null;
      const chosen = res.filePaths[0];
      wikiScanCache = { rootDir: "", entries: null };
      const updated = saveConfig({ wikiPath: chosen });
      broadcastState("config:updated", updated);
      return chosen;
    });

    ipcMain.handle("wiki:scan", async (_e, wikiPath) => {
      return scanWikiDirectoryAsync(wikiPath || loadConfig().wikiPath);
    });

    ipcMain.handle("wiki:read", async (_e, filePath) => {
      try {
        const raw = await fs.promises.readFile(filePath, "utf-8");
        const rawLinks = extractRawLinks(raw);
        const content = resolveRelativeImagesToProtocol(raw, filePath);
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
      await fs.promises.writeFile(p, JSON.stringify(items, null, 2), "utf-8");
      broadcastState("todos:updated", items);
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
      await fs.promises.writeFile(p, JSON.stringify(state, null, 2), "utf-8");
      broadcastState("hideout:updated", state);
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
      await fs.promises.writeFile(p, JSON.stringify(state, null, 2), "utf-8");
      broadcastState("productionQuests:updated", state);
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
      shell.openExternal(url);
    });

    // --- Système de mise à jour GitHub (electron-updater + fallback API) ---
    const isPortable = Boolean(process.env.PORTABLE_EXECUTABLE_DIR);
    const canUseNativeUpdater = Boolean(app.isPackaged && autoUpdater && !isPortable);
    let updateState = {
      status: "idle",
      currentVersion: app.getVersion(),
      latestVersion: undefined,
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

    const compareVersions = (a, b) => {
      const pa = String(a || "0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
      const pb = String(b || "0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
      const len = Math.max(pa.length, pb.length, 3);
      for (let i = 0; i < len; i++) {
        const diff = (pa[i] || 0) - (pb[i] || 0);
        if (diff !== 0) return diff;
      }
      return 0;
    };

    if (canUseNativeUpdater) {
      autoUpdater.autoDownload = false;
      autoUpdater.autoInstallOnAppQuit = true;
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
        setUpdateState({ status: "checking", message: "Vérification sur GitHub...", progress: 0 });
      });
      autoUpdater.on("update-available", (info) => {
        setUpdateState({
          status: "available",
          latestVersion: info?.version || "",
          releaseUrl: info?.version
            ? `${GITHUB_RELEASES_URL}/tag/v${info.version}`
            : GITHUB_RELEASES_URL,
          message: `Nouvelle version v${info?.version || ""} disponible`,
          progress: 0,
        });
      });
      autoUpdater.on("update-not-available", (info) => {
        setUpdateState({
          status: "not-available",
          latestVersion: info?.version || app.getVersion(),
          message: "Ton application est à jour.",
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
        setUpdateState({
          status: "error",
          message: err?.message ? String(err.message) : "Erreur lors de la vérification.",
        });
      });
    }

    const checkViaGithubApi = async (silent = false) => {
      if (!silent) {
        setUpdateState({ status: "checking", message: "Vérification sur GitHub...", progress: 0 });
      }
      try {
        const res = await net.fetch(GITHUB_API_LATEST, {
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "Lamang-Companion-Updater",
          },
        });
        if (res.status === 404) {
          if (!silent) {
            setUpdateState({
              status: "not-available",
              message: "Aucune release publiée sur GitHub pour l'instant.",
            });
          }
          return updateState;
        }
        if (!res.ok) {
          throw new Error(`GitHub HTTP ${res.status}`);
        }
        const data = await res.json();
        const latest = String(data.tag_name || "").replace(/^v/i, "");
        const releaseUrl = data.html_url || GITHUB_RELEASES_URL;
        if (latest && compareVersions(latest, app.getVersion()) > 0) {
          return setUpdateState({
            status: "available",
            latestVersion: latest,
            releaseUrl,
            canAutoInstall: false,
            message: `Nouvelle version v${latest} disponible sur GitHub.`,
          });
        }
        if (!silent) {
          return setUpdateState({
            status: "not-available",
            latestVersion: latest || app.getVersion(),
            releaseUrl,
            message: "Ton application est à jour.",
          });
        }
        return updateState;
      } catch (err) {
        if (!silent) {
          return setUpdateState({
            status: "error",
            message: `Impossible de contacter GitHub : ${err?.message || String(err)}`,
          });
        }
        return updateState;
      }
    };

    const runUpdateCheck = async (silent = false) => {
      if (canUseNativeUpdater) {
        try {
          if (!silent) {
            setUpdateState({ status: "checking", message: "Vérification sur GitHub..." });
          }
          await autoUpdater.checkForUpdates();
          return updateState;
        } catch (err) {
          if (!silent) {
            setUpdateState({
              status: "error",
              message: err?.message ? String(err.message) : "Erreur lors de la vérification.",
            });
          }
          return updateState;
        }
      }
      return checkViaGithubApi(silent);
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
      shell.openExternal(updateState.releaseUrl || GITHUB_RELEASES_URL);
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

  app.on("will-quit", () => {
    globalShortcut.unregisterAll();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
