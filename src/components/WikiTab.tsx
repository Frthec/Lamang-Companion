import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Copy,
  ListPlus,
  MapPin,
  Search,
  Tag,
  X,
} from "lucide-react";
import type { WikiEntryMeta } from "../types";
import type { LightboxImage, ToastNotice } from "../App";
import { searchWikiEntries } from "../utils/search";
import { markdownToHtml } from "../utils/markdown";
import { getGzw } from "../utils/gzwBridge";

interface WikiTabProps {
  entries: WikiEntryMeta[];
  selectedPath: string | null;
  onSelectPath: (path: string | null) => void;
  onAddTodo: (title: string, category?: string, relPath?: string) => void;
  onOpenLightbox: (img: LightboxImage) => void;
  onToast: (msg: string, tone?: ToastNotice["tone"]) => void;
}

const ITEM_HEIGHT = 58;
const OVERSCAN = 8;

function stripLeadingDuplicateH1(markdown: string, heroTitle: string): string {
  const match = markdown.match(/^(?:\s*<!--[\s\S]*?-->\s*)*#\s+([^\n]+)\n+/);
  if (!match) return markdown;
  const firstHeading = match[1].replace(/[*_`]/g, "").trim().toLowerCase();
  if (firstHeading === heroTitle.trim().toLowerCase()) {
    return markdown.slice(match[0].length);
  }
  return markdown;
}

export function WikiTab({
  entries,
  selectedPath,
  onSelectPath,
  onAddTodo,
  onOpenLightbox,
  onToast,
}: WikiTabProps) {
  const gzw = useMemo(() => getGzw(), []);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("ALL");
  const [content, setContent] = useState<string>("");
  const [rawLinks, setRawLinks] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Navigation history
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const navigatingHistoryRef = useRef(false);

  // Virtualization state
  const listRef = useRef<HTMLDivElement | null>(null);
  const readerScrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(600);

  // Categories with counts
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) {
      counts.set(e.category, (counts.get(e.category) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], "fr", { sensitivity: "base" }),
    );
  }, [entries]);

  const filtered = useMemo(
    () => searchWikiEntries(entries, query, category),
    [entries, query, category],
  );

  // Auto-select first entry when none is selected
  useEffect(() => {
    if (!selectedPath && entries.length > 0) {
      onSelectPath(entries[0].relativePath);
    }
  }, [entries, selectedPath, onSelectPath]);

  const selectedEntry = useMemo(
    () => entries.find((e) => e.relativePath === selectedPath) || null,
    [entries, selectedPath],
  );

  // Push to navigation history
  useEffect(() => {
    if (!selectedPath) return;
    if (navigatingHistoryRef.current) {
      navigatingHistoryRef.current = false;
      return;
    }
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIdx + 1);
      if (sliced[sliced.length - 1] === selectedPath) return sliced;
      const next = [...sliced, selectedPath].slice(-40);
      setHistoryIdx(next.length - 1);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPath]);

  // Measure list viewport for virtualization
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const update = () => setViewportHeight(el.clientHeight || 600);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load selected markdown entry
  useEffect(() => {
    if (!selectedEntry) {
      setContent("");
      setRawLinks([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    gzw.readWikiFile(selectedEntry.filePath).then((res) => {
      if (cancelled) return;
      setContent(res.content || "");
      setRawLinks(res.rawLinks || []);
      setLoading(false);
      readerScrollRef.current?.scrollTo({ top: 0 });
    });
    return () => {
      cancelled = true;
    };
  }, [selectedEntry, gzw]);

  const resolveInternalTarget = useCallback(
    (rawTarget: string): WikiEntryMeta | undefined => {
      const cleaned = rawTarget
        .replace(/^wiki:/i, "")
        .replace(/\\/g, "/")
        .trim();
      if (!cleaned) return undefined;
      const lower = cleaned.toLowerCase();
      const withoutExt = lower.replace(/\.(md|markdown|txt)$/i, "");
      const basename = withoutExt.split("/").pop() || withoutExt;

      // Relative resolution from current entry folder
      if (selectedEntry && (cleaned.startsWith("./") || cleaned.startsWith("../"))) {
        const baseParts = selectedEntry.relativePath.split("/").slice(0, -1);
        for (const seg of cleaned.split("/")) {
          if (seg === "." || seg === "") continue;
          if (seg === "..") baseParts.pop();
          else baseParts.push(seg);
        }
        const resolved = baseParts.join("/").toLowerCase();
        const foundRel = entries.find(
          (e) =>
            e.relativePath.toLowerCase() === resolved ||
            e.relativePath.toLowerCase() === `${resolved}.md`,
        );
        if (foundRel) return foundRel;
      }

      return (
        entries.find(
          (e) =>
            e.relativePath.toLowerCase() === lower ||
            e.relativePath.toLowerCase() === `${withoutExt}.md`,
        ) ||
        entries.find(
          (e) =>
            e.name.toLowerCase() === basename ||
            (e.frenchTitle && e.frenchTitle.toLowerCase() === basename),
        )
      );
    },
    [entries, selectedEntry],
  );

  const goBack = () => {
    if (historyIdx <= 0) return;
    navigatingHistoryRef.current = true;
    const nextIdx = historyIdx - 1;
    setHistoryIdx(nextIdx);
    onSelectPath(history[nextIdx]);
  };

  const goForward = () => {
    if (historyIdx >= history.length - 1) return;
    navigatingHistoryRef.current = true;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    onSelectPath(history[nextIdx]);
  };

  const heroTitle = selectedEntry
    ? selectedEntry.frenchTitle || selectedEntry.name
    : "";

  const renderedHtml = useMemo(() => {
    if (!content) return "";
    const stripped = heroTitle ? stripLeadingDuplicateH1(content, heroTitle) : content;
    return markdownToHtml(stripped);
  }, [content, heroTitle]);

  const handleProseClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const img = target.closest("img");
    if (img instanceof HTMLImageElement && img.src) {
      e.preventDefault();
      onOpenLightbox({ src: img.src, alt: img.alt || heroTitle });
      return;
    }

    const link = target.closest("a");
    if (link instanceof HTMLAnchorElement) {
      const wikiTarget = link.dataset.wikiTarget;
      if (wikiTarget) {
        e.preventDefault();
        const found = resolveInternalTarget(wikiTarget);
        if (found) {
          onSelectPath(found.relativePath);
        } else {
          onToast(`Fiche introuvable : « ${wikiTarget.replace(/^wiki:/, "")} »`, "error");
        }
        return;
      }
      const href = link.getAttribute("href") || "";
      if (/^https?:/i.test(href)) {
        e.preventDefault();
        gzw.openExternal(href);
      }
    }
  };

  // Virtual slice computation
  const totalHeight = filtered.length * ITEM_HEIGHT;
  const startIdx = Math.max(0, Math.floor(scrollTop / ITEM_HEIGHT) - OVERSCAN);
  const endIdx = Math.min(
    filtered.length,
    Math.ceil((scrollTop + viewportHeight) / ITEM_HEIGHT) + OVERSCAN,
  );
  const visibleSlice = filtered.slice(startIdx, endIdx);

  return (
    <section className="workspace">
      <div className="wiki-layout">
        {/* Left Explorer Column */}
        <div className="wiki-explorer">
          <div className="wiki-explorer-top">
            <div className="search-box">
              <Search size={14} className="search-box-icon" />
              <input
                type="text"
                className="field-input"
                placeholder="Rechercher quêtes, clés, armes, lieux..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  listRef.current?.scrollTo({ top: 0 });
                }}
              />
              {query && (
                <button
                  className="search-box-clear"
                  onClick={() => setQuery("")}
                  aria-label="Effacer la recherche"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="chip-row">
              <button
                className={`chip ${category === "ALL" ? "active" : ""}`}
                onClick={() => setCategory("ALL")}
              >
                <span>Tout</span>
                <span className="chip-count">{entries.length}</span>
              </button>
              {categories.map(([cat, count]) => (
                <button
                  key={cat}
                  className={`chip ${category === cat ? "active" : ""}`}
                  onClick={() => setCategory(cat)}
                >
                  <span>{cat}</span>
                  <span className="chip-count">{count}</span>
                </button>
              ))}
            </div>

            <div className="wiki-meta-row">
              <span>
                <strong className="mono" style={{ color: "var(--text-primary)" }}>
                  {filtered.length.toLocaleString("fr-FR")}
                </strong>{" "}
                fiche{filtered.length > 1 ? "s" : ""}
              </span>
              {category !== "ALL" && (
                <button
                  className="btn btn-ghost btn-xs"
                  onClick={() => setCategory("ALL")}
                >
                  Réinitialiser
                </button>
              )}
            </div>
          </div>

          <div
            className="wiki-virtual-list"
            ref={listRef}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          >
            {filtered.length === 0 ? (
              <div className="empty-state" style={{ padding: "36px 14px" }}>
                <BookOpen size={24} />
                <p>Aucune fiche ne correspond à « {query} ».</p>
              </div>
            ) : (
              <div style={{ height: totalHeight, position: "relative" }}>
                {visibleSlice.map((entry, offset) => {
                  const index = startIdx + offset;
                  const active = entry.relativePath === selectedPath;
                  const primaryTitle = entry.frenchTitle || entry.name;
                  const secondary =
                    entry.frenchTitle && entry.frenchTitle !== entry.name
                      ? entry.name
                      : entry.location || entry.category;
                  return (
                    <button
                      key={entry.id}
                      className={`wiki-list-item ${active ? "active" : ""}`}
                      style={{ top: index * ITEM_HEIGHT }}
                      onClick={() => onSelectPath(entry.relativePath)}
                    >
                      <div className="wiki-list-item-top">
                        <span className="wiki-list-title">{primaryTitle}</span>
                        {category === "ALL" && (
                          <span className="tag" style={{ fontSize: 10 }}>
                            {entry.category}
                          </span>
                        )}
                      </div>
                      <span className="wiki-list-sub">{secondary}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Article Reader */}
        <div className="wiki-reader-pane">
          <div className="wiki-reader-toolbar">
            <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
              <button
                className="btn btn-ghost btn-icon btn-sm"
                onClick={goBack}
                disabled={historyIdx <= 0}
                title="Page précédente"
              >
                <ArrowLeft size={15} />
              </button>
              <button
                className="btn btn-ghost btn-icon btn-sm"
                onClick={goForward}
                disabled={historyIdx >= history.length - 1}
                title="Page suivante"
              >
                <ArrowRight size={15} />
              </button>
              {selectedEntry && (
                <div className="wiki-breadcrumb">
                  <span>{selectedEntry.category}</span>
                  <span>/</span>
                  <span className="wiki-breadcrumb-current">{heroTitle}</span>
                </div>
              )}
            </div>

            {selectedEntry && (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    gzw.copyText(heroTitle);
                    onToast("Titre copié dans le presse-papiers");
                  }}
                >
                  <Copy size={13} />
                  Copier
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    onAddTodo(heroTitle, selectedEntry.category, selectedEntry.relativePath)
                  }
                >
                  <ListPlus size={14} />
                  Ajouter à la To-Do
                </button>
              </div>
            )}
          </div>

          <div className="wiki-reader-scroll" ref={readerScrollRef}>
            {!selectedEntry ? (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <BookOpen size={22} />
                </div>
                <h3>Encyclopédie Lamang</h3>
                <p>
                  Sélectionne une fiche dans l'explorateur à gauche ou lance la recherche rapide pour consulter quêtes, équipements, armes et clés.
                </p>
              </div>
            ) : loading ? (
              <div className="empty-state">
                <p>Chargement de la fiche...</p>
              </div>
            ) : (
              <article className="wiki-article-wrap">
                <header className="wiki-article-hero">
                  <div className="wiki-article-kicker">
                    <span className="tag tag-accent">
                      <Tag size={11} />
                      {selectedEntry.category}
                    </span>
                    {selectedEntry.location && (
                      <span className="tag">
                        <MapPin size={11} />
                        {selectedEntry.location.replace(/"/g, "")}
                      </span>
                    )}
                  </div>
                  <h1 className="wiki-article-h1">{heroTitle}</h1>
                  {selectedEntry.frenchTitle &&
                    selectedEntry.frenchTitle !== selectedEntry.name && (
                      <div className="wiki-article-alt">{selectedEntry.name}</div>
                    )}

                  {rawLinks.length > 0 && (
                    <div className="wiki-related-bar">
                      {rawLinks.map((lnk) => {
                        const cleanLabel = lnk
                          .replace(/^wiki:/i, "")
                          .replace(/\.md$/i, "")
                          .split("/")
                          .pop();
                        return (
                          <button
                            key={lnk}
                            className="chip"
                            onClick={() => {
                              const found = resolveInternalTarget(lnk);
                              if (found) onSelectPath(found.relativePath);
                              else onToast(`Lien introuvable : ${cleanLabel}`, "error");
                            }}
                          >
                            {cleanLabel}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </header>

                <div
                  className="md-prose"
                  onClick={handleProseClick}
                  dangerouslySetInnerHTML={{ __html: renderedHtml }}
                />
              </article>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
