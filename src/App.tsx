import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Hammer,
  FlaskConical,
  CheckSquare,
  Map as MapIcon,
  Search,
  Crosshair,
  Settings,
  Download,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { DEFAULT_CHARACTERS, DEFAULT_SHORTCUTS, type AppConfig, type AppShortcuts, type CharacterProfile, type MainTab, type TodoItem, type UpdateState, type WikiEntryMeta } from "./types";
import {
  HIDEOUT_STATIONS,
  normalizeLoadedHideoutState,
  buildMergedTodosFromStations,
  mergeDuplicateTodos,
  getTodoCharacterId,
  createEmptyCharacterHideout,
  formatSourcesNote,
  normalizeHideoutItemName,
  type HideoutState,
  type HideoutStationDef,
} from "./data/hideoutData";
import type { WeaponBuild } from "./data/weaponBuilderEngine";
import { WikiTab } from "./components/WikiTab";
import { HideoutTab } from "./components/HideoutTab";
import { ProductionTab } from "./components/ProductionTab";
import { WeaponBuilderTab } from "./components/WeaponBuilderTab";
import { TodoTab } from "./components/TodoTab";
import { TacMapTab } from "./components/TacMapTab";
import { SpotlightApp } from "./components/SpotlightApp";
import { SettingsModal } from "./components/SettingsModal";
import { isEditableEventTarget, matchesShortcut } from "./utils/shortcuts";

export function App() {
  if (window.location.hash === "#spotlight") {
    return <SpotlightApp />;
  }
  return <MainCompanionApp />;
}

function MainCompanionApp() {
  const [config, setConfig] = useState<AppConfig>({
    wikiPath: "",
    spotlightShortcut: "Alt+Space",
    shortcuts: { ...DEFAULT_SHORTCUTS },
    spotlightRegistered: true,
    mode: "PVE",
    characters: DEFAULT_CHARACTERS,
    activeCharacterId: "PVE",
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tab, setTab] = useState<MainTab>("wiki");
  const [tacmapMounted, setTacmapMounted] = useState(false);
  const [entries, setEntries] = useState<WikiEntryMeta[]>([]);
  const [selectedWikiPath, setSelectedWikiPath] = useState<string | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string>(
    HIDEOUT_STATIONS[0].id,
  );
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [selectedFirearmCid, setSelectedFirearmCid] = useState<number | null>(null);
  const [selectedBuildId, setSelectedBuildId] = useState<string | null>(null);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [weaponBuilds, setWeaponBuilds] = useState<WeaponBuild[]>(() => {
    try {
      const raw = window.localStorage.getItem("lamang_weapon_builds");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [hideout, setHideout] = useState<HideoutState>(() =>
    normalizeLoadedHideoutState(null),
  );
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [updateState, setUpdateState] = useState<UpdateState>({
    status: "idle",
    currentVersion: "0.2.0-beta.2",
    releaseUrl: "https://github.com/Frthec/Lamang-Companion/releases",
    canAutoInstall: false,
    isPackaged: false,
    isPortable: false,
  });

  useEffect(() => {
    if (tab === "tacmap" && !tacmapMounted) {
      setTacmapMounted(true);
    }
  }, [tab, tacmapMounted]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadWorkspaceData = async (wikiPath: string, charIds?: string[]) => {
    if (!wikiPath || !window.gzw) return;
    const [scanned, td, ho, wb] = await Promise.all([
      window.gzw.scanWiki(wikiPath),
      window.gzw.loadTodos(wikiPath),
      window.gzw.loadHideout(wikiPath),
      window.gzw.loadWeaponBuilds ? window.gzw.loadWeaponBuilds(wikiPath) : Promise.resolve([]),
    ]);
    setEntries(scanned);
    setTodos(td);
    setHideout(normalizeLoadedHideoutState(ho, charIds));
    if (Array.isArray(wb)) {
      setWeaponBuilds(wb as WeaponBuild[]);
    }
  };

  useEffect(() => {
    if (!window.gzw) return;
    window.gzw.getConfig().then((cfg) => {
      setConfig(cfg);
      if (cfg.wikiPath) loadWorkspaceData(cfg.wikiPath, (cfg.characters || DEFAULT_CHARACTERS).map((c) => c.id));
    });

    const unsubNav = window.gzw.onNavigate((target) => {
      setTab(target.tab);
      if (target.entryPath) setSelectedWikiPath(target.entryPath);
      if (target.stationId) setSelectedStationId(target.stationId);
      if (target.recipeId) setSelectedRecipeId(target.recipeId);
      if (typeof target.firearmCid === "number") setSelectedFirearmCid(target.firearmCid);
      if (target.buildId) setSelectedBuildId(target.buildId);
      if (target.characterId) {
        setConfig((c) => {
          const matched = (c.characters || DEFAULT_CHARACTERS).find(
            (ch) => ch.id === target.characterId,
          );
          return {
            ...c,
            activeCharacterId: target.characterId!,
            mode: matched?.mode ?? c.mode,
          };
        });
      }
    });
    const unsubTodos = window.gzw.onTodosUpdated((next) => setTodos(next));
    const unsubHideout = window.gzw.onHideoutUpdated((next) =>
      setHideout(normalizeLoadedHideoutState(next)),
    );
    const unsubWeaponBuilds = window.gzw.onWeaponBuildsUpdated
      ? window.gzw.onWeaponBuildsUpdated((next) => {
          if (Array.isArray(next)) setWeaponBuilds(next as WeaponBuild[]);
        })
      : () => {};

    const unsubCfg = window.gzw.onConfigUpdated((cfg) => setConfig(cfg));
    window.gzw.getUpdateState?.().then((st) => st && setUpdateState(st)).catch(() => {});
    const unsubUpdate = window.gzw.onUpdateStatus
      ? window.gzw.onUpdateStatus((st) => setUpdateState(st))
      : () => {};
    return () => {
      unsubNav();
      unsubTodos();
      unsubHideout();
      unsubWeaponBuilds();
      unsubCfg();
      unsubUpdate();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (settingsOpen) return;
      if (document.querySelector(".modal-backdrop, .lightbox")) return;
      if (isEditableEventTarget(e.target) && !e.ctrlKey && !e.altKey && !e.metaKey) {
        return;
      }
      const sc = config.shortcuts || DEFAULT_SHORTCUTS;
      if (matchesShortcut(e, sc.spotlightLocal)) {
        e.preventDefault();
        window.gzw?.toggleSpotlight();
      } else if (matchesShortcut(e, sc.tabWiki)) {
        e.preventDefault();
        setTab("wiki");
      } else if (matchesShortcut(e, sc.tabHideout)) {
        e.preventDefault();
        setTab("hideout");
      } else if (matchesShortcut(e, sc.tabTodo)) {
        e.preventDefault();
        setTab("todo");
      } else if (matchesShortcut(e, sc.tabTacmap)) {
        e.preventDefault();
        setTab("tacmap");
      } else if (matchesShortcut(e, sc.tabProduction || DEFAULT_SHORTCUTS.tabProduction)) {
        e.preventDefault();
        setTab("production");
      } else if (matchesShortcut(e, sc.tabArmory || DEFAULT_SHORTCUTS.tabArmory)) {
        e.preventDefault();
        setTab("armory");
      } else if (matchesShortcut(e, sc.toggleMode)) {
        e.preventDefault();
        handleCycleCharacter();
      } else if (matchesShortcut(e, sc.openSettings)) {
        e.preventDefault();
        setSettingsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [config.shortcuts, config.characters, config.activeCharacterId, settingsOpen]);

  const wikiByName = useMemo(() => {
    const map = new Map<string, WikiEntryMeta>();
    for (const e of entries) map.set(e.name.toLowerCase(), e);
    return map;
  }, [entries]);

  const wikiByRelPath = useMemo(() => {
    const map = new Map<string, WikiEntryMeta>();
    for (const e of entries) map.set(e.relativePath, e);
    return map;
  }, [entries]);

  const characters = config.characters?.length ? config.characters : DEFAULT_CHARACTERS;
  const activeChar =
    characters.find((c) => c.id === config.activeCharacterId) ?? characters[0];

  const handleSelectCharacter = async (charId: string) => {
    const chosen = characters.find((c) => c.id === charId) ?? characters[0];
    const updated = await window.gzw.setConfig({
      activeCharacterId: chosen.id,
      mode: chosen.mode,
    });
    setConfig(updated);
  };

  const handleCycleCharacter = async () => {
    if (characters.length <= 1) return;
    const idx = characters.findIndex((c) => c.id === activeChar.id);
    const next = characters[(idx + 1) % characters.length];
    await handleSelectCharacter(next.id);
    notify(`Personnage actif : ${next.name} (${next.mode})`);
  };

  const handleUpdateCharacters = async (
    nextChars: CharacterProfile[],
    nextActiveId?: string,
  ) => {
    const clean = nextChars.slice(0, 4);
    const activeId =
      nextActiveId && clean.some((c) => c.id === nextActiveId)
        ? nextActiveId
        : clean.some((c) => c.id === config.activeCharacterId)
          ? config.activeCharacterId
          : clean[0].id;
    const activeObj = clean.find((c) => c.id === activeId) ?? clean[0];
    const updated = await window.gzw.setConfig({
      characters: clean,
      activeCharacterId: activeId,
      mode: activeObj.mode,
    });
    setConfig(updated);
    setHideout((prev) =>
      normalizeLoadedHideoutState(prev, clean.map((c) => c.id)),
    );
  };

  const handleUpdateSpotlightDisplay = async (displayId: string) => {
    const updated = await window.gzw.setConfig({ spotlightDisplay: displayId });
    setConfig(updated);
    notify("Écran du Spotlight mis à jour !");
  };

  const handleUpdateChannel = async (channel: "stable" | "prerelease") => {
    const updated = await window.gzw.setConfig({ updateChannel: channel });
    setConfig(updated);
    notify(
      channel === "prerelease"
        ? "Canal de mise à jour : Pré-release (bêta)"
        : "Canal de mise à jour : Release (stable)",
    );
    window.gzw.checkForUpdates?.().catch(() => {});
  };

  const handleUpdateShortcuts = async (nextShortcuts: AppShortcuts) => {
    const updated = await window.gzw.setConfig({
      spotlightShortcut: nextShortcuts.spotlightGlobal,
      shortcuts: nextShortcuts,
    });
    setConfig(updated);
    if (updated.spotlightRegistered === false) {
      notify(
        `Raccourci sauvegardé (${nextShortcuts.spotlightGlobal} bloqué par l'OS / Wayland)`,
      );
    } else {
      notify("Raccourcis clavier mis à jour !");
    }
  };

  const handleSaveTodos = async (next: TodoItem[]) => {
    setTodos(next);
    if (config.wikiPath) {
      await window.gzw.saveTodos(config.wikiPath, next);
    }
  };

  const handleSaveHideout = async (next: HideoutState) => {
    setHideout(next);
    if (config.wikiPath) {
      await window.gzw?.saveHideout(config.wikiPath, next);
    }
  };

  const handleSaveWeaponBuilds = async (next: WeaponBuild[]) => {
    setWeaponBuilds(next);
    try {
      window.localStorage.setItem("lamang_weapon_builds", JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    if (window.gzw?.saveWeaponBuilds) {
      await window.gzw.saveWeaponBuilds(config.wikiPath, next);
    }
  };

  const handleAddWikiEntryToTodo = (entry: WikiEntryMeta) => {
    const item: TodoItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: entry.name,
      mode: activeChar.mode,
      characterId: activeChar.id,
      current: 0,
      target: 1,
      done: false,
      relativeEntryPath: entry.relativePath,
      category: entry.category,
      createdAt: Date.now(),
    };
    const { merged } = mergeDuplicateTodos([item, ...todos]);
    handleSaveTodos(merged);
    notify(`Ajouté à la To-Do (${activeChar.name}) : ${entry.name}`);
  };

  const handlePushStationToTodo = (station: HideoutStationDef) => {
    const charHo = hideout[activeChar.id] ?? createEmptyCharacterHideout();
    const prog = charHo[station.id] ?? { level: 0, collected: {} };
    const { updated, touchedCount } = buildMergedTodosFromStations(
      todos,
      [{ station, prog }],
      activeChar,
      wikiByName,
    );
    if (touchedCount === 0) {
      notify("Aucun matériau manquant à ajouter");
      return;
    }
    handleSaveTodos(updated);
    notify(`${touchedCount} matériau(x) regroupé(s) dans la To-Do (${activeChar.name})`);
  };

  const handlePushAllToTodo = () => {
    const charHo = hideout[activeChar.id] ?? createEmptyCharacterHideout();
    const batch = HIDEOUT_STATIONS.map((station) => ({
      station,
      prog: charHo[station.id] ?? { level: 0, collected: {} },
    }));
    const { updated, touchedCount } = buildMergedTodosFromStations(
      todos,
      batch,
      activeChar,
      wikiByName,
    );
    if (touchedCount === 0) {
      notify(`Aucun matériau manquant pour ${activeChar.name}`);
      return;
    }
    handleSaveTodos(updated);
    notify(`Tous les manquants regroupés dans la To-Do (${activeChar.name})`);
  };

  const handlePushTotalsToTodo = (
    label: string,
    items: { item: string; enName?: string; qty: number }[],
  ) => {
    if (items.length === 0) {
      notify(`Aucun matériau à ajouter pour ${label}`);
      return;
    }
    const updated = [...todos];
    for (const req of items) {
      const normTitle = normalizeHideoutItemName(req.item);
      const wikiMatch =
        wikiByName.get(normTitle.toLowerCase()) ??
        (req.enName ? wikiByName.get(req.enName.toLowerCase()) : undefined);

      const existingIdx = updated.findIndex(
        (t) =>
          !t.done &&
          getTodoCharacterId(t) === activeChar.id &&
          (normalizeHideoutItemName(t.title).toLowerCase() === normTitle.toLowerCase() ||
            (req.enName
              ? normalizeHideoutItemName(t.title).toLowerCase() === req.enName.toLowerCase()
              : false)),
      );

      if (existingIdx >= 0) {
        const prev = updated[existingIdx];
        const nextSources: Record<string, number> = {
          ...(prev.sources ??
            (prev.note && prev.note !== label
              ? { [prev.note]: prev.target }
              : !prev.note
                ? { Manuel: prev.target }
                : {})),
          [label]: req.qty,
        };
        const nextTarget = Object.values(nextSources).reduce((sum, v) => sum + v, 0);
        const nextCurrent = Math.min(prev.current, nextTarget);
        updated[existingIdx] = {
          ...prev,
          title: normTitle,
          current: nextCurrent,
          target: nextTarget,
          done: nextCurrent >= nextTarget,
          sources: nextSources,
          note: formatSourcesNote(nextSources),
          relativeEntryPath: prev.relativeEntryPath ?? wikiMatch?.relativePath,
          category: prev.category ?? wikiMatch?.category ?? "Repère",
        };
      } else {
        const initialSources = { [label]: req.qty };
        updated.unshift({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          title: normTitle,
          mode: activeChar.mode,
          characterId: activeChar.id,
          current: 0,
          target: req.qty,
          done: false,
          sources: initialSources,
          note: formatSourcesNote(initialSources),
          relativeEntryPath: wikiMatch?.relativePath,
          category: wikiMatch?.category ?? "Repère",
          createdAt: Date.now(),
        });
      }
    }
    handleSaveTodos(updated);
    notify(`${items.length} matériau(x) ajouté(s) depuis « ${label} » (${activeChar.name})`);
  };

  const openTodoCount = useMemo(
    () =>
      todos.filter((t) => !t.done && getTodoCharacterId(t) === activeChar.id).length,
    [todos, activeChar.id],
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand">
            <Crosshair size={18} /> LAMANG COMPANION
          </div>
          <nav className="nav-tabs">
            <button
              className={`nav-tab ${tab === "wiki" ? "active" : ""}`}
              onClick={() => setTab("wiki")}
            >
              <BookOpen size={15} /> Wiki
            </button>
            <button
              className={`nav-tab ${tab === "hideout" ? "active" : ""}`}
              onClick={() => setTab("hideout")}
            >
              <Hammer size={15} /> Repère
            </button>
            <button
              className={`nav-tab ${tab === "production" ? "active" : ""}`}
              onClick={() => setTab("production")}
            >
              <FlaskConical size={15} /> Production
            </button>
            <button
              className={`nav-tab ${tab === "armory" ? "active" : ""}`}
              onClick={() => setTab("armory")}
            >
              <Wrench size={15} /> Armurerie
              {weaponBuilds.length > 0 && (
                <span className="badge-pill">{weaponBuilds.length}</span>
              )}
            </button>
            <button
              className={`nav-tab ${tab === "todo" ? "active" : ""}`}
              onClick={() => setTab("todo")}
            >
              <CheckSquare size={15} /> To-Do
              {openTodoCount > 0 && (
                <span className="badge-pill">{openTodoCount}</span>
              )}
            </button>
            <button
              className={`nav-tab ${tab === "tacmap" ? "active" : ""}`}
              onClick={() => setTab("tacmap")}
            >
              <MapIcon size={15} /> GZW TacMap
            </button>
          </nav>
        </div>

        <div className="topbar-right">
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span className={`tag ${activeChar.mode === "PVE" ? "tag-green" : "tag-red"}`}>
              {activeChar.mode}
            </span>
            <select
              className="select"
              style={{ width: "auto", minWidth: 155, padding: "5px 8px", fontSize: 12, fontWeight: 600 }}
              title="Personnage actif (gère jusqu'à 4 persos dans Paramètres)"
              value={activeChar.id}
              onChange={(e) => handleSelectCharacter(e.target.value)}
            >
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.mode}{c.faction ? ` • ${c.faction}` : ""})
                </option>
              ))}
            </select>
          </div>

          <button
            className="btn"
            title="Ouvrir le Spotlight flottant (Alt+Espace ou Ctrl+K)"
            onClick={() => window.gzw?.toggleSpotlight()}
          >
            <Search size={14} /> Spotlight
          </button>

          <button
            className={`btn ${
              updateState.status === "downloaded"
                ? "btn-green"
                : updateState.status === "available" || updateState.status === "downloading"
                  ? "btn-accent"
                  : ""
            }`}
            disabled={updateState.status === "checking" || updateState.status === "downloading"}
            title={
              updateState.status === "downloaded"
                ? "Mise à jour téléchargée — cliquer pour redémarrer et installer"
                : updateState.status === "available"
                  ? `Nouvelle version v${updateState.latestVersion || ""} disponible — cliquer pour télécharger`
                  : updateState.status === "downloading"
                    ? `Téléchargement en cours (${updateState.progress || 0} %)`
                    : `Vérifier les mises à jour sur GitHub (v${updateState.currentVersion})`
            }
            onClick={async () => {
              if (updateState.status === "downloaded") {
                window.gzw?.installUpdate();
              } else if (updateState.status === "available") {
                setSettingsOpen(true);
              } else {
                notify("Vérification des mises à jour...");
                const res = await window.gzw?.checkForUpdates();
                if (res?.message) notify(res.message);
              }
            }}
          >
            {updateState.status === "available" ||
            updateState.status === "downloaded" ||
            updateState.status === "downloading" ? (
              <Download size={14} />
            ) : (
              <RefreshCw size={14} />
            )}
            {updateState.status === "checking"
              ? "Vérif..."
              : updateState.status === "downloading"
                ? `${updateState.progress || 0}%`
                : updateState.status === "downloaded"
                  ? "Installer MAJ"
                  : updateState.status === "available"
                    ? `MAJ v${updateState.latestVersion || ""}`
                    : "MAJ"}
          </button>

          <button
            className="btn"
            title={`Paramètres & Raccourcis (${config.shortcuts?.openSettings || "Ctrl+,"})`}
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={14} />
          </button>
        </div>
      </header>

      <main className="main-area">
        <div className={`tab-pane ${tab !== "wiki" ? "hidden" : ""}`}>
          <WikiTab
            entries={entries}
            selectedPath={selectedWikiPath}
            onSelectEntry={(e) => setSelectedWikiPath(e.relativePath)}
            onAddEntryToTodo={handleAddWikiEntryToTodo}
            wikiPath={config.wikiPath}
            activeChar={activeChar}
          />
        </div>

        <div className={`tab-pane ${tab !== "hideout" ? "hidden" : ""}`}>
          <HideoutTab
            hideout={hideout}
            activeChar={activeChar}
            selectedStationId={selectedStationId}
            onSelectStation={setSelectedStationId}
            onSaveHideout={handleSaveHideout}
            onPushStationToTodo={handlePushStationToTodo}
            onPushAllToTodo={handlePushAllToTodo}
            onPushTotalsToTodo={handlePushTotalsToTodo}
            wikiByName={wikiByName}
            onOpenWikiEntry={(e) => {
              setSelectedWikiPath(e.relativePath);
              setTab("wiki");
            }}
            notify={notify}
          />
        </div>

        <div className={`tab-pane ${tab !== "production" ? "hidden" : ""}`}>
          <ProductionTab
            hideout={hideout}
            activeChar={activeChar}
            wikiPath={config.wikiPath}
            wikiByName={wikiByName}
            selectedRecipeId={selectedRecipeId}
            onOpenWikiEntry={(e) => {
              setSelectedWikiPath(e.relativePath);
              setTab("wiki");
            }}
            onPushRecipeToTodo={handlePushTotalsToTodo}
          />
        </div>

        <div className={`tab-pane ${tab !== "armory" ? "hidden" : ""}`}>
          <WeaponBuilderTab
            wikiPath={config.wikiPath}
            activeChar={activeChar}
            wikiByName={wikiByName}
            savedBuilds={weaponBuilds}
            onSaveBuilds={handleSaveWeaponBuilds}
            selectedFirearmCid={selectedFirearmCid}
            selectedBuildId={selectedBuildId}
            onOpenWikiEntry={(e) => {
              setSelectedWikiPath(e.relativePath);
              setTab("wiki");
            }}
            onPushPartsToTodo={handlePushTotalsToTodo}
            notify={notify}
          />
        </div>

        <div className={`tab-pane ${tab !== "todo" ? "hidden" : ""}`}>
          <TodoTab
            todos={todos}
            activeChar={activeChar}
            characters={characters}
            onSaveTodos={handleSaveTodos}
            wikiByRelPath={wikiByRelPath}
            onOpenWikiEntry={(e) => {
              setSelectedWikiPath(e.relativePath);
              setTab("wiki");
            }}
            notify={notify}
          />
        </div>

        {/* Chargé à la première visite puis conservé en arrière-plan pour ne jamais recharger GZW TacMap */}
        <div className={`tab-pane ${tab !== "tacmap" ? "hidden" : ""}`}>
          {tacmapMounted && <TacMapTab />}
        </div>
      </main>

      {settingsOpen && (
        <SettingsModal
          config={config}
          updateState={updateState}
          onUpdateShortcuts={handleUpdateShortcuts}
          onUpdateSpotlightDisplay={handleUpdateSpotlightDisplay}
          onUpdateChannel={handleUpdateChannel}
          onUpdateCharacters={handleUpdateCharacters}
          onClose={() => setSettingsOpen(false)}
          notify={notify}
        />
      )}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}
