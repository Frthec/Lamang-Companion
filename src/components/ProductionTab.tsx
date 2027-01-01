import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  FlaskConical,
  GitBranch,
  ListPlus,
  MapPin,
  Plus,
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
  getDisassemblyTacMapRegions,
  type ProductionCategory,
  type ProductionItemRef,
  type ProductionQuestNode,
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
  const [selectedId, setSelectedId] = useState<string>(PRODUCTION_RECIPES[0].id);
  const [imgFailed, setImgFailed] = useState(false);
  const [mapModalRecipe, setMapModalRecipe] = useState<ProductionRecipe | null>(
    null,
  );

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

  const questByRecipeId = useMemo(() => {
    const map = new Map<
      string,
      { quest: ProductionQuestNode; tree: "lab_tree" | "ws_tree" }
    >();
    for (const q of PRODUCTION_QUEST_TREE) {
      if (q.unlocksRecipeId) map.set(q.unlocksRecipeId, { quest: q, tree: "lab_tree" });
    }
    for (const q of WORKSHOP_QUEST_TREE) {
      if (q.unlocksRecipeId) map.set(q.unlocksRecipeId, { quest: q, tree: "ws_tree" });
    }
    return map;
  }, []);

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
    setSelectedId(recipeId);
  };

  useEffect(() => {
    if (!focusRecipeId) return;
    jumpToRecipe(focusRecipeId);
    onClearFocus();
  }, [focusRecipeId, onClearFocus]);

  useEffect(() => {
    setImgFailed(false);
  }, [selectedId]);

  const filteredRecipes = useMemo(() => {
    const tokens = normalizeSearch(query.trim()).split(/\s+/).filter(Boolean);
    const list = PRODUCTION_RECIPES.filter((r) => {
      if (catFilter !== "ALL" && r.category !== catFilter) return false;
      if (tokens.length === 0) return true;
      const hay = normalizeSearch(
        `${r.nameFr} ${r.nameEn} ${r.unlockTask || ""} ${r.sourceLocation || ""} ${r.materials
          .map((m) => `${m.frName} ${m.enName}`)
          .join(" ")} ${r.outputs.map((o) => `${o.frName} ${o.enName}`).join(" ")}`,
      );
      return tokens.every((t) => hay.includes(t));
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

  const selectedRecipe = useMemo(
    () =>
      filteredRecipes.find((r) => r.id === selectedId) ??
      PRODUCTION_RECIPES.find((r) => r.id === selectedId) ??
      filteredRecipes[0] ??
      PRODUCTION_RECIPES[0],
    [filteredRecipes, selectedId],
  );

  const selectedEcon = useMemo(
    () => computeRecipeEconomics(selectedRecipe),
    [selectedRecipe],
  );
  const isDisassembly = selectedRecipe.category === "ws_disassembly";
  const inspectImgUrl = isDisassembly
    ? getItemImageUrl(selectedRecipe.imageFile)
    : null;
  const capEntries = (Object.entries(selectedRecipe.requiresCapabilities || {}) as [
    HideoutCapabilityKey,
    number,
  ][]);
  const linkedQuestInfo = questByRecipeId.get(selectedRecipe.id);
  const questKey = linkedQuestInfo
    ? linkedQuestInfo.quest.id
    : selectedRecipe.unlockTask
      ? `recipe_quest:${selectedRecipe.id}`
      : null;
  const isQuestDone = questKey ? completedQuestSet.has(questKey) : false;

  const addSingleMaterial = (recipe: ProductionRecipe, mat: ProductionItemRef) => {
    onAddTodo([
      {
        title: mat.frName,
        qty: mat.qty,
        sourceLabel: `Production : ${recipe.nameFr}`,
        category: "Production",
      },
    ]);
  };

  const addAllMaterials = (recipe: ProductionRecipe) => {
    onAddTodo(
      recipe.materials.map((m) => ({
        title: m.frName,
        qty: m.qty,
        sourceLabel: `Production : ${recipe.nameFr}`,
        category: "Production",
      })),
    );
  };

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
        <>
          {/* Keep the new Filters, Search & Sort subbar */}
          <div className="workspace-subbar">
            <div className="filter-toolbar" style={{ marginBottom: 0 }}>
              <div className="chip-row">
                <button
                  className={`chip ${catFilter === "ALL" ? "active" : ""}`}
                  onClick={() => setCatFilter("ALL")}
                >
                  Tout{" "}
                  <span className="chip-count">{PRODUCTION_RECIPES.length}</span>
                </button>
                {(
                  Object.keys(PRODUCTION_CATEGORY_LABELS) as ProductionCategory[]
                ).map((cat) => {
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
                })}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div className="search-box" style={{ width: 240 }}>
                  <Search size={14} className="search-box-icon" />
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Recette, matériau, quête, lieu..."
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
          </div>

          {/* Classic Master-Detail Disposition */}
          <div className="master-detail-layout">
            {/* Left Sidebar List */}
            <aside className="md-sidebar">
              <div className="md-sidebar-scroll">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "4px 8px 6px",
                    fontSize: 11.5,
                    color: "var(--text-muted)",
                  }}
                >
                  <span className="mono">
                    {filteredRecipes.length} recette
                    {filteredRecipes.length > 1 ? "s" : ""}
                  </span>
                  {(query || catFilter !== "ALL") && (
                    <button
                      className="btn btn-ghost btn-xs"
                      onClick={() => {
                        setQuery("");
                        setCatFilter("ALL");
                      }}
                    >
                      Réinitialiser
                    </button>
                  )}
                </div>

                {filteredRecipes.length === 0 ? (
                  <div className="empty-state" style={{ padding: "32px 12px" }}>
                    <p>Aucune recette trouvée.</p>
                  </div>
                ) : (
                  filteredRecipes.map((r) => {
                    const econ = computeRecipeEconomics(r);
                    const isSelected = selectedRecipe.id === r.id;
                    return (
                      <button
                        key={r.id}
                        className={`md-list-row ${isSelected ? "active" : ""}`}
                        onClick={() => setSelectedId(r.id)}
                      >
                        <div className="md-list-row-top">
                          <span className="md-list-row-title">{r.nameFr}</span>
                          {econ.outputValue !== null ? (
                            <span
                              className="mono"
                              style={{
                                fontSize: 11.5,
                                fontWeight: 700,
                                color: "var(--emerald)",
                                flexShrink: 0,
                              }}
                            >
                              {formatUsd(econ.outputValue)}
                            </span>
                          ) : (
                            <span
                              style={{
                                fontSize: 11,
                                color: "var(--text-muted)",
                                flexShrink: 0,
                              }}
                            >
                              Outil
                            </span>
                          )}
                        </div>
                        <div className="md-list-row-sub">
                          {r.room} • {r.durationLabel}
                          {r.sourceLocation ? ` • ${r.sourceLocation}` : ""}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* Right Detail Pane */}
            <div className="md-detail-pane">
              <div key={selectedRecipe.id} className="md-detail-inner">
                {/* Recipe Hero Header */}
                <div className="md-detail-header">
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        flexWrap: "wrap",
                        marginBottom: 6,
                      }}
                    >
                      <span className="tag tag-accent">
                        <FlaskConical size={11} />
                        {PRODUCTION_CATEGORY_LABELS[selectedRecipe.category]}
                      </span>
                      <span className="tag mono">
                        <Clock size={11} />
                        {selectedRecipe.durationLabel}
                      </span>
                      {selectedRecipe.sourceLocation && (
                        <span className="tag">
                          <MapPin size={11} />
                          {selectedRecipe.sourceLocation}
                        </span>
                      )}
                    </div>
                    <h2 className="md-detail-title">{selectedRecipe.nameFr}</h2>
                    {selectedRecipe.nameEn !== selectedRecipe.nameFr && (
                      <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                        {selectedRecipe.nameEn}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    {isDisassembly &&
                      getDisassemblyTacMapRegions(selectedRecipe.sourceLocation)
                        .length > 0 && (
                        <button
                          className="btn btn-sm"
                          onClick={() => setMapModalRecipe(selectedRecipe)}
                        >
                          <MapPin size={14} style={{ color: "var(--accent)" }} />
                          Emplacements
                        </button>
                      )}
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => addAllMaterials(selectedRecipe)}
                    >
                      <ListPlus size={14} />
                      Ajouter à la To-Do ({activeCharacter.name})
                    </button>
                  </div>
                </div>

                {/* Disassembly 2-col split (sticky image + detail cards) OR full width */}
                <div className={isDisassembly ? "prod-disassembly-split" : undefined}>
                  {isDisassembly && inspectImgUrl && !imgFailed && (
                    <div className="prod-inspect-frame">
                      <img
                        src={inspectImgUrl}
                        alt={selectedRecipe.nameFr}
                        loading="lazy"
                        onError={() => setImgFailed(true)}
                        onClick={() =>
                          onOpenLightbox({
                            src: inspectImgUrl,
                            alt: selectedRecipe.nameFr,
                          })
                        }
                        title="Cliquer pour agrandir"
                      />
                      <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        Cliquer sur l'image pour zoomer
                      </span>
                    </div>
                  )}

                  <div
                    style={{
                      flex: 1,
                      minWidth: isDisassembly ? 300 : undefined,
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                    }}
                  >
                    {/* Summary Stat Tiles */}
                    <div className="detail-stat-grid">
                      <div className="detail-stat-tile">
                        <span className="detail-stat-label">
                          {isDisassembly
                            ? "Valeur totale obtenue"
                            : "Prix de revente"}
                        </span>
                        <span
                          className={`detail-stat-value ${
                            selectedEcon.outputValue !== null ? "emerald" : ""
                          }`}
                        >
                          {selectedEcon.outputValue !== null
                            ? formatUsd(selectedEcon.outputValue)
                            : "Non vendable"}
                        </span>
                      </div>

                      <div className="detail-stat-tile">
                        <span className="detail-stat-label">
                          Durée & rendement
                        </span>
                        <span className="detail-stat-value">
                          {selectedRecipe.durationLabel}
                        </span>
                        {selectedEcon.valuePerHour !== null && (
                          <span
                            className="mono"
                            style={{ fontSize: 11.5, color: "var(--text-muted)" }}
                          >
                            ≈ {formatUsd(selectedEcon.valuePerHour)} / heure
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Required Quest Card */}
                    {questKey && (
                      <div
                        className={`detail-card ${
                          isQuestDone ? "emerald" : "crimson"
                        }`}
                      >
                        <div className="detail-card-head">
                          <div>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 7,
                                marginBottom: 4,
                              }}
                            >
                              <span className="detail-card-title">
                                Quête requise ({activeCharacter.name})
                              </span>
                              <span
                                className={`tag ${
                                  isQuestDone ? "tag-emerald" : "tag-crimson"
                                }`}
                              >
                                {isQuestDone ? (
                                  <>
                                    <CheckCircle2 size={11} /> Terminée
                                  </>
                                ) : (
                                  <>
                                    <AlertTriangle size={11} /> À terminer
                                  </>
                                )}
                              </span>
                            </div>

                            <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                              {linkedQuestInfo
                                ? linkedQuestInfo.quest.titleFr
                                : selectedRecipe.unlockTask}
                              {linkedQuestInfo && (
                                <span
                                  style={{
                                    color: "var(--text-muted)",
                                    fontWeight: 400,
                                    marginLeft: 6,
                                    fontSize: 12,
                                  }}
                                >
                                  ({linkedQuestInfo.quest.trader}
                                  {linkedQuestInfo.quest.cashCost
                                    ? ` • ${formatUsd(linkedQuestInfo.quest.cashCost)}`
                                    : ""}
                                  )
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {linkedQuestInfo && (
                              <button
                                className="btn btn-sm"
                                onClick={() => setViewMode(linkedQuestInfo.tree)}
                              >
                                <GitBranch size={13} />
                                Voir dans l'arbre
                              </button>
                            )}
                            <button
                              className={`btn btn-sm ${
                                isQuestDone ? "btn-emerald" : "btn-primary"
                              }`}
                              onClick={() => toggleQuest(questKey)}
                            >
                              {isQuestDone ? (
                                <>
                                  <Check size={13} /> Complétée
                                </>
                              ) : (
                                "Marquer complétée"
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Required Hideout Capabilities */}
                    {capEntries.length > 0 && (
                      <div className="detail-card">
                        <span className="detail-card-title">
                          Capacités du Repère requises ({activeCharacter.name})
                        </span>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                          {capEntries.map(([capKey, reqVal]) => {
                            const meta = CAPABILITY_META[capKey];
                            const curVal = caps[capKey] ?? 0;
                            const ok = curVal >= reqVal;
                            return (
                              <span
                                key={capKey}
                                className={`tag mono ${
                                  ok ? "tag-emerald" : "tag-crimson"
                                }`}
                              >
                                {ok ? (
                                  <CheckCircle2 size={12} />
                                ) : (
                                  <AlertTriangle size={12} />
                                )}
                                {meta.shortLabel} : {curVal}/{reqVal}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Materials Required / Source Item */}
                    <div className="detail-card">
                      <span className="detail-card-title">
                        {isDisassembly
                          ? "Objet source à démonter"
                          : `Matériaux requis (${selectedRecipe.materials.length})`}
                      </span>

                      {selectedRecipe.materials.map((mat) => {
                        const disSource = !isDisassembly
                          ? disassemblyByOutput.get(mat.enName.toLowerCase())
                          : undefined;
                        const lineTotal =
                          mat.unitPrice !== null ? mat.unitPrice * mat.qty : null;

                        return (
                          <div key={mat.enName} className="detail-item-row">
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600, fontSize: 13 }}>
                                <span
                                  className="mono"
                                  style={{ color: "var(--accent)", marginRight: 6 }}
                                >
                                  {mat.qty}×
                                </span>
                                {mat.frName}
                              </div>
                              {mat.enName !== mat.frName && (
                                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                                  {mat.enName}
                                </div>
                              )}
                              {disSource && (
                                <div
                                  style={{
                                    fontSize: 11,
                                    color: "var(--accent)",
                                    marginTop: 2,
                                  }}
                                >
                                  Obtenu par démontage : {disSource.nameFr}
                                </div>
                              )}
                            </div>

                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                flexShrink: 0,
                              }}
                            >
                              <div style={{ textAlign: "right" }}>
                                <div
                                  className="mono"
                                  style={{ fontSize: 12, color: "var(--text-secondary)" }}
                                >
                                  {lineTotal !== null ? formatUsd(lineTotal) : "N/A"}
                                </div>
                                {mat.qty > 1 && mat.unitPrice !== null && (
                                  <div
                                    className="mono"
                                    style={{ fontSize: 10.5, color: "var(--text-muted)" }}
                                  >
                                    {formatUsd(mat.unitPrice)} / u
                                  </div>
                                )}
                              </div>

                              {disSource ? (
                                <button
                                  className="btn btn-xs"
                                  onClick={() => jumpToRecipe(disSource.id)}
                                  title={`Voir le démontage : ${disSource.nameFr}`}
                                >
                                  <Wrench size={12} />
                                </button>
                              ) : (
                                <button
                                  className="btn btn-ghost btn-icon btn-xs"
                                  onClick={() => onOpenWiki(mat.enName)}
                                  title="Ouvrir dans le Wiki"
                                >
                                  <BookOpen size={13} />
                                </button>
                              )}

                              <button
                                className="btn btn-xs"
                                onClick={() => addSingleMaterial(selectedRecipe, mat)}
                              >
                                <Plus size={11} /> To-Do
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Outputs */}
                    <div className="detail-card">
                      <span className="detail-card-title">
                        <ArrowRight size={14} style={{ color: "var(--emerald)" }} />
                        {isDisassembly
                          ? "Objets obtenus au démontage"
                          : "Objet produit"}
                      </span>

                      {selectedRecipe.outputs.map((out) => {
                        const lineTotal =
                          out.unitPrice !== null ? out.unitPrice * out.qty : null;
                        return (
                          <div key={out.enName} className="detail-item-row">
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600, fontSize: 13 }}>
                                <span
                                  className="mono"
                                  style={{ color: "var(--emerald)", marginRight: 6 }}
                                >
                                  {out.qty}×
                                </span>
                                {out.frName}
                              </div>
                              {out.enName !== out.frName && (
                                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                                  {out.enName}
                                </div>
                              )}
                            </div>

                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                flexShrink: 0,
                              }}
                            >
                              <span
                                className="mono"
                                style={{
                                  fontWeight: 700,
                                  fontSize: 13.5,
                                  color:
                                    lineTotal !== null
                                      ? "var(--emerald)"
                                      : "var(--text-muted)",
                                }}
                              >
                                {lineTotal !== null
                                  ? formatUsd(lineTotal)
                                  : "Non vendable"}
                              </span>
                              <button
                                className="btn btn-ghost btn-icon btn-xs"
                                onClick={() => onOpenWiki(out.enName)}
                                title="Ouvrir dans le Wiki"
                              >
                                <BookOpen size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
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
