import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Calculator,
  Copy,
  Crosshair,
  FlaskConical,
  Hammer,
  Search,
  X,
} from "lucide-react";
import type { SpotlightTarget, WikiEntryMeta } from "../types";
import type { ToastNotice } from "../App";
import { HIDEOUT_STATIONS } from "../data/hideoutData";
import {
  PRODUCTION_CATEGORY_LABELS,
  PRODUCTION_RECIPES,
  formatUsd,
  computeRecipeEconomics,
} from "../data/productionData";
import {
  FIREARMS,
  getCaliberLabel,
  getItemName,
} from "../data/weaponBuilderEngine";
import { evaluateMathExpression } from "../utils/markdown";
import { normalizeSearch, searchWikiEntries } from "../utils/search";
import { getGzw } from "../utils/gzwBridge";

interface SpotlightAppProps {
  standalone: boolean;
  preloadedEntries?: WikiEntryMeta[];
  onClose?: () => void;
  onSelectTarget?: (target: SpotlightTarget) => void;
  onToast?: (msg: string, tone?: ToastNotice["tone"]) => void;
}

type ScopeFilter = "all" | "wiki" | "hideout" | "production" | "armory";

interface SearchHit {
  id: string;
  scope: Exclude<ScopeFilter, "all">;
  title: string;
  subtitle: string;
  badge: string;
  target: SpotlightTarget;
}

export function SpotlightApp({
  standalone,
  preloadedEntries,
  onClose,
  onSelectTarget,
  onToast,
}: SpotlightAppProps) {
  const gzw = useMemo(() => getGzw(), []);
  const [entries, setEntries] = useState<WikiEntryMeta[]>(
    preloadedEntries || [],
  );
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<ScopeFilter>("all");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Load wiki entries if running in standalone Spotlight Electron window
  useEffect(() => {
    if (preloadedEntries && preloadedEntries.length > 0) {
      setEntries(preloadedEntries);
      return;
    }
    let cancelled = false;
    gzw.getConfig().then(async (cfg) => {
      const scanned = await gzw.scanWiki(cfg.wikiPath);
      if (!cancelled) setEntries(scanned);
    });
    return () => {
      cancelled = true;
    };
  }, [gzw, preloadedEntries]);

  // Focus input immediately & whenever Spotlight window is summoned
  useEffect(() => {
    inputRef.current?.focus();
    if (!standalone) return;
    const unsub = gzw.onSpotlightFocus(() => {
      setQuery("");
      setScope("all");
      setSelectedIdx(0);
      window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 15);
    });
    return unsub;
  }, [standalone, gzw]);

  const mathResult = useMemo(() => evaluateMathExpression(query), [query]);

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim();
    const norm = normalizeSearch(q);
    const out: SearchHit[] = [];

    if (scope === "all" || scope === "hideout") {
      for (const st of HIDEOUT_STATIONS) {
        const hay = normalizeSearch(
          `${st.name} ${st.room} ${st.levels
            .flatMap((l) => l.requirements.map((r) => `${r.item} ${r.enName || ""}`))
            .join(" ")}`,
        );
        if (!norm || hay.includes(norm)) {
          out.push({
            id: `hd:${st.id}`,
            scope: "hideout",
            title: st.name.split(" (")[0],
            subtitle: st.room.split(" (")[0],
            badge: "Repère",
            target: { tab: "hideout", stationId: st.id },
          });
        }
        if (scope === "all" && out.length >= 6 && norm) break;
      }
    }

    if (scope === "all" || scope === "production") {
      let prodAdded = 0;
      for (const rec of PRODUCTION_RECIPES) {
        const hay = normalizeSearch(
          `${rec.nameFr} ${rec.nameEn} ${rec.unlockTask || ""} ${
            rec.sourceLocation || ""
          } ${rec.materials.map((m) => `${m.frName} ${m.enName}`).join(" ")} ${rec.outputs
            .map((o) => `${o.frName} ${o.enName}`)
            .join(" ")}`,
        );
        if (!norm || hay.includes(norm)) {
          const econ = computeRecipeEconomics(rec);
          out.push({
            id: `pr:${rec.id}`,
            scope: "production",
            title: rec.nameFr,
            subtitle: `${PRODUCTION_CATEGORY_LABELS[rec.category]}${
              rec.sourceLocation ? ` • ${rec.sourceLocation}` : ""
            }${econ.outputValue ? ` • ${formatUsd(econ.outputValue)}` : ""}`,
            badge: "Production",
            target: { tab: "production", recipeId: rec.id },
          });
          prodAdded++;
          if (scope === "all" && prodAdded >= 6) break;
        }
      }
    }

    if (scope === "all" || scope === "armory") {
      let fwAdded = 0;
      for (const fw of FIREARMS) {
        const hay = normalizeSearch(
          `${fw.name} ${fw.nameFr || ""} ${fw.mfr} ${getCaliberLabel(fw.cal)}`,
        );
        if (!norm || hay.includes(norm)) {
          out.push({
            id: `fw:${fw.cid}`,
            scope: "armory",
            title: getItemName(fw),
            subtitle: `${fw.mfr} • ${getCaliberLabel(fw.cal)}`,
            badge: "Armurerie",
            target: { tab: "armory", firearmCid: fw.cid },
          });
          fwAdded++;
          if (scope === "all" && fwAdded >= 6) break;
        }
      }
    }

    if (scope === "all" || scope === "wiki") {
      const limit = scope === "wiki" ? 40 : 18;
      const wikiMatches = searchWikiEntries(entries, q, "ALL", limit);
      for (const e of wikiMatches) {
        out.push({
          id: `wk:${e.id}`,
          scope: "wiki",
          title: e.frenchTitle || e.name,
          subtitle:
            e.frenchTitle && e.frenchTitle !== e.name
              ? `${e.name} • ${e.category}`
              : e.location
                ? `${e.category} • ${e.location.replace(/"/g, "")}`
                : e.category,
          badge: e.category,
          target: { tab: "wiki", entryPath: e.relativePath },
        });
      }
    }

    return out.slice(0, 45);
  }, [entries, query, scope]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, scope]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(".spotlight-item.selected");
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [selectedIdx]);

  const dismiss = () => {
    if (standalone) {
      gzw.hideSpotlight();
    } else {
      onClose?.();
    }
  };

  const openHit = (hit: SearchHit) => {
    if (standalone) {
      gzw.openFromSpotlight(hit.target);
    } else {
      onSelectTarget?.(hit.target);
    }
  };

  const copyMath = () => {
    if (!mathResult) return;
    gzw.copyText(String(mathResult.value));
    onToast?.(`Résultat copié : ${mathResult.formatted}`, "success");
    if (standalone) gzw.hideSpotlight();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      dismiss();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const order: ScopeFilter[] = ["all", "wiki", "hideout", "production", "armory"];
      const idx = order.indexOf(scope);
      setScope(order[(idx + 1) % order.length]);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(Math.max(0, hits.length - 1), i + 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (mathResult && hits.length === 0) {
        copyMath();
        return;
      }
      const chosen = hits[selectedIdx];
      if (chosen) openHit(chosen);
    }
  };

  const scopeIcon = (s: SearchHit["scope"]) => {
    if (s === "hideout") return <Hammer size={14} style={{ color: "var(--accent)" }} />;
    if (s === "production")
      return <FlaskConical size={14} style={{ color: "var(--emerald)" }} />;
    if (s === "armory") return <Crosshair size={14} style={{ color: "var(--cyan)" }} />;
    return <BookOpen size={14} style={{ color: "var(--text-secondary)" }} />;
  };

  const SCOPES: { id: ScopeFilter; label: string }[] = [
    { id: "all", label: "Tout" },
    { id: "wiki", label: "Wiki" },
    { id: "hideout", label: "Repère" },
    { id: "production", label: "Production" },
    { id: "armory", label: "Armurerie" },
  ];

  return (
    <div className={standalone ? "spotlight-frame" : ""} style={standalone ? undefined : { height: "100%" }}>
      <div className="spotlight-card">
        <div className="spotlight-input-row">
          <Search size={18} style={{ color: "var(--accent)", flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            className="spotlight-input"
            placeholder="Rechercher Wiki, Repère, Production, Armurerie ou calculer (45000 + 35000)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
          />
          {query && (
            <button
              className="btn btn-ghost btn-icon btn-xs"
              onClick={() => setQuery("")}
            >
              <X size={14} />
            </button>
          )}
          <span className="kbd">Échap</span>
        </div>

        {mathResult && (
          <div className="spotlight-calc-banner">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Calculator size={17} style={{ color: "var(--accent)" }} />
              <div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                  {mathResult.expression} =
                </div>
                <div className="spotlight-calc-val">{mathResult.formatted}</div>
              </div>
            </div>
            <button className="btn btn-primary btn-sm" onClick={copyMath}>
              <Copy size={13} />
              Copier
            </button>
          </div>
        )}

        <div className="spotlight-filters">
          {SCOPES.map((s) => (
            <button
              key={s.id}
              className={`chip ${scope === s.id ? "active" : ""}`}
              onClick={() => setScope(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="spotlight-results" ref={listRef}>
          {hits.length === 0 ? (
            <div className="empty-state" style={{ padding: "32px 16px" }}>
              <p>
                {mathResult
                  ? "Appuie sur Entrée pour copier le résultat du calcul."
                  : "Aucun résultat trouvé."}
              </p>
            </div>
          ) : (
            hits.map((hit, idx) => (
              <button
                key={hit.id}
                className={`spotlight-item ${idx === selectedIdx ? "selected" : ""}`}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => openHit(hit)}
              >
                <span style={{ display: "grid", placeItems: "center", flexShrink: 0 }}>
                  {scopeIcon(hit.scope)}
                </span>
                <div className="spotlight-item-main">
                  <span className="spotlight-item-title">{hit.title}</span>
                  <span className="spotlight-item-sub">{hit.subtitle}</span>
                </div>
                <span className="tag" style={{ fontSize: 10.5 }}>
                  {hit.badge}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="spotlight-footer">
          <div style={{ display: "flex", gap: 12 }}>
            <span>
              <span className="kbd">↑↓</span> Naviguer
            </span>
            <span>
              <span className="kbd">Entrée</span> Ouvrir
            </span>
            <span>
              <span className="kbd">Tab</span> Filtre
            </span>
          </div>
          <span className="mono">{hits.length} résultat(s)</span>
        </div>
      </div>
    </div>
  );
}
