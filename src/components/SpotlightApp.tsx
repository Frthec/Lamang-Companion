import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Calculator,
  BookOpen,
  Hammer,
  FlaskConical,
  CheckSquare,
  Map as MapIcon,
} from "lucide-react";
import { DEFAULT_CHARACTERS, type CharacterProfile, type TodoItem, type WikiEntryMeta } from "../types";
import {
  HIDEOUT_STATIONS,
  normalizeLoadedHideoutState,
  getStationProgressPercent,
  getTodoCharacterId,
  createEmptyCharacterHideout,
  type HideoutState,
} from "../data/hideoutData";
import {
  PRODUCTION_RECIPES,
  PRODUCTION_CATEGORY_LABELS,
  computeRecipeEconomics,
  formatUsd,
  getDisassemblyTacMapRegions,
} from "../data/productionData";
import { evaluateMathExpression } from "../utils/markdown";
import { normalizeSearch, searchWikiEntries } from "../utils/search";

interface SpotlightItem {
  id: string;
  kind: "calc" | "wiki" | "hideout" | "production" | "todo" | "tacmap";
  title: string;
  subtitle: string;
  badge?: string;
  action: () => void;
}

const NORMALIZED_STATIONS = HIDEOUT_STATIONS.map((st) => ({
  station: st,
  normName: normalizeSearch(st.name),
  normRoom: normalizeSearch(st.room),
}));

const NORMALIZED_RECIPES = PRODUCTION_RECIPES.map((r) => ({
  recipe: r,
  econ: computeRecipeEconomics(r),
  searchBlob: normalizeSearch(
    [
      r.nameFr,
      r.nameEn,
      r.room,
      PRODUCTION_CATEGORY_LABELS[r.category],
      r.unlockTask || "",
      r.sourceLocation || "",
      ...getDisassemblyTacMapRegions(r.sourceLocation).flatMap(
        (reg) => reg.aliases ?? [],
      ),
      ...r.materials.flatMap((m) => [m.frName, m.enName]),
      ...r.outputs.flatMap((o) => [o.frName, o.enName]),
      "production",
      r.category === "ws_disassembly" ? "demontage" : "",
    ].join(" "),
  ),
}));

export function SpotlightApp() {
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const loadedWikiPathRef = useRef<string>("");
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeChar, setActiveChar] = useState<CharacterProfile>(DEFAULT_CHARACTERS[0]);
  const [entries, setEntries] = useState<WikiEntryMeta[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [hideout, setHideout] = useState<HideoutState>(() =>
    normalizeLoadedHideoutState(null),
  );

  const loadForConfig = async (cfg: Awaited<ReturnType<typeof window.gzw.getConfig>>) => {
    const chars = cfg.characters?.length ? cfg.characters : DEFAULT_CHARACTERS;
    const active = chars.find((c) => c.id === cfg.activeCharacterId) ?? chars[0];
    setActiveChar(active);
    if (cfg.wikiPath && cfg.wikiPath !== loadedWikiPathRef.current) {
      const prevLoaded = loadedWikiPathRef.current;
      loadedWikiPathRef.current = cfg.wikiPath;
      try {
        const [scanned, td, ho] = await Promise.all([
          window.gzw.scanWiki(cfg.wikiPath),
          window.gzw.loadTodos(cfg.wikiPath),
          window.gzw.loadHideout(cfg.wikiPath),
        ]);
        setEntries(scanned);
        setTodos(td);
        setHideout(normalizeLoadedHideoutState(ho, chars.map((c) => c.id)));
      } catch {
        loadedWikiPathRef.current = prevLoaded;
      }
    }
  };

  useEffect(() => {
    document.body.classList.add("spotlight-body");
    window.gzw.getConfig().then(loadForConfig).catch(() => {});
    const unsubFocus = window.gzw.onSpotlightFocus(() => {
      setQuery("");
      setSelectedIdx(0);
      if (!loadedWikiPathRef.current) {
        window.gzw.getConfig().then(loadForConfig).catch(() => {});
      }
      setTimeout(() => inputRef.current?.focus(), 20);
    });
    const unsubTodos = window.gzw.onTodosUpdated((next) => setTodos(next));
    const unsubHideout = window.gzw.onHideoutUpdated((next) =>
      setHideout(normalizeLoadedHideoutState(next)),
    );
    const unsubCfg = window.gzw.onConfigUpdated((cfg) => {
      loadForConfig(cfg).catch(() => {});
    });
    return () => {
      unsubFocus();
      unsubTodos();
      unsubHideout();
      unsubCfg();
    };
  }, []);

  const results = useMemo<SpotlightItem[]>(() => {
    const items: SpotlightItem[] = [];
    const q = query.trim();
    const ql = q.toLowerCase();
    const openTodos = todos.filter(
      (t) => !t.done && getTodoCharacterId(t) === activeChar.id,
    );

    // Quand la barre de recherche est vide : afficher uniquement les 4 onglets principaux
    if (!ql) {
      return [
        {
          id: "tab-wiki",
          kind: "wiki",
          title: "Wiki",
          subtitle: `Parcourir les ${entries.length} fiches locales (quêtes, items, lieux…)`,
          badge: "Onglet",
          action: () => window.gzw.openFromSpotlight({ tab: "wiki" }),
        },
        {
          id: "tab-hideout",
          kind: "hideout",
          title: "Repère (Hideout)",
          subtitle: `Gérer les établis et capacités — ${activeChar.name} (${activeChar.mode})`,
          badge: "Onglet",
          action: () =>
            window.gzw.openFromSpotlight({
              tab: "hideout",
              characterId: activeChar.id,
            }),
        },
        {
          id: "tab-production",
          kind: "production",
          title: "Production",
          subtitle: `Recettes, démontage (${PRODUCTION_RECIPES.length}) et arbres de quêtes`,
          badge: "Onglet",
          action: () =>
            window.gzw.openFromSpotlight({
              tab: "production",
              characterId: activeChar.id,
            }),
        },
        {
          id: "tab-todo",
          kind: "todo",
          title: "To-Do",
          subtitle:
            openTodos.length > 0
              ? `${openTodos.length} élément(s) à faire pour ${activeChar.name}`
              : `Aucune tâche en cours pour ${activeChar.name}`,
          badge: openTodos.length > 0 ? `${openTodos.length} à faire` : "Onglet",
          action: () =>
            window.gzw.openFromSpotlight({
              tab: "todo",
              characterId: activeChar.id,
            }),
        },
        {
          id: "tab-tacmap",
          kind: "tacmap",
          title: "GZW TacMap",
          subtitle: "Ouvrir la carte interactive sur le 2e écran",
          badge: "Onglet",
          action: () => window.gzw.openFromSpotlight({ tab: "tacmap" }),
        },
      ];
    }

    // 1. Calculatrice instantanée
    const calc = evaluateMathExpression(q);
    if (calc) {
      items.push({
        id: "calc-result",
        kind: "calc",
        title: `= ${calc.formatted}`,
        subtitle: `Calcul : ${calc.expression} — Entrée pour copier`,
        badge: "Calculatrice",
        action: async () => {
          await window.gzw.copyText(String(calc.value));
          await window.gzw.hideSpotlight();
        },
      });
    }

    // 2. Raccourci TacMap
    if ("tacmap carte map".includes(ql) || ql.includes("map")) {
      items.push({
        id: "open-tacmap",
        kind: "tacmap",
        title: "Ouvrir GZW TacMap",
        subtitle: "Afficher la carte interactive sur le 2e écran",
        badge: "Carte",
        action: () => window.gzw.openFromSpotlight({ tab: "tacmap" }),
      });
    }

    // 3. Établis du Repère
    const normQ = normalizeSearch(q);
    const charHideout = hideout[activeChar.id] ?? createEmptyCharacterHideout();
    for (const { station: st, normName, normRoom } of NORMALIZED_STATIONS) {
      if (
        !normName.includes(normQ) &&
        !normRoom.includes(normQ) &&
        !"repere hideout".includes(normQ)
      ) {
        continue;
      }
      const prog = charHideout[st.id] ?? { level: 0, collected: {} };
      const { percent, missingList } = getStationProgressPercent(st, prog);
      items.push({
        id: `ho-${st.id}`,
        kind: "hideout",
        title: st.name,
        subtitle:
          prog.level >= st.levels.length
            ? `MAX (${st.levels.length}/${st.levels.length})`
            : `Niv. ${prog.level}/${st.levels.length} • Manque : ${missingList.slice(0, 4).join(", ")}`,
        badge: `Repère ${percent}%`,
        action: () =>
          window.gzw.openFromSpotlight({
            tab: "hideout",
            stationId: st.id,
            characterId: activeChar.id,
          }),
      });
    }

    // 3b. Production & Démontage (nom FR/EN, matériau, récompense, lieu FR/EN)
    const queryTokens = normQ.split(/\s+/).filter(Boolean);
    for (const { recipe: r, econ, searchBlob } of NORMALIZED_RECIPES) {
      let ok = true;
      for (const tok of queryTokens) {
        if (!searchBlob.includes(tok)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      const isDis = r.category === "ws_disassembly";
      const priceStr = econ.outputValue !== null ? formatUsd(econ.outputValue) : "Outil";
      const subtitleParts = [
        PRODUCTION_CATEGORY_LABELS[r.category],
        r.sourceLocation || null,
        priceStr,
      ].filter(Boolean);
      items.push({
        id: `prod-${r.id}`,
        kind: "production",
        title: r.nameEn !== r.nameFr ? `${r.nameFr} (${r.nameEn})` : r.nameFr,
        subtitle: subtitleParts.join(" • "),
        badge: isDis ? "Démontage" : "Production",
        action: () =>
          window.gzw.openFromSpotlight({
            tab: "production",
            recipeId: r.id,
            characterId: activeChar.id,
          }),
      });
    }

    // 4. To-Do ouverte
    for (const t of openTodos) {
      if (
        !normalizeSearch(t.title).includes(normQ) &&
        !normalizeSearch(t.note || "").includes(normQ)
      ) {
        continue;
      }
      items.push({
        id: `todo-${t.id}`,
        kind: "todo",
        title: t.title,
        subtitle: t.note || `To-Do (${activeChar.name})`,
        badge: `${t.current}/${t.target}`,
        action: () =>
          window.gzw.openFromSpotlight({
            tab: "todo",
            characterId: activeChar.id,
          }),
      });
    }

    // 5. Fiches du Wiki (nom FR/EN, marchand, lieu, alias, contenu — sans accents)
    const matched = searchWikiEntries(entries, q, "ALL", 20);
    for (const e of matched) {
      items.push({
        id: `wiki-${e.relativePath}`,
        kind: "wiki",
        title: e.frenchTitle ? `${e.frenchTitle} (${e.name})` : e.name,
        subtitle: e.aliases ? `${e.category} • ${e.aliases}` : e.category,
        badge: "Wiki",
        action: () =>
          window.gzw.openFromSpotlight({
            tab: "wiki",
            entryPath: e.relativePath,
          }),
      });
    }

    return items.slice(0, 30);
  }, [query, entries, todos, hideout, activeChar]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  useEffect(() => {
    const container = resultsRef.current;
    if (!container) return;
    const activeEl = container.children[selectedIdx] as HTMLElement | undefined;
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [selectedIdx]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      window.gzw.hideSpotlight();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length === 0) return;
      setSelectedIdx((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length === 0) return;
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      results[selectedIdx]?.action();
    }
  };

  const renderIcon = (kind: SpotlightItem["kind"]) => {
    switch (kind) {
      case "calc":
        return <Calculator size={17} color="#22c55e" />;
      case "hideout":
        return <Hammer size={17} color="#f59e0b" />;
      case "production":
        return <FlaskConical size={17} color="#10b981" />;
      case "todo":
        return <CheckSquare size={17} color="#38bdf8" />;
      case "tacmap":
        return <MapIcon size={17} color="#a855f7" />;
      default:
        return <BookOpen size={17} color="#e6ebf2" />;
    }
  };

  return (
    <div className="spotlight-wrap" onKeyDown={onKeyDown}>
      <div className="spotlight-card">
        <div className="spotlight-input-row">
          <Search size={19} color="#f59e0b" />
          <input
            ref={inputRef}
            autoFocus
            className="spotlight-input"
            placeholder="Chercher une quête, un item, un établi ou taper un calcul (ex. 45000+35000)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className={`tag ${activeChar.mode === "PVE" ? "tag-green" : "tag-red"}`}>
            {activeChar.name} • {activeChar.mode}
          </span>
        </div>

        <div className="spotlight-results" ref={resultsRef}>
          {results.length === 0 ? (
            <div
              className="list-item-sub"
              style={{ padding: "22px 16px", textAlign: "center", fontSize: 13 }}
            >
              Aucun résultat pour « {query.trim()} ».
            </div>
          ) : (
            results.map((item, idx) => (
              <div
                key={item.id}
                className={`spotlight-row ${idx === selectedIdx ? "active" : ""}`}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => item.action()}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                  {renderIcon(item.kind)}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{item.title}</div>
                    <div className="list-item-sub">{item.subtitle}</div>
                  </div>
                </div>
                {item.badge && <span className="tag tag-amber">{item.badge}</span>}
              </div>
            ))
          )}
        </div>

        <div className="spotlight-footer">
          <span>↑↓ Naviguer • Entrée Ouvrir / Copier • Échap Fermer</span>
          <span>Lamang Spotlight</span>
        </div>
      </div>
    </div>
  );
}
