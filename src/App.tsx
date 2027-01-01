import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
  ChevronDown,
  Check,
  Users,
  CheckCircle2,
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
import { SettingsModal, type SettingsSection } from "./components/SettingsModal";
import { isEditableEventTarget, matchesShortcut } from "./utils/shortcuts";

export function App() {
  if (window.location.hash === "#spotlight") {
    return <SpotlightApp />;
  }
  return <MainCompanionApp />;
}

interface ToastState {
  id: number;
  message: string;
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
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("characters");
  const [charMenuOpen, setCharMenuOpen] = useState(false);
  const charMenuRef = useRef<HTMLDivElement | null>(null);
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
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(0);
  const [updateState, setUpdateState] = useState<UpdateState>({
    status: "idle",
    currentVersion: "0.2.0-beta.2",
    releaseUrl: "https://github.com/Frthec/Lamang-Companion/releases",
    canAutoInstall: false,
    isPackaged: false,
    isPortable: false,
  });

  // Animated navigation indicator measurement
  const navContainerRef = useRef<HTMLElement | null>(null);
  const navBtnRefs = useRef<Partial<Record<MainTab, HTMLButtonElement | null>>>({});
  const [navIndicator, setNavIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const openSettingsAt = useCallback((section: SettingsSection = "characters") => {
    setSettingsSection(section);
    setSettingsOpen(true);
  }, []);

  useEffect(() => {
    if (tab === "tacmap" && !tacmapMounted) {
      setTacmapMounted(true);
    }
  }, [tab, tacmapMounted]);

  // Close character menu on outside click or Escape
  useEffect(() => {
    if (!charMenuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (charMenuRef.current && !charMenuRef.current.contains(e.target as Node)) {
        setCharMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCharMenuOpen(false);
    };
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [charMenuOpen]);

  const notify = useCallback((msg: string) => {
    toastSeqRef.current += 1;
    setToast({ id: toastSeqRef.current, message: msg });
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
        openSettingsAt("characters");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [config.shortcuts, config.characters, config.activeCharacterId, settingsOpen, openSettingsAt]);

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

  const openTodoCount = useMemo(
    () =>
      todos.filter((t) => !t.done && getTodoCharacterId(t) === activeChar.id).length,
    [todos, activeChar.id],
  );

  // Measure sliding indicator whenever active tab or badge counts change
  const updateNavIndicator = useCallback(() => {
    const btn = navBtnRefs.current[tab];
    if (!btn) return;
    setNavIndicator({
      left: btn.offsetLeft,
      width: btn.offsetWidth,
      ready: true,
    });
  }, [tab]);

  useLayoutEffect(() => {
    updateNavIndicator();
  }, [updateNavIndicator, openTodoCount, weaponBuilds.length]);

  useEffect(() => {
    const navEl = navContainerRef.current;
    if (!navEl) return;
    const ro = new ResizeObserver(() => updateNavIndicator());
    ro.observe(navEl);
    window.addEventListener("resize", updateNavIndicator);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateNavIndicator);
    };
  }, [updateNavIndicator]);

  const handleSelectCharacter = async (charId: string) => {
    const chosen = characters.find((c) => c.id === charId) ?? characters[0];
    setCharMenuOpen(false);
    if (!window.gzw) {
      setConfig((c) => ({ ...c, activeCharacterId: chosen.id, mode: chosen.mode }));
      return;
    }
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

  const sc = config.shortcuts || DEFAULT_SHORTCUTS;

  const navItems: {
    id: MainTab;
    label: string;
    icon: ReactNode;
    shortcut: string;
    badge?: number;
  }[] = [
    { id: "wiki", label: "Wiki", icon: <BookOpen size={15} />, shortcut: sc.tabWiki },
    { id: "hideout", label: "Repère", icon: <Hammer size={15} />, shortcut: sc.tabHideout },
    {
      id: "production",
      label: "Production",
      icon: <FlaskConical size={15} />,
      shortcut: sc.tabProduction || DEFAULT_SHORTCUTS.tabProduction,
    },
    {
      id: "armory",
      label: "Armurerie",
      icon: <Wrench size={15} />,
      shortcut: sc.tabArmory || DEFAULT_SHORTCUTS.tabArmory,
      badge: weaponBuilds.length > 0 ? weaponBuilds.length : undefined,
    },
    {
      id: "todo",
      label: "To-Do",
      icon: <CheckSquare size={15} />,
      shortcut: sc.tabTodo,
      badge: openTodoCount > 0 ? openTodoCount : undefined,
    },
    { id: "tacmap", label: "TacMap", icon: <MapIcon size={15} />, shortcut: sc.tabTacmap },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand" title="Lamang Companion — Gray Zone Warfare">
            <span className="brand-mark">
              <Crosshair size={16} />
            </span>
            <span className="brand-text">
              <span className="brand-name">LAMANG</span>
              <span className="brand-sub">Companion</span>
            </span>
          </div>

          <nav className="nav-tabs" ref={navContainerRef} aria-label="Navigation principale">
            {navIndicator.ready && (
              <div
                className="nav-indicator"
                style={{
                  transform: `translateX(${navIndicator.left}px)`,
                  width: navIndicator.width,
                }}
              />
            )}
            {navItems.map((item) => (
              <button
                key={item.id}
                ref={(el) => {
                  navBtnRefs.current[item.id] = el;
                }}
                id={`nav-tab-${item.id}`}
                className={`nav-tab ${tab === item.id ? "active" : ""}`}
                title={`${item.label} (${item.shortcut})`}
                onClick={() => setTab(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="badge-pill">{item.badge}</span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="topbar-right">
          {/* Interactive Character Switcher */}
          <div
            className={`char-switcher ${charMenuOpen ? "open" : ""}`}
            ref={charMenuRef}
          >
            <button
              id="character-switcher-btn"
              type="button"
              className="char-trigger"
              title={`Changer de personnage (${sc.toggleMode})`}
              onClick={() => setCharMenuOpen((v) => !v)}
            >
              <span className={`tag ${activeChar.mode === "PVE" ? "tag-green" : "tag-red"}`}>
                {activeChar.mode}
              </span>
              <span>{activeChar.name}</span>
              {activeChar.faction && (
                <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 500 }}>
                  • {activeChar.faction}
                </span>
              )}
              <ChevronDown size={14} className="char-trigger-chevron" />
            </button>

            {charMenuOpen && (
              <div className="char-popover" role="menu">
                <div className="char-popover-header">
                  <span>Personnages ({characters.length}/4)</span>
                  <kbd className="kbd">{sc.toggleMode}</kbd>
                </div>
                {characters.map((c) => {
                  const isActive = c.id === activeChar.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`char-option ${isActive ? "active" : ""}`}
                      onClick={() => handleSelectCharacter(c.id)}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <span className={`tag ${c.mode === "PVE" ? "tag-green" : "tag-red"}`}>
                          {c.mode}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-strong)" }}>
                            {c.name}
                          </div>
                          {c.faction && (
                            <div style={{ fontSize: 11, color: "var(--muted)" }}>
                              Faction : {c.faction}
                            </div>
                          )}
                        </div>
                      </div>
                      {isActive && <Check size={15} color="var(--accent-hover)" />}
                    </button>
                  );
                })}
                <div className="char-option-footer">
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: "100%" }}
                    onClick={() => {
                      setCharMenuOpen(false);
                      openSettingsAt("characters");
                    }}
                  >
                    <Users size={13} /> Gérer les personnages
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            id="spotlight-trigger-btn"
            className="spotlight-trigger"
            title={`Ouvrir le Spotlight flottant (${sc.spotlightGlobal} ou ${sc.spotlightLocal})`}
            onClick={() => window.gzw?.toggleSpotlight()}
          >
            <Search size={14} color="var(--accent)" />
            <span>Spotlight</span>
            <kbd className="kbd">{sc.spotlightLocal}</kbd>
          </button>

          <button
            id="update-check-btn"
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
                openSettingsAt("updates");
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
              <RefreshCw
                size={14}
                className={updateState.status === "checking" ? "spin" : ""}
              />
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
            id="open-settings-btn"
            className="btn btn-icon"
            title={`Paramètres & Raccourcis (${sc.openSettings})`}
            aria-label="Ouvrir les paramètres"
            onClick={() => openSettingsAt("characters")}
          >
            <Settings size={15} />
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
          initialSection={settingsSection}
          onUpdateShortcuts={handleUpdateShortcuts}
          onUpdateSpotlightDisplay={handleUpdateSpotlightDisplay}
          onUpdateChannel={handleUpdateChannel}
          onUpdateCharacters={handleUpdateCharacters}
          onClose={() => setSettingsOpen(false)}
          notify={notify}
        />
      )}

      {toast && (
        <div key={toast.id} className="toast-banner" role="status">
          <CheckCircle2 size={16} color="var(--accent-hover)" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
