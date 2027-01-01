import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  FlaskConical,
  GitBranch,
  ListPlus,
  MapPin,
  Search,
  Wrench,
  X,
} from "lucide-react";
import type { CharacterProfile } from "../types";
import type { LightboxImage, ToastNotice } from "../App";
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
  PRODUCTION_RECIPES,
  WORKSHOP_QUEST_TREE,
  computeRecipeEconomics,
  formatUsd,
  type ProductionCategory,
  type ProductionRecipe,
} from "../data/productionData";
import { normalizeSearch } from "../utils/search";
import { getItemImageUrl } from "../utils/gzwBridge";
import { ProductionTreeView } from "./ProductionTreeView";
import { DisassemblyMapModal } from "./DisassemblyMapModal";

interface ProductionTabProps {
  activeCharacter: CharacterProfile;
  hideoutState: HideoutState;
  productionQuests: Record<string, string[]>;
  onSaveProductionQuests: (next: Record<string, string[]>) => void;
  onAddTodo: (
    entries: {
      title: string;
      qty: number;
      sourceLabel?: string;
      category?: string;
    }[],
  ) => void;
  onOpenWiki: (query: string) => void;
  onOpenLightbox: (img: LightboxImage) => void;
  focusRecipeId: string | null;
  onClearFocus: () => void;
  onToast: (msg: string, tone?: ToastNotice["tone"]) => void;
}

type ViewMode = "recipes" | "lab_tree" | "ws_tree";
type SortMode = "category" | "value_desc" | "rate_desc" | "duration_asc";

export function ProductionTab({
  activeCharacter,
  hideoutState,
  productionQuests,
  onSaveProductionQuests,
  onAddTodo,
  onOpenWiki,
  onOpenLightbox,
  focusRecipeId,
  onClearFocus,
  onToast,
}: ProductionTabProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("recipes");
  const [catFilter, setCatFilter] = useState<"ALL" | ProductionCategory>("ALL");
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("category");
  const [flashRecipe, setFlashRecipe] = useState<string | null>(null);
  const [mapModalRecipe, setMapModalRecipe] = useState<ProductionRecipe | null>(
    null,
  );
  const recipeRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const charHideout = useMemo(
    () => hideoutState[activeCharacter.id] || createEmptyCharacterHideout(),
    [hideoutState, activeCharacter.id],
  );
  const { caps } = useMemo(
    () => computeHideoutCapabilities(charHideout),
    [charHideout],
  );

  const completedQuestSet = useMemo(
    () => new Set(productionQuests[activeCharacter.id] || []),
    [productionQuests, activeCharacter.id],
  );

  // Map recipeId -> quest completed status
  const questByUnlockedRecipe = useMemo(() => {
    const map = new Map<string, string>();
    for (const q of [...PRODUCTION_QUEST_TREE, ...WORKSHOP_QUEST_TREE]) {
      if (q.unlocksRecipeId) {
        map.set(q.unlocksRecipeId, q.id);
      }
    }
    return map;
  }, []);

  const toggleQuest = (questId: string) => {
    const prev = productionQuests[activeCharacter.id] || [];
    const exists = prev.includes(questId);
    const nextList = exists
      ? prev.filter((id) => id !== questId)
      : [...prev, questId];
    onSaveProductionQuests({
      ...productionQuests,
      [activeCharacter.id]: nextList,
    });
  };

  const jumpToRecipe = (recipeId: string) => {
    setViewMode("recipes");
    setCatFilter("ALL");
    setQuery("");
    setFlashRecipe(recipeId);
    window.setTimeout(() => {
      recipeRefs.current[recipeId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 80);
    window.setTimeout(() => setFlashRecipe(null), 1900);
  };

  useEffect(() => {
    if (!focusRecipeId) return;
    jumpToRecipe(focusRecipeId);
    onClearFocus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRecipeId]);

  const filteredRecipes = useMemo(() => {
    const q = normalizeSearch(query.trim());
    const list = PRODUCTION_RECIPES.filter((r) => {
      if (catFilter !== "ALL" && r.category !== catFilter) return false;
      if (!q) return true;
      const hay = normalizeSearch(
        `${r.nameFr} ${r.nameEn} ${r.unlockTask || ""} ${r.sourceLocation || ""} ${r.materials
          .map((m) => `${m.frName} ${m.enName}`)
          .join(" ")} ${r.outputs.map((o) => `${o.frName} ${o.enName}`).join(" ")}`,
      );
      return hay.includes(q);
    });

    if (sortMode === "category") return list;
    return [...list].sort((a, b) => {
      const ea = computeRecipeEconomics(a);
      const eb = computeRecipeEconomics(b);
      if (sortMode === "value_desc") {
        return (eb.outputValue ?? -1) - (ea.outputValue ?? -1);
      }
      if (sortMode === "rate_desc") {
        return (eb.valuePerHour ?? -1) - (ea.valuePerHour ?? -1);
      }
      return a.durationMinutes - b.durationMinutes;
    });
  }, [catFilter, query, sortMode]);

  return (
    <section className="workspace">
      <header className="workspace-header">
        <div className="workspace-title-group">
          <h1 className="workspace-title">Production & Démontage</h1>
          <span className="workspace-subtitle">
            {PRODUCTION_RECIPES.length} recettes • Arbres Laboratoire & Atelier
          </span>
        </div>

        <div className="segmented">
          <button
            className={`segmented-btn ${viewMode === "recipes" ? "active" : ""}`}
            onClick={() => setViewMode("recipes")}
          >
            <FlaskConical size={13} />
            Recettes ({PRODUCTION_RECIPES.length})
          </button>
          <button
            className={`segmented-btn ${viewMode === "lab_tree" ? "active" : ""}`}
            onClick={() => setViewMode("lab_tree")}
          >
            <GitBranch size={13} />
            Arbre Labo ({PRODUCTION_QUEST_TREE.length})
          </button>
          <button
            className={`segmented-btn ${viewMode === "ws_tree" ? "active" : ""}`}
            onClick={() => setViewMode("ws_tree")}
          >
            <Wrench size={13} />
            Arbre Atelier ({WORKSHOP_QUEST_TREE.length})
          </button>
        </div>
      </header>

      {viewMode === "lab_tree" && (
        <ProductionTreeView
          title="Arbre de quêtes — Laboratoire"
          nodes={PRODUCTION_QUEST_TREE}
          completedIds={completedQuestSet}
          caps={caps}
          onToggleQuest={toggleQuest}
          onJumpToRecipe={jumpToRecipe}
        />
      )}

      {viewMode === "ws_tree" && (
        <ProductionTreeView
          title="Arbre de quêtes — Atelier électronique"
          nodes={WORKSHOP_QUEST_TREE}
          completedIds={completedQuestSet}
          caps={caps}
          onToggleQuest={toggleQuest}
          onJumpToRecipe={jumpToRecipe}
        />
      )}

      {viewMode === "recipes" && (
        <div className="scroll-body">
          <div className="filter-toolbar">
            <div className="chip-row">
              <button
                className={`chip ${catFilter === "ALL" ? "active" : ""}`}
                onClick={() => setCatFilter("ALL")}
              >
                Tout <span className="chip-count">{PRODUCTION_RECIPES.length}</span>
              </button>
              {(Object.keys(PRODUCTION_CATEGORY_LABELS) as ProductionCategory[]).map(
                (cat) => {
                  const count = PRODUCTION_RECIPES.filter(
                    (r) => r.category === cat,
                  ).length;
                  return (
                    <button
                      key={cat}
                      className={`chip ${catFilter === cat ? "active" : ""}`}
                      onClick={() => setCatFilter(cat)}
                    >
                      <span>{PRODUCTION_CATEGORY_LABELS[cat]}</span>
                      <span className="chip-count">{count}</span>
                    </button>
                  );
                },
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div className="search-box" style={{ width: 240 }}>
                <Search size={14} className="search-box-icon" />
                <input
                  type="text"
                  className="field-input"
                  placeholder="Recette, matériau, lieu..."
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

              <select
                className="field-select"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Trier les recettes"
              >
                <option value="category">Tri : Catégorie</option>
                <option value="value_desc">Tri : Valeur de vente ↓</option>
                <option value="rate_desc">Tri : Rendement / heure ↓</option>
                <option value="duration_asc">Tri : Durée ↑</option>
              </select>
            </div>
          </div>

          <div className="recipe-grid">
            {filteredRecipes.map((recipe) => {
              const econ = computeRecipeEconomics(recipe);
              const imgUrl = getItemImageUrl(recipe.imageFile);
              const capEntries = Object.entries(
                recipe.requiresCapabilities || {},
              ) as [HideoutCapabilityKey, number][];
              const linkedQuestId = questByUnlockedRecipe.get(recipe.id);
              const questDone = linkedQuestId
                ? completedQuestSet.has(linkedQuestId)
                : false;

              return (
                <div
                  key={recipe.id}
                  ref={(el) => {
                    recipeRefs.current[recipe.id] = el;
                  }}
                  className={`recipe-card ${
                    flashRecipe === recipe.id ? "flash-focus" : ""
                  }`}
                >
                  <div className="recipe-head">
                    {imgUrl && (
                      <div
                        className="recipe-thumb"
                        onClick={() =>
                          onOpenLightbox({ src: imgUrl, alt: recipe.nameFr })
                        }
                        title="Cliquer pour agrandir"
                      >
                        <img
                          src={imgUrl}
                          alt={recipe.nameFr}
                          loading="lazy"
                          onError={(e) => {
                            (e.currentTarget.parentElement as HTMLElement).style.display =
                              "none";
                          }}
                        />
                      </div>
                    )}

                    <div className="recipe-head-info">
                      <div style={{ display: "flex", gap: 5, marginBottom: 4, flexWrap: "wrap" }}>
                        <span className="tag" style={{ fontSize: 10 }}>
                          {PRODUCTION_CATEGORY_LABELS[recipe.category]}
                        </span>
                        <span className="tag mono" style={{ fontSize: 10 }}>
                          <Clock size={10} />
                          {recipe.durationLabel}
                        </span>
                      </div>
                      <h2 className="recipe-title">{recipe.nameFr}</h2>
                      {recipe.nameFr !== recipe.nameEn && (
                        <div className="recipe-sub">{recipe.nameEn}</div>
                      )}
                    </div>

                    <div className="recipe-econ">
                      {econ.outputValue !== null ? (
                        <>
                          <span className="recipe-price">
                            {formatUsd(econ.outputValue)}
                          </span>
                          {econ.valuePerHour !== null && (
                            <span className="recipe-rate">
                              {formatUsd(econ.valuePerHour)}/h
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="tag">Outil</span>
                      )}
                    </div>
                  </div>

                  <div className="recipe-body">
                    {(recipe.unlockTask || capEntries.length > 0) && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                        {recipe.unlockTask && (
                          <span
                            className={`tag ${questDone ? "tag-emerald" : "tag-accent"}`}
                            style={{ fontSize: 10.5 }}
                          >
                            {questDone && <Check size={10} />}
                            {recipe.unlockTask}
                          </span>
                        )}
                        {capEntries.map(([k, req]) => {
                          const have = caps[k] || 0;
                          const met = have >= req;
                          return (
                            <span
                              key={k}
                              className={`tag ${met ? "tag-emerald" : "tag-crimson"}`}
                              style={{ fontSize: 10.5 }}
                            >
                              {met ? <Check size={10} /> : <AlertTriangle size={10} />}
                              {CAPABILITY_META[k].shortLabel} {have}/{req}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    <div className="recipe-flow">
                      <div className="recipe-io-box">
                        <span className="recipe-io-label">
                          {recipe.category === "ws_disassembly"
                            ? "Objet source"
                            : "Matériaux"}
                        </span>
                        {recipe.materials.map((m) => (
                          <div key={m.enName} className="recipe-io-item">
                            <button
                              type="button"
                              className="recipe-io-link"
                              onClick={() => onOpenWiki(m.enName)}
                              title={`Ouvrir ${m.frName} dans le Wiki`}
                            >
                              <span>
                                {m.qty > 1 ? `${m.qty}× ` : ""}
                                {m.frName}
                              </span>
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="recipe-flow-arrow">
                        <ArrowRight size={15} />
                      </div>

                      <div className="recipe-io-box">
                        <span className="recipe-io-label">Résultat</span>
                        {recipe.outputs.map((o) => (
                          <div key={o.enName} className="recipe-io-item">
                            <button
                              type="button"
                              className="recipe-io-link"
                              onClick={() => onOpenWiki(o.enName)}
                              title={`Ouvrir ${o.frName} dans le Wiki`}
                            >
                              <span>
                                {o.qty > 1 ? `${o.qty}× ` : ""}
                                {o.frName}
                              </span>
                            </button>
                            {o.unitPrice !== null && (
                              <span
                                className="mono"
                                style={{ fontSize: 11, color: "var(--emerald)" }}
                              >
                                {formatUsd(o.unitPrice * o.qty)}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="recipe-foot">
                    <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                      {recipe.sourceLocation ? (
                        <button
                          className="btn btn-sm"
                          onClick={() => setMapModalRecipe(recipe)}
                        >
                          <MapPin size={13} style={{ color: "var(--accent)" }} />
                          <span>{recipe.sourceLocation}</span>
                        </button>
                      ) : (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => onOpenWiki(recipe.nameEn)}
                        >
                          <BookOpen size={13} />
                          Wiki
                        </button>
                      )}
                    </div>

                    <button
                      className="btn btn-sm"
                      onClick={() =>
                        onAddTodo(
                          recipe.materials.map((m) => ({
                            title: m.frName,
                            qty: m.qty,
                            sourceLabel: recipe.nameFr,
                            category: "Production",
                          })),
                        )
                      }
                    >
                      <ListPlus size={13} />
                      Matériaux → To-Do
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mapModalRecipe && (
        <DisassemblyMapModal
          recipe={mapModalRecipe}
          onClose={() => setMapModalRecipe(null)}
          onToast={onToast}
        />
      )}
    </section>
  );
}
