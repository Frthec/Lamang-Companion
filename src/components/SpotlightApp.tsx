import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Calculator,
  BookOpen,
  Hammer,
  FlaskConical,
  Wrench,
  CheckSquare,
  Map as MapIcon,
  X,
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
import {
  FIREARMS,
  FIREARM_BY_CID,
  WEAPON_CATEGORY_LABELS,
  getCaliberLabel,
  getItemName,
  type WeaponBuild,
} from "../data/weaponBuilderEngine";
import { evaluateMathExpression } from "../utils/markdown";
import { normalizeSearch, searchWikiEntries } from "../utils/search";

interface SpotlightItem {
  id: string;
  kind: "calc" | "wiki" | "hideout" | "production" | "armory" | "todo" | "tacmap";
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
  const [weaponBuilds, setWeaponBuilds] = useState<WeaponBuild[]>([]);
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
        const [scanned, td, ho, wb] = await Promise.all([
          window.gzw.scanWiki(cfg.wikiPath),
          window.gzw.loadTodos(cfg.wikiPath),
          window.gzw.loadHideout(cfg.wikiPath),
          window.gzw.loadWeaponBuilds ? window.gzw.loadWeaponBuilds(cfg.wikiPath) : Promise.resolve([]),
        ]);
        setEntries(scanned);
        setTodos(td);
        setHideout(normalizeLoadedHideoutState(ho, chars.map((c) => c.id)));
        if (Array.isArray(wb)) setWeaponBuilds(wb as WeaponBuild[]);
      } catch {
        loadedWikiPathRef.current = prevLoaded;
      }
    }
  };

  useEffect(() => {
    document.documentElement.classList.add("spotlight-body");
    document.body.classList.add("spotlight-body");
    window.gzw.getConfig().then(loadForConfig).catch(() => {});
    const unsubFocus = window.gzw.onSpotlightFocus(() => {
      setQuery("");
      setSelectedIdx(0);
      if (!loadedWikiPathRef.current) {
        window.gzw.getConfig().then(loadForConfig).catch(() => {});
      }
      inputRef.current?.focus();
      requestAnimationFrame(() => inputRef.current?.focus());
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
    const unsubCfg = window.gzw.onConfigUpdated((cfg) => {
      loadForConfig(cfg).catch(() => {});
    });
    return () => {
      unsubFocus();
      unsubTodos();
      unsubHideout();
      unsubWeaponBuilds();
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

    // Quand la barre de recherche est vide : afficher uniquement les onglets principaux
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
          id: "tab-armory",
          kind: "armory",
          title: "Armurerie (Builds Armes)",
          subtitle: `${FIREARMS.length} armes, stats complètes, codes de partage et ${weaponBuilds.length} build(s) sauvegardé(s)`,
          badge: weaponBuilds.length > 0 ? `${weaponBuilds.length} builds` : "Onglet",
          action: () => window.gzw.openFromSpotlight({ tab: "armory" }),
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

    // 2. Raccourci TacMap / Armurerie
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

    if ("armurerie build arme gunsmith loadout".includes(ql) || ql.includes("build") || ql.includes("armur")) {
      items.push({
        id: "open-armory",
        kind: "armory",
        title: "Ouvrir l'Armurerie (Builds Armes)",
        subtitle: `Constructeur d'armes (${FIREARMS.length} armes, ${weaponBuilds.length} builds locaux)`,
        badge: "Armurerie",
        action: () => window.gzw.openFromSpotlight({ tab: "armory" }),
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

    // 4b. Builds sauvegardés (Armurerie)
    for (const b of weaponBuilds) {
      const fw = FIREARM_BY_CID.get(b.firearmCid);
      const hay = normalizeSearch(`${b.name} ${fw ? getItemName(fw) : ""} ${fw?.name || ""} ${b.notes || ""}`);
      if (!hay.includes(normQ)) continue;
      items.push({
        id: `wb-${b.id}`,
        kind: "armory",
        title: b.name,
        subtitle: fw
          ? `Build sauvegardé • ${getItemName(fw)} (${getCaliberLabel(fw.cal)})`
          : "Build d'arme sauvegardé",
        badge: "Build",
        action: () =>
          window.gzw.openFromSpotlight({
            tab: "armory",
            buildId: b.id,
          }),
      });
    }

    // 4c. Armes de l'Armurerie (top 4 correspondances)
    let fwHits = 0;
    for (const fw of FIREARMS) {
      if (fwHits >= 4) break;
      const hay = normalizeSearch(
        `${getItemName(fw)} ${fw.name} ${fw.mfr} ${getCaliberLabel(fw.cal)} ${WEAPON_CATEGORY_LABELS[fw.cat]}`,
      );
      if (!hay.includes(normQ)) continue;
      fwHits++;
      items.push({
        id: `armory-fw-${fw.id}`,
        kind: "armory",
        title: `Configurer ${getItemName(fw)}`,
        subtitle: `${WEAPON_CATEGORY_LABELS[fw.cat]} • ${getCaliberLabel(fw.cal)} • ${fw.rpm} RPM`,
        badge: "Armurerie",
        action: () =>
          window.gzw.openFromSpotlight({
            tab: "armory",
            firearmCid: fw.cid,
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
  }, [query, entries, todos, hideout, weaponBuilds, activeChar]);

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
        return <Calculator size={16} color="var(--green-bright)" />;
      case "hideout":
        return <Hammer size={16} color="var(--accent-hover)" />;
      case "production":
        return <FlaskConical size={16} color="var(--green-bright)" />;
      case "armory":
        return <Wrench size={16} color="var(--accent-hover)" />;
      case "todo":
        return <CheckSquare size={16} color="var(--blue)" />;
      case "tacmap":
        return <MapIcon size={16} color="var(--blue)" />;
      default:
        return <BookOpen size={16} color="var(--text-strong)" />;
    }
  };

  return (
    <div className="spotlight-wrap" onKeyDown={onKeyDown}>
      <div className="spotlight-card">
        <div className="spotlight-input-row">
          <Search size={19} color="var(--accent-hover)" />
          <input
            ref={inputRef}
            autoFocus
            className="spotlight-input"
            placeholder="Chercher une quête, un item, un établi ou taper un calcul (ex. 45000+35000)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="btn btn-sm btn-icon"
              style={{ width: 26, height: 26, padding: 0 }}
              title="Effacer"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              <X size={13} />
            </button>
          )}
          <span className={`tag ${activeChar.mode === "PVE" ? "tag-green" : "tag-red"}`}>
            {activeChar.name} • {activeChar.mode}
          </span>
        </div>

        <div className="spotlight-results" ref={resultsRef}>
          {results.length === 0 ? (
            <div
              className="list-item-sub"
              style={{ padding: "28px 16px", textAlign: "center", fontSize: 13 }}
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
                <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                  <span className="spotlight-icon-box">{renderIcon(item.kind)}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5, color: "var(--text-strong)" }}>
                      {item.title}
                    </div>
                    <div className="list-item-sub">{item.subtitle}</div>
                  </div>
                </div>
                {item.badge && <span className="tag tag-amber tabular">{item.badge}</span>}
              </div>
            ))
          )}
        </div>

        <div className="spotlight-footer">
          <div className="spotlight-hints">
            <span className="spotlight-hint-item">
              <kbd className="kbd">↑</kbd>
              <kbd className="kbd">↓</kbd> Naviguer
            </span>
            <span className="spotlight-hint-item">
              <kbd className="kbd">Entrée</kbd> Ouvrir / Copier
            </span>
            <span className="spotlight-hint-item">
              <kbd className="kbd">Échap</kbd> Fermer
            </span>
          </div>
          <span style={{ fontWeight: 600, color: "var(--accent-hover)" }}>Lamang Spotlight</span>
        </div>
      </div>
    </div>
  );
}
