import { useMemo, useState } from "react";
import {
  Zap,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Minus,
  Layers,
  PlusCircle,
  ArrowUpCircle,
  BookOpen,
  BarChart3,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import type { CharacterProfile, WikiEntryMeta } from "../types";
import {
  HIDEOUT_STATIONS,
  computeHideoutCapabilities,
  checkLevelCapabilities,
  getStationProgressPercent,
  formatProvidesSummary,
  createEmptyCharacterHideout,
  type HideoutState,
  type HideoutStationDef,
  type HideoutRequirement,
  type HideoutStationProgress,
} from "../data/hideoutData";

interface HideoutTabProps {
  hideout: HideoutState;
  activeChar: CharacterProfile;
  selectedStationId: string;
  onSelectStation: (id: string) => void;
  onSaveHideout: (next: HideoutState) => void;
  onPushStationToTodo: (station: HideoutStationDef) => void;
  onPushAllToTodo: () => void;
  onPushTotalsToTodo: (label: string, items: { item: string; enName?: string; qty: number }[]) => void;
  wikiByName: Map<string, WikiEntryMeta>;
  onOpenWikiEntry: (entry: WikiEntryMeta) => void;
  notify: (msg: string) => void;
}

export function HideoutTab({
  hideout,
  activeChar,
  selectedStationId,
  onSelectStation,
  onSaveHideout,
  onPushStationToTodo,
  onPushAllToTodo,
  onPushTotalsToTodo,
  wikiByName,
  onOpenWikiEntry,
  notify,
}: HideoutTabProps) {
  const modeState = hideout[activeChar.id] ?? createEmptyCharacterHideout();
  const { caps, powerProduced, powerUsed } = useMemo(
    () => computeHideoutCapabilities(modeState),
    [modeState],
  );

  const [totalFilter, setTotalFilter] = useState<"REMAINING" | "ALL">("REMAINING");
  const [totalSearch, setTotalSearch] = useState("");
  const [expandedTotals, setExpandedTotals] = useState<Record<string, boolean>>({});

  const toggleExpandTotal = (key: string) => {
    setExpandedTotals((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const rooms = useMemo(() => {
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
      ...rooms.map((r) => ({
        id: `__total_${r.room}`,
        label: `Total — ${r.room.split(" (")[0]}`,
        roomFilter: r.room,
      })),
    ],
    [rooms],
  );

  const activeTotalView = totalViews.find((v) => v.id === selectedStationId) ?? null;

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
      const stProg = modeState[st.id] ?? { level: 0, collected: {} };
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
  }, [activeTotalView, modeState]);

  const station =
    HIDEOUT_STATIONS.find((s) => s.id === selectedStationId) ??
    HIDEOUT_STATIONS[0];
  const prog = modeState[station.id] ?? { level: 0, collected: {} };
  const maxLvl = station.levels.length;
  const { percent, nextLevelDef } = getStationProgressPercent(station, prog);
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
      const checkNext = station.levels.find(
        (l) => l.level === finalProg.level + 1,
      );
      if (checkNext) {
        const matsOk = checkNext.requirements.every(
          (r) => (finalProg.collected[r.item] || 0) >= r.qty,
        );
        if (matsOk) {
          const { caps: nextCaps } = computeHideoutCapabilities({
            ...modeState,
            [station.id]: finalProg,
          });
          const unmet = checkLevelCapabilities(checkNext, nextCaps).filter(
            (c) => !c.met,
          );
          if (unmet.length === 0) {
            leveledUpTo = checkNext.level;
            finalProg = { level: checkNext.level, collected: {} };
          } else {
            blockedSummary = unmet
              .map((c) => `${c.shortLabel} ${c.current}/${c.required}${c.unit ? " " + c.unit : ""}`)
              .join(" • ");
          }
        }
      }
    }

    const nextState: HideoutState = {
      ...hideout,
      [activeChar.id]: {
        ...modeState,
        [station.id]: finalProg,
      },
    };
    onSaveHideout(nextState);

    if (leveledUpTo !== null) {
      notify(`${station.name.split(" (")[0]} passe au niveau ${leveledUpTo} (${activeChar.name} • ${activeChar.mode}) !`);
    } else if (blockedSummary) {
      notify(`Matériaux à 100 %, mais capacité manquante : ${blockedSummary}`);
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
      collected: { ...prog.collected, [req.item]: cur >= req.qty ? 0 : req.qty },
    });
  };

  const adjustLevelManual = (delta: number) => {
    const nextLvl = Math.max(0, Math.min(maxLvl, prog.level + delta));
    if (nextLvl === prog.level) return;
    commitStation({ level: nextLvl, collected: {} }, true);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Live Capabilities HUD */}
      <div className="caps-hud">
        <span className="cap-pill" style={{ borderColor: caps.available_power > 0 ? "rgba(245,158,11,0.45)" : "rgba(239,68,68,0.5)" }}>
          <Zap size={14} color="#f59e0b" />
          Énergie : <strong>{caps.available_power} kW</strong>
          <span style={{ color: "var(--muted)" }}>({powerUsed}/{powerProduced} kW)</span>
        </span>
        <span className="cap-pill">Chaleur <strong>{caps.heat_control}</strong></span>
        <span className="cap-pill">Extr./Réac. <strong>{caps.extraction_reaction}</strong></span>
        <span className="cap-pill">Filtration <strong>{caps.filtration_processing}</strong></span>
        <span className="cap-pill">Analyse <strong>{caps.analysis_precision}</strong></span>
        <span className="cap-pill">Sécurité <strong>{caps.safety}</strong></span>
        <span className="cap-pill">Calcul <strong>{caps.compute_capacity}</strong></span>
        <span className="cap-pill">Électr. <strong>{caps.electronics_capability}</strong></span>
        <span className="cap-pill">Méca. <strong>{caps.mechanical_engineering}</strong></span>
        <span className="cap-pill">RF <strong>{caps.sensor_rf}</strong></span>
        <div style={{ marginLeft: "auto" }}>
          <button className="btn btn-accent btn-sm" onClick={onPushAllToTodo}>
            <Layers size={13} /> Tout regrouper dans la To-Do ({activeChar.name})
          </button>
        </div>
      </div>

      <div className="split-layout" style={{ flex: 1 }}>
        <aside className="sidebar">
          <div className="list-scroll">
            <div>
              <div className="room-heading">Totaux des matériaux</div>
              {totalViews.map((tv) => (
                <button
                  key={tv.id}
                  className={`list-item ${selectedStationId === tv.id ? "selected" : ""}`}
                  onClick={() => onSelectStation(tv.id)}
                >
                  <div className="list-item-title">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <BarChart3 size={13} color="#f59e0b" />
                      {tv.label}
                    </span>
                  </div>
                  <div className="list-item-sub">
                    {tv.roomFilter ? "Cumul de la pièce" : "Tous les établis (0 → MAX)"}
                  </div>
                </button>
              ))}
            </div>
            {rooms.map(({ room, stations }) => (
              <div key={room}>
                <div className="room-heading">{room}</div>
                {stations.map((st) => {
                  const stProg = modeState[st.id] ?? { level: 0, collected: {} };
                  const stMax = st.levels.length;
                  const isMax = stProg.level >= stMax;
                  const { percent: stPct, nextLevelDef: stNext } =
                    getStationProgressPercent(st, stProg);
                  const stMissingCaps = checkLevelCapabilities(stNext, caps).filter(
                    (c) => !c.met,
                  );

                  return (
                    <button
                      key={st.id}
                      className={`list-item ${!activeTotalView && st.id === station.id ? "selected" : ""}`}
                      onClick={() => onSelectStation(st.id)}
                    >
                      <div className="list-item-title">
                        <span>{st.name.split(" (")[0]}</span>
                        <span
                          className={`tag ${
                            isMax
                              ? "tag-green"
                              : stMissingCaps.length > 0
                                ? "tag-red"
                                : stPct > 0
                                  ? "tag-amber"
                                  : "tag-blue"
                          }`}
                        >
                          {isMax ? `MAX` : `Niv. ${stProg.level}/${stMax} • ${stPct}%`}
                        </span>
                      </div>
                      <div className="list-item-sub">
                        {isMax
                          ? "Amélioré au maximum"
                          : stMissingCaps.length > 0
                            ? `⚠ Manque ${stMissingCaps[0].shortLabel} ${stMissingCaps[0].current}/${stMissingCaps[0].required}`
                            : st.name.match(/\(([^)]+)\)/)?.[1] ?? ""}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>

        <section className="content-pane">
          {activeTotalView && computedTotals ? (
            <>
              <div className="wiki-header">
                <div>
                  <div style={{ fontSize: 12, color: "var(--accent)", fontWeight: 700 }}>
                    RÉCAPITULATIF DU REPÈRE — {activeChar.name} ({activeChar.mode})
                  </div>
                  <h1 style={{ margin: "4px 0 6px", fontSize: 22 }}>
                    {activeTotalView.label}
                  </h1>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span className="tag tag-amber">
                      {computedTotals.items.length} matériaux différents
                    </span>
                    <span className={`tag ${computedTotals.remainingDollars > 0 ? "tag-amber" : "tag-green"}`}>
                      Dollars US :{" "}
                      {totalFilter === "REMAINING"
                        ? `${computedTotals.remainingDollars.toLocaleString("fr-FR")} $ restants`
                        : `${computedTotals.totalDollars.toLocaleString("fr-FR")} $ au total`}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button
                    className={`btn btn-sm ${totalFilter === "REMAINING" ? "btn-accent" : ""}`}
                    onClick={() => setTotalFilter("REMAINING")}
                  >
                    Restant à trouver
                  </button>
                  <button
                    className={`btn btn-sm ${totalFilter === "ALL" ? "btn-accent" : ""}`}
                    onClick={() => setTotalFilter("ALL")}
                  >
                    Total complet (0 → MAX)
                  </button>
                  <button
                    className="btn btn-green btn-sm"
                    onClick={() => {
                      const list = computedTotals.items
                        .map((it) => ({
                          item: it.item,
                          enName: it.enName,
                          qty: totalFilter === "REMAINING" ? it.remainingQty : it.totalQty,
                        }))
                        .filter((it) => it.qty > 0);
                      onPushTotalsToTodo(activeTotalView.label, list);
                    }}
                  >
                    <PlusCircle size={13} /> Ajouter à la To-Do ({activeChar.name})
                  </button>
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <input
                  className="input"
                  placeholder="Filtrer un matériau dans le total..."
                  value={totalSearch}
                  onChange={(e) => setTotalSearch(e.target.value)}
                />
              </div>

              <div className="card">
                {computedTotals.items
                  .filter((it) => {
                    if (totalFilter === "REMAINING" && it.remainingQty <= 0) return false;
                    const q = totalSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      it.item.toLowerCase().includes(q) ||
                      (it.enName || "").toLowerCase().includes(q)
                    );
                  })
                  .map((it) => {
                    const done = it.remainingQty <= 0;
                    const isExpanded = Boolean(expandedTotals[it.item]);
                    const hasUsages = it.usages.length > 0;
                    const wikiMatch =
                      wikiByName.get(it.item.toLowerCase()) ??
                      (it.enName ? wikiByName.get(it.enName.toLowerCase()) : undefined);
                    return (
                      <div key={it.item} style={{ marginBottom: 6 }}>
                        <div className={`req-row ${done ? "ok" : ""}`} style={{ marginBottom: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                            <button
                              className="btn btn-sm"
                              style={{
                                padding: "4px 6px",
                                opacity: hasUsages ? 1 : 0.35,
                                cursor: hasUsages ? "pointer" : "default",
                              }}
                              disabled={!hasUsages}
                              title={
                                hasUsages
                                  ? isExpanded
                                    ? "Masquer le détail par établi"
                                    : "Afficher les établis non complétés qui ont besoin de ce matériau"
                                  : "Aucun établi restant"
                              }
                              onClick={() => hasUsages && toggleExpandTotal(it.item)}
                            >
                              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            </button>
                            <div
                              style={{ cursor: hasUsages ? "pointer" : "default", minWidth: 0 }}
                              onClick={() => hasUsages && toggleExpandTotal(it.item)}
                            >
                              <div style={{ fontWeight: 600, fontSize: 13 }}>
                                {it.item}
                                {it.enName && (
                                  <span style={{ color: "var(--muted)", fontWeight: 400, marginLeft: 6, fontSize: 12 }}>
                                    ({it.enName})
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: 11, color: "var(--muted)" }}>
                                Total 0 → MAX : {it.totalQty}
                                {hasUsages && (
                                  <span>
                                    {" "}• {it.usages.length} {it.usages.length > 1 ? "endroits non complétés" : "endroit non complété"}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                            {wikiMatch && (
                              <button
                                className="btn btn-sm"
                                title="Ouvrir la fiche wiki"
                                onClick={() => onOpenWikiEntry(wikiMatch)}
                              >
                                <BookOpen size={12} />
                              </button>
                            )}
                            <span className={`tag ${done ? "tag-green" : "tag-amber"}`}>
                              {totalFilter === "REMAINING"
                                ? `Manque ${it.remainingQty} / ${it.totalQty}`
                                : `Total : ${it.totalQty}${!done ? ` (reste ${it.remainingQty})` : " ✓"}`}
                            </span>
                            {(totalFilter === "REMAINING" ? it.remainingQty : it.totalQty) > 0 && (
                              <button
                                className="btn btn-sm btn-accent"
                                title="Ajouter cet item à la To-Do"
                                onClick={() =>
                                  onPushTotalsToTodo(activeTotalView.label, [
                                    {
                                      item: it.item,
                                      enName: it.enName,
                                      qty:
                                        totalFilter === "REMAINING"
                                          ? it.remainingQty
                                          : it.totalQty,
                                    },
                                  ])
                                }
                              >
                                <Plus size={12} /> To-Do
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpanded && hasUsages && (
                          <div
                            style={{
                              marginTop: 4,
                              marginLeft: 28,
                              padding: "8px 10px",
                              borderRadius: 8,
                              background: "rgba(255,255,255,0.03)",
                              border: "1px solid var(--border)",
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            {it.usages.map((u) => (
                              <button
                                key={`${u.stationId}-lvl-${u.level}`}
                                onClick={() => onSelectStation(u.stationId)}
                                title="Cliquer pour ouvrir cet établi"
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: 8,
                                  width: "100%",
                                  background: "rgba(255,255,255,0.02)",
                                  border: "1px solid rgba(255,255,255,0.06)",
                                  borderRadius: 6,
                                  padding: "6px 10px",
                                  color: "inherit",
                                  cursor: "pointer",
                                  textAlign: "left",
                                  fontSize: 12,
                                }}
                              >
                                <span>
                                  <strong>{u.stationName}</strong>{" "}
                                  <span className="tag tag-blue" style={{ marginLeft: 4 }}>
                                    Niv. {u.level}
                                  </span>
                                  {!activeTotalView.roomFilter && (
                                    <span style={{ color: "var(--muted)", marginLeft: 8, fontSize: 11 }}>
                                      {u.roomName}
                                    </span>
                                  )}
                                </span>
                                <span className="tag tag-amber">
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
                  const hasDollarUsages = computedTotals.dollarUsages.length > 0;
                  return (
                    <div style={{ marginTop: 10 }}>
                      <div
                        className={`req-row ${computedTotals.remainingDollars <= 0 ? "ok" : ""}`}
                        style={{ marginBottom: 0, borderColor: "rgba(245,158,11,0.45)" }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <button
                            className="btn btn-sm"
                            style={{
                              padding: "4px 6px",
                              opacity: hasDollarUsages ? 1 : 0.35,
                              cursor: hasDollarUsages ? "pointer" : "default",
                            }}
                            disabled={!hasDollarUsages}
                            title={
                              hasDollarUsages
                                ? dollarExpanded
                                  ? "Masquer le détail par établi"
                                  : "Afficher les établis non complétés qui demandent des Dollars US"
                                : "Aucun établi restant"
                            }
                            onClick={() => hasDollarUsages && toggleExpandTotal(dollarKey)}
                          >
                            {dollarExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </button>
                          <div
                            style={{ cursor: hasDollarUsages ? "pointer" : "default" }}
                            onClick={() => hasDollarUsages && toggleExpandTotal(dollarKey)}
                          >
                            <div style={{ fontWeight: 700, fontSize: 14 }}>Dollars US</div>
                            <div style={{ fontSize: 11, color: "var(--muted)" }}>
                              Total 0 → MAX : {computedTotals.totalDollars.toLocaleString("fr-FR")} $
                              {hasDollarUsages && (
                                <span>
                                  {" "}• {computedTotals.dollarUsages.length} {computedTotals.dollarUsages.length > 1 ? "endroits non complétés" : "endroit non complété"}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`tag ${
                            computedTotals.remainingDollars <= 0 ? "tag-green" : "tag-amber"
                          }`}
                        >
                          {computedTotals.remainingDollars <= 0
                            ? "Complet ✓"
                            : `Reste ${computedTotals.remainingDollars.toLocaleString("fr-FR")} $`}
                        </span>
                      </div>

                      {dollarExpanded && hasDollarUsages && (
                        <div
                          style={{
                            marginTop: 4,
                            marginLeft: 28,
                            padding: "8px 10px",
                            borderRadius: 8,
                            background: "rgba(255,255,255,0.03)",
                            border: "1px solid var(--border)",
                            display: "flex",
                            flexDirection: "column",
                            gap: 6,
                          }}
                        >
                          {computedTotals.dollarUsages.map((u) => (
                            <button
                              key={`usd-${u.stationId}-lvl-${u.level}`}
                              onClick={() => onSelectStation(u.stationId)}
                              title="Cliquer pour ouvrir cet établi"
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 8,
                                width: "100%",
                                background: "rgba(255,255,255,0.02)",
                                border: "1px solid rgba(255,255,255,0.06)",
                                borderRadius: 6,
                                padding: "6px 10px",
                                color: "inherit",
                                cursor: "pointer",
                                textAlign: "left",
                                fontSize: 12,
                              }}
                            >
                              <span>
                                <strong>{u.stationName}</strong>{" "}
                                <span className="tag tag-blue" style={{ marginLeft: 4 }}>
                                  Niv. {u.level}
                                </span>
                                {!activeTotalView.roomFilter && (
                                  <span style={{ color: "var(--muted)", marginLeft: 8, fontSize: 11 }}>
                                    {u.roomName}
                                  </span>
                                )}
                              </span>
                              <span className="tag tag-amber">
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
            </>
          ) : (
          <>
          <div className="wiki-header">
            <div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{station.room}</div>
              <h1 style={{ margin: "4px 0 4px", fontSize: 22 }}>{station.name}</h1>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span className="tag tag-amber">
                  Niveau actuel : {prog.level} / {maxLvl}
                </span>
                {nextLevelDef && formatProvidesSummary(nextLevelDef.provides) && (
                  <span className="tag tag-green">
                    Niv. {nextLevelDef.level} confère : {formatProvidesSummary(nextLevelDef.provides)}
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button
                className="btn btn-sm"
                disabled={prog.level <= 0}
                onClick={() => adjustLevelManual(-1)}
              >
                <Minus size={13} /> Niv.
              </button>
              <button
                className="btn btn-sm"
                disabled={prog.level >= maxLvl}
                onClick={() => adjustLevelManual(1)}
              >
                <Plus size={13} /> Niv.
              </button>
              {nextLevelDef && (
                <button
                  className="btn btn-accent btn-sm"
                  onClick={() => onPushStationToTodo(station)}
                >
                  <PlusCircle size={13} /> Envoyer manquants vers To-Do
                </button>
              )}
            </div>
          </div>

          {!nextLevelDef ? (
            <div className="card" style={{ borderColor: "rgba(34,197,94,0.4)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <CheckCircle2 size={22} color="#22c55e" />
                <div>
                  <strong>Niveau maximum atteint ({maxLvl}/{maxLvl})</strong>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    Cet établi est entièrement amélioré pour {activeChar.name} ({activeChar.mode}).
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {canUpgradeNow && (
                <div className="card" style={{ borderColor: "rgba(34,197,94,0.5)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <strong style={{ color: "var(--green)" }}>
                      Prêt pour l'amélioration au niveau {nextLevelDef.level} !
                    </strong>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>
                      Tous les matériaux et capacités requises sont réunis.
                    </div>
                  </div>
                  <button
                    className="btn btn-green"
                    onClick={() => commitStation({ ...prog })}
                  >
                    <ArrowUpCircle size={15} /> Passer au niveau {nextLevelDef.level}
                  </button>
                </div>
              )}

              {capChecks.length > 0 && (
                <div className="card">
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, display: "flex", justifyContent: "space-between" }}>
                    <span>Capacités requises (Niv. {nextLevelDef.level})</span>
                    {missingCaps.length > 0 ? (
                      <span className="tag tag-red">
                        {missingCaps.length} manquante(s) — bloque le passage auto
                      </span>
                    ) : (
                      <span className="tag tag-green">Toutes remplies</span>
                    )}
                  </div>

                  {capChecks.map((check) => {
                    const unit = check.unit ? ` ${check.unit}` : "";
                    const providers = check.providerStationIds
                      .map((id) => HIDEOUT_STATIONS.find((s) => s.id === id))
                      .filter((s): s is HideoutStationDef => Boolean(s));

                    return (
                      <div
                        key={check.key}
                        className={`req-row ${check.met ? "ok" : "blocked"}`}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          {check.met ? (
                            <CheckCircle2 size={18} color="#22c55e" />
                          ) : (
                            <AlertTriangle size={18} color="#ef4444" />
                          )}
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>{check.label}</div>
                            <div style={{ fontSize: 11, color: "var(--muted)" }}>
                              Fourni par : {providers.map((p) => p.name.split(" (")[0]).join(" / ")}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span className={`tag ${check.met ? "tag-green" : "tag-red"}`}>
                            {check.current} / {check.required}{unit}
                          </span>
                          {!check.met &&
                            providers.map((prov) => (
                              <button
                                key={prov.id}
                                className="btn btn-sm"
                                onClick={() => onSelectStation(prov.id)}
                              >
                                Ouvrir {prov.name.split(" (")[0]}
                              </button>
                            ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>
                    Matériaux requis — Niveau {nextLevelDef.level} ({percent}%)
                  </strong>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>
                    Passage auto au niveau {nextLevelDef.level} à 100 %
                  </span>
                </div>
                <div className="progress-bar" style={{ marginBottom: 14 }}>
                  <div
                    className={`progress-fill ${percent >= 100 ? "full" : ""}`}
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
                  const wikiMatch = !req.isDollars
                    ? (wikiByName.get(req.item.toLowerCase()) ??
                      (req.enName
                        ? wikiByName.get(req.enName.toLowerCase())
                        : undefined))
                    : undefined;

                  return (
                    <div key={req.item} className={`req-row ${done ? "ok" : ""}`}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {req.item}
                          {req.enName && !req.isDollars && (
                            <span style={{ color: "var(--muted)", fontWeight: 400, marginLeft: 6, fontSize: 12 }}>
                              ({req.enName})
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: done ? "var(--green)" : "var(--muted)" }}>
                          {req.isDollars
                            ? done
                              ? "Argent prêt"
                              : "À préparer"
                            : done
                              ? `Complet (${have} / ${req.qty})`
                              : `${have} / ${req.qty} • Manque ${missing}`}
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {wikiMatch && (
                          <button
                            className="btn btn-sm"
                            title="Ouvrir la fiche wiki"
                            onClick={() => onOpenWikiEntry(wikiMatch)}
                          >
                            <BookOpen size={12} />
                          </button>
                        )}
                        {req.isDollars ? (
                          <button
                            className={`btn btn-sm ${done ? "btn-green" : "btn-accent"}`}
                            onClick={() => adjustReq(req, 1)}
                          >
                            {done ? "✓ Argent prêt" : "Cocher « Argent prêt »"}
                          </button>
                        ) : (
                          <>
                            <button
                              className="btn btn-sm"
                              onClick={() => adjustReq(req, -1)}
                            >
                              <Minus size={12} />
                            </button>
                            <button
                              className="btn btn-sm btn-accent"
                              onClick={() => adjustReq(req, 1)}
                            >
                              <Plus size={12} /> 1
                            </button>
                            <button
                              className={`btn btn-sm ${done ? "" : "btn-green"}`}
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
          </>
          )}
        </section>
      </div>
    </div>
  );
}
