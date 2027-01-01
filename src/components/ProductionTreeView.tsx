import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Circle,
  AlertTriangle,
  FlaskConical,
  DollarSign,
  Gift,
  ArrowRight,
  GitBranch,
  Move,
} from "lucide-react";
import type { CharacterProfile } from "../types";
import { CAPABILITY_META, type HideoutCapabilityKey } from "../data/hideoutData";
import {
  PRODUCTION_QUEST_TREE,
  WORKSHOP_QUEST_TREE,
  formatUsd,
  type ProductionQuestNode,
} from "../data/productionData";

interface ProductionTreeViewProps {
  treeType: "lab" | "workshop";
  activeChar: CharacterProfile;
  capabilities: Record<HideoutCapabilityKey, number>;
  completedQuestIds: Set<string>;
  onToggleQuestCompleted: (questId: string) => void;
  onSelectRecipe: (recipeId: string) => void;
}

interface EdgePath {
  id: string;
  fromId: string;
  toId: string;
  d: string;
  isSpecialBranch: boolean;
  isCompleted: boolean;
}

const STEPS: (1 | 2 | 3 | 4 | 5 | 6)[] = [1, 2, 3, 4, 5, 6];

const LAB_STEP_LABELS: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: "Étape 1 — Départ",
  2: "Étape 2 — Bases & Stims",
  3: "Étape 3 — Export & Raffinage",
  4: "Étape 4 — Lab Rat & Vulture",
  5: "Étape 5 — Final Lab Rat",
  6: "Étape 6 — Final Vulture",
};

const WORKSHOP_STEP_LABELS: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: "Étape 1 — Fondations",
  2: "Étape 2 — Piratage Niv. 1",
  3: "Étape 3 — Export & Balises",
  4: "Étape 4 — Artisan & Turncoat",
  5: "Étape 5 — Balises avancées",
  6: "Étape 6 — Piratage supérieur",
};

function getTraderBadgeProps(trader: ProductionQuestNode["trader"]): {
  className: string;
  style?: React.CSSProperties;
} {
  switch (trader) {
    case "Vulture":
      return { className: "tag tag-red" };
    case "Lab Rat":
      return {
        className: "tag",
        style: {
          borderColor: "rgba(56, 189, 248, 0.4)",
          color: "#38bdf8",
          background: "rgba(56, 189, 248, 0.1)",
        },
      };
    case "Turncoat":
      return {
        className: "tag",
        style: {
          borderColor: "rgba(45, 212, 191, 0.4)",
          color: "#2dd4bf",
          background: "rgba(45, 212, 191, 0.12)",
        },
      };
    case "Artisan":
      return { className: "tag tag-amber" };
  }
}

export const ProductionTreeView = memo(function ProductionTreeView({
  treeType,
  activeChar,
  capabilities,
  completedQuestIds,
  onToggleQuestCompleted,
  onSelectRecipe,
}: ProductionTreeViewProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const panRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({ active: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });

  const [isPanning, setIsPanning] = useState(false);
  const [edges, setEdges] = useState<EdgePath[]>([]);
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const treeNodes = treeType === "lab" ? PRODUCTION_QUEST_TREE : WORKSHOP_QUEST_TREE;
  const stepLabels = treeType === "lab" ? LAB_STEP_LABELS : WORKSHOP_STEP_LABELS;

  useEffect(() => {
    nodeRefs.current.clear();
    setHoveredId(null);
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = 0;
      scrollRef.current.scrollTop = 0;
    }
  }, [treeType]);

  const columns = useMemo(() => {
    const map = new Map<number, ProductionQuestNode[]>();
    for (const s of STEPS) map.set(s, []);
    for (const node of treeNodes) {
      map.get(node.step)?.push(node);
    }
    return map;
  }, [treeNodes]);

  const nodeById = useMemo(() => {
    const map = new Map<string, ProductionQuestNode>();
    for (const n of treeNodes) map.set(n.id, n);
    return map;
  }, [treeNodes]);

  const completableCount = useMemo(
    () => treeNodes.filter((q) => q.kind === "planque").length,
    [treeNodes],
  );

  const completedCount = useMemo(
    () =>
      treeNodes.filter(
        (q) => q.kind === "planque" && completedQuestIds.has(q.id),
      ).length,
    [treeNodes, completedQuestIds],
  );

  // Déplacement à la souris avec le clic droit maintenu
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!panRef.current.active || !scrollRef.current) return;
      const dx = e.clientX - panRef.current.startX;
      const dy = e.clientY - panRef.current.startY;
      scrollRef.current.scrollLeft = panRef.current.scrollLeft - dx;
      scrollRef.current.scrollTop = panRef.current.scrollTop - dy;
    };
    const onMouseUp = () => {
      if (!panRef.current.active) return;
      panRef.current.active = false;
      setIsPanning(false);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("blur", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("blur", onMouseUp);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 2 || !scrollRef.current) return;
    e.preventDefault();
    panRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: scrollRef.current.scrollLeft,
      scrollTop: scrollRef.current.scrollTop,
    };
    setIsPanning(true);
  };

  const recomputeEdges = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const canvasRect = canvas.getBoundingClientRect();
    const nextEdges: EdgePath[] = [];

    for (const node of treeNodes) {
      const targetEl = nodeRefs.current.get(node.id);
      if (!targetEl) continue;
      const tRect = targetEl.getBoundingClientRect();
      const x2 = tRect.left - canvasRect.left - 3;
      const y2 = tRect.top - canvasRect.top + tRect.height / 2;

      for (const pid of node.parentIds) {
        const srcEl = nodeRefs.current.get(pid);
        if (!srcEl) continue;
        const sRect = srcEl.getBoundingClientRect();
        const x1 = sRect.right - canvasRect.left + 2;
        const y1 = sRect.top - canvasRect.top + sRect.height / 2;
        const dx = Math.max(44, (x2 - x1) * 0.48);
        const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
        const srcNode = nodeById.get(pid);
        nextEdges.push({
          id: `${pid}->${node.id}`,
          fromId: pid,
          toId: node.id,
          d,
          isSpecialBranch:
            node.trader === "Vulture" ||
            srcNode?.trader === "Vulture" ||
            node.trader === "Turncoat" ||
            srcNode?.trader === "Turncoat",
          isCompleted: completedQuestIds.has(pid),
        });
      }
    }

    setSvgSize({
      width: canvas.scrollWidth,
      height: canvas.scrollHeight,
    });
    setEdges(nextEdges);
  }, [treeNodes, nodeById, completedQuestIds]);

  useLayoutEffect(() => {
    recomputeEdges();
  }, [recomputeEdges, capabilities, treeType]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ro = new ResizeObserver(() => recomputeEdges());
    ro.observe(canvas);
    window.addEventListener("resize", recomputeEdges);
    const t = window.setTimeout(recomputeEdges, 120);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", recomputeEdges);
      window.clearTimeout(t);
    };
  }, [recomputeEdges]);

  const registerNodeRef = (id: string) => (el: HTMLDivElement | null) => {
    if (el) nodeRefs.current.set(id, el);
    else nodeRefs.current.delete(id);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      {/* En-tête résumé */}
      <div
        style={{
          padding: "12px 20px",
          borderBottom: "1px solid var(--border)",
          background: "var(--panel)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <GitBranch size={18} color="#f59e0b" />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {treeType === "lab"
                ? `Arbre de quêtes — Laboratoire (${activeChar.name})`
                : `Arbre de quêtes — Atelier électronique (${activeChar.name})`}
            </div>
            <div style={{ fontSize: 12, color: "var(--muted)", display: "flex", alignItems: "center", gap: 6 }}>
              <Move size={12} /> Maintiens le clic droit pour te déplacer • Clique sur une recette pour l'ouvrir
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="tag tag-green">
            {completedCount} / {completableCount} complétées
          </span>
          {treeType === "lab" ? (
            <>
              <span className="tag" style={{ borderColor: "rgba(56, 189, 248, 0.4)", color: "#38bdf8" }}>
                Lab Rat : 700 000 $
              </span>
              <span className="tag tag-red">Vulture : 1 500 000 $</span>
              <span className="tag tag-amber">Total fonds : 2 200 000 $</span>
            </>
          ) : (
            <>
              <span className="tag tag-amber">Artisan : 700 000 $</span>
              <span
                className="tag"
                style={{ borderColor: "rgba(45, 212, 191, 0.45)", color: "#2dd4bf" }}
              >
                Turncoat : 500 000 $
              </span>
              <span className="tag tag-amber">Total fonds : 1 200 000 $</span>
            </>
          )}
        </div>
      </div>

      {/* Zone scrollable de l'arbre (déplacement au clic droit) */}
      <div
        ref={scrollRef}
        onMouseDown={handleMouseDown}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          flex: 1,
          overflow: "auto",
          padding: 28,
          cursor: isPanning ? "grabbing" : "default",
          userSelect: isPanning ? "none" : "auto",
        }}
      >
        <div
          ref={canvasRef}
          style={{
            position: "relative",
            display: "inline-flex",
            gap: 104,
            alignItems: "flex-start",
            minWidth: "max-content",
            paddingBottom: 28,
            paddingRight: 28,
          }}
        >
          {/* Flèches SVG en arrière-plan */}
          <svg
            width={svgSize.width}
            height={svgSize.height}
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              overflow: "visible",
              zIndex: 0,
            }}
          >
            <defs>
              <marker
                id="arrow-default"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="rgba(244, 63, 94, 0.8)" />
              </marker>
              <marker
                id="arrow-completed"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="rgba(16, 185, 129, 0.85)" />
              </marker>
              <marker
                id="arrow-highlight"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#f59e0b" />
              </marker>
            </defs>
            {edges.map((edge) => {
              const isHighlighted =
                hoveredId !== null &&
                (edge.fromId === hoveredId || edge.toId === hoveredId);
              const isDimmed = hoveredId !== null && !isHighlighted;
              const strokeColor = isHighlighted
                ? "#f59e0b"
                : edge.isCompleted
                  ? "rgba(16, 185, 129, 0.78)"
                  : edge.isSpecialBranch
                    ? "rgba(244, 63, 94, 0.82)"
                    : "rgba(244, 63, 94, 0.56)";
              const marker = isHighlighted
                ? "url(#arrow-highlight)"
                : edge.isCompleted
                  ? "url(#arrow-completed)"
                  : "url(#arrow-default)";
              return (
                <path
                  key={edge.id}
                  d={edge.d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isHighlighted ? 3 : 2.2}
                  opacity={isDimmed ? 0.16 : 1}
                  markerEnd={marker}
                  style={{ transition: "stroke 0.18s ease, opacity 0.18s ease, stroke-width 0.18s ease" }}
                />
              );
            })}
          </svg>

          {/* Colonnes Étape 1 -> 6 */}
          {STEPS.map((step) => {
            const nodes = columns.get(step) || [];
            if (nodes.length === 0) return null;
            return (
              <div
                key={step}
                style={{
                  position: "relative",
                  zIndex: 1,
                  width: 274,
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                }}
              >
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    color: "var(--accent-hover)",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    padding: "7px 10px",
                    borderRadius: 9,
                    background: "var(--panel)",
                    border: "1px solid var(--border)",
                    textAlign: "center",
                    boxShadow: "var(--highlight-top)",
                  }}
                >
                  {stepLabels[step]}
                </div>

                {nodes.map((node) => {
                  const capEntries = node.requiresCapabilities
                    ? (Object.entries(node.requiresCapabilities) as [
                        HideoutCapabilityKey,
                        number,
                      ][])
                    : [];
                  const canComplete = node.kind === "planque";
                  const isCompleted = canComplete && completedQuestIds.has(node.id);
                  const isHovered = hoveredId === node.id;
                  const traderBadge = getTraderBadgeProps(node.trader);
                  const hasReward =
                    Boolean(node.unlocksRecipeId && node.unlocksLabel) ||
                    Boolean(node.cashReward) ||
                    Boolean(node.rewardNote);

                  return (
                    <div
                      key={node.id}
                      ref={registerNodeRef(node.id)}
                      onMouseEnter={() => setHoveredId(node.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className="card"
                      style={{
                        padding: 13,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        background: isCompleted
                          ? "rgba(16, 185, 129, 0.08)"
                          : undefined,
                        borderColor: isHovered
                          ? "var(--accent-border)"
                          : isCompleted
                            ? "var(--green-border)"
                            : node.trader === "Vulture"
                              ? "rgba(244, 63, 94, 0.35)"
                              : node.trader === "Turncoat"
                                ? "rgba(45, 212, 191, 0.35)"
                                : "var(--border)",
                        transform: isHovered ? "translateY(-2px)" : "translateY(0)",
                        boxShadow: isHovered ? "var(--shadow-md), var(--highlight-top)" : "var(--shadow-sm), var(--highlight-top)",
                        transition: "border-color 0.16s ease, background 0.16s ease, transform 0.2s var(--ease-spring), box-shadow 0.2s ease",
                      }}
                    >
                      {/* Badges Marchand + Type / Statut */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 6,
                          flexWrap: "wrap",
                        }}
                      >
                        <span className={traderBadge.className} style={traderBadge.style}>
                          {node.trader}
                        </span>
                        {node.kind === "export" && (
                          <span className="tag tag-amber">Exportation</span>
                        )}
                        {node.kind === "contrebande" && (
                          <span className="tag tag-red">Contrebande</span>
                        )}
                        {canComplete && (
                          <button
                            className={`btn btn-sm ${isCompleted ? "btn-green" : ""}`}
                            style={{
                              padding: "3px 8px",
                              fontSize: 11,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                            onClick={() => onToggleQuestCompleted(node.id)}
                            title={
                              isCompleted
                                ? "Marquer comme non complétée"
                                : "Marquer cette quête comme complétée"
                            }
                          >
                            {isCompleted ? (
                              <>
                                <CheckCircle2 size={12} /> Complétée
                              </>
                            ) : (
                              <>
                                <Circle size={12} /> Compléter
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {/* Titre FR + EN */}
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.25, color: "var(--text-strong)" }}>
                          {node.titleFr}
                        </div>
                        {node.titleEn !== node.titleFr && (
                          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
                            {node.titleEn}
                          </div>
                        )}
                      </div>

                      {/* Objectif (si export / contrebande) */}
                      {node.objective && (
                        <div
                          style={{
                            fontSize: 12,
                            color: "var(--text)",
                            background: "rgba(255, 255, 255, 0.035)",
                            border: "1px solid var(--border-subtle)",
                            padding: "7px 9px",
                            borderRadius: 7,
                          }}
                        >
                          {node.objective}
                        </div>
                      )}

                      {/* Coût en $ (objectif financier) */}
                      {node.cashCost && (
                        <div
                          className="tabular"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 12,
                            fontWeight: 700,
                            color: "var(--accent-hover)",
                          }}
                        >
                          <DollarSign size={13} />
                          Fonds requis : {formatUsd(node.cashCost)}
                        </div>
                      )}

                      {/* Capacités du Repère requises */}
                      {capEntries.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                          {capEntries.map(([capKey, reqVal]) => {
                            const meta = CAPABILITY_META[capKey];
                            const curVal = capabilities[capKey] ?? 0;
                            const ok = curVal >= reqVal;
                            return (
                              <span
                                key={capKey}
                                className={`tag tabular ${ok ? "tag-green" : "tag-red"}`}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                  fontSize: 11,
                                  padding: "2px 6px",
                                }}
                              >
                                {ok ? (
                                  <CheckCircle2 size={11} />
                                ) : (
                                  <AlertTriangle size={11} />
                                )}
                                {meta?.shortLabel || capKey} {curVal}/{reqVal}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* Section Récompense */}
                      {hasReward && (
                        <div
                          style={{
                            marginTop: 4,
                            display: "flex",
                            flexDirection: "column",
                            gap: 6,
                          }}
                        >
                          <div
                            style={{
                              fontSize: 10.5,
                              fontWeight: 700,
                              color: "var(--muted)",
                              textTransform: "uppercase",
                              letterSpacing: "0.06em",
                              paddingBottom: 4,
                              borderBottom: "1px solid var(--border-subtle)",
                            }}
                          >
                            Récompense
                          </div>

                          {node.cashReward && (
                            <div
                              className="tabular"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                fontSize: 12,
                                fontWeight: 700,
                                color: "var(--green-bright)",
                              }}
                            >
                              <Gift size={13} />
                              +{formatUsd(node.cashReward)}
                            </div>
                          )}

                          {node.rewardNote && (
                            <div
                              style={{
                                fontSize: 12,
                                fontWeight: 600,
                                color: "#2dd4bf",
                              }}
                            >
                              {node.rewardNote}
                            </div>
                          )}

                          {node.unlocksRecipeId && node.unlocksLabel && (
                            <button
                              className="btn btn-sm"
                              style={{
                                justifyContent: "space-between",
                                width: "100%",
                                borderColor: "rgba(34, 197, 94, 0.35)",
                                color: "#4ade80",
                              }}
                              title={`Voir la recette : ${node.unlocksLabel}`}
                              onClick={() => onSelectRecipe(node.unlocksRecipeId!)}
                            >
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                <FlaskConical size={12} />
                                {node.unlocksLabel}
                              </span>
                              <ArrowRight size={12} style={{ flexShrink: 0 }} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
