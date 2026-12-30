function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSafeImageSrc(rawSrc: string): boolean {
  const src = rawSrc.trim();
  if (!src) return false;
  if (/^(?:wiki-asset:|https?:)/i.test(src)) return true;
  if (/^data:image\/(?:png|jpeg|jpg|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(src)) {
    return true;
  }
  return false;
}

function sanitizeRawImgTag(attrs: string): string {
  const allowed: Record<string, string> = {};
  const attrRe = /\b(src|alt|title|width|height)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(attrs)) !== null) {
    const key = m[1].toLowerCase();
    const val = (m[2] ?? m[3] ?? m[4] ?? "").trim();
    if (key === "width" || key === "height") {
      if (/^\d{1,4}(?:px|%)?$/.test(val)) {
        allowed[key] = val;
      }
    } else {
      allowed[key] = val;
    }
  }
  if (!allowed.src || !isSafeImageSrc(allowed.src)) {
    return "";
  }
  const parts = [`src="${escapeHtml(allowed.src)}"`];
  if (allowed.alt !== undefined) parts.push(`alt="${escapeHtml(allowed.alt)}"`);
  if (allowed.title !== undefined) parts.push(`title="${escapeHtml(allowed.title)}"`);
  if (allowed.width !== undefined) parts.push(`width="${escapeHtml(allowed.width)}"`);
  if (allowed.height !== undefined) parts.push(`height="${escapeHtml(allowed.height)}"`);
  parts.push('loading="lazy"', 'decoding="async"');
  return `<img ${parts.join(" ")} />`;
}

function stripHtmlComments(markdown: string): string {
  return markdown.replace(/<!--[\s\S]*?-->/g, "");
}

function renderInline(text: string): string {
  const placeholders: string[] = [];
  const hold = (html: string) => {
    const idx = placeholders.length;
    placeholders.push(html);
    return `\u0000P${idx}\u0000`;
  };

  // Strip null bytes so user text cannot forge internal placeholder tokens
  let s = text.replace(/\u0000/g, "");

  // Inline code FIRST so backticks protect links, wiki links, and HTML snippets
  s = s.replace(/`([^`]+)`/g, (_m, code: string) => hold(`<code>${escapeHtml(code)}</code>`));

  // Raw <img> tags — strict attribute whitelist (blocks onerror/onload XSS)
  s = s.replace(/<img\b([^>]*)>/gi, (_m, attrs: string) => hold(sanitizeRawImgTag(attrs)));

  // Markdown images ![alt](url)
  s = s.replace(/!\[([^\]]*)\]\(([^)\n]+)\)/g, (_m, alt: string, url: string) => {
    const trimmed = url.trim();
    if (!isSafeImageSrc(trimmed)) return hold(escapeHtml(alt));
    return hold(
      `<img src="${escapeHtml(trimmed)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" />`,
    );
  });

  // Wiki links [[Page]] or [[Dossier/Page|Texte]]
  s = s.replace(/(?<!!)\[\[([^\]\n]+)\]\]/g, (_m, inner: string) => {
    const [rawTarget, customLabel] = inner.split("|");
    const target = (rawTarget || "").split("#")[0].trim();
    const label = (customLabel || target.split("/").pop() || target).trim();
    return hold(
      `<a href="#" class="wiki-internal-link" data-wiki-target="${escapeHtml("wiki:" + target)}">${escapeHtml(label)}</a>`,
    );
  });

  // Markdown links [label](target) — external vs internal wiki page
  s = s.replace(/(?<!!)\[([^\]]+)\]\(([^)\n]+)\)/g, (_m, label: string, rawUrl: string) => {
    const url = rawUrl.trim();
    if (/^(?:https?:|mailto:)/i.test(url)) {
      return hold(
        `<a href="${escapeHtml(url)}" target="_blank" rel="noreferrer">${escapeHtml(label)}</a>`,
      );
    }
    if (url.startsWith("#")) {
      return hold(escapeHtml(label));
    }
    return hold(
      `<a href="#" class="wiki-internal-link" data-wiki-target="${escapeHtml(url.split("#")[0].trim())}">${escapeHtml(label)}</a>`,
    );
  });

  s = escapeHtml(s);
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");

  return s.replace(/\u0000P(\d+)\u0000/g, (_m, i: string) => placeholders[Number(i)] ?? "");
}

function parseCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let current = "";
  let inCode = false;
  let wikiDepth = 0;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "\\" && trimmed[i + 1] === "|") {
      current += "|";
      i++;
      continue;
    }
    if (ch === "`") {
      inCode = !inCode;
      current += ch;
      continue;
    }
    if (!inCode && ch === "[" && trimmed[i + 1] === "[") {
      wikiDepth++;
      current += "[[";
      i++;
      continue;
    }
    if (!inCode && wikiDepth > 0 && ch === "]" && trimmed[i + 1] === "]") {
      wikiDepth--;
      current += "]]";
      i++;
      continue;
    }
    if (!inCode && wikiDepth === 0 && ch === "|") {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

export function markdownToHtml(rawMarkdown: string): string {
  const lines = stripHtmlComments(rawMarkdown).replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        buf.push(lines[i]);
        i++;
      }
      i++;
      out.push(`<pre><code>${escapeHtml(buf.join("\n"))}</code></pre>`);
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (hMatch) {
      const lvl = hMatch[1].length;
      out.push(`<h${lvl}>${renderInline(hMatch[2])}</h${lvl}>`);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push("<hr />");
      i++;
      continue;
    }

    // Table
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/.test(lines[i + 1])
    ) {
      const headers = parseCells(lines[i]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(parseCells(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`)
        .join("")}</tbody>`;
      out.push(`<div class="md-table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^[-*+]\s+/, ""))}</li>`);
        i++;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ""))}</li>`);
        i++;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        buf.push(renderInline(lines[i].trim().replace(/^>\s?/, "")));
        i++;
      }
      out.push(`<blockquote>${buf.join("<br />")}</blockquote>`);
      continue;
    }

    // Paragraph
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,6}\s|```|[-*+]\s|\d+\.\s|>)/.test(lines[i].trim())
    ) {
      pLines.push(renderInline(lines[i]));
      i++;
    }
    out.push(`<p>${pLines.join("<br />")}</p>`);
  }

  return out.join("\n");
}

/** Évaluateur mathématique sécurisé (sans eval arbitraire) pour le Spotlight */
export function evaluateMathExpression(raw: string): {
  expression: string;
  value: number;
  formatted: string;
} | null {
  const cleaned = raw
    .trim()
    .replace(/,/g, ".")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/\s+/g, "");
  if (!cleaned || cleaned.length > 80) return null;
  // Doit contenir au moins un opérateur et uniquement des caractères arithmétiques
  if (!/[+\-*/%^()]/.test(cleaned)) return null;
  if (!/^[0-9.+\-*/%^()]+$/.test(cleaned)) return null;
  if (!/\d/.test(cleaned)) return null;

  try {
    // Normalize leading zeros on integer tokens (e.g. "08 + 2" -> "8 + 2") so strict mode doesn't reject octals
    const normalized = cleaned.replace(/(^|[^0-9.])0+(\d+)/g, "$1$2");
    const jsExpr = normalized.replace(/\^/g, "**");
    // Safe: regex above guarantees only digits and arithmetic operators
    const result = Function(`"use strict"; return (${jsExpr});`)();
    if (typeof result !== "number" || !Number.isFinite(result)) return null;
    const formatted = Number.isInteger(result)
      ? result.toLocaleString("fr-FR")
      : Number(result.toFixed(4)).toLocaleString("fr-FR");
    return { expression: raw.trim(), value: result, formatted };
  } catch {
    return null;
  }
}
