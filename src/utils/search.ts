import type { WikiEntryMeta } from "../types";

export function normalizeSearch(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

interface NormalizedWikiEntry {
  name: string;
  fr: string;
  aliases: string;
  location: string;
  cat: string;
  combined: string;
}

const normalizedCache = new WeakMap<WikiEntryMeta, NormalizedWikiEntry>();

function getNormalizedEntry(entry: WikiEntryMeta): NormalizedWikiEntry {
  let cached = normalizedCache.get(entry);
  if (cached) return cached;
  const name = normalizeSearch(entry.name);
  const fr = normalizeSearch(entry.frenchTitle || "");
  const aliases = normalizeSearch(entry.aliases || "");
  const location = normalizeSearch((entry.location || "").replace(/"/g, ""));
  const cat = normalizeSearch(entry.category);
  const body = normalizeSearch(entry.searchText || "");
  cached = {
    name,
    fr,
    aliases,
    location,
    cat,
    combined: `${name} ${fr} ${aliases} ${location} ${cat} ${body}`,
  };
  normalizedCache.set(entry, cached);
  return cached;
}

function scoreNormalized(
  norm: NormalizedWikiEntry,
  tokens: string[],
  fullQuery: string,
): number {
  if (tokens.length === 0) return 1;

  // Tous les mots tapés doivent correspondre quelque part (ex. "gunny pha lang", "fil ariane", "ban pa cle")
  for (let i = 0; i < tokens.length; i++) {
    if (!norm.combined.includes(tokens[i])) return 0;
  }

  let score = 10;
  if (norm.name === fullQuery || norm.fr === fullQuery) score += 200;
  else if (norm.name.startsWith(fullQuery) || norm.fr.startsWith(fullQuery)) score += 120;
  else if (norm.name.includes(fullQuery) || norm.fr.includes(fullQuery)) score += 80;
  else if (norm.aliases.includes(fullQuery) || norm.location.includes(fullQuery)) score += 60;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (norm.name.includes(tok) || norm.fr.includes(tok)) score += 25;
    else if (norm.aliases.includes(tok) || norm.location.includes(tok)) score += 18;
    else if (norm.cat.includes(tok)) score += 8;
    else score += 2;
  }
  return score;
}

export function scoreWikiEntry(entry: WikiEntryMeta, rawQuery: string): number {
  const tokens = normalizeSearch(rawQuery).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 1;
  return scoreNormalized(getNormalizedEntry(entry), tokens, tokens.join(" "));
}

export function searchWikiEntries(
  entries: WikiEntryMeta[],
  rawQuery: string,
  category = "ALL",
  limit?: number,
): WikiEntryMeta[] {
  const q = rawQuery.trim();
  const base =
    category === "ALL" ? entries : entries.filter((e) => e.category === category);
  const hasLimit = typeof limit === "number" && Number.isFinite(limit);
  if (!q) return hasLimit ? base.slice(0, limit) : base;

  const tokens = normalizeSearch(q).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return hasLimit ? base.slice(0, limit) : base;
  const fullQuery = tokens.join(" ");

  const scored: { entry: WikiEntryMeta; score: number }[] = [];
  for (let i = 0; i < base.length; i++) {
    const entry = base[i];
    const score = scoreNormalized(getNormalizedEntry(entry), tokens, fullQuery);
    if (score > 0) scored.push({ entry, score });
  }
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.entry.name.localeCompare(b.entry.name, "fr", { sensitivity: "base" }),
  );
  const result = hasLimit ? scored.slice(0, limit) : scored;
  return result.map((s) => s.entry);
}
