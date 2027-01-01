import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  CAPABILITY_META,
  type HideoutCapabilityKey,
} from "../data/hideoutData";
import { formatUsd, type ProductionQuestNode } from "../data/productionData";

interface ProductionTreeViewProps {
  title: string;
  nodes: ProductionQuestNode[];
  completedIds: Set<string>;
  caps: Record<HideoutCapabilityKey, number>;
  onToggleQuest: (questId: string) => void;
  onJumpToRecipe: (recipeId: string) => void;
}

const NODE_W = 248;
const NODE_H = 152;
const COL_GAP = 72;
const ROW_GAP = 26;
const PAD_X = 36;
const PAD_Y = 58;

export function ProductionTreeView({
  title,
  nodes,
  completedIds,
  caps,
  onToggleQuest,
  onJumpToRecipe,
}: ProductionTreeViewProps) {
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 16, y: 12 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(
    null,
  );

  // Position nodes cleanly by step column
  const layout = useMemo(() => {
    const byStep = new Map<number, ProductionQuestNode[]>();
    for (const n of nodes) {
      const list = byStep.get(n.step) || [];
      list.push(n);
      byStep.set(n.step, list);
    }
    const steps = Array.from(byStep.keys()).sort((a, b) => a - b);
    const maxRows = Math.max(1, ...steps.map((s) => (byStep.get(s) || []).length));
    const totalH = PAD_Y + maxRows * (NODE_H + ROW_GAP) + 40;
    const totalW = PAD_X * 2 + steps.length * NODE_W + (steps.length - 1) * COL_GAP;

    const coords = new Map<string, { x: number; y: number }>();
    steps.forEach((step, colIdx) => {
      const colNodes = byStep.get(step) || [];
      const colHeight = colNodes.length * NODE_H + (colNodes.length - 1) * ROW_GAP;
      const startY = PAD_Y + Math.max(0, (totalH - PAD_Y - 40 - colHeight) / 2);
      colNodes.forEach((node, rowIdx) => {
        coords.set(node.id, {
          x: PAD_X + colIdx * (NODE_W + COL_GAP),
          y: startY + rowIdx * (NODE_H + ROW_GAP),
        });
      });
    });

    const edges: {
      id: string;
      from: { x: number; y: number };
      to: { x: number; y: number };
      done: boolean;
      available: boolean;
    }[] = [];

    for (const node of nodes) {
      const toCoord = coords.get(node.id);
      if (!toCoord) continue;
      for (const pid of node.parentIds) {
        const fromCoord = coords.get(pid);
        if (!fromCoord) continue;
        const parentDone = completedIds.has(pid);
        const childDone = completedIds.has(node.id);
        edges.push({
          id: `${pid}->${node.id}`,
          from: { x: fromCoord.x + NODE_W, y: fromCoord.y + NODE_H / 2 },
          to: { x: toCoord.x, y: toCoord.y + NODE_H / 2 },
          done: parentDone && childDone,
          available: parentDone && !childDone,
        });
      }
    }

    return { steps, coords, edges, totalW, totalH };
  }, [nodes, completedIds]);

  const completedCount = useMemo(
    () => nodes.filter((n) => completedIds.has(n.id)).length,
    [nodes, completedIds],
  );

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    setDragging(true);
    dragOrigin.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragging || !dragOrigin.current) return;
    const dx = e.clientX - dragOrigin.current.x;
    const dy = e.clientY - dragOrigin.current.y;
    setPan({ x: dragOrigin.current.panX + dx, y: dragOrigin.current.panY + dy });
  };

  const stopDrag = () => {
    setDragging(false);
    dragOrigin.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) {
      setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
      return;
    }
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setZoom((z) => Math.max(0.5, Math.min(1.4, Number((z + delta).toFixed(2)))));
  };

  return (
    <div className="tree-shell">
      <div className="tree-toolbar">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <strong style={{ fontFamily: "var(--font-display)", fontSize: 13.5 }}>
            {title}
          </strong>
          <span className="tag tag-emerald mono">
            {completedCount} / {nodes.length} complétées
          </span>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Glisser pour naviguer • Cliquer la case pour valider une quête
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            className="btn btn-sm btn-icon"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
            title="Dézoomer"
          >
            <ZoomOut size={14} />
          </button>
          <span className="mono" style={{ fontSize: 12, minWidth: 44, textAlign: "center" }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            className="btn btn-sm btn-icon"
            onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
            title="Zoomer"
          >
            <ZoomIn size={14} />
          </button>
          <button
            className="btn btn-sm"
            onClick={() => {
              setZoom(0.92);
              setPan({ x: 16, y: 12 });
            }}
          >
            <Maximize2 size={13} />
            Recentrer
          </button>
        </div>
      </div>

      <div
        className={`tree-viewport ${dragging ? "dragging" : ""}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDrag}
        onMouseLeave={stopDrag}
        onWheel={handleWheel}
      >
        <div
          className="tree-stage"
          style={{
            width: layout.totalW,
            height: layout.totalH,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {/* Step Column Labels */}
          {layout.steps.map((step, colIdx) => (
            <div
              key={step}
              className="tree-step-label"
              style={{ left: PAD_X + colIdx * (NODE_W + COL_GAP) }}
            >
              Étape {step}
            </div>
          ))}

          {/* SVG Bezier Connections */}
          <svg
            width={layout.totalW}
            height={layout.totalH}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            {layout.edges.map((edge) => {
              const midX = (edge.from.x + edge.to.x) / 2;
              const d = `M ${edge.from.x} ${edge.from.y} C ${midX} ${edge.from.y}, ${midX} ${edge.to.y}, ${edge.to.x} ${edge.to.y}`;
              const stroke = edge.done
                ? "#34b37e"
                : edge.available
                  ? "#e2a93b"
                  : "rgba(255,255,255,0.16)";
              return (
                <path
                  key={edge.id}
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={edge.done || edge.available ? 2.2 : 1.5}
                />
              );
            })}
          </svg>

          {/* Quest Nodes */}
          {nodes.map((node) => {
            const pos = layout.coords.get(node.id);
            if (!pos) return null;
            const isDone = completedIds.has(node.id);
            const capEntries = Object.entries(node.requiresCapabilities || {}) as [
              HideoutCapabilityKey,
              number,
            ][];

            return (
              <div
                key={node.id}
                className={`quest-node ${isDone ? "completed" : ""}`}
                style={{ left: pos.x, top: pos.y, minHeight: NODE_H }}
              >
                <div className="quest-node-head">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", gap: 5, marginBottom: 4, flexWrap: "wrap" }}>
                      <span className="tag" style={{ fontSize: 10 }}>
                        {node.trader}
                      </span>
                      {node.kind !== "planque" && (
                        <span
                          className={`tag ${
                            node.kind === "contrebande" ? "tag-crimson" : "tag-cyan"
                          }`}
                          style={{ fontSize: 10 }}
                        >
                          {node.kind}
                        </span>
                      )}
                    </div>
                    <h3 className="quest-node-title">{node.titleFr}</h3>
                    <div className="quest-node-en">{node.titleEn}</div>
                  </div>

                  <button
                    type="button"
                    className={`check-box ${isDone ? "checked" : ""}`}
                    onClick={() => onToggleQuest(node.id)}
                    title={isDone ? "Marquer comme non complétée" : "Marquer comme complétée"}
                  >
                    {isDone && <Check size={12} strokeWidth={3} />}
                  </button>
                </div>

                {node.objective && (
                  <div style={{ fontSize: 11.5, color: "var(--text-secondary)", lineHeight: 1.35 }}>
                    {node.objective}
                  </div>
                )}

                {(node.cashCost || node.cashReward || node.rewardNote) && (
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                    {node.cashCost && (
                      <span className="tag tag-crimson mono" style={{ fontSize: 10.5 }}>
                        Coût : {formatUsd(node.cashCost)}
                      </span>
                    )}
                    {node.cashReward && (
                      <span className="tag tag-emerald mono" style={{ fontSize: 10.5 }}>
                        +{formatUsd(node.cashReward)}
                      </span>
                    )}
                    {node.rewardNote && (
                      <span className="tag tag-accent" style={{ fontSize: 10.5 }}>
                        {node.rewardNote}
                      </span>
                    )}
                  </div>
                )}

                {capEntries.length > 0 && (
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    {capEntries.map(([k, req]) => {
                      const have = caps[k] || 0;
                      const met = have >= req;
                      const meta = CAPABILITY_META[k];
                      return (
                        <span
                          key={k}
                          className={`tag ${met ? "tag-emerald" : "tag-crimson"}`}
                          style={{ fontSize: 10 }}
                        >
                          {met ? <Check size={10} /> : <AlertTriangle size={10} />}
                          {meta.shortLabel} {have}/{req}
                        </span>
                      );
                    })}
                  </div>
                )}

                {node.unlocksRecipeId && node.unlocksLabel && (
                  <button
                    type="button"
                    className="quest-unlock-btn"
                    onClick={() => onJumpToRecipe(node.unlocksRecipeId!)}
                  >
                    <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {node.unlocksLabel}
                    </span>
                    <ArrowRight size={12} style={{ flexShrink: 0 }} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
