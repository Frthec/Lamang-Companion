import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  CheckSquare,
  Layers,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { CharacterProfile, TodoItem, WikiEntryMeta } from "../types";
import type { ToastNotice } from "../App";
import { getTodoCharacterId, mergeDuplicateTodos } from "../data/hideoutData";
import { normalizeSearch } from "../utils/search";

interface TodoTabProps {
  activeCharacter: CharacterProfile;
  todos: TodoItem[];
  onSaveTodos: (items: TodoItem[]) => void;
  wikiByName: Map<string, WikiEntryMeta>;
  onOpenWiki: (query: string) => void;
  onToast: (msg: string, tone?: ToastNotice["tone"]) => void;
}

type TodoFilter = "open" | "done" | "all";

export function TodoTab({
  activeCharacter,
  todos,
  onSaveTodos,
  wikiByName,
  onOpenWiki,
  onToast,
}: TodoTabProps) {
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState(1);
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState<TodoFilter>("open");
  const [query, setQuery] = useState("");

  const charTodos = useMemo(
    () => todos.filter((t) => getTodoCharacterId(t) === activeCharacter.id),
    [todos, activeCharacter.id],
  );

  const openCount = useMemo(
    () => charTodos.filter((t) => !t.done).length,
    [charTodos],
  );
  const doneCount = charTodos.length - openCount;

  const visibleTodos = useMemo(() => {
    const q = normalizeSearch(query.trim());
    return charTodos.filter((t) => {
      if (filter === "open" && t.done) return false;
      if (filter === "done" && !t.done) return false;
      if (!q) return true;
      return normalizeSearch(
        `${t.title} ${t.note || ""} ${t.category || ""}`,
      ).includes(q);
    });
  }, [charTodos, filter, query]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    const safeTarget = Math.max(1, Math.floor(Number(target) || 1));
    const wikiMatch = wikiByName.get(clean.toLowerCase());
    const newItem: TodoItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: clean,
      mode: activeCharacter.mode,
      characterId: activeCharacter.id,
      current: 0,
      target: safeTarget,
      done: false,
      note: note.trim() || undefined,
      category: wikiMatch?.category || "Manuel",
      relativeEntryPath: wikiMatch?.relativePath,
      createdAt: Date.now(),
    };
    onSaveTodos([newItem, ...todos]);
    setTitle("");
    setTarget(1);
    setNote("");
  };

  const updateItem = (id: string, patch: Partial<TodoItem>) => {
    onSaveTodos(todos.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const adjustQty = (item: TodoItem, nextCurrent: number) => {
    const safe = Math.max(0, Math.min(item.target, nextCurrent));
    updateItem(item.id, {
      current: safe,
      done: safe >= item.target,
    });
  };

  const toggleDone = (item: TodoItem) => {
    const nextDone = !item.done;
    updateItem(item.id, {
      done: nextDone,
      current: nextDone ? item.target : Math.min(item.current, Math.max(0, item.target - 1)),
    });
  };

  const removeItem = (id: string) => {
    onSaveTodos(todos.filter((t) => t.id !== id));
  };

  const handleMergeDuplicates = () => {
    const { merged, mergedCount } = mergeDuplicateTodos(todos);
    if (mergedCount === 0) {
      onToast("Aucun doublon à fusionner");
      return;
    }
    onSaveTodos(merged);
    onToast(`${mergedCount} doublon(s) fusionné(s)`, "success");
  };

  const handleClearDone = () => {
    if (doneCount === 0) return;
    onSaveTodos(
      todos.filter(
        (t) => !(t.done && getTodoCharacterId(t) === activeCharacter.id),
      ),
    );
    onToast(`${doneCount} objectif(s) terminé(s) supprimé(s)`);
  };

  return (
    <section className="workspace">
      <header className="workspace-header">
        <div className="workspace-title-group">
          <h1 className="workspace-title">To-Do & Loot</h1>
          <span className="workspace-subtitle">
            {openCount} en cours • {doneCount} terminé{doneCount > 1 ? "s" : ""} •{" "}
            {activeCharacter.name} ({activeCharacter.mode})
          </span>
        </div>

        <div className="workspace-actions">
          <button className="btn btn-sm" onClick={handleMergeDuplicates}>
            <Layers size={13} />
            Fusionner doublons
          </button>
          <button
            className="btn btn-sm"
            disabled={doneCount === 0}
            onClick={handleClearDone}
          >
            <Trash2 size={13} />
            Effacer terminés
          </button>
        </div>
      </header>

      <div className="scroll-body">
        <div className="todo-container">
          {/* Quick Add Bar */}
          <form className="todo-composer" onSubmit={handleAdd}>
            <input
              type="text"
              className="field-input"
              style={{ flex: "2 1 220px" }}
              placeholder="Ajouter un objet, matériau ou objectif..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <input
              type="text"
              className="field-input"
              style={{ flex: "1 1 160px" }}
              placeholder="Note / source (optionnel)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Qté</span>
              <input
                type="number"
                min={1}
                max={999}
                className="field-input mono"
                style={{ width: 68, textAlign: "center" }}
                value={target}
                onChange={(e) => setTarget(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              <Plus size={14} />
              Ajouter
            </button>
          </form>

          {/* Filter & Search Bar */}
          <div className="filter-toolbar" style={{ marginBottom: 0 }}>
            <div className="segmented">
              <button
                className={`segmented-btn ${filter === "open" ? "active" : ""}`}
                onClick={() => setFilter("open")}
              >
                À faire ({openCount})
              </button>
              <button
                className={`segmented-btn ${filter === "done" ? "active" : ""}`}
                onClick={() => setFilter("done")}
              >
                Terminés ({doneCount})
              </button>
              <button
                className={`segmented-btn ${filter === "all" ? "active" : ""}`}
                onClick={() => setFilter("all")}
              >
                Tout ({charTodos.length})
              </button>
            </div>

            <div className="search-box" style={{ width: 240 }}>
              <Search size={14} className="search-box-icon" />
              <input
                type="text"
                className="field-input"
                placeholder="Filtrer la liste..."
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

          {/* List */}
          {visibleTodos.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <CheckSquare size={22} />
              </div>
              <h3>
                {charTodos.length === 0
                  ? "Ta liste de loot est vide"
                  : "Aucun élément dans ce filtre"}
              </h3>
              <p>
                Ajoute des objectifs ici ou envoie directement tes matériaux manquants depuis le Repère, le Wiki, la Production ou l'Armurerie.
              </p>
            </div>
          ) : (
            <div className="todo-list">
              {visibleTodos.map((item) => {
                const pct =
                  item.target > 0
                    ? Math.min(100, Math.round((item.current / item.target) * 100))
                    : 0;
                const canOpenWiki =
                  Boolean(item.relativeEntryPath) ||
                  wikiByName.has(item.title.toLowerCase());

                return (
                  <div
                    key={item.id}
                    className={`todo-row ${item.done ? "done" : ""}`}
                  >
                    <button
                      type="button"
                      className={`check-box ${item.done ? "checked" : ""}`}
                      onClick={() => toggleDone(item)}
                      aria-label={`Marquer ${item.title}`}
                    >
                      {item.done && <Check size={12} strokeWidth={3} />}
                    </button>

                    <div className="todo-main">
                      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                        <span className="todo-title">{item.title}</span>
                        {item.category && (
                          <span className="tag" style={{ fontSize: 10 }}>
                            {item.category}
                          </span>
                        )}
                      </div>
                      {item.note && <div className="todo-note">{item.note}</div>}
                      {item.target > 1 && (
                        <div className="progress-track" style={{ maxWidth: 260, marginTop: 2 }}>
                          <div
                            className={`progress-fill ${item.done ? "emerald" : ""}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                      {canOpenWiki && (
                        <button
                          className="btn btn-ghost btn-icon btn-sm"
                          onClick={() =>
                            onOpenWiki(item.relativeEntryPath || item.title)
                          }
                          title="Ouvrir la fiche Wiki"
                        >
                          <BookOpen size={14} />
                        </button>
                      )}

                      {item.target > 1 && (
                        <div className="req-controls">
                          <button
                            className="qty-btn"
                            disabled={item.current <= 0}
                            onClick={() => adjustQty(item, item.current - 1)}
                          >
                            <Minus size={11} />
                          </button>
                          <span className="qty-readout">
                            {item.current}/{item.target}
                          </span>
                          <button
                            className="qty-btn"
                            disabled={item.current >= item.target}
                            onClick={() => adjustQty(item, item.current + 1)}
                          >
                            <Plus size={11} />
                          </button>
                        </div>
                      )}

                      <button
                        className="btn btn-ghost btn-icon btn-sm"
                        onClick={() => removeItem(item.id)}
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
