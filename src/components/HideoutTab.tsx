import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  ListPlus,
  Minus,
  Plus,
  Search,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import type { CharacterProfile, TodoItem, WikiEntryMeta } from "../types";
import type { ToastNotice } from "../App";
import {
  CAPABILITY_META,
  HIDEOUT_STATIONS,
  buildMergedTodosFromStations,
  checkLevelCapabilities,
  computeHideoutCapabilities,
  createEmptyCharacterHideout,
  formatProvidesSummary,
  getStationProgressPercent,
  type HideoutCapabilityKey,
  type HideoutRequirement,
  type HideoutState,
  type HideoutStationDef,
  type HideoutStationProgress,
} from "../data/hideoutData";
import { normalizeSearch } from "../utils/search";

interface HideoutTabProps {
  activeCharacter: CharacterProfile;
  hideoutState: HideoutState;
  onSaveHideout: (next: HideoutState) => void;
  todos: TodoItem[];
  onSaveTodos: (items: TodoItem[]) => void;
  onAddTodo: (
    entries: {
      title: string;
      qty: number;
      sourceLabel?: string;
      category?: string;
      relativeEntryPath?: string;
    }[],
  ) => void;
  wikiByName: Map<string, WikiEntryMeta>;
  onOpenWiki: (query: string) => void;
  focusStationId: string | null;
  onClearFocus: () => void;
  onToast: (msg: string, tone?: ToastNotice["tone"]) => void;
}

const ROOM_FILTERS = [
  { id: "ALL", label: "Toutes les salles" },
  { id: "Laboratoire", label: "Laboratoire" },
  { id: "Atelier électronique", label: "Atelier électronique" },
  { id: "Local technique", label: "Local technique" },
] as const;

const CAPABILITY_DISPLAY_ORDER: HideoutCapabilityKey[] = [
  "heat_control",
  "extraction_reaction",
  "filtration_processing",
  "analysis_precision",
  "lab_storage",
  "safety",
  "compute_capacity",
  "electronics_capability",
  "mechanical_engineering",
  "sensor_rf",
  "workshop_storage",
];

export function HideoutTab({
  activeCharacter,
  hideoutState,
  onSaveHideout,
  todos,
  onSaveTodos,
  onAddTodo,
  wikiByName,
  onOpenWiki,
  focusStationId,
  onClearFocus,
  onToast,
}: HideoutTabProps) {
  const [roomFilter, setRoomFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [highlightedCap, setHighlightedCap] =
    useState<HideoutCapabilityKey | null>(null);
  const [selectedId, setSelectedId] = useState<string>(HIDEOUT_STATIONS[0].id);

  // Totals view controls
  const [totalFilter, setTotalFilter] = useState<"REMAINING" | "ALL">("REMAINING");
  const [totalSearch, setTotalSearch] = useState("");
  const [expandedTotals, setExpandedTotals] = useState<Record<string, boolean>>({});

  const charHideout = useMemo(
    () => hideoutState[activeCharacter.id] || createEmptyCharacterHideout(),
    [hideoutState, activeCharacter.id],
  );

  const { caps, powerProduced, powerUsed } = useMemo(
    () => computeHideoutCapabilities(charHideout),
    [charHideout],
  );

  const totalBuiltLevels = useMemo(
    () =>
      HIDEOUT_STATIONS.reduce(
        (sum, st) => sum + (charHideout[st.id]?.level || 0),
        0,
      ),
    [charHideout],
  );
  const totalMaxLevels = useMemo(
    () => HIDEOUT_STATIONS.reduce((sum, st) => sum + st.levels.length, 0),
    [],
  );
  const overallPct =
    totalMaxLevels > 0 ? Math.round((totalBuiltLevels / totalMaxLevels) * 100) : 0;

  // Group all rooms
  const allRooms = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, HideoutStationDef[]>();
    for (const st of HIDEOUT_STATIONS) {
      if (!map.has(st.room)) {
        order.push(st.room);
        map.set(st.room, []);
      }
      map.get(st.room)!.push(st);
    }
    return order.map((room) => ({ room, stations: map.get(room)! }));
  }, []);

  const totalViews = useMemo(
    () => [
      { id: "__total_all__", label: "Total général", roomFilter: null as string | null },
      ...allRooms.map((r) => ({
        id: `__total_${r.room}`,
        label: `Total — ${r.room.split(" (")[0]}`,
        roomFilter: r.room,
      })),
    ],
    [allRooms],
  );

  // Focus navigation from Spotlight
  useEffect(() => {
    if (!focusStationId) return;
    setRoomFilter("ALL");
    setHighlightedCap(null);
    setQuery("");
    setSelectedId(focusStationId);
    onClearFocus();
  }, [focusStationId, onClearFocus]);

  // Filtered rooms for the sidebar
  const filteredRooms = useMemo(() => {
    const q = normalizeSearch(query.trim());
    return allRooms
      .filter((r) => roomFilter === "ALL" || r.room.startsWith(roomFilter))
      .map((r) => ({
        room: r.room,
        stations: r.stations.filter((st) => {
          if (highlightedCap) {
            const providers = CAPABILITY_META[highlightedCap].providerStationIds;
            if (!providers.includes(st.id)) return false;
          }
          if (!q) return true;
          const hay = normalizeSearch(
            `${st.name} ${st.room} ${st.levels
              .flatMap((l) =>
                l.requirements.map((req) => `${req.item} ${req.enName || ""}`),
              )
              .join(" ")}`,
          );
          return hay.includes(q);
        }),
      }))
      .filter((r) => r.stations.length > 0);
  }, [allRooms, roomFilter, query, highlightedCap]);

  const visibleTotalViews = useMemo(() => {
    if (query.trim() || highlightedCap) return [];
    if (roomFilter === "ALL") return totalViews;
    return totalViews.filter(
      (tv) => !tv.roomFilter || tv.roomFilter.startsWith(roomFilter),
    );
  }, [totalViews, roomFilter, query, highlightedCap]);

  const activeTotalView =
    totalViews.find((tv) => tv.id === selectedId) ?? null;

  const selectedStation = useMemo(
    () =>
      HIDEOUT_STATIONS.find((s) => s.id === selectedId) ||
      filteredRooms[0]?.stations[0] ||
      HIDEOUT_STATIONS[0],
    [selectedId, filteredRooms],
  );

  // Totals computation when a Total view is active
  const computedTotals = useMemo(() => {
    if (!activeTotalView) return null;
    const targetStations = activeTotalView.roomFilter
      ? HIDEOUT_STATIONS.filter((s) => s.room === activeTotalView.roomFilter)
      : HIDEOUT_STATIONS;

    type UsageEntry = {
      stationId: string;
      stationName: string;
      roomName: string;
      level: number;
      needed: number;
      have: number;
      missing: number;
      isNext: boolean;
    };

    const itemMap = new Map<
      string,
      {
        item: string;
        enName?: string;
        totalQty: number;
        remainingQty: number;
        usages: UsageEntry[];
      }
    >();
    let totalDollars = 0;
    let remainingDollars = 0;
    const dollarUsages: UsageEntry[] = [];

    for (const st of targetStations) {
      const stProg = charHideout[st.id] ?? { level: 0, collected: {} };
      const shortStation = st.name.split(" (")[0];
      const shortRoom = st.room.split(" (")[0];
      for (const lvl of st.levels) {
        const isBuilt = lvl.level <= stProg.level;
        const isNext = lvl.level === stProg.level + 1;
        for (const req of lvl.requirements) {
          if (req.isDollars) {
            const amount = parseInt(req.item.replace(/\D/g, ""), 10) || 0;
            totalDollars += amount;
            if (!isBuilt) {
              const paid = isNext && (stProg.collected[req.item] || 0) >= 1;
              if (!paid) {
                remainingDollars += amount;
                dollarUsages.push({
                  stationId: st.id,
                  stationName: shortStation,
                  roomName: shortRoom,
                  level: lvl.level,
                  needed: amount,
                  have: 0,
                  missing: amount,
                  isNext,
                });
              }
            }
          } else {
            const existing = itemMap.get(req.item) ?? {
              item: req.item,
              enName: req.enName,
              totalQty: 0,
              remainingQty: 0,
              usages: [],
            };
            existing.totalQty += req.qty;
            if (!isBuilt) {
              const have = isNext
                ? Math.min(req.qty, Math.max(0, stProg.collected[req.item] || 0))
                : 0;
              const missing = Math.max(0, req.qty - have);
              existing.remainingQty += missing;
              if (missing > 0) {
                existing.usages.push({
                  stationId: st.id,
                  stationName: shortStation,
                  roomName: shortRoom,
                  level: lvl.level,
                  needed: req.qty,
                  have,
                  missing,
                  isNext,
                });
              }
            }
            itemMap.set(req.item, existing);
          }
        }
      }
    }

    const items = Array.from(itemMap.values()).sort((a, b) =>
      a.item.localeCompare(b.item, "fr", { sensitivity: "base" }),
    );
    return { items, totalDollars, remainingDollars, dollarUsages };
  }, [activeTotalView, charHideout]);

  const prog = charHideout[selectedStation.id] || { level: 0, collected: {} };
  const maxLvl = selectedStation.levels.length;
  const { percent, nextLevelDef } = getStationProgressPercent(selectedStation, prog);
  const capChecks = checkLevelCapabilities(nextLevelDef, caps);
  const missingCaps = capChecks.filter((c) => !c.met);
  const allMaterialsReady = Boolean(
    nextLevelDef &&
      nextLevelDef.requirements.every(
        (r) => (prog.collected[r.item] || 0) >= r.qty,
      ),
  );
  const canUpgradeNow = allMaterialsReady && missingCaps.length === 0;

  const commitStation = (
    nextProg: HideoutStationProgress,
    skipAuto = false,
  ) => {
    let finalProg = nextProg;
    let leveledUpTo: number | null = null;
    let blockedSummary = "";

    if (!skipAuto) {
      const checkNext = selectedStation.levels.find(
        (l) => l.level === finalProg.level + 1,
      );
      if (checkNext) {
        const matsOk = checkNext.requirements.every(
          (r) => (finalProg.collected[r.item] || 0) >= r.qty,
        );
        if (matsOk) {
          const { caps: nextCaps } = computeHideoutCapabilities({
            ...charHideout,
            [selectedStation.id]: finalProg,
          });
          const unmet = checkLevelCapabilities(checkNext, nextCaps).filter(
            (c) => !c.met,
          );
          if (unmet.length === 0) {
            leveledUpTo = checkNext.level;
            finalProg = { level: checkNext.level, collected: {} };
          } else {
            blockedSummary = unmet
              .map(
                (c) =>
                  `${c.shortLabel} ${c.current}/${c.required}${
                    c.unit ? " " + c.unit : ""
                  }`,
              )
              .join(" • ");
          }
        }
      }
    }

    onSaveHideout({
      ...hideoutState,
      [activeCharacter.id]: {
        ...charHideout,
        [selectedStation.id]: finalProg,
      },
    });

    if (leveledUpTo !== null) {
      onToast(
        `${selectedStation.name.split(" (")[0]} passe au niveau ${leveledUpTo} !`,
        "success",
      );
    } else if (blockedSummary) {
      onToast(
        `Matériaux à 100 %, mais capacité manquante : ${blockedSummary}`,
        "error",
      );
    }
  };

  const adjustReq = (req: HideoutRequirement, delta: number) => {
    const cur = prog.collected[req.item] || 0;
    const nextVal = req.isDollars
      ? cur >= 1
        ? 0
        : 1
      : Math.max(0, Math.min(req.qty, cur + delta));
    commitStation({
      ...prog,
      collected: { ...prog.collected, [req.item]: nextVal },
    });
  };

  const setReqMax = (req: HideoutRequirement) => {
    const cur = prog.collected[req.item] || 0;
    commitStation({
      ...prog,
      collected: {
        ...prog.collected,
        [req.item]: cur >= req.qty ? 0 : req.qty,
      },
    });
  };

  const adjustLevelManual = (delta: number) => {
    const nextLvl = Math.max(0, Math.min(maxLvl, prog.level + delta));
    if (nextLvl === prog.level) return;
    commitStation({ level: nextLvl, collected: {} }, true);
  };

  const sendStationsToTodo = (stations: HideoutStationDef[]) => {
    const payload = stations.map((st) => ({
      station: st,
      prog: charHideout[st.id] || { level: 0, collected: {} },
    }));
    const { updated, touchedCount } = buildMergedTodosFromStations(
      todos,
      payload,
      activeCharacter,
      wikiByName,
    );
    if (touchedCount === 0) {
      onToast("Aucun matériau manquant à ajouter à la To-Do");
      return;
    }
    onSaveTodos(updated);
    onToast(
      `${touchedCount} matériau${touchedCount > 1 ? "x" : ""} synchronisé${
        touchedCount > 1 ? "s" : ""
      } vers la To-Do`,
      "success",
    );
  };

  const pushTotalItemsToTodo = (
    label: string,
    items: { item: string; enName?: string; qty: number }[],
  ) => {
    if (items.length === 0) {
      onToast("Aucun matériau à envoyer");
      return;
    }
    onAddTodo(
      items.map((it) => {
        const wikiMatch =
          wikiByName.get(it.item.toLowerCase()) ??
          (it.enName ? wikiByName.get(it.enName.toLowerCase()) : undefined);
        return {
          title: it.item,
          qty: it.qty,
          sourceLabel: label,
          category: wikiMatch?.category || "Repère",
          relativeEntryPath: wikiMatch?.relativePath,
        };
      }),
    );
  };

  const powerPercent =
    powerProduced > 0
      ? Math.min(100, Math.round((powerUsed / powerProduced) * 100))
      : 0;

  return (
    <section className="workspace">
      <header className="workspace-header">
        <div className="workspace-title-group">
          <h1 className="workspace-title">Repère (Hideout)</h1>
          <span className="workspace-subtitle">
            {totalBuiltLevels} / {totalMaxLevels} niveaux ({overallPct}%) •{" "}
            {activeCharacter.name} ({activeCharacter.mode})
          </span>
        </div>
        <div className="workspace-actions">
          <button
            className="btn btn-primary btn-sm"
            onClick={() => sendStationsToTodo(HIDEOUT_STATIONS)}
          >
            <ListPlus size={14} />
            Tous les manquants → To-Do
          </button>
        </div>
      </header>

      {/* Top Telemetry Banner (Energy + Capabilities) + Room Filters & Search */}
      <div className="workspace-subbar">
        <div className="telemetry-strip" style={{ marginBottom: 0 }}>
          <div className="power-card">
            <div className="power-card-head">
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontWeight: 600,
                }}
              >
                <Zap size={14} style={{ color: "var(--accent)" }} />
                Énergie disponible
              </span>
              <span
                className={`power-val ${caps.available_power < 0 ? "low" : ""}`}
              >
                {caps.available_power} kW
              </span>
            </div>
            <div className="progress-track">
              <div
                className={`progress-fill ${
                  caps.available_power < 0 ? "crimson" : "cyan"
                }`}
                style={{ width: `${powerPercent}%` }}
              />
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 11,
                color: "var(--text-muted)",
              }}
              className="mono"
            >
              <span>Utilisée : {powerUsed} kW</span>
              <span>Produite : {powerProduced} kW</span>
            </div>
          </div>

          <div className="caps-matrix">
            {CAPABILITY_DISPLAY_ORDER.map((capKey) => {
              const meta = CAPABILITY_META[capKey];
              const val = caps[capKey] || 0;
              const isHighlighted = highlightedCap === capKey;
              return (
                <button
                  key={capKey}
                  className={`cap-pill ${val > 0 ? "has-val" : ""} ${
                    isHighlighted ? "highlighted" : ""
                  }`}
                  onClick={() => {
                    const next = isHighlighted ? null : capKey;
                    setHighlightedCap(next);
                    if (next && CAPABILITY_META[next].providerStationIds[0]) {
                      setRoomFilter("ALL");
                      setSelectedId(CAPABILITY_META[next].providerStationIds[0]);
                    }
                  }}
                  title={`${meta.label} — Cliquer pour filtrer les établis fournisseurs`}
                >
                  <span>{meta.shortLabel}</span>
                  <strong>{val}</strong>
                </button>
              );
            })}
            {highlightedCap && (
              <button
                className="btn btn-ghost btn-xs"
                onClick={() => setHighlightedCap(null)}
              >
                <X size={12} />
                Tout afficher
              </button>
            )}
          </div>
        </div>

        <div className="filter-toolbar" style={{ marginBottom: 0 }}>
          <div className="segmented">
            {ROOM_FILTERS.map((rf) => (
              <button
                key={rf.id}
                className={`segmented-btn ${roomFilter === rf.id ? "active" : ""}`}
                onClick={() => setRoomFilter(rf.id)}
              >
                {rf.label}
              </button>
            ))}
          </div>

          <div className="search-box" style={{ width: 280 }}>
            <Search size={14} className="search-box-icon" />
            <input
              type="text"
              className="field-input"
              placeholder="Filtrer un établi ou matériau..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                className="search-box-clear"
                onClick={() => setQuery("")}
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Classic Master-Detail Disposition */}
      <div className="master-detail-layout">
        {/* Left Sidebar: Material Totals + Rooms & Stations */}
        <aside className="md-sidebar">
          <div className="md-sidebar-scroll">
            {visibleTotalViews.length > 0 && (
              <>
                <div className="md-group-heading">Totaux des matériaux</div>
                {visibleTotalViews.map((tv) => (
                  <button
                    key={tv.id}
                    className={`md-list-row ${selectedId === tv.id ? "active" : ""}`}
                    onClick={() => setSelectedId(tv.id)}
                  >
                    <div className="md-list-row-top">
                      <span
                        className="md-list-row-title"
                        style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                      >
                        <Layers size={13} style={{ color: "var(--accent)", flexShrink: 0 }} />
                        {tv.label}
                      </span>
                    </div>
                    <div className="md-list-row-sub">
                      {tv.roomFilter ? "Cumul de la pièce" : "Tous les établis (0 → MAX)"}
                    </div>
                  </button>
                ))}
              </>
            )}

            {filteredRooms.length === 0 ? (
              <div className="empty-state" style={{ padding: "32px 12px" }}>
                <p>Aucun établi ne correspond à ce filtre.</p>
              </div>
            ) : (
              filteredRooms.map(({ room, stations }) => (
                <React.Fragment key={room}>
                  <div className="md-group-heading">{room.split(" (")[0]}</div>
                  {stations.map((st) => {
                    const stProg = charHideout[st.id] ?? { level: 0, collected: {} };
                    const stMax = st.levels.length;
                    const isMax = stProg.level >= stMax;
                    const { percent: stPct, nextLevelDef: stNext } =
                      getStationProgressPercent(st, stProg);
                    const stMissingCaps = checkLevelCapabilities(stNext, caps).filter(
                      (c) => !c.met,
                    );
                    const overallStPct = isMax
                      ? 100
                      : Math.round(
                          ((stProg.level + stPct / 100) / Math.max(1, stMax)) * 100,
                        );
                    const isSelected = !activeTotalView && st.id === selectedStation.id;

                    return (
                      <button
                        key={st.id}
                        className={`md-list-row ${isSelected ? "active" : ""}`}
                        onClick={() => setSelectedId(st.id)}
                      >
                        <div className="md-list-row-top">
                          <span className="md-list-row-title">
                            {st.name.split(" (")[0]}
                          </span>
                          <span
                            className={`tag mono ${
                              isMax
                                ? "tag-emerald"
                                : stMissingCaps.length > 0
                                  ? "tag-crimson"
                                  : stPct > 0
                                    ? "tag-accent"
                                    : ""
                            }`}
                            style={{ fontSize: 10.5 }}
                          >
                            {isMax ? "MAX" : `Niv. ${stProg.level}/${stMax} • ${stPct}%`}
                          </span>
                        </div>
                        <div className="md-list-row-sub">
                          {isMax
                            ? "Amélioré au maximum"
                            : stMissingCaps.length > 0
                              ? `Manque ${stMissingCaps[0].shortLabel} ${stMissingCaps[0].current}/${stMissingCaps[0].required}`
                              : st.name.match(/\(([^)]+)\)/)?.[1] ?? ""}
                        </div>
                        <div className="progress-track" style={{ height: 3, marginTop: 2 }}>
                          <div
                            className={`progress-fill ${
                              isMax
                                ? "emerald"
                                : stMissingCaps.length > 0
                                  ? "crimson"
                                  : ""
                            }`}
                            style={{ width: `${overallStPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </React.Fragment>
              ))
            )}
          </div>
        </aside>

        {/* Right Detail Pane */}
        <div className="md-detail-pane">
          {activeTotalView && computedTotals ? (
            <div key={activeTotalView.id} className="md-detail-inner">
              <div className="md-detail-header">
                <div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: "0.08em",
                      color: "var(--accent)",
                      textTransform: "uppercase",
                    }}
                  >
                    Récapitulatif — {activeCharacter.name} ({activeCharacter.mode})
                  </div>
                  <h2 className="md-detail-title">{activeTotalView.label}</h2>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <span className="tag tag-accent mono">
                      {computedTotals.items.length} matériaux différents
                    </span>
                    <span
                      className={`tag mono ${
                        computedTotals.remainingDollars > 0
                          ? "tag-accent"
                          : "tag-emerald"
                      }`}
                    >
                      Dollars US :{" "}
                      {totalFilter === "REMAINING"
                        ? `${computedTotals.remainingDollars.toLocaleString("fr-FR")} $ restants`
                        : `${computedTotals.totalDollars.toLocaleString("fr-FR")} $ au total`}
                    </span>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <div className="segmented">
                    <button
                      className={`segmented-btn ${totalFilter === "REMAINING" ? "active" : ""}`}
                      onClick={() => setTotalFilter("REMAINING")}
                    >
                      Restant à trouver
                    </button>
                    <button
                      className={`segmented-btn ${totalFilter === "ALL" ? "active" : ""}`}
                      onClick={() => setTotalFilter("ALL")}
                    >
                      Total (0 → MAX)
                    </button>
                  </div>
                  <button
                    className="btn btn-emerald btn-sm"
                    onClick={() => {
                      const list = computedTotals.items
                        .map((it) => ({
                          item: it.item,
                          enName: it.enName,
                          qty:
                            totalFilter === "REMAINING"
                              ? it.remainingQty
                              : it.totalQty,
                        }))
                        .filter((it) => it.qty > 0);
                      pushTotalItemsToTodo(activeTotalView.label, list);
                    }}
                  >
                    <ListPlus size={13} />
                    Ajouter à la To-Do
                  </button>
                </div>
              </div>

              <div className="search-box" style={{ maxWidth: 360 }}>
                <Search size={14} className="search-box-icon" />
                <input
                  type="text"
                  className="field-input"
                  placeholder="Filtrer un matériau dans le total..."
                  value={totalSearch}
                  onChange={(e) => setTotalSearch(e.target.value)}
                />
                {totalSearch && (
                  <button
                    className="search-box-clear"
                    onClick={() => setTotalSearch("")}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="detail-card">
                {computedTotals.items
                  .filter((it) => {
                    if (totalFilter === "REMAINING" && it.remainingQty <= 0) return false;
                    const q = normalizeSearch(totalSearch.trim());
                    if (!q) return true;
                    return normalizeSearch(`${it.item} ${it.enName || ""}`).includes(q);
                  })
                  .map((it) => {
                    const done = it.remainingQty <= 0;
                    const isExpanded = Boolean(expandedTotals[it.item]);
                    const hasUsages = it.usages.length > 0;
                    const hasWiki =
                      wikiByName.has(it.item.toLowerCase()) ||
                      (it.enName ? wikiByName.has(it.enName.toLowerCase()) : false);
                    const qtyToPush =
                      totalFilter === "REMAINING" ? it.remainingQty : it.totalQty;

                    return (
                      <div key={it.item}>
                        <div className={`detail-item-row ${done ? "ok" : ""}`}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                            <button
                              className="btn btn-ghost btn-icon btn-xs"
                              disabled={!hasUsages}
                              onClick={() =>
                                hasUsages &&
                                setExpandedTotals((p) => ({
                                  ...p,
                                  [it.item]: !p[it.item],
                                }))
                              }
                            >
                              {isExpanded ? (
                                <ChevronDown size={14} />
                              ) : (
                                <ChevronRight size={14} />
                              )}
                            </button>
                            <div
                              style={{ cursor: hasUsages ? "pointer" : "default", minWidth: 0 }}
                              onClick={() =>
                                hasUsages &&
                                setExpandedTotals((p) => ({
                                  ...p,
                                  [it.item]: !p[it.item],
                                }))
                              }
                            >
                              <div style={{ fontWeight: 600, fontSize: 13 }}>
                                {it.item}
                                {it.enName && (
                                  <span style={{ color: "var(--text-muted)", fontWeight: 400, marginLeft: 6, fontSize: 12 }}>
                                    ({it.enName})
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                                Total 0 → MAX : {it.totalQty}
                                {hasUsages &&
                                  ` • ${it.usages.length} établi${it.usages.length > 1 ? "s" : ""} non complété${it.usages.length > 1 ? "s" : ""}`}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                            {hasWiki && (
                              <button
                                className="btn btn-ghost btn-icon btn-xs"
                                onClick={() => onOpenWiki(it.enName || it.item)}
                                title="Voir dans le Wiki"
                              >
                                <BookOpen size={13} />
                              </button>
                            )}
                            <span className={`tag mono ${done ? "tag-emerald" : "tag-accent"}`}>
                              {totalFilter === "REMAINING"
                                ? `Manque ${it.remainingQty} / ${it.totalQty}`
                                : `Total ${it.totalQty}${!done ? ` (reste ${it.remainingQty})` : " ✓"}`}
                            </span>
                            {qtyToPush > 0 && (
                              <button
                                className="btn btn-xs"
                                onClick={() =>
                                  pushTotalItemsToTodo(activeTotalView.label, [
                                    { item: it.item, enName: it.enName, qty: qtyToPush },
                                  ])
                                }
                              >
                                <Plus size={12} /> To-Do
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpanded && hasUsages && (
                          <div className="total-usage-panel">
                            {it.usages.map((u) => (
                              <button
                                key={`${u.stationId}-lvl-${u.level}`}
                                className="total-usage-btn"
                                onClick={() => setSelectedId(u.stationId)}
                              >
                                <span>
                                  <strong>{u.stationName}</strong>{" "}
                                  <span className="tag tag-cyan" style={{ marginLeft: 5, fontSize: 10 }}>
                                    Niv. {u.level}
                                  </span>
                                  {!activeTotalView.roomFilter && (
                                    <span style={{ color: "var(--text-muted)", marginLeft: 8, fontSize: 11 }}>
                                      {u.roomName}
                                    </span>
                                  )}
                                </span>
                                <span className="tag tag-accent mono">
                                  {u.isNext && u.have > 0
                                    ? `Manque ${u.missing} (${u.have}/${u.needed})`
                                    : `Manque ${u.missing}`}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                {computedTotals.totalDollars > 0 && (() => {
                  const dollarKey = "__dollars_us__";
                  const dollarExpanded = Boolean(expandedTotals[dollarKey]);
                  const hasUsages = computedTotals.dollarUsages.length > 0;
                  return (
                    <div>
                      <div
                        className={`detail-item-row ${
                          computedTotals.remainingDollars <= 0 ? "ok" : ""
                        }`}
                        style={{ borderColor: "var(--accent-border)" }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <button
                            className="btn btn-ghost btn-icon btn-xs"
                            disabled={!hasUsages}
                            onClick={() =>
                              hasUsages &&
                              setExpandedTotals((p) => ({
                                ...p,
                                [dollarKey]: !p[dollarKey],
                              }))
                            }
                          >
                            {dollarExpanded ? (
                              <ChevronDown size={14} />
                            ) : (
                              <ChevronRight size={14} />
                            )}
                          </button>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                              Dollars US
                            </div>
                            <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                              Total 0 → MAX :{" "}
                              {computedTotals.totalDollars.toLocaleString("fr-FR")} $
                            </div>
                          </div>
                        </div>
                        <span
                          className={`tag mono ${
                            computedTotals.remainingDollars <= 0
                              ? "tag-emerald"
                              : "tag-accent"
                          }`}
                        >
                          {computedTotals.remainingDollars <= 0
                            ? "Complet ✓"
                            : `Reste ${computedTotals.remainingDollars.toLocaleString("fr-FR")} $`}
                        </span>
                      </div>

                      {dollarExpanded && hasUsages && (
                        <div className="total-usage-panel">
                          {computedTotals.dollarUsages.map((u) => (
                            <button
                              key={`usd-${u.stationId}-${u.level}`}
                              className="total-usage-btn"
                              onClick={() => setSelectedId(u.stationId)}
                            >
                              <span>
                                <strong>{u.stationName}</strong>{" "}
                                <span className="tag tag-cyan" style={{ marginLeft: 5, fontSize: 10 }}>
                                  Niv. {u.level}
                                </span>
                              </span>
                              <span className="tag tag-accent mono">
                                {u.missing.toLocaleString("fr-FR")} $
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
            <div key={selectedStation.id} className="md-detail-inner">
              <div className="md-detail-header">
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                    {selectedStation.room}
                  </div>
                  <h2 className="md-detail-title">{selectedStation.name}</h2>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <span className="tag tag-accent mono">
                      Niveau actuel : {prog.level} / {maxLvl}
                    </span>
                    {nextLevelDef && formatProvidesSummary(nextLevelDef.provides) && (
                      <span className="tag tag-emerald">
                        Niv. {nextLevelDef.level} confère :{" "}
                        {formatProvidesSummary(nextLevelDef.provides)}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <div className="level-stepper">
                    <button
                      className="level-stepper-btn"
                      disabled={prog.level <= 0}
                      onClick={() => adjustLevelManual(-1)}
                      title="Diminuer le niveau manuellement"
                    >
                      <Minus size={13} />
                    </button>
                    <span className="level-stepper-val">
                      Niv. {prog.level}/{maxLvl}
                    </span>
                    <button
                      className="level-stepper-btn"
                      disabled={prog.level >= maxLvl}
                      onClick={() => adjustLevelManual(1)}
                      title="Augmenter le niveau manuellement"
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  {nextLevelDef && (
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => sendStationsToTodo([selectedStation])}
                    >
                      <ListPlus size={13} />
                      Manquants → To-Do
                    </button>
                  )}
                </div>
              </div>

              {!nextLevelDef ? (
                <div className="detail-card emerald">
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <CheckCircle2 size={24} style={{ color: "var(--emerald)" }} />
                    <div>
                      <strong style={{ fontSize: 14 }}>
                        Niveau maximum atteint ({maxLvl}/{maxLvl})
                      </strong>
                      <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
                        Cet établi est entièrement amélioré pour {activeCharacter.name} (
                        {activeCharacter.mode}).
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {canUpgradeNow && (
                    <div
                      className="detail-card emerald"
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                      }}
                    >
                      <div>
                        <strong style={{ color: "var(--emerald)", fontSize: 14 }}>
                          Prêt pour l'amélioration au niveau {nextLevelDef.level} !
                        </strong>
                        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                          Tous les matériaux et capacités requises sont réunis.
                        </div>
                      </div>
                      <button
                        className="btn btn-emerald"
                        onClick={() => commitStation({ ...prog })}
                      >
                        <Sparkles size={14} />
                        Passer au niveau {nextLevelDef.level}
                      </button>
                    </div>
                  )}

                  {capChecks.length > 0 && (
                    <div className="detail-card">
                      <div className="detail-card-head">
                        <span className="detail-card-title">
                          Capacités requises (Niveau {nextLevelDef.level})
                        </span>
                        {missingCaps.length > 0 ? (
                          <span className="tag tag-crimson">
                            {missingCaps.length} manquante(s) — bloque le passage auto
                          </span>
                        ) : (
                          <span className="tag tag-emerald">Toutes satisfaites</span>
                        )}
                      </div>

                      {capChecks.map((chk) => {
                        const unit = chk.unit ? ` ${chk.unit}` : "";
                        const providers = chk.providerStationIds
                          .map((id) => HIDEOUT_STATIONS.find((s) => s.id === id))
                          .filter((s): s is HideoutStationDef => Boolean(s));

                        return (
                          <div
                            key={chk.key}
                            className={`detail-item-row ${chk.met ? "ok" : "blocked"}`}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              {chk.met ? (
                                <CheckCircle2 size={17} style={{ color: "var(--emerald)" }} />
                              ) : (
                                <AlertTriangle size={17} style={{ color: "var(--crimson)" }} />
                              )}
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 13 }}>{chk.label}</div>
                                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                                  Fourni par :{" "}
                                  {providers.map((p) => p.name.split(" (")[0]).join(" / ")}
                                </div>
                              </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <span
                                className={`tag mono ${
                                  chk.met ? "tag-emerald" : "tag-crimson"
                                }`}
                              >
                                {chk.current} / {chk.required}
                                {unit}
                              </span>
                              {!chk.met &&
                                providers.map((prov) => (
                                  <button
                                    key={prov.id}
                                    className="btn btn-xs"
                                    onClick={() => {
                                      setRoomFilter("ALL");
                                      setHighlightedCap(null);
                                      setQuery("");
                                      setSelectedId(prov.id);
                                    }}
                                  >
                                    Ouvrir {prov.name.split(" (")[0]}
                                    <ArrowRight size={11} />
                                  </button>
                                ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="detail-card">
                    <div className="detail-card-head">
                      <span className="detail-card-title mono">
                        Matériaux requis — Niveau {nextLevelDef.level} ({percent}%)
                      </span>
                      <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        Passage automatique au niveau {nextLevelDef.level} à 100 %
                      </span>
                    </div>

                    <div className="progress-track">
                      <div
                        className={`progress-fill ${percent >= 100 ? "emerald" : ""}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>

                    {nextLevelDef.requirements.map((req) => {
                      const have = Math.min(
                        req.qty,
                        Math.max(0, prog.collected[req.item] || 0),
                      );
                      const done = have >= req.qty;
                      const missing = Math.max(0, req.qty - have);
                      const hasWiki =
                        !req.isDollars &&
                        (wikiByName.has(req.item.toLowerCase()) ||
                          (req.enName
                            ? wikiByName.has(req.enName.toLowerCase())
                            : false));

                      return (
                        <div
                          key={req.item}
                          className={`detail-item-row ${done ? "ok" : ""}`}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>
                              {req.item}
                              {req.enName && !req.isDollars && (
                                <span
                                  style={{
                                    color: "var(--text-muted)",
                                    fontWeight: 400,
                                    marginLeft: 6,
                                    fontSize: 12,
                                  }}
                                >
                                  ({req.enName})
                                </span>
                              )}
                            </div>
                            <div
                              className="mono"
                              style={{
                                fontSize: 11.5,
                                color: done ? "var(--emerald)" : "var(--text-muted)",
                              }}
                            >
                              {req.isDollars
                                ? done
                                  ? "Argent prêt"
                                  : "À préparer"
                                : done
                                  ? `Complet (${have} / ${req.qty})`
                                  : `${have} / ${req.qty} • Manque ${missing}`}
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                            {hasWiki && (
                              <button
                                className="btn btn-ghost btn-icon btn-xs"
                                onClick={() => onOpenWiki(req.enName || req.item)}
                                title="Ouvrir la fiche Wiki"
                              >
                                <BookOpen size={13} />
                              </button>
                            )}

                            {req.isDollars ? (
                              <button
                                className={`btn btn-sm ${
                                  done ? "btn-emerald" : "btn-primary"
                                }`}
                                onClick={() => adjustReq(req, 1)}
                              >
                                {done ? (
                                  <>
                                    <Check size={13} /> Argent prêt
                                  </>
                                ) : (
                                  "Cocher « Argent prêt »"
                                )}
                              </button>
                            ) : (
                              <>
                                <button
                                  className="btn btn-sm btn-icon"
                                  disabled={have <= 0}
                                  onClick={() => adjustReq(req, -1)}
                                  title="Retirer 1"
                                >
                                  <Minus size={12} />
                                </button>
                                <button
                                  className="btn btn-sm btn-primary"
                                  disabled={have >= req.qty}
                                  onClick={() => adjustReq(req, 1)}
                                >
                                  <Plus size={12} /> 1
                                </button>
                                <button
                                  className={`btn btn-sm ${done ? "" : "btn-emerald"}`}
                                  onClick={() => setReqMax(req)}
                                >
                                  {done ? "0" : "Max"}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
