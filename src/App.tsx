import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Crosshair,
  Download,
  FlaskConical,
  Hammer,
  Info,
  Map as MapIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Users,
  AlertTriangle,
} from "lucide-react";
import type {
  AppConfig,
  CharacterProfile,
  MainTab,
  SpotlightTarget,
  TodoItem,
  UpdateState,
  WikiEntryMeta,
} from "./types";
import { DEFAULT_CHARACTERS, DEFAULT_SHORTCUTS } from "./types";
import {
  createEmptyHideoutState,
  getTodoCharacterId,
  normalizeLoadedHideoutState,
  type HideoutState,
} from "./data/hideoutData";
import type { WeaponBuild } from "./data/weaponBuilderEngine";
import { isEditableEventTarget, matchesShortcut } from "./utils/shortcuts";
import { getGzw } from "./utils/gzwBridge";
import { WikiTab } from "./components/WikiTab";
import { HideoutTab } from "./components/HideoutTab";
import { ProductionTab } from "./components/ProductionTab";
import { WeaponBuilderTab } from "./components/WeaponBuilderTab";
import { TodoTab } from "./components/TodoTab";
import { TacMapTab } from "./components/TacMapTab";
import { SettingsModal } from "./components/SettingsModal";
import { SpotlightApp } from "./components/SpotlightApp";

export interface ToastNotice {
  id: number;
  message: string;
  tone?: "default" | "success" | "error";
}

export interface LightboxImage {
  src: string;
  alt?: string;
}

const DEFAULT_CONFIG: AppConfig = {
  wikiPath: "",
  spotlightShortcut: "Alt+Space",
  spotlightDisplay: "cursor",
  updateChannel: "stable",
  shortcuts: { ...DEFAULT_SHORTCUTS },
  spotlightRegistered: true,
  mode: "PVE",
  characters: [...DEFAULT_CHARACTERS],
  activeCharacterId: DEFAULT_CHARACTERS[0].id,
};

function BrandEmblem() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5L20.5 7.25V16.75L12 21.5L3.5 16.75V7.25L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M12 7L16 14.5H8L12 7Z"
        fill="currentColor"
        fillOpacity="0.9"
      />
    </svg>
  );
}

export function App() {
  const isSpotlightWindow = window.location.hash === "#spotlight";
  if (isSpotlightWindow) {
    return <SpotlightApp standalone />;
  }
  return <MainApp />;
}

function MainApp() {
  const gzw = useMemo(() => getGzw(), []);

  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [wikiEntries, setWikiEntries] = useState<WikiEntryMeta[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [hideoutState, setHideoutState] = useState<HideoutState>(() =>
    createEmptyHideoutState(["PVE", "PVP"]),
  );
  const [productionQuests, setProductionQuests] = useState<Record<string, string[]>>({});
  const [weaponBuilds, setWeaponBuilds] = useState<WeaponBuild[]>([]);
  const [updateState, setUpdateState] = useState<UpdateState | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>("wiki");
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialSection, setSettingsInitialSection] = useState<
    "general" | "shortcuts" | "updates"
  >("general");
  const [inlineSpotlightOpen, setInlineSpotlightOpen] = useState(false);

  // Cross-tab focus targets
  const [selectedWikiPath, setSelectedWikiPath] = useState<string | null>(null);
  const [focusStationId, setFocusStationId] = useState<string | null>(null);
  const [focusRecipeId, setFocusRecipeId] = useState<string | null>(null);
  const [focusFirearmCid, setFocusFirearmCid] = useState<number | null>(null);
  const [focusBuildId, setFocusBuildId] = useState<string | null>(null);

  // Lightbox & Toast state
  const [lightbox, setLightbox] = useState<LightboxImage | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const toastCounter = useRef(0);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const pushToast = useCallback(
    (message: string, tone: ToastNotice["tone"] = "default") => {
      const id = ++toastCounter.current;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2800);
    },
    [],
  );

  // Active character resolution
  const characters: CharacterProfile[] =
    config.characters && config.characters.length > 0
      ? config.characters
      : DEFAULT_CHARACTERS;

  const activeCharacter: CharacterProfile = useMemo(() => {
    return (
      characters.find((c) => c.id === config.activeCharacterId) || characters[0]
    );
  }, [characters, config.activeCharacterId]);

  const characterIdsKey = useMemo(
    () => characters.map((c) => c.id).join("|"),
    [characters],
  );

  // Initial data bootstrap
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cfg = await gzw.getConfig();
      if (cancelled) return;
      setConfig(cfg);
      const charIds = (cfg.characters || DEFAULT_CHARACTERS).map((c) => c.id);

      const [entries, loadedTodos, loadedHideout, loadedQuests, loadedBuilds, upd] =
        await Promise.all([
          gzw.scanWiki(cfg.wikiPath),
          gzw.loadTodos(cfg.wikiPath),
          gzw.loadHideout(cfg.wikiPath),
          gzw.loadProductionQuests(cfg.wikiPath),
          gzw.loadWeaponBuilds(cfg.wikiPath),
          gzw.getUpdateState(),
        ]);

      if (cancelled) return;
      setWikiEntries(entries);
      setTodos(loadedTodos);
      setHideoutState(normalizeLoadedHideoutState(loadedHideout, charIds));
      setProductionQuests(loadedQuests || {});
      setWeaponBuilds(Array.isArray(loadedBuilds) ? (loadedBuilds as WeaponBuild[]) : []);
      setUpdateState(upd);
    })();
    return () => {
      cancelled = true;
    };
  }, [gzw]);

  // Rescan wiki if wikiPath changes
  const prevWikiPathRef = useRef<string>("");
  useEffect(() => {
    if (!config.wikiPath || config.wikiPath === prevWikiPathRef.current) return;
    prevWikiPathRef.current = config.wikiPath;
    gzw.scanWiki(config.wikiPath).then((entries) => {
      setWikiEntries(entries);
    });
  }, [config.wikiPath, gzw]);

  // Live IPC listeners
  useEffect(() => {
    const charIds = characterIdsKey ? characterIdsKey.split("|") : ["PVE", "PVP"];
    const unsubs = [
      gzw.onConfigUpdated((nextCfg) => setConfig(nextCfg)),
      gzw.onTodosUpdated((items) => setTodos(items)),
      gzw.onHideoutUpdated((raw) =>
        setHideoutState(normalizeLoadedHideoutState(raw, charIds)),
      ),
      gzw.onProductionQuestsUpdated((q) => setProductionQuests(q || {})),
      gzw.onWeaponBuildsUpdated((b) =>
        setWeaponBuilds(Array.isArray(b) ? (b as WeaponBuild[]) : []),
      ),
      gzw.onUpdateStatus((st) => setUpdateState(st)),
      gzw.onNavigate((target) => {
        applyNavigationTarget(target);
      }),
    ];
    return () => {
      unsubs.forEach((u) => u());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gzw, characterIdsKey]);

  const applyNavigationTarget = useCallback(
    (target: SpotlightTarget) => {
      if (target.characterId) {
        setConfig((prev) => {
          const found = prev.characters.find((c) => c.id === target.characterId);
          if (!found) return prev;
          gzw.setConfig({ activeCharacterId: found.id, mode: found.mode });
          return { ...prev, activeCharacterId: found.id, mode: found.mode };
        });
      }
      setActiveTab(target.tab);
      if (target.entryPath) {
        setSelectedWikiPath(target.entryPath);
      }
      if (target.stationId) {
        setFocusStationId(target.stationId);
      }
      if (target.recipeId) {
        setFocusRecipeId(target.recipeId);
      }
      if (typeof target.firearmCid === "number") {
        setFocusFirearmCid(target.firearmCid);
      }
      if (target.buildId) {
        setFocusBuildId(target.buildId);
      }
    },
    [gzw],
  );

  // Persist helpers
  const persistConfig = useCallback(
    async (partial: Partial<AppConfig>) => {
      const updated = await gzw.setConfig(partial);
      setConfig(updated);
      return updated;
    },
    [gzw],
  );

  const persistTodos = useCallback(
    (nextItems: TodoItem[]) => {
      setTodos(nextItems);
      gzw.saveTodos(config.wikiPath, nextItems);
    },
    [gzw, config.wikiPath],
  );

  const persistHideout = useCallback(
    (nextState: HideoutState) => {
      setHideoutState(nextState);
      gzw.saveHideout(config.wikiPath, nextState);
    },
    [gzw, config.wikiPath],
  );

  const persistProductionQuests = useCallback(
    (nextState: Record<string, string[]>) => {
      setProductionQuests(nextState);
      gzw.saveProductionQuests(config.wikiPath, nextState);
    },
    [gzw, config.wikiPath],
  );

  const persistWeaponBuilds = useCallback(
    (nextBuilds: WeaponBuild[]) => {
      setWeaponBuilds(nextBuilds);
      gzw.saveWeaponBuilds(config.wikiPath, nextBuilds);
    },
    [gzw, config.wikiPath],
  );

  // Wiki lookup index for cross-links from Hideout / Production / Todo / Armory
  const wikiByName = useMemo(() => {
    const map = new Map<string, WikiEntryMeta>();
    for (const e of wikiEntries) {
      map.set(e.name.toLowerCase(), e);
      if (e.frenchTitle) {
        map.set(e.frenchTitle.toLowerCase(), e);
      }
    }
    return map;
  }, [wikiEntries]);

  const openWikiByQuery = useCallback(
    (nameOrPath: string) => {
      const lower = nameOrPath.toLowerCase().trim();
      const byExactPath = wikiEntries.find(
        (e) =>
          e.relativePath.toLowerCase() === lower ||
          e.relativePath.toLowerCase() === `${lower}.md`,
      );
      const match =
        byExactPath ||
        wikiByName.get(lower) ||
        wikiEntries.find(
          (e) =>
            e.name.toLowerCase().includes(lower) ||
            (e.frenchTitle && e.frenchTitle.toLowerCase().includes(lower)),
        );
      if (match) {
        setSelectedWikiPath(match.relativePath);
        setActiveTab("wiki");
      } else {
        pushToast(`Fiche Wiki introuvable : « ${nameOrPath} »`, "error");
      }
    },
    [wikiEntries, wikiByName, pushToast],
  );

  // Add item helper for Wiki / Production / Armory -> To-Do
  const addItemsToTodo = useCallback(
    (
      newEntries: {
        title: string;
        qty: number;
        sourceLabel?: string;
        category?: string;
        relativeEntryPath?: string;
      }[],
    ) => {
      const next = [...todos];
      let addedCount = 0;

      for (const entry of newEntries) {
        const cleanTitle = entry.title.trim();
        if (!cleanTitle || entry.qty <= 0) continue;
        const idx = next.findIndex(
          (t) =>
            !t.done &&
            getTodoCharacterId(t) === activeCharacter.id &&
            t.title.toLowerCase() === cleanTitle.toLowerCase(),
        );
        if (idx >= 0) {
          const prev = next[idx];
          const srcKey = entry.sourceLabel || "Manuel";
          const nextSources = {
            ...(prev.sources ?? (prev.note ? { [prev.note]: prev.target } : {})),
          };
          nextSources[srcKey] = (nextSources[srcKey] || 0) + entry.qty;
          const nextTarget = prev.target + entry.qty;
          next[idx] = {
            ...prev,
            target: nextTarget,
            sources: nextSources,
            note: Object.entries(nextSources)
              .map(([k, v]) => `${k} (×${v})`)
              .join(" • "),
            relativeEntryPath: prev.relativeEntryPath ?? entry.relativeEntryPath,
          };
        } else {
          const srcKey = entry.sourceLabel;
          next.unshift({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            title: cleanTitle,
            mode: activeCharacter.mode,
            characterId: activeCharacter.id,
            current: 0,
            target: entry.qty,
            done: false,
            sources: srcKey ? { [srcKey]: entry.qty } : undefined,
            note: srcKey ? `${srcKey} (×${entry.qty})` : undefined,
            category: entry.category,
            relativeEntryPath: entry.relativeEntryPath,
            createdAt: Date.now(),
          });
        }
        addedCount++;
      }

      if (addedCount > 0) {
        persistTodos(next);
        pushToast(
          addedCount === 1
            ? `Ajouté à la To-Do de ${activeCharacter.name}`
            : `${addedCount} éléments ajoutés à la To-Do de ${activeCharacter.name}`,
          "success",
        );
      }
    },
    [todos, activeCharacter, persistTodos, pushToast],
  );

  // Switch character
  const selectCharacter = useCallback(
    (char: CharacterProfile) => {
      setProfileMenuOpen(false);
      persistConfig({ activeCharacterId: char.id, mode: char.mode });
      pushToast(`Profil actif : ${char.name} (${char.mode})`);
    },
    [persistConfig, pushToast],
  );

  const cycleCharacter = useCallback(() => {
    if (characters.length <= 1) return;
    const idx = characters.findIndex((c) => c.id === activeCharacter.id);
    const nextChar = characters[(idx + 1) % characters.length];
    selectCharacter(nextChar);
  }, [characters, activeCharacter.id, selectCharacter]);

  // Close profile popover on outside click
  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [profileMenuOpen]);

  // Global keyboard shortcuts
  useEffect(() => {
    const shortcuts = config.shortcuts || DEFAULT_SHORTCUTS;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightbox) {
          setLightbox(null);
          return;
        }
        if (inlineSpotlightOpen) {
          setInlineSpotlightOpen(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (profileMenuOpen) {
          setProfileMenuOpen(false);
          return;
        }
      }

      if (matchesShortcut(e, shortcuts.spotlightLocal)) {
        e.preventDefault();
        setInlineSpotlightOpen((v) => !v);
        return;
      }
      if (matchesShortcut(e, shortcuts.openSettings)) {
        e.preventDefault();
        setSettingsInitialSection("general");
        setSettingsOpen((v) => !v);
        return;
      }

      if (isEditableEventTarget(e.target)) return;

      if (matchesShortcut(e, shortcuts.tabWiki)) {
        e.preventDefault();
        setActiveTab("wiki");
      } else if (matchesShortcut(e, shortcuts.tabHideout)) {
        e.preventDefault();
        setActiveTab("hideout");
      } else if (matchesShortcut(e, shortcuts.tabTodo)) {
        e.preventDefault();
        setActiveTab("todo");
      } else if (matchesShortcut(e, shortcuts.tabTacmap)) {
        e.preventDefault();
        setActiveTab("tacmap");
      } else if (matchesShortcut(e, shortcuts.tabProduction)) {
        e.preventDefault();
        setActiveTab("production");
      } else if (matchesShortcut(e, shortcuts.tabArmory)) {
        e.preventDefault();
        setActiveTab("armory");
      } else if (matchesShortcut(e, shortcuts.toggleMode)) {
        e.preventDefault();
        cycleCharacter();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    config.shortcuts,
    lightbox,
    inlineSpotlightOpen,
    settingsOpen,
    profileMenuOpen,
    cycleCharacter,
  ]);

  // Pending To-Do count for active character
  const activeTodoPendingCount = useMemo(
    () =>
      todos.filter(
        (t) => !t.done && getTodoCharacterId(t) === activeCharacter.id,
      ).length,
    [todos, activeCharacter.id],
  );

  const navItems: {
    id: MainTab;
    label: string;
    icon: React.ReactNode;
    shortcut: string;
    badge?: number;
  }[] = [
    {
      id: "wiki",
      label: "Wiki",
      icon: <BookOpen size={17} />,
      shortcut: config.shortcuts.tabWiki,
    },
    {
      id: "hideout",
      label: "Repère",
      icon: <Hammer size={17} />,
      shortcut: config.shortcuts.tabHideout,
    },
    {
      id: "production",
      label: "Production",
      icon: <FlaskConical size={17} />,
      shortcut: config.shortcuts.tabProduction,
    },
    {
      id: "armory",
      label: "Armurerie",
      icon: <Crosshair size={17} />,
      shortcut: config.shortcuts.tabArmory,
    },
    {
      id: "todo",
      label: "To-Do",
      icon: <CheckSquare size={17} />,
      shortcut: config.shortcuts.tabTodo,
      badge: activeTodoPendingCount,
    },
    {
      id: "tacmap",
      label: "TacMap",
      icon: <MapIcon size={17} />,
      shortcut: config.shortcuts.tabTacmap,
    },
  ];

  const hasUpdateNotice =
    updateState &&
    (updateState.status === "available" ||
      updateState.status === "downloading" ||
      updateState.status === "downloaded");

  return (
    <div className="shell">
      {/* Left Navigation Rail */}
      <aside className={`nav-rail ${railCollapsed ? "collapsed" : ""}`}>
        <div className="brand-bar">
          <div className="brand-lockup" title="Lamang Companion">
            <div className="brand-mark">
              <BrandEmblem />
            </div>
            {!railCollapsed && (
              <div className="brand-text">
                <span className="brand-name">Lamang</span>
                <span className="brand-sub">Companion</span>
              </div>
            )}
          </div>
          <button
            className="rail-collapse-btn"
            onClick={() => setRailCollapsed((c) => !c)}
            title={railCollapsed ? "Déplier la barre" : "Réduire la barre"}
            aria-label={railCollapsed ? "Déplier la barre" : "Réduire la barre"}
          >
            {railCollapsed ? (
              <PanelLeftOpen size={15} />
            ) : (
              <PanelLeftClose size={15} />
            )}
          </button>
        </div>

        {/* Quick Spotlight Command Trigger */}
        <button
          className="cmd-trigger"
          onClick={() => setInlineSpotlightOpen(true)}
          title={`Recherche rapide (${config.shortcuts.spotlightLocal})`}
        >
          <Search size={14} />
          {!railCollapsed && (
            <>
              <span className="cmd-trigger-label">Rechercher...</span>
              <span className="kbd">{config.shortcuts.spotlightLocal}</span>
            </>
          )}
        </button>

        {!railCollapsed && <div className="nav-section-label">Espaces</div>}

        <nav className="nav-list" aria-label="Navigation principale">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                className={`nav-item ${isActive ? "active" : ""}`}
                onClick={() => setActiveTab(item.id)}
                title={`${item.label} (${item.shortcut})`}
              >
                <span className="nav-icon">{item.icon}</span>
                {!railCollapsed && (
                  <>
                    <span className="nav-label">{item.label}</span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="nav-badge">{item.badge}</span>
                    )}
                  </>
                )}
                {railCollapsed &&
                  typeof item.badge === "number" &&
                  item.badge > 0 && <span className="nav-badge-dot" />}
              </button>
            );
          })}
        </nav>

        {/* Rail Footer: Update notice, Active Character Switcher, Settings */}
        <div className="rail-footer">
          {hasUpdateNotice && (
            <button
              className="update-pill"
              onClick={() => {
                setSettingsInitialSection("updates");
                setSettingsOpen(true);
              }}
              title={updateState.message || "Mise à jour disponible"}
            >
              <Download size={14} style={{ flexShrink: 0 }} />
              {!railCollapsed && (
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {updateState.status === "downloaded"
                    ? "Installer la MÀJ"
                    : updateState.status === "downloading"
                      ? `MÀJ ${updateState.progress ?? 0}%`
                      : `v${updateState.latestVersion} dispo`}
                </span>
              )}
            </button>
          )}

          <button
            className="rail-version"
            onClick={() => {
              setSettingsInitialSection("updates");
              setSettingsOpen(true);
            }}
            title={`Version v${updateState?.currentVersion || "0.2.0"} — Vérifier les mises à jour`}
          >
            {railCollapsed ? (
              <span className="mono">v{updateState?.currentVersion || "0.2.0"}</span>
            ) : (
              <>
                <span>Version</span>
                <span className="mono">v{updateState?.currentVersion || "0.2.0"}</span>
              </>
            )}
          </button>

          <div className="profile-switcher-wrap" ref={profileRef}>
            <button
              className="profile-card-btn"
              onClick={() => setProfileMenuOpen((o) => !o)}
              title={`Profil actif : ${activeCharacter.name} (${activeCharacter.mode}) — ${config.shortcuts.toggleMode} pour basculer`}
            >
              <div
                className={`profile-avatar ${
                  activeCharacter.mode === "PVP" ? "pvp" : "pve"
                }`}
              >
                {activeCharacter.name.slice(0, 2).toUpperCase()}
              </div>
              {!railCollapsed && (
                <>
                  <div className="profile-meta">
                    <span className="profile-name">{activeCharacter.name}</span>
                    <span className="profile-sub">
                      <span>{activeCharacter.mode}</span>
                      {activeCharacter.faction && (
                        <>
                          <span>•</span>
                          <span>{activeCharacter.faction}</span>
                        </>
                      )}
                    </span>
                  </div>
                  <ChevronDown size={14} style={{ color: "var(--text-muted)" }} />
                </>
              )}
            </button>

            {profileMenuOpen && (
              <div className="profile-popover">
                <div className="profile-popover-title">
                  <span>Profils opérateur</span>
                  <span className="kbd">{config.shortcuts.toggleMode}</span>
                </div>
                {characters.map((ch) => {
                  const isCurrent = ch.id === activeCharacter.id;
                  return (
                    <button
                      key={ch.id}
                      className={`profile-option ${isCurrent ? "active" : ""}`}
                      onClick={() => selectCharacter(ch)}
                    >
                      <div
                        className={`profile-avatar ${
                          ch.mode === "PVP" ? "pvp" : "pve"
                        }`}
                      >
                        {ch.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="profile-meta">
                        <span className="profile-name">{ch.name}</span>
                        <span className="profile-sub">
                          {ch.mode}
                          {ch.faction ? ` • ${ch.faction}` : ""}
                        </span>
                      </div>
                      {isCurrent && (
                        <Check size={14} style={{ color: "var(--accent)" }} />
                      )}
                    </button>
                  );
                })}
                <div className="profile-popover-footer">
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ width: "100%", justifyContent: "flex-start" }}
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setSettingsInitialSection("general");
                      setSettingsOpen(true);
                    }}
                  >
                    <Users size={13} />
                    Gérer les profils
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            className="nav-item"
            onClick={() => {
              setSettingsInitialSection("general");
              setSettingsOpen(true);
            }}
            title={`Paramètres (${config.shortcuts.openSettings})`}
          >
            <span className="nav-icon">
              <Settings size={17} />
            </span>
            {!railCollapsed && (
              <>
                <span className="nav-label">Paramètres</span>
                <span className="kbd">{config.shortcuts.openSettings}</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Stage */}
      <main className="shell-main">
        {activeTab === "wiki" && (
          <WikiTab
            entries={wikiEntries}
            selectedPath={selectedWikiPath}
            onSelectPath={setSelectedWikiPath}
            onAddTodo={(title, category, relPath) =>
              addItemsToTodo([
                {
                  title,
                  qty: 1,
                  sourceLabel: "Wiki",
                  category,
                  relativeEntryPath: relPath,
                },
              ])
            }
            onOpenLightbox={setLightbox}
            onToast={pushToast}
          />
        )}

        {activeTab === "hideout" && (
          <HideoutTab
            activeCharacter={activeCharacter}
            hideoutState={hideoutState}
            onSaveHideout={persistHideout}
            todos={todos}
            onSaveTodos={persistTodos}
            onAddTodo={addItemsToTodo}
            wikiByName={wikiByName}
            onOpenWiki={openWikiByQuery}
            focusStationId={focusStationId}
            onClearFocus={() => setFocusStationId(null)}
            onToast={pushToast}
          />
        )}

        {activeTab === "production" && (
          <ProductionTab
            activeCharacter={activeCharacter}
            hideoutState={hideoutState}
            productionQuests={productionQuests}
            onSaveProductionQuests={persistProductionQuests}
            onAddTodo={addItemsToTodo}
            onOpenWiki={openWikiByQuery}
            onOpenLightbox={setLightbox}
            focusRecipeId={focusRecipeId}
            onClearFocus={() => setFocusRecipeId(null)}
            onToast={pushToast}
          />
        )}

        {activeTab === "armory" && (
          <WeaponBuilderTab
            activeCharacter={activeCharacter}
            builds={weaponBuilds}
            onSaveBuilds={persistWeaponBuilds}
            unlockedBlueprintIds={
              new Set(productionQuests[activeCharacter.id] || [])
            }
            onToggleBlueprint={(bpId) => {
              const prev = productionQuests[activeCharacter.id] || [];
              const exists = prev.includes(bpId);
              const nextList = exists
                ? prev.filter((id) => id !== bpId)
                : [...prev, bpId];
              persistProductionQuests({
                ...productionQuests,
                [activeCharacter.id]: nextList,
              });
            }}
            onAddTodo={addItemsToTodo}
            onOpenWiki={openWikiByQuery}
            onOpenLightbox={setLightbox}
            focusFirearmCid={focusFirearmCid}
            focusBuildId={focusBuildId}
            onClearFocus={() => {
              setFocusFirearmCid(null);
              setFocusBuildId(null);
            }}
            onToast={pushToast}
          />
        )}

        {activeTab === "todo" && (
          <TodoTab
            activeCharacter={activeCharacter}
            todos={todos}
            onSaveTodos={persistTodos}
            wikiByName={wikiByName}
            onOpenWiki={openWikiByQuery}
            onToast={pushToast}
          />
        )}

        {/* Persistent TacMap workspace — never unmounts once mounted so filters & map stay intact */}
        <TacMapTab visible={activeTab === "tacmap"} onToast={pushToast} />
      </main>

      {/* In-app Spotlight Quick Palette */}
      {inlineSpotlightOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setInlineSpotlightOpen(false);
          }}
        >
          <div style={{ width: "min(700px, 94vw)", height: "min(520px, 84vh)" }}>
            <SpotlightApp
              standalone={false}
              preloadedEntries={wikiEntries}
              onClose={() => setInlineSpotlightOpen(false)}
              onSelectTarget={(target) => {
                setInlineSpotlightOpen(false);
                applyNavigationTarget(target);
              }}
              onToast={pushToast}
            />
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          config={config}
          updateState={updateState}
          initialSection={settingsInitialSection}
          onSaveConfig={persistConfig}
          onClose={() => setSettingsOpen(false)}
          onToast={pushToast}
        />
      )}

      {/* Global Image Lightbox */}
      {lightbox && (
        <div
          className="lightbox-backdrop"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
        >
          <img
            className="lightbox-img"
            src={lightbox.src}
            alt={lightbox.alt || "Aperçu"}
            onClick={(e) => e.stopPropagation()}
          />
          {lightbox.alt && (
            <div className="lightbox-caption">{lightbox.alt}</div>
          )}
        </div>
      )}

      {/* Toast Stack */}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone || "default"}`}>
            {t.tone === "success" ? (
              <CheckCircle2 size={15} style={{ color: "var(--emerald)", flexShrink: 0 }} />
            ) : t.tone === "error" ? (
              <AlertTriangle size={15} style={{ color: "var(--crimson)", flexShrink: 0 }} />
            ) : (
              <Info size={15} style={{ color: "var(--accent)", flexShrink: 0 }} />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
