import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Plus,
  Minus,
  Trash2,
  Layers,
  BookOpen,
  CheckCheck,
  ClipboardList,
} from "lucide-react";
import type { CharacterProfile, TodoItem, WikiEntryMeta } from "../types";
import { getTodoCharacterId, mergeDuplicateTodos, normalizeHideoutItemName } from "../data/hideoutData";

interface TodoTabProps {
  todos: TodoItem[];
  activeChar: CharacterProfile;
  characters: CharacterProfile[];
  onSaveTodos: (next: TodoItem[]) => void;
  wikiByRelPath: Map<string, WikiEntryMeta>;
  onOpenWikiEntry: (entry: WikiEntryMeta) => void;
  notify: (msg: string) => void;
}

export function TodoTab({
  todos,
  activeChar,
  characters,
  onSaveTodos,
  wikiByRelPath,
  onOpenWikiEntry,
  notify,
}: TodoTabProps) {
  const [filterMode, setFilterMode] = useState<"CURRENT" | "ALL">("CURRENT");
  const [statusFilter, setStatusFilter] = useState<"OPEN" | "ALL" | "DONE">("OPEN");
  const [title, setTitle] = useState("");
  const [targetStr, setTargetStr] = useState("1");
  const [note, setNote] = useState("");

  const scopedTodos = useMemo(() => {
    if (filterMode === "ALL") return todos;
    return todos.filter((t) => getTodoCharacterId(t) === activeChar.id);
  }, [todos, filterMode, activeChar.id]);

  const counts = useMemo(() => {
    const open = scopedTodos.filter((t) => !t.done).length;
    const done = scopedTodos.length - open;
    const pct = scopedTodos.length > 0 ? Math.round((done / scopedTodos.length) * 100) : 0;
    return { open, done, total: scopedTodos.length, pct };
  }, [scopedTodos]);

  const filtered = useMemo(() => {
    return scopedTodos.filter((t) => {
      if (statusFilter === "OPEN" && t.done) return false;
      if (statusFilter === "DONE" && !t.done) return false;
      return true;
    });
  }, [scopedTodos, statusFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    const target = Math.max(1, parseInt(targetStr, 10) || 1);
    const newItem: TodoItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: normalizeHideoutItemName(clean),
      mode: activeChar.mode,
      characterId: activeChar.id,
      current: 0,
      target,
      done: false,
      note: note.trim() || undefined,
      createdAt: Date.now(),
    };
    const { merged } = mergeDuplicateTodos([newItem, ...todos]);
    onSaveTodos(merged);
    setTitle("");
    setTargetStr("1");
    setNote("");
    notify(`Ajouté / regroupé : ${newItem.title}`);
  };

  const adjust = (item: TodoItem, delta: number) => {
    const nextCur = Math.max(0, item.current + delta);
    const nextDone = nextCur >= item.target;
    onSaveTodos(
      todos.map((t) =>
        t.id === item.id ? { ...t, current: nextCur, done: nextDone } : t,
      ),
    );
  };

  const toggleDone = (item: TodoItem) => {
    const nextDone = !item.done;
    onSaveTodos(
      todos.map((t) =>
        t.id === item.id
          ? {
              ...t,
              done: nextDone,
              current: nextDone
                ? Math.max(t.current, t.target)
                : Math.min(t.current, Math.max(0, t.target - 1)),
            }
          : t,
      ),
    );
  };

  const cycleItemCharacter = (item: TodoItem) => {
    if (characters.length <= 1) return;
    const curId = getTodoCharacterId(item);
    const idx = characters.findIndex((c) => c.id === curId);
    const nextChar = characters[(idx + 1) % characters.length];
    onSaveTodos(
      todos.map((t) =>
        t.id === item.id
          ? { ...t, characterId: nextChar.id, mode: nextChar.mode }
          : t,
      ),
    );
  };

  const removeItem = (id: string) => {
    onSaveTodos(todos.filter((t) => t.id !== id));
  };

  const handleMerge = () => {
    const { merged, mergedCount } = mergeDuplicateTodos(todos);
    onSaveTodos(merged);
    notify(
      mergedCount > 0
        ? `${mergedCount} doublon(s) regroupé(s)`
        : "Aucun doublon à regrouper",
    );
  };

  const clearDone = () => {
    if (filterMode === "CURRENT") {
      onSaveTodos(
        todos.filter(
          (t) => !(t.done && getTodoCharacterId(t) === activeChar.id),
        ),
      );
      notify(`Tâches terminées supprimées (${activeChar.name})`);
    } else {
      onSaveTodos(todos.filter((t) => !t.done));
      notify("Toutes les tâches terminées ont été supprimées");
    }
  };

  return (
    <div className="todo-layout">
      {/* Progress Overview */}
      <div className="todo-summary-bar">
        <div>
          <h1 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>
            Liste To-Do {filterMode === "CURRENT" ? `— ${activeChar.name}` : "— Tous les personnages"}
          </h1>
          <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 3 }}>
            Regroupe automatiquement les matériaux du Repère, de la Production et de l'Armurerie.
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="tag tag-amber tabular">{counts.open} à faire</span>
          <span className="tag tag-green tabular">{counts.done} terminée(s)</span>
          {counts.total > 0 && (
            <div style={{ width: 120 }}>
              <div className="progress-bar" style={{ marginTop: 0 }}>
                <div
                  className={`progress-fill ${counts.pct >= 100 ? "full" : ""}`}
                  style={{ width: `${counts.pct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Form */}
      <form onSubmit={handleAdd} className="card todo-add-form">
        <input
          className="input"
          placeholder={`Nouvel item ou tâche pour ${activeChar.name} (${activeChar.mode})...`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          className="input tabular"
          type="number"
          min={1}
          value={targetStr}
          onChange={(e) => setTargetStr(e.target.value)}
          title="Quantité requise"
        />
        <input
          className="input"
          placeholder="Note (ex. Quête ou Établi)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <button type="submit" className="btn btn-accent">
          <Plus size={14} /> Ajouter
        </button>
      </form>

      {/* Segmented Toolbar */}
      <div className="todo-toolbar">
        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${filterMode === "CURRENT" ? "active" : ""}`}
            onClick={() => setFilterMode("CURRENT")}
          >
            {activeChar.name} ({activeChar.mode})
          </button>
          <button
            type="button"
            className={`seg-btn ${filterMode === "ALL" ? "active" : ""}`}
            onClick={() => setFilterMode("ALL")}
          >
            Tous les persos
          </button>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${statusFilter === "OPEN" ? "active" : ""}`}
            onClick={() => setStatusFilter("OPEN")}
          >
            À faire <span className="badge-pill">{counts.open}</span>
          </button>
          <button
            type="button"
            className={`seg-btn ${statusFilter === "DONE" ? "active" : ""}`}
            onClick={() => setStatusFilter("DONE")}
          >
            Terminées <span className="badge-pill">{counts.done}</span>
          </button>
          <button
            type="button"
            className={`seg-btn ${statusFilter === "ALL" ? "active" : ""}`}
            onClick={() => setStatusFilter("ALL")}
          >
            Tout <span className="badge-pill">{counts.total}</span>
          </button>
        </div>

        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <button className="btn btn-sm" onClick={handleMerge}>
            <Layers size={13} /> Regrouper doublons
          </button>
          <button
            className="btn btn-sm btn-red"
            disabled={counts.done === 0}
            onClick={clearDone}
          >
            <Trash2 size={13} /> Effacer terminées
          </button>
        </div>
      </div>

      {/* Items List */}
      {filtered.length === 0 ? (
        <div className="card empty-state-card animate-content">
          <div className="empty-state-icon">
            {statusFilter === "OPEN" && counts.done > 0 ? (
              <CheckCheck size={22} color="var(--green-bright)" />
            ) : (
              <ClipboardList size={22} />
            )}
          </div>
          <div style={{ fontWeight: 700, fontSize: 15, color: "var(--text-strong)" }}>
            {statusFilter === "OPEN" && counts.done > 0
              ? "Toutes les tâches sont terminées !"
              : "Aucun élément dans cette vue"}
          </div>
          <div style={{ fontSize: 12.5, maxWidth: 420 }}>
            Ajoute un objectif ci-dessus ou envoie directement les matériaux manquants depuis le Repère, la Production ou l'Armurerie.
          </div>
        </div>
      ) : (
        <div className="animate-content" key={`${filterMode}-${statusFilter}`}>
          {filtered.map((item) => {
            const missing = Math.max(0, item.target - item.current);
            const pct = Math.min(100, Math.round((item.current / Math.max(1, item.target)) * 100));
            const linked = item.relativeEntryPath
              ? wikiByRelPath.get(item.relativeEntryPath)
              : undefined;
            return (
              <div key={item.id} className={`req-row ${item.done ? "ok" : ""}`}>
                <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0, flex: 1 }}>
                  <button
                    className="todo-check-btn"
                    title={item.done ? "Marquer comme à faire" : "Marquer comme terminée"}
                    onClick={() => toggleDone(item)}
                  >
                    {item.done ? (
                      <CheckCircle2 size={20} color="var(--green-bright)" />
                    ) : (
                      <Circle size={20} color="var(--muted)" />
                    )}
                  </button>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 13.5,
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        style={{
                          textDecoration: item.done ? "line-through" : "none",
                          color: item.done ? "var(--muted)" : "var(--text-strong)",
                        }}
                      >
                        {item.title}
                      </span>
                      {(() => {
                        const owner = characters.find((c) => c.id === getTodoCharacterId(item));
                        const label = owner ? `${owner.name} • ${owner.mode}` : item.mode;
                        const isPve = (owner?.mode ?? item.mode) === "PVE";
                        return (
                          <span
                            className={`tag ${isPve ? "tag-green" : "tag-red"}`}
                            style={{ cursor: characters.length > 1 ? "pointer" : "default" }}
                            title="Cliquer pour assigner au personnage suivant"
                            onClick={() => cycleItemCharacter(item)}
                          >
                            {label}
                          </span>
                        );
                      })()}
                    </div>
                    {item.note && (
                      <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>
                        {item.note}
                      </div>
                    )}
                    {item.target > 1 && (
                      <div className="mini-progress-track" style={{ maxWidth: 260, marginTop: 6 }}>
                        <div
                          className={`mini-progress-fill ${item.done ? "full" : ""}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                  <span className={`tag tabular ${item.done ? "tag-green" : "tag-amber"}`}>
                    {item.done
                      ? `${item.current} / ${item.target} ✓`
                      : `${item.current} / ${item.target} • Manque ${missing}`}
                  </span>
                  {linked && (
                    <button
                      className="btn btn-sm"
                      title="Ouvrir la fiche wiki"
                      onClick={() => onOpenWikiEntry(linked)}
                    >
                      <BookOpen size={12} />
                    </button>
                  )}
                  <button
                    className="btn btn-sm"
                    disabled={item.current <= 0}
                    onClick={() => adjust(item, -1)}
                    title="Retirer 1"
                  >
                    <Minus size={12} />
                  </button>
                  <button
                    className="btn btn-sm btn-accent"
                    onClick={() => adjust(item, 1)}
                    title="Ajouter 1"
                  >
                    <Plus size={12} /> 1
                  </button>
                  <button
                    className="btn btn-sm btn-red"
                    title="Supprimer"
                    onClick={() => removeItem(item.id)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
