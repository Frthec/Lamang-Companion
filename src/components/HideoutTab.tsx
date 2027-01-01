import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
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
  type HideoutState,
  type HideoutStationDef,
} from "../data/hideoutData";
import { normalizeSearch } from "../utils/search";

interface HideoutTabProps {
  activeCharacter: CharacterProfile;
  hideoutState: HideoutState;
  onSaveHideout: (next: HideoutState) => void;
  todos: TodoItem[];
  onSaveTodos: (items: TodoItem[]) => void;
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
  wikiByName,
  onOpenWiki,
  focusStationId,
  onClearFocus,
  onToast,
}: HideoutTabProps) {
  const [roomFilter, setRoomFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [highlightedCap, setHighlightedCap] = useState<HideoutCapabilityKey | null>(null);
  const [flashStation, setFlashStation] = useState<string | null>(null);
  const stationRefs = useRef<Record<string, HTMLDivElement | null>>({});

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
      HIDEOUT_STATIONS.reduce((sum, st) => sum + (charHideout[st.id]?.level || 0), 0),
    [charHideout],
  );
  const totalMaxLevels = useMemo(
    () => HIDEOUT_STATIONS.reduce((sum, st) => sum + st.levels.length, 0),
    [],
  );

  // Jump to station when focused from Spotlight or prerequisite click
  const jumpToStation = (stationId: string) => {
    setRoomFilter("ALL");
    setQuery("");
    setFlashStation(stationId);
    window.setTimeout(() => {
      stationRefs.current[stationId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 60);
    window.setTimeout(() => setFlashStation(null), 1800);
  };

  useEffect(() => {
    if (!focusStationId) return;
    jumpToStation(focusStationId);
    onClearFocus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusStationId]);

  const updateStation = (
    stationId: string,
    updater: (prev: { level: number; collected: Record<string, number> }) => {
      level: number;
      collected: Record<string, number>;
    },
  ) => {
    const prevProg = charHideout[stationId] || { level: 0, collected: {} };
    const nextProg = updater(prevProg);
    const nextState: HideoutState = {
      ...hideoutState,
      [activeCharacter.id]: {
        ...charHideout,
        [stationId]: nextProg,
      },
    };
    onSaveHideout(nextState);
  };

  const handleSetLevel = (station: HideoutStationDef, targetLevel: number) => {
    const clamped = Math.max(0, Math.min(station.levels.length, targetLevel));
    const currentLvl = charHideout[station.id]?.level || 0;
    if (clamped === currentLvl) return;

    // When increasing level, enforce capability prerequisites for next level
    if (clamped > currentLvl) {
      const nextLvlDef = station.levels.find((l) => l.level === currentLvl + 1);
      const capChecks = checkLevelCapabilities(nextLvlDef, caps);
      const missingCaps = capChecks.filter((c) => !c.met);
      if (missingCaps.length > 0) {
        onToast(
          `Capacité requise manquante : ${missingCaps
            .map((c) => `${c.shortLabel} (${c.current}/${c.required}${c.unit ? " " + c.unit : ""})`)
            .join(", ")}`,
          "error",
        );
        return;
      }
    }

    updateStation(station.id, () => ({
      level: clamped,
      collected: {},
    }));
    if (clamped > currentLvl) {
      onToast(
        `${station.name.split(" (")[0]} amélioré au Niveau ${clamped}`,
        "success",
      );
    }
  };

  const handleAdjustItem = (
    station: HideoutStationDef,
    itemName: string,
    nextQty: number,
    maxQty: number,
  ) => {
    const safe = Math.max(0, Math.min(maxQty, nextQty));
    updateStation(station.id, (prev) => ({
      ...prev,
      collected: {
        ...prev.collected,
        [itemName]: safe,
      },
    }));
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
      `${touchedCount} matériau${touchedCount > 1 ? "x" : ""} synchronisé${touchedCount > 1 ? "s" : ""} vers la To-Do`,
      "success",
    );
  };

  const filteredStations = useMemo(() => {
    const q = normalizeSearch(query.trim());
    return HIDEOUT_STATIONS.filter((st) => {
      if (roomFilter !== "ALL" && !st.room.startsWith(roomFilter)) return false;
      if (highlightedCap) {
        const providers = CAPABILITY_META[highlightedCap].providerStationIds;
        if (!providers.includes(st.id)) return false;
      }
      if (!q) return true;
      const hay = normalizeSearch(
        `${st.name} ${st.room} ${st.levels
          .flatMap((l) => l.requirements.map((r) => `${r.item} ${r.enName || ""}`))
          .join(" ")}`,
      );
      return hay.includes(q);
    });
  }, [roomFilter, query, highlightedCap]);

  const powerPercent =
    powerProduced > 0 ? Math.min(100, Math.round((powerUsed / powerProduced) * 100)) : 0;

  return (
    <section className="workspace">
      <header className="workspace-header">
        <div className="workspace-title-group">
          <h1 className="workspace-title">Repère (Hideout)</h1>
          <span className="workspace-subtitle">
            {totalBuiltLevels} / {totalMaxLevels} niveaux construits •{" "}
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

      <div className="scroll-body">
        {/* Live Capabilities Telemetry Strip */}
        <div className="telemetry-strip">
          <div className="power-card">
            <div className="power-card-head">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                <Zap size={14} style={{ color: "var(--accent)" }} />
                Énergie disponible
              </span>
              <span className={`power-val ${caps.available_power < 0 ? "low" : ""}`}>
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
                  onClick={() =>
                    setHighlightedCap((cur) => (cur === capKey ? null : capKey))
                  }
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

        {/* Filter Toolbar */}
        <div className="filter-toolbar">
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

        {/* Stations Grid */}
        <div className="station-grid">
          {filteredStations.map((station) => {
            const prog = charHideout[station.id] || { level: 0, collected: {} };
            const maxLevel = station.levels.length;
            const isMaxed = prog.level >= maxLevel;
            const { percent, nextLevelDef, missingList } = getStationProgressPercent(
              station,
              prog,
            );
            const capChecks = checkLevelCapabilities(nextLevelDef, caps);
            const allCapsMet = capChecks.every((c) => c.met);
            const allMaterialsReady = missingList.length === 0;
            const frName = station.name.split(" (")[0];
            const enMatch = station.name.match(/\(([^)]+)\)$/);
            const roomShort = station.room.split(" (")[0];

            return (
              <div
                key={station.id}
                ref={(el) => {
                  stationRefs.current[station.id] = el;
                }}
                className={`station-card ${isMaxed ? "maxed" : ""} ${
                  flashStation === station.id ? "flash-focus" : ""
                }`}
              >
                <div className="station-head">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <span className="tag" style={{ fontSize: 10 }}>
                        {roomShort}
                      </span>
                      {nextLevelDef?.provides && (
                        <span className="tag tag-accent" style={{ fontSize: 10 }}>
                          {formatProvidesSummary(nextLevelDef.provides)}
                        </span>
                      )}
                    </div>
                    <h2 className="station-title">{frName}</h2>
                    {enMatch && <div className="station-sub">{enMatch[1]}</div>}
                  </div>

                  <div className="level-stepper" title="Ajuster le niveau de l'établi">
                    <button
                      className="level-stepper-btn"
                      disabled={prog.level <= 0}
                      onClick={() => handleSetLevel(station, prog.level - 1)}
                      aria-label="Diminuer le niveau"
                    >
                      <Minus size={13} />
                    </button>
                    <span className="level-stepper-val">
                      Niv. {prog.level}/{maxLevel}
                    </span>
                    <button
                      className="level-stepper-btn"
                      disabled={prog.level >= maxLevel}
                      onClick={() => handleSetLevel(station, prog.level + 1)}
                      aria-label="Augmenter le niveau"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>

                {isMaxed ? (
                  <div className="station-body" style={{ justifyContent: "center", padding: "22px 15px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        color: "var(--emerald)",
                        fontWeight: 600,
                      }}
                    >
                      <CheckCircle2 size={17} />
                      <span>Établi au niveau maximal ({maxLevel}/{maxLevel})</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="station-body">
                      {/* Prerequisite Capabilities */}
                      {capChecks.length > 0 && (
                        <div className="station-prereq-row">
                          {capChecks.map((chk) => (
                            <button
                              key={chk.key}
                              type="button"
                              className={`prereq-chip ${chk.met ? "met" : "unmet"}`}
                              onClick={() => {
                                if (!chk.met && chk.providerStationIds[0]) {
                                  jumpToStation(chk.providerStationIds[0]);
                                }
                              }}
                              title={
                                chk.met
                                  ? `${chk.label} satisfaite`
                                  : `Manquant — Cliquer pour voir l'établi fournisseur`
                              }
                            >
                              {chk.met ? (
                                <Check size={12} />
                              ) : (
                                <AlertTriangle size={12} />
                              )}
                              <span>
                                {chk.shortLabel} {chk.current}/{chk.required}
                                {chk.unit ? ` ${chk.unit}` : ""}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Required Materials for Next Level */}
                      <div className="req-list">
                        {nextLevelDef?.requirements.map((req) => {
                          const have = Math.min(
                            req.qty,
                            Math.max(0, prog.collected[req.item] || 0),
                          );
                          const isDone = have >= req.qty;
                          const hasWiki =
                            !req.isDollars &&
                            (wikiByName.has(req.item.toLowerCase()) ||
                              (req.enName && wikiByName.has(req.enName.toLowerCase())));

                          return (
                            <div
                              key={req.item}
                              className={`req-row ${isDone ? "done" : ""}`}
                            >
                              <div className="req-left">
                                <button
                                  type="button"
                                  className={`check-box ${isDone ? "checked" : ""}`}
                                  onClick={() =>
                                    handleAdjustItem(
                                      station,
                                      req.item,
                                      isDone ? 0 : req.qty,
                                      req.qty,
                                    )
                                  }
                                  aria-label={`Basculer ${req.item}`}
                                >
                                  {isDone && <Check size={12} strokeWidth={3} />}
                                </button>
                                <span className="req-name" title={req.enName || req.item}>
                                  {req.item}
                                </span>
                                {hasWiki && (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-icon btn-xs"
                                    onClick={() =>
                                      onOpenWiki(req.enName || req.item)
                                    }
                                    title="Voir dans le Wiki"
                                  >
                                    <BookOpen size={12} />
                                  </button>
                                )}
                              </div>

                              {!req.isDollars && (
                                <div className="req-controls">
                                  <button
                                    type="button"
                                    className="qty-btn"
                                    disabled={have <= 0}
                                    onClick={() =>
                                      handleAdjustItem(
                                        station,
                                        req.item,
                                        have - 1,
                                        req.qty,
                                      )
                                    }
                                  >
                                    <Minus size={11} />
                                  </button>
                                  <span className="qty-readout">
                                    {have}/{req.qty}
                                  </span>
                                  <button
                                    type="button"
                                    className="qty-btn"
                                    disabled={have >= req.qty}
                                    onClick={() =>
                                      handleAdjustItem(
                                        station,
                                        req.item,
                                        have + 1,
                                        req.qty,
                                      )
                                    }
                                  >
                                    <Plus size={11} />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="station-foot">
                      <div className="progress-track">
                        <div
                          className={`progress-fill ${
                            allMaterialsReady && allCapsMet ? "emerald" : ""
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <div className="station-foot-actions">
                        <button
                          className="btn btn-sm"
                          disabled={missingList.length === 0}
                          onClick={() => sendStationsToTodo([station])}
                        >
                          <ListPlus size={13} />
                          Manquants → To-Do
                        </button>
                        <button
                          className={`btn btn-sm ${
                            allMaterialsReady && allCapsMet ? "btn-emerald" : ""
                          }`}
                          disabled={!allCapsMet}
                          onClick={() => handleSetLevel(station, prog.level + 1)}
                          title={
                            !allCapsMet
                              ? "Capacités requises insuffisantes"
                              : `Passer au niveau ${prog.level + 1}`
                          }
                        >
                          <Sparkles size={13} />
                          Passer Niv. {prog.level + 1}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
