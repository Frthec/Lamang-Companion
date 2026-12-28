import { useEffect, useMemo, useState } from "react";
import { BookOpen, PlusCircle, Link2, FolderOpen, ArrowLeft } from "lucide-react";
import type { WikiEntryMeta, CharacterProfile } from "../types";
import { markdownToHtml } from "../utils/markdown";
import { normalizeSearch, searchWikiEntries } from "../utils/search";

interface WikiTabProps {
  entries: WikiEntryMeta[];
  selectedPath: string | null;
  onSelectEntry: (entry: WikiEntryMeta) => void;
  onAddEntryToTodo: (entry: WikiEntryMeta) => void;
  onPickWikiDir: () => void;
  wikiPath: string;
  activeChar: CharacterProfile;
}

export function WikiTab({
  entries,
  selectedPath,
  onSelectEntry,
  onAddEntryToTodo,
  onPickWikiDir,
  wikiPath,
  activeChar,
}: WikiTabProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [html, setHtml] = useState("");
  const [rawLinks, setRawLinks] = useState<string[]>([]);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) set.add(e.category);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "fr"));
  }, [entries]);

  const byName = useMemo(() => {
    const map = new Map<string, WikiEntryMeta>();
    for (const e of entries) {
      map.set(e.name.toLowerCase(), e);
      map.set(normalizeSearch(e.name), e);
      if (e.frenchTitle) {
        map.set(e.frenchTitle.toLowerCase(), e);
        map.set(normalizeSearch(e.frenchTitle), e);
      }
    }
    return map;
  }, [entries]);

  const resolveWikiTarget = (rawTarget: string): WikiEntryMeta | undefined => {
    const clean = rawTarget.startsWith("wiki:")
      ? rawTarget.slice(5).trim()
      : rawTarget.trim();
    let decoded = clean;
    try {
      decoded = decodeURIComponent(clean);
    } catch {
      // ignore
    }
    const base = decoded
      .replace(/\\/g, "/")
      .split("/")
      .pop()
      ?.replace(/\.(md|markdown|txt)$/i, "")
      .trim();
    if (!base) return undefined;
    return (
      byName.get(base.toLowerCase()) ??
      byName.get(normalizeSearch(base)) ??
      entries.find((e) =>
        (e.aliases || "")
          .split(",")
          .some((a) => normalizeSearch(a.trim()) === normalizeSearch(base)),
      )
    );
  };

  const navigateToEntry = (next: WikiEntryMeta) => {
    if (selectedEntry && selectedEntry.relativePath !== next.relativePath) {
      setHistory((prev) => {
        if (prev.length > 0 && prev[prev.length - 1] === next.relativePath) {
          return prev.slice(0, -1);
        }
        return [...prev.filter((p) => p !== selectedEntry.relativePath).slice(-24), selectedEntry.relativePath];
      });
    }
    onSelectEntry(next);
  };

  const goBack = () => {
    if (history.length === 0) return;
    const prevPath = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    const found = entries.find((e) => e.relativePath === prevPath);
    if (found) onSelectEntry(found);
  };

  const filtered = useMemo(
    () => searchWikiEntries(entries, query, category, 300),
    [entries, query, category],
  );

  const selectedEntry = useMemo(
    () =>
      entries.find((e) => e.relativePath === selectedPath) ??
      filtered[0] ??
      null,
    [entries, selectedPath, filtered],
  );

  useEffect(() => {
    if (!selectedEntry) {
      setHtml("");
      setRawLinks([]);
      return;
    }
    let cancelled = false;
    setRawLinks([]);
    window.gzw.readWikiFile(selectedEntry.filePath).then((res) => {
      if (cancelled) return;
      setHtml(markdownToHtml(res.content));
      setRawLinks(res.rawLinks);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedEntry]);

  const linkedEntries = useMemo(() => {
    const seen = new Set<string>();
    const resolved: WikiEntryMeta[] = [];
    for (const raw of rawLinks) {
      let match: WikiEntryMeta | undefined;
      if (raw.startsWith("wiki:")) {
        match = byName.get(raw.slice(5).trim().toLowerCase());
      } else {
        const base = raw
          .split("/")
          .pop()
          ?.replace(/\.(md|markdown|txt)$/i, "");
        if (base) match = byName.get(decodeURIComponent(base).toLowerCase());
      }
      if (
        match &&
        match.relativePath !== selectedEntry?.relativePath &&
        !seen.has(match.relativePath)
      ) {
        seen.add(match.relativePath);
        resolved.push(match);
      }
    }
    return resolved;
  }, [rawLinks, byName, selectedEntry]);

  if (!wikiPath) {
    return (
      <div className="content-pane" style={{ textAlign: "center", paddingTop: 90 }}>
        <BookOpen size={44} color="#f59e0b" />
        <h2>Sélectionne ton dossier Wiki Gray Zone Warfare</h2>
        <p style={{ color: "var(--muted)", marginBottom: 20 }}>
          Choisis le dossier racine contenant tes fiches Markdown, tes images,{" "}
          <code>todo.json</code> et <code>hideout.json</code>.
        </p>
        <button className="btn btn-accent" onClick={onPickWikiDir}>
          <FolderOpen size={15} /> Choisir le dossier du wiki
        </button>
      </div>
    );
  }

  return (
    <div className="split-layout">
      <aside className="sidebar">
        <div className="sidebar-controls">
          <input
            className="input"
            placeholder="Nom FR/EN, marchand, lieu, mot-clé..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="ALL">Toutes les catégories ({entries.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div className="list-scroll">
          {filtered.slice(0, 300).map((entry) => (
            <button
              key={entry.relativePath}
              className={`list-item ${selectedEntry?.relativePath === entry.relativePath ? "selected" : ""}`}
              onClick={() => onSelectEntry(entry)}
            >
              <div className="list-item-title">
                <span>{entry.frenchTitle || entry.name}</span>
              </div>
              <div className="list-item-sub">
                {entry.category}
                {entry.frenchTitle ? ` • ${entry.name}` : ""}
              </div>
            </button>
          ))}
          {filtered.length > 300 && (
            <div className="list-item-sub" style={{ padding: 10, textAlign: "center" }}>
              Affichage des 300 premiers résultats — affine ta recherche.
            </div>
          )}
        </div>
      </aside>

      <section className="content-pane">
        {selectedEntry ? (
          <>
            <div className="wiki-header">
              <div>
                <div style={{ fontSize: 12, color: "var(--accent)", fontWeight: 700 }}>
                  {selectedEntry.category}
                </div>
                <h1 style={{ margin: "4px 0 0", fontSize: 24 }}>{selectedEntry.name}</h1>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {history.length > 0 && (
                  <button className="btn" onClick={goBack} title="Page précédente">
                    <ArrowLeft size={14} /> Retour
                  </button>
                )}
                <button
                  className="btn btn-accent"
                  onClick={() => onAddEntryToTodo(selectedEntry)}
                >
                  <PlusCircle size={15} /> Ajouter à la To-Do ({activeChar.name})
                </button>
              </div>
            </div>

            {linkedEntries.length > 0 && (
              <div className="wiki-linked-bar">
                {linkedEntries.map((link) => (
                  <button
                    key={link.relativePath}
                    className="chip"
                    onClick={() => navigateToEntry(link)}
                  >
                    <Link2 size={12} /> {link.name}
                  </button>
                ))}
              </div>
            )}

            <article
              className="markdown-body"
              dangerouslySetInnerHTML={{ __html: html }}
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.tagName === "IMG") {
                  const src = (target as HTMLImageElement).src;
                  if (src) setZoomImg(src);
                  return;
                }
                const linkEl = target.closest("a.wiki-internal-link") as HTMLElement | null;
                if (linkEl) {
                  e.preventDefault();
                  const wikiTarget = linkEl.getAttribute("data-wiki-target");
                  if (wikiTarget) {
                    const match = resolveWikiTarget(wikiTarget);
                    if (match) navigateToEntry(match);
                  }
                  return;
                }
                const extLink = target.closest("a[href^='http']") as HTMLAnchorElement | null;
                if (extLink?.href) {
                  e.preventDefault();
                  window.gzw.openExternal(extLink.href);
                }
              }}
            />
          </>
        ) : (
          <div style={{ color: "var(--muted)", paddingTop: 40 }}>
            Aucune fiche trouvée.
          </div>
        )}
      </section>

      {zoomImg && (
        <div className="lightbox" onClick={() => setZoomImg(null)}>
          <img src={zoomImg} alt="Zoom" />
        </div>
      )}
    </div>
  );
}
