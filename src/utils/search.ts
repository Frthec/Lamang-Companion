import type { WikiEntryMeta } from "../types";

export function normalizeSearch(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function scoreWikiEntry(entry: WikiEntryMeta, rawQuery: string): number {
  const tokens = normalizeSearch(rawQuery).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 1;

  const name = normalizeSearch(entry.name);
  const fr = normalizeSearch(entry.frenchTitle || "");
  const aliases = normalizeSearch(entry.aliases || "");
  const cat = normalizeSearch(entry.category);
  const body = normalizeSearch(entry.searchText || "");
  const combined = `${name} ${fr} ${aliases} ${cat} ${body}`;

  // Tous les mots tapés doivent correspondre quelque part (ex. "gunny pha lang", "fil ariane", "ban pa cle")
  for (const tok of tokens) {
    if (!combined.includes(tok)) return 0;
  }

  let score = 10;
  const fullQuery = tokens.join(" ");
  if (name === fullQuery || fr === fullQuery) score += 200;
  else if (name.startsWith(fullQuery) || fr.startsWith(fullQuery)) score += 120;
  else if (name.includes(fullQuery) || fr.includes(fullQuery)) score += 80;
  else if (aliases.includes(fullQuery)) score += 60;

  for (const tok of tokens) {
    if (name.includes(tok) || fr.includes(tok)) score += 25;
    else if (aliases.includes(tok)) score += 18;
    else if (cat.includes(tok)) score += 8;
    else score += 2;
  }
  return score;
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

  const scored: { entry: WikiEntryMeta; score: number }[] = [];
  for (const entry of base) {
    const score = scoreWikiEntry(entry, q);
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
