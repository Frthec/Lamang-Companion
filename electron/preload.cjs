const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("gzw", {
  getConfig: () => ipcRenderer.invoke("config:get"),
  getDisplays: () => ipcRenderer.invoke("displays:list"),
  setConfig: (partial) => ipcRenderer.invoke("config:set", partial),
  pickWikiDir: () => ipcRenderer.invoke("dialog:pickWikiDir"),
  scanWiki: (wikiPath) => ipcRenderer.invoke("wiki:scan", wikiPath),
  readWikiFile: (filePath) => ipcRenderer.invoke("wiki:read", filePath),
  loadTodos: (wikiPath) => ipcRenderer.invoke("todos:load", wikiPath),
  saveTodos: (wikiPath, items) => ipcRenderer.invoke("todos:save", wikiPath, items),
  loadHideout: (wikiPath) => ipcRenderer.invoke("hideout:load", wikiPath),
  saveHideout: (wikiPath, state) => ipcRenderer.invoke("hideout:save", wikiPath, state),
  loadProductionQuests: (wikiPath) => ipcRenderer.invoke("productionQuests:load", wikiPath),
  saveProductionQuests: (wikiPath, state) => ipcRenderer.invoke("productionQuests:save", wikiPath, state),
  loadWeaponBuilds: (wikiPath) => ipcRenderer.invoke("weaponBuilds:load", wikiPath),
  saveWeaponBuilds: (wikiPath, builds) => ipcRenderer.invoke("weaponBuilds:save", wikiPath, builds),
  toggleSpotlight: () => ipcRenderer.invoke("spotlight:toggle"),
  hideSpotlight: () => ipcRenderer.invoke("spotlight:hide"),
  openFromSpotlight: (target) => ipcRenderer.invoke("spotlight:openTarget", target),
  copyText: (text) => ipcRenderer.invoke("clipboard:write", text),
  openExternal: (url) => ipcRenderer.invoke("external:open", url),
  onNavigate: (cb) => {
    const fn = (_e, target) => cb(target);
    ipcRenderer.on("app:navigate", fn);
    return () => ipcRenderer.removeListener("app:navigate", fn);
  },
  onSpotlightFocus: (cb) => {
    const fn = () => cb();
    ipcRenderer.on("spotlight:focus", fn);
    return () => ipcRenderer.removeListener("spotlight:focus", fn);
  },
  onTodosUpdated: (cb) => {
    const fn = (_e, items) => cb(items);
    ipcRenderer.on("todos:updated", fn);
    return () => ipcRenderer.removeListener("todos:updated", fn);
  },
  onHideoutUpdated: (cb) => {
    const fn = (_e, state) => cb(state);
    ipcRenderer.on("hideout:updated", fn);
    return () => ipcRenderer.removeListener("hideout:updated", fn);
  },
  onProductionQuestsUpdated: (cb) => {
    const fn = (_e, state) => cb(state);
    ipcRenderer.on("productionQuests:updated", fn);
    return () => ipcRenderer.removeListener("productionQuests:updated", fn);
  },
  onWeaponBuildsUpdated: (cb) => {
    const fn = (_e, builds) => cb(builds);
    ipcRenderer.on("weaponBuilds:updated", fn);
    return () => ipcRenderer.removeListener("weaponBuilds:updated", fn);
  },
  onConfigUpdated: (cb) => {
    const fn = (_e, cfg) => cb(cfg);
    ipcRenderer.on("config:updated", fn);
    return () => ipcRenderer.removeListener("config:updated", fn);
  },
  getUpdateState: () => ipcRenderer.invoke("update:getState"),
  checkForUpdates: () => ipcRenderer.invoke("update:check"),
  downloadUpdate: () => ipcRenderer.invoke("update:download"),
  installUpdate: () => ipcRenderer.invoke("update:install"),
  onUpdateStatus: (cb) => {
    const fn = (_e, state) => cb(state);
    ipcRenderer.on("update:status", fn);
    return () => ipcRenderer.removeListener("update:status", fn);
  },
});
