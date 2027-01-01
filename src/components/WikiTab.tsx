import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, PlusCircle, Link2, ArrowLeft, MapPin, Search, X } from "lucide-react";
import type { WikiEntryMeta, CharacterProfile } from "../types";
import { markdownToHtml } from "../utils/markdown";
import { normalizeSearch, searchWikiEntries } from "../utils/search";

const ITEM_HEIGHT = 57; // 54px hauteur de ligne + 3px d'espacement
const OVERSCAN = 15;

function getPrimaryLocation(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith('"')) {
    const endQuote = trimmed.indexOf('"', 1);
    if (endQuote > 1) {
      return trimmed.slice(1, endQuote).trim();
    }
  }
  return trimmed.split(",")[0].trim();
}

interface WikiTabProps {
  entries: WikiEntryMeta[];
  selectedPath: string | null;
  onSelectEntry: (entry: WikiEntryMeta) => void;
  onAddEntryToTodo: (entry: WikiEntryMeta) => void;
  wikiPath: string;
  activeChar: CharacterProfile;
}

export function WikiTab({
  entries,
  selectedPath,
  onSelectEntry,
  onAddEntryToTodo,
  wikiPath,
  activeChar,
}: WikiTabProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [html, setHtml] = useState("");
  const [rawLinks, setRawLinks] = useState<string[]>([]);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const listRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(600);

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
    () => searchWikiEntries(entries, query, category),
    [entries, query, category],
  );

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    setViewportHeight(el.clientHeight || 600);
    const observer = new ResizeObserver((items) => {
      for (const item of items) {
        if (item.contentRect.height > 0) {
          setViewportHeight(item.contentRect.height);
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [wikiPath]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = 0;
    }
    setScrollTop(0);
  }, [query, category]);

  useEffect(() => {
    const el = listRef.current;
    if (!el || !selectedPath) return;
    const idx = filtered.findIndex((e) => e.relativePath === selectedPath);
    if (idx === -1) return;
    const itemTop = idx * ITEM_HEIGHT;
    const itemBottom = itemTop + ITEM_HEIGHT;
    const viewTop = el.scrollTop;
    const viewBottom = viewTop + el.clientHeight;
    if (itemTop < viewTop || itemBottom > viewBottom) {
      const targetTop = Math.max(0, itemTop - el.clientHeight / 2 + ITEM_HEIGHT / 2);
      el.scrollTop = targetTop;
      setScrollTop(targetTop);
    }
  }, [selectedPath, filtered]);

  const totalHeight = filtered.length * ITEM_HEIGHT;
  const startIndex = Math.max(0, Math.floor(scrollTop / ITEM_HEIGHT) - OVERSCAN);
  const endIndex = Math.min(
    filtered.length,
    Math.ceil((scrollTop + viewportHeight) / ITEM_HEIGHT) + OVERSCAN,
  );
  const visibleEntries = filtered.slice(startIndex, endIndex);

  const selectedEntry = useMemo(
    () =>
      entries.find((e) => e.relativePath === selectedPath) ??
      filtered[0] ??
      null,
    [entries, selectedPath, filtered],
  );

  const pageCacheRef = useRef<Map<string, { html: string; rawLinks: string[] }>>(new Map());

  useEffect(() => {
    pageCacheRef.current.clear();
  }, [wikiPath]);

  useEffect(() => {
    if (!selectedEntry) {
      setHtml("");
      setRawLinks([]);
      return;
    }
    const cache = pageCacheRef.current;
    const cached = cache.get(selectedEntry.filePath);
    if (cached) {
      // Déplace l'entrée en fin de Map (LRU)
      cache.delete(selectedEntry.filePath);
      cache.set(selectedEntry.filePath, cached);
      setHtml(cached.html);
      setRawLinks(cached.rawLinks);
      return;
    }
    let cancelled = false;
    setRawLinks([]);
    window.gzw.readWikiFile(selectedEntry.filePath).then((res) => {
      if (cancelled) return;
      const headerTitle = selectedEntry.frenchTitle || selectedEntry.name;
      const normHeader = normalizeSearch(headerTitle);
      const mdLines = res.content.replace(/\r\n/g, "\n").split("\n");
      for (let i = 0; i < mdLines.length; i++) {
        const t = mdLines[i].trim();
        if (!t || /^<!--[\s\S]*?-->$/.test(t)) continue;
        const h1Match = t.match(/^#\s+(.+)$/);
        if (h1Match) {
          const cleaned = h1Match[1].replace(/[*_`]/g, "").trim();
          if (normalizeSearch(cleaned) === normHeader) {
            mdLines.splice(i, 1);
          }
        }
        break;
      }
      const rendered = markdownToHtml(mdLines.join("\n"));
      const entryData = { html: rendered, rawLinks: res.rawLinks };
      cache.set(selectedEntry.filePath, entryData);
      if (cache.size > 40) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) cache.delete(oldestKey);
      }
      setHtml(rendered);
      setRawLinks(res.rawLinks);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedEntry]);

  useEffect(() => {
    if (!zoomImg) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setZoomImg(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomImg]);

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
        if (base) {
          let decoded = base;
          try {
            decoded = decodeURIComponent(base);
          } catch {
            // ignore malformed percent-encoding
          }
          match = byName.get(decoded.toLowerCase());
        }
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

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [selectedEntry?.relativePath]);

  if (!wikiPath) {
    return (
      <div className="content-pane" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="card empty-state-card" style={{ maxWidth: 460 }}>
          <div className="empty-state-icon">
            <BookOpen size={24} />
          </div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Wiki intégré introuvable</h2>
          <p style={{ color: "var(--muted)", margin: 0, fontSize: 13 }}>
            Ajoute tes fiches Markdown dans le dossier <code>wiki/</code> du projet puis relance l'application.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="split-layout">
      <aside className="sidebar">
        <div className="sidebar-controls">
          <div className="search-field">
            <Search size={14} className="search-field-icon" />
            <input
              className="input"
              placeholder="Nom FR/EN, marchand, lieu, mot-clé..."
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
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="ALL">Toutes les catégories ({entries.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <div className="sidebar-meta-row">
            <span className="tabular">
              {filtered.length} fiche{filtered.length > 1 ? "s" : ""}
              {filtered.length !== entries.length ? ` sur ${entries.length}` : ""}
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
        <div
          ref={listRef}
          className="list-scroll"
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        >
          {filtered.length === 0 ? (
            <div className="list-item-sub" style={{ padding: 20, textAlign: "center" }}>
              Aucun résultat pour cette recherche.
            </div>
          ) : (
            <div style={{ position: "relative", height: totalHeight }}>
              {visibleEntries.map((entry, offset) => {
                const index = startIndex + offset;
                const displayTitle = entry.frenchTitle || entry.name;
                return (
                  <button
                    key={entry.relativePath}
                    className={`list-item virtual-item ${selectedEntry?.relativePath === entry.relativePath ? "selected" : ""}`}
                    style={{
                      top: 0,
                      transform: `translateY(${index * ITEM_HEIGHT}px)`,
                    }}
                    title={displayTitle}
                    onClick={() => onSelectEntry(entry)}
                  >
                    <div className="list-item-title">
                      <span>{displayTitle}</span>
                    </div>
                    <div className="list-item-sub">
                      {entry.category}
                      {entry.frenchTitle ? ` • ${entry.name}` : ""}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      <section className="content-pane" ref={contentRef}>
        {selectedEntry ? (
          <div key={selectedEntry.relativePath} className="animate-content">
            <div className="wiki-header">
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                    marginBottom: 8,
                  }}
                >
                  <span className="tag tag-amber">
                    <BookOpen size={12} />
                    {selectedEntry.category}
                  </span>
                  {selectedEntry.location && (
                    <span className="tag" title={selectedEntry.location.replace(/"/g, "")}>
                      <MapPin size={12} />
                      {getPrimaryLocation(selectedEntry.location)}
                    </span>
                  )}
                </div>
                <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>
                  {selectedEntry.frenchTitle || selectedEntry.name}
                </h1>
                {selectedEntry.frenchTitle && selectedEntry.frenchTitle !== selectedEntry.name && (
                  <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3 }}>
                    {selectedEntry.name}
                  </div>
                )}
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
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
          </div>
        ) : (
          <div className="card empty-state-card">
            <div className="empty-state-icon">
              <BookOpen size={22} />
            </div>
            <div style={{ fontWeight: 700, color: "var(--text-strong)" }}>Aucune fiche trouvée</div>
            <div style={{ fontSize: 12.5 }}>Modifie ta recherche ou change de catégorie dans le panneau de gauche.</div>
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
