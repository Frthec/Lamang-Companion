import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlaskConical,
  Clock,
  DollarSign,
  PlusCircle,
  BookOpen,
  CheckCircle2,
  Circle,
  AlertTriangle,
  MapPin,
  ScrollText,
  ArrowRight,
  ImageOff,
  GitBranch,
  Search,
  X,
} from "lucide-react";
import type { CharacterProfile, WikiEntryMeta } from "../types";
import { ProductionTreeView } from "./ProductionTreeView";
import { DisassemblyMapModal } from "./DisassemblyMapModal";
import {
  CAPABILITY_META,
  computeHideoutCapabilities,
  createEmptyCharacterHideout,
  type HideoutCapabilityKey,
  type HideoutState,
} from "../data/hideoutData";
import {
  PRODUCTION_CATEGORY_LABELS,
  PRODUCTION_QUEST_TREE,
  WORKSHOP_QUEST_TREE,
  PRODUCTION_RECIPES,
  computeRecipeEconomics,
  formatUsd,
  getDisassemblyTacMapRegions,
  type ProductionCategory,
  type ProductionItemRef,
  type ProductionQuestNode,
  type ProductionRecipe,
} from "../data/productionData";
import { normalizeSearch } from "../utils/search";

interface ProductionTabProps {
  hideout: HideoutState;
  activeChar: CharacterProfile;
  wikiPath: string;
  wikiByName: Map<string, WikiEntryMeta>;
  selectedRecipeId?: string | null;
  onOpenWikiEntry: (entry: WikiEntryMeta) => void;
  onPushRecipeToTodo: (
    label: string,
    items: { item: string; enName?: string; qty: number }[],
  ) => void;
}

type SortMode = "default" | "price_desc";

function buildWikiImageUrl(wikiPath: string, imageFile?: string): string | null {
  if (!wikiPath || !imageFile) return null;
  const sep = wikiPath.includes("\\") ? "\\" : "/";
  const base = wikiPath.replace(/[\\/]+$/, "");
  const absPath = `${base}${sep}images${sep}${imageFile}`;
  return `wiki-asset://local/?p=${encodeURIComponent(absPath)}`;
}

export const ProductionTab = memo(function ProductionTab({
  hideout,
  activeChar,
  wikiPath,
  wikiByName,
  selectedRecipeId,
  onOpenWikiEntry,
  onPushRecipeToTodo,
}: ProductionTabProps) {
  const [viewMode, setViewMode] = useState<"recipes" | "tree_lab" | "tree_workshop">("recipes");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ProductionCategory | "ALL">("ALL");
  const [sortMode, setSortMode] = useState<SortMode>("default");
  const [selectedId, setSelectedId] = useState<string>(PRODUCTION_RECIPES[0].id);
  const [imgFailed, setImgFailed] = useState(false);
  const [mapModalRecipe, setMapModalRecipe] = useState<ProductionRecipe | null>(null);
  const [completedByChar, setCompletedByChar] = useState<Record<string, string[]>>({});
  const completedByCharRef = useRef<Record<string, string[]>>({});

  useEffect(() => {
    completedByCharRef.current = completedByChar;
  }, [completedByChar]);

  useEffect(() => {
    let cancelled = false;
    window.gzw
      .loadProductionQuests(wikiPath)
      .then((data) => {
        if (!cancelled && data && typeof data === "object") {
          completedByCharRef.current = data;
          setCompletedByChar(data);
        }
      })
      .catch(() => {});

    const off = window.gzw.onProductionQuestsUpdated((data) => {
      if (data && typeof data === "object") {
        completedByCharRef.current = data;
        setCompletedByChar(data);
      }
    });
    return () => {
      cancelled = true;
      off();
    };
  }, [wikiPath]);

  const completedQuestIds = useMemo(
    () => new Set(completedByChar[activeChar.id] || []),
    [completedByChar, activeChar.id],
  );

  const toggleQuestCompleted = useCallback(
    (questId: string) => {
      const prev = completedByCharRef.current;
      const cur = new Set(prev[activeChar.id] || []);
      if (cur.has(questId)) cur.delete(questId);
      else cur.add(questId);
      const next = { ...prev, [activeChar.id]: Array.from(cur) };
      completedByCharRef.current = next;
      setCompletedByChar(next);
      window.gzw.saveProductionQuests(wikiPath, next).catch(() => {});
    },
    [activeChar.id, wikiPath],
  );

  const questByRecipeId = useMemo(() => {
    const map = new Map<
      string,
      { quest: ProductionQuestNode; tree: "tree_lab" | "tree_workshop" }
    >();
    for (const q of PRODUCTION_QUEST_TREE) {
      if (q.unlocksRecipeId) {
        map.set(q.unlocksRecipeId, { quest: q, tree: "tree_lab" });
      }
    }
    for (const q of WORKSHOP_QUEST_TREE) {
      if (q.unlocksRecipeId) {
        map.set(q.unlocksRecipeId, { quest: q, tree: "tree_workshop" });
      }
    }
    return map;
  }, []);

  const handleOpenRecipeFromTree = useCallback((recipeId: string) => {
    setCategory("ALL");
    setQuery("");
    setSelectedId(recipeId);
    setViewMode("recipes");
  }, []);

  useEffect(() => {
    setImgFailed(false);
  }, [selectedId, wikiPath]);

  useEffect(() => {
    if (!selectedRecipeId) return;
    setCategory("ALL");
    setQuery("");
    setSelectedId(selectedRecipeId);
    setViewMode("recipes");
  }, [selectedRecipeId]);

  const charHideout = hideout[activeChar.id] ?? createEmptyCharacterHideout();
  const capabilities = useMemo(
    () => computeHideoutCapabilities(charHideout).caps,
    [charHideout],
  );

  const enriched = useMemo(
    () =>
      PRODUCTION_RECIPES.map((recipe) => ({
        recipe,
        econ: computeRecipeEconomics(recipe),
        searchBlob: normalizeSearch(
          [
            recipe.nameFr,
            recipe.nameEn,
            recipe.room,
            recipe.unlockTask || "",
            recipe.sourceLocation || "",
            ...getDisassemblyTacMapRegions(recipe.sourceLocation).flatMap(
              (r) => r.aliases ?? [],
            ),
            ...recipe.materials.flatMap((m) => [m.frName, m.enName]),
            ...recipe.outputs.flatMap((o) => [o.frName, o.enName]),
          ].join(" "),
        ),
      })),
    [],
  );

  const filtered = useMemo(() => {
    const tokens = normalizeSearch(query).split(/\s+/).filter(Boolean);
    const list = enriched.filter(({ recipe, searchBlob }) => {
      if (category !== "ALL" && recipe.category !== category) return false;
      for (const tok of tokens) {
        if (!searchBlob.includes(tok)) return false;
      }
      return true;
    });

    if (sortMode === "price_desc") {
      return [...list].sort(
        (a, b) => (b.econ.outputValue ?? -Infinity) - (a.econ.outputValue ?? -Infinity),
      );
    }
    return list;
  }, [enriched, query, category, sortMode]);

  const selected = useMemo(
    () =>
      filtered.find((x) => x.recipe.id === selectedId) ??
      enriched.find((x) => x.recipe.id === selectedId) ??
      filtered[0] ??
      enriched[0],
    [filtered, enriched, selectedId],
  );

  const disassemblyByOutput = useMemo(() => {
    const map = new Map<string, ProductionRecipe>();
    for (const r of PRODUCTION_RECIPES) {
      if (r.category !== "ws_disassembly") continue;
      for (const out of r.outputs) {
        map.set(out.enName.toLowerCase(), r);
      }
    }
    return map;
  }, []);

  const openDisassemblyRecipe = (dis: ProductionRecipe) => {
    if (category !== "ALL" && category !== "ws_disassembly") {
      setCategory("ws_disassembly");
    }
    if (query.trim()) {
      setQuery("");
    }
    setSelectedId(dis.id);
  };

  const findWikiEntry = (ref: ProductionItemRef): WikiEntryMeta | undefined => {
    return (
      wikiByName.get(ref.enName.toLowerCase()) ??
      wikiByName.get(ref.frName.toLowerCase())
    );
  };

  const handleAddAllMaterials = (recipe: ProductionRecipe) => {
    onPushRecipeToTodo(
      `Production : ${recipe.nameFr}`,
      recipe.materials.map((m) => ({
        item: m.frName,
        enName: m.enName,
        qty: m.qty,
      })),
    );
  };

  const handleAddSingleMaterial = (recipe: ProductionRecipe, mat: ProductionItemRef) => {
    onPushRecipeToTodo(`Production : ${recipe.nameFr}`, [
      { item: mat.frName, enName: mat.enName, qty: mat.qty },
    ]);
  };

  const { recipe, econ } = selected;
  const isDisassembly = recipe.category === "ws_disassembly";

  const capEntries = recipe.requiresCapabilities
    ? (Object.entries(recipe.requiresCapabilities) as [HideoutCapabilityKey, number][])
    : [];

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <div className="subnav-bar">
        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${viewMode === "recipes" ? "active" : ""}`}
            onClick={() => setViewMode("recipes")}
          >
            <FlaskConical size={13} /> Recettes & Démontage
            <span className="badge-pill">{PRODUCTION_RECIPES.length}</span>
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === "tree_lab" ? "active" : ""}`}
            onClick={() => setViewMode("tree_lab")}
          >
            <GitBranch size={13} /> Arbre de quêtes (Labo)
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === "tree_workshop" ? "active" : ""}`}
            onClick={() => setViewMode("tree_workshop")}
          >
            <GitBranch size={13} /> Arbre de quêtes (Atelier)
          </button>
        </div>
      </div>

      {viewMode !== "recipes" ? (
        <div key={viewMode} className="animate-content" style={{ flex: 1, minHeight: 0 }}>
          <ProductionTreeView
            treeType={viewMode === "tree_workshop" ? "workshop" : "lab"}
            activeChar={activeChar}
            capabilities={capabilities}
            completedQuestIds={completedQuestIds}
            onToggleQuestCompleted={toggleQuestCompleted}
            onSelectRecipe={handleOpenRecipeFromTree}
          />
        </div>
      ) : (
    <div className="split-layout animate-content" style={{ flex: 1, minHeight: 0 }}>
      <aside className="sidebar" style={{ width: 340 }}>
        <div className="sidebar-controls">
          <div className="search-field">
            <Search size={14} className="search-field-icon" />
            <input
              className="input"
              placeholder="Recette, matériau, quête, lieu..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="search-clear-btn"
                title="Effacer la recherche"
                onClick={() => setQuery("")}
              >
                <X size={12} />
              </button>
            )}
          </div>
          <select
            className="select"
            value={category}
            onChange={(e) => setCategory(e.target.value as ProductionCategory | "ALL")}
          >
            <option value="ALL">
              Toutes les catégories ({PRODUCTION_RECIPES.length})
            </option>
            {(Object.keys(PRODUCTION_CATEGORY_LABELS) as ProductionCategory[]).map(
              (cat) => (
                <option key={cat} value={cat}>
                  {PRODUCTION_CATEGORY_LABELS[cat]}
                </option>
              ),
            )}
          </select>
          <select
            className="select"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
          >
            <option value="default">Tri : Par catégorie</option>
            <option value="price_desc">Tri : Prix de vente décroissant</option>
          </select>
          <div className="sidebar-meta-row">
            <span className="tabular">
              {filtered.length} recette{filtered.length > 1 ? "s" : ""}
              {filtered.length !== PRODUCTION_RECIPES.length ? ` sur ${PRODUCTION_RECIPES.length}` : ""}
            </span>
            {(query || category !== "ALL") && (
              <button
                type="button"
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--accent-hover)",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  padding: 0,
                }}
                onClick={() => {
                  setQuery("");
                  setCategory("ALL");
                }}
              >
                Réinitialiser
              </button>
            )}
          </div>
        </div>

        <div className="list-scroll">
          {filtered.length === 0 ? (
            <div className="list-item-sub" style={{ padding: 18, textAlign: "center" }}>
              Aucune recette trouvée.
            </div>
          ) : (
            filtered.map(({ recipe: r, econ: e }) => (
              <button
                key={r.id}
                className={`list-item ${recipe.id === r.id ? "selected" : ""}`}
                onClick={() => setSelectedId(r.id)}
              >
                <div className="list-item-title">
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {r.nameFr}
                  </span>
                  {e.outputValue !== null ? (
                    <span
                      className="tabular"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: "var(--green-bright)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatUsd(e.outputValue)}
                    </span>
                  ) : (
                    <span
                      style={{
                        fontSize: 11,
                        color: "var(--muted)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Outil
                    </span>
                  )}
                </div>
                <div className="list-item-sub">
                  {r.room} • {r.durationLabel}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      <section className="content-pane">
        {(() => {
          const itemImageUrl = isDisassembly
            ? buildWikiImageUrl(wikiPath, recipe.imageFile)
            : null;
          return (
            <div key={recipe.id} className="animate-content">
              <div className="wiki-header" style={{ marginBottom: 16 }}>
                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                      marginBottom: 6,
                    }}
                  >
                    <span className="tag tag-amber">
                      <FlaskConical size={12} style={{ marginRight: 4, verticalAlign: -1 }} />
                      {PRODUCTION_CATEGORY_LABELS[recipe.category]}
                    </span>
                    <span className="tag">
                      <Clock size={12} style={{ marginRight: 4, verticalAlign: -1 }} />
                      {recipe.durationLabel}
                    </span>
                    {recipe.unlockTask && (
                      <span className="tag">
                        <ScrollText size={12} style={{ marginRight: 4, verticalAlign: -1 }} />
                        Quête : {recipe.unlockTask}
                      </span>
                    )}
                    {recipe.sourceLocation && (
                      <span className="tag">
                        <MapPin size={12} style={{ marginRight: 4, verticalAlign: -1 }} />
                        {recipe.sourceLocation}
                      </span>
                    )}
                  </div>
                  <h1 style={{ margin: 0, fontSize: 24 }}>{recipe.nameFr}</h1>
                  {recipe.nameEn !== recipe.nameFr && (
                    <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>
                      {recipe.nameEn}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, flexWrap: "wrap" }}>
                  {isDisassembly && getDisassemblyTacMapRegions(recipe.sourceLocation).length > 0 && (
                    <button
                      className="btn"
                      onClick={() => setMapModalRecipe(recipe)}
                      title="Ouvrir la carte de la zone (Objets à démonter + Portes barrées uniquement, sans modifier ton onglet TacMap)"
                    >
                      <MapPin size={15} style={{ color: "var(--accent)" }} /> Emplacements
                    </button>
                  )}
                  <button
                    className="btn btn-accent"
                    onClick={() => handleAddAllMaterials(recipe)}
                  >
                    <PlusCircle size={15} /> Ajouter à la To-Do ({activeChar.name})
                  </button>
                </div>
              </div>

              <div
                style={
                  isDisassembly
                    ? {
                        display: "flex",
                        gap: 22,
                        alignItems: "flex-start",
                        flexWrap: "wrap",
                      }
                    : undefined
                }
              >
                {isDisassembly && (
                  <div
                    className="card"
                    style={{
                      width: 380,
                      flexShrink: 0,
                      padding: 14,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      position: "sticky",
                      top: 0,
                    }}
                  >
                    {itemImageUrl && !imgFailed ? (
                      <img
                        src={itemImageUrl}
                        alt={recipe.nameFr}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImgFailed(true)}
                        style={{
                          width: "100%",
                          maxHeight: 360,
                          objectFit: "contain",
                          borderRadius: 8,
                          background: "#0a0c10",
                          padding: 10,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "100%",
                          height: 240,
                          borderRadius: 8,
                          background: "#0a0c10",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 8,
                          color: "var(--muted)",
                          fontSize: 12,
                          textAlign: "center",
                          padding: 12,
                        }}
                      >
                        <ImageOff size={32} />
                        <span>Photo non disponible dans wiki/images/</span>
                      </div>
                    )}
                  </div>
                )}

                <div style={isDisassembly ? { flex: 1, minWidth: 320 } : undefined}>

        {/* Cartes de résumé */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>
              {isDisassembly ? "Valeur totale obtenue" : "Prix de revente"}
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#22c55e" }}>
              {econ.outputValue !== null ? formatUsd(econ.outputValue) : "Non vendable"}
            </div>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>
              Durée & rendement
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "var(--text)" }}>
              {recipe.durationLabel}
            </div>
            {econ.valuePerHour !== null && (
              <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
                ≈ {formatUsd(econ.valuePerHour)} / heure
              </div>
            )}
          </div>
        </div>

        {/* Exigence de quête pour débloquer la recette */}
        {(() => {
          const linked = questByRecipeId.get(recipe.id);
          const linkedQuest = linked?.quest;
          const linkedTree = linked?.tree;
          if (!linkedQuest && !recipe.unlockTask) return null;
          const questKey = linkedQuest ? linkedQuest.id : `recipe_quest:${recipe.id}`;
          const isQuestDone = completedQuestIds.has(questKey);
          const questTitle = linkedQuest ? linkedQuest.titleFr : recipe.unlockTask!;
          const questSubtitle =
            linkedQuest && linkedQuest.titleEn !== linkedQuest.titleFr
              ? linkedQuest.titleEn
              : null;

          return (
            <div
              className="card"
              style={{
                padding: 14,
                marginBottom: 18,
                borderColor: isQuestDone
                  ? "rgba(34, 197, 94, 0.45)"
                  : "rgba(239, 68, 68, 0.4)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      marginBottom: 6,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span>Quête requise ({activeChar.name})</span>
                    <span
                      className={`tag ${isQuestDone ? "tag-green" : "tag-red"}`}
                      style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                    >
                      {isQuestDone ? (
                        <>
                          <CheckCircle2 size={12} /> Terminée
                        </>
                      ) : (
                        <>
                          <AlertTriangle size={12} /> À terminer
                        </>
                      )}
                    </span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>
                    {questTitle}
                    {linkedQuest && (
                      <span
                        style={{
                          fontSize: 12,
                          color: "var(--muted)",
                          fontWeight: 500,
                          marginLeft: 6,
                        }}
                      >
                        ({linkedQuest.trader}
                        {linkedQuest.cashCost
                          ? ` • ${formatUsd(linkedQuest.cashCost)}`
                          : ""}
                        )
                      </span>
                    )}
                  </div>
                  {questSubtitle && (
                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
                      {questSubtitle}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {linkedTree && (
                    <button
                      className="btn btn-sm"
                      onClick={() => setViewMode(linkedTree)}
                      title="Ouvrir l'arbre de quêtes correspondant"
                    >
                      <GitBranch size={13} /> Voir dans l'arbre
                    </button>
                  )}
                  <button
                    className={`btn btn-sm ${isQuestDone ? "btn-green" : "btn-accent"}`}
                    onClick={() => toggleQuestCompleted(questKey)}
                  >
                    {isQuestDone ? (
                      <>
                        <CheckCircle2 size={13} /> Complétée
                      </>
                    ) : (
                      <>
                        <Circle size={13} /> Marquer complétée
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Capacités requises du Repère */}
        {capEntries.length > 0 && (
          <div className="card" style={{ padding: 14, marginBottom: 18 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                marginBottom: 10,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span>Capacités du Repère requises ({activeChar.name})</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {capEntries.map(([capKey, reqVal]) => {
                const meta = CAPABILITY_META[capKey];
                const curVal = capabilities[capKey] ?? 0;
                const ok = curVal >= reqVal;
                return (
                  <span
                    key={capKey}
                    className={`tag ${ok ? "tag-green" : "tag-red"}`}
                    style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                  >
                    {ok ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                    {meta?.shortLabel || capKey} : {curVal}/{reqVal}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Matériaux requis */}
        <div className="card" style={{ padding: 16, marginBottom: 18 }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span>
              {isDisassembly
                ? "Objet source à démonter"
                : `Matériaux requis (${recipe.materials.length})`}
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {recipe.materials.map((mat) => {
              const disSource = !isDisassembly
                ? disassemblyByOutput.get(mat.enName.toLowerCase())
                : undefined;
              const wikiEntry = disSource ? undefined : findWikiEntry(mat);
              const lineTotal = mat.unitPrice !== null ? mat.unitPrice * mat.qty : null;
              return (
                <div key={mat.enName} className="prod-item-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5, color: "var(--text-strong)" }}>
                      <span className="tabular" style={{ color: "var(--accent-hover)", marginRight: 6 }}>
                        {mat.qty}×
                      </span>
                      {mat.frName}
                    </div>
                    {mat.enName !== mat.frName && (
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>
                        {mat.enName}
                      </div>
                    )}
                    {disSource && (
                      <div style={{ fontSize: 11, color: "var(--accent-hover)", marginTop: 2 }}>
                        Démontage : {disSource.nameFr}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ textAlign: "right" }}>
                      <div
                        className="tabular"
                        style={{
                          fontSize: 12,
                          color: "var(--muted)",
                          whiteSpace: "nowrap",
                        }}
                        title="Prix de revente chez le marchand"
                      >
                        <DollarSign
                          size={11}
                          style={{ verticalAlign: -1, marginRight: 1 }}
                        />
                        {lineTotal !== null ? formatUsd(lineTotal) : "N/A"}
                      </div>
                      {mat.qty > 1 && mat.unitPrice !== null && (
                        <div className="tabular" style={{ fontSize: 11, color: "var(--muted)" }}>
                          {formatUsd(mat.unitPrice)} / u
                        </div>
                      )}
                    </div>

                    {disSource ? (
                      <button
                        className="btn btn-sm"
                        title={`Voir l'objet à démonter : ${disSource.nameFr}`}
                        onClick={() => openDisassemblyRecipe(disSource)}
                      >
                        <BookOpen size={13} />
                      </button>
                    ) : wikiEntry ? (
                      <button
                        className="btn btn-sm"
                        title={`Ouvrir ${wikiEntry.name} dans le Wiki`}
                        onClick={() => onOpenWikiEntry(wikiEntry)}
                      >
                        <BookOpen size={13} />
                      </button>
                    ) : null}

                    <button
                      className="btn btn-sm"
                      title={`Ajouter ${mat.frName} à la To-Do`}
                      onClick={() => handleAddSingleMaterial(recipe, mat)}
                    >
                      + To-Do
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Objets produits / obtenus */}
        <div className="card" style={{ padding: 16 }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 12,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <ArrowRight size={15} color="var(--green-bright)" />
            <span>
              {isDisassembly ? "Objets obtenus au démontage" : "Objet produit"}
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {recipe.outputs.map((out) => {
              const wikiEntry = findWikiEntry(out);
              const lineTotal = out.unitPrice !== null ? out.unitPrice * out.qty : null;
              return (
                <div key={out.enName} className="prod-item-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5, color: "var(--text-strong)" }}>
                      <span className="tabular" style={{ color: "var(--green-bright)", marginRight: 6 }}>
                        {out.qty}×
                      </span>
                      {out.frName}
                    </div>
                    {out.enName !== out.frName && (
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>
                        {out.enName}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      className="tabular"
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: lineTotal !== null ? "var(--green-bright)" : "var(--muted)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {lineTotal !== null ? formatUsd(lineTotal) : "Non vendable"}
                    </div>

                    {wikiEntry && (
                      <button
                        className="btn btn-sm"
                        title={`Ouvrir ${wikiEntry.name} dans le Wiki`}
                        onClick={() => onOpenWikiEntry(wikiEntry)}
                      >
                        <BookOpen size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 12 }}>
            Prix de référence issus de gzwitems.com (v0.5 Rogue Ops) — peuvent varier légèrement selon le marchand.
          </div>
        </div>
                </div>
              </div>
            </div>
          );
        })()}
      </section>
    </div>
      )}

      {mapModalRecipe && (
        <DisassemblyMapModal
          recipe={mapModalRecipe}
          regions={getDisassemblyTacMapRegions(mapModalRecipe.sourceLocation)}
          onClose={() => setMapModalRecipe(null)}
        />
      )}
    </div>
  );
});
