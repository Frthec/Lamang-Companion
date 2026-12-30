import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Plus,
  Minus,
  Trash2,
  Layers,
  BookOpen,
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

  const filtered = useMemo(() => {
    return todos.filter((t) => {
      if (filterMode === "CURRENT" && getTodoCharacterId(t) !== activeChar.id) return false;
      if (statusFilter === "OPEN" && t.done) return false;
      if (statusFilter === "DONE" && !t.done) return false;
      return true;
    });
  }, [todos, filterMode, activeChar.id, statusFilter]);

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
      <form
        onSubmit={handleAdd}
        className="card"
        style={{ display: "grid", gridTemplateColumns: "2fr 90px 2fr auto", gap: 8 }}
      >
        <input
          className="input"
          placeholder={`Nouvel item ou tâche pour ${activeChar.name} (${activeChar.mode})...`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          className="input"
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

      <div className="todo-toolbar">
        <button
          className={`btn btn-sm ${filterMode === "CURRENT" ? "btn-accent" : ""}`}
          onClick={() => setFilterMode("CURRENT")}
        >
          {activeChar.name} ({activeChar.mode})
        </button>
        <button
          className={`btn btn-sm ${filterMode === "ALL" ? "btn-accent" : ""}`}
          onClick={() => setFilterMode("ALL")}
        >
          Tous les persos
        </button>
        <span style={{ color: "var(--border)" }}>|</span>
        <button
          className={`btn btn-sm ${statusFilter === "OPEN" ? "btn-accent" : ""}`}
          onClick={() => setStatusFilter("OPEN")}
        >
          À faire
        </button>
        <button
          className={`btn btn-sm ${statusFilter === "DONE" ? "btn-accent" : ""}`}
          onClick={() => setStatusFilter("DONE")}
        >
          Terminées
        </button>
        <button
          className={`btn btn-sm ${statusFilter === "ALL" ? "btn-accent" : ""}`}
          onClick={() => setStatusFilter("ALL")}
        >
          Tout
        </button>

        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <button className="btn btn-sm" onClick={handleMerge}>
            <Layers size={13} /> Regrouper les doublons
          </button>
          <button className="btn btn-sm btn-red" onClick={clearDone}>
            <Trash2 size={13} /> Effacer terminées
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: "center", color: "var(--muted)", padding: 36 }}>
          Aucun élément dans cette vue.
        </div>
      ) : (
        filtered.map((item) => {
          const missing = Math.max(0, item.target - item.current);
          const linked = item.relativeEntryPath
            ? wikiByRelPath.get(item.relativeEntryPath)
            : undefined;
          return (
            <div key={item.id} className={`req-row ${item.done ? "ok" : ""}`}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <button
                  style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}
                  onClick={() => toggleDone(item)}
                >
                  {item.done ? (
                    <CheckCircle2 size={19} color="#22c55e" />
                  ) : (
                    <Circle size={19} color="#8b98ab" />
                  )}
                </button>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ textDecoration: item.done ? "line-through" : "none" }}>
                      {item.title}
                    </span>
                    {(() => {
                      const owner = characters.find((c) => c.id === getTodoCharacterId(item));
                      const label = owner ? `${owner.name} • ${owner.mode}` : item.mode;
                      const isPve = (owner?.mode ?? item.mode) === "PVE";
                      return (
                        <span
                          className={`tag ${isPve ? "tag-green" : "tag-red"}`}
                          style={{ cursor: "pointer" }}
                          title="Cliquer pour assigner au personnage suivant"
                          onClick={() => cycleItemCharacter(item)}
                        >
                          {label}
                        </span>
                      );
                    })()}
                  </div>
                  {item.note && (
                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
                      {item.note}
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                <span className={`tag ${item.done ? "tag-green" : "tag-amber"}`}>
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
                <button className="btn btn-sm" onClick={() => adjust(item, -1)}>
                  <Minus size={12} />
                </button>
                <button className="btn btn-sm btn-accent" onClick={() => adjust(item, 1)}>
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
        })
      )}
    </div>
  );
}
