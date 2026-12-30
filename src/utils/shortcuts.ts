const MODIFIER_KEYS = new Set(["Control", "Shift", "Alt", "Meta", "AltGraph"]);
const IGNORED_KEYS = new Set(["Escape", "Dead", "Unidentified", "Process"]);

function normalizeKeyName(e: KeyboardEvent): string | null {
  if (MODIFIER_KEYS.has(e.key) || IGNORED_KEYS.has(e.key)) return null;
  if (e.code === "Space" || e.key === " ") return "Space";
  if (e.key === "+") return "Plus";
  if (e.key === "Tab") return "Tab";
  if (e.key === "Enter") return "Enter";
  if (e.key === "Backspace") return "Backspace";
  if (e.key === "Delete") return "Delete";
  if (e.key.startsWith("Arrow")) return e.key.replace("Arrow", "");
  if (/^F\d{1,2}$/i.test(e.key)) return e.key.toUpperCase();
  // Conserver Digit0-Digit9 via e.code pour que Ctrl+1..5 fonctionne sur AZERTY sans Shift
  if (/^Digit\d$/.test(e.code)) return e.code.slice(5);
  // Utiliser e.key (touche logique) afin que Ctrl+, / Ctrl+A / Ctrl+M fonctionnent sur AZERTY
  if (e.key.length === 1) return e.key.toUpperCase();
  return e.key;
}

/** Retourne true si l'événement provient d'un champ éditable (input, textarea, select, contentEditable) */
export function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/** Convertit un KeyboardEvent en raccourci compatible Electron (ex. "Ctrl+Shift+K", "Alt+Space", "F8") */
export function eventToShortcutString(e: KeyboardEvent): string | null {
  const key = normalizeKeyName(e);
  if (!key) return null;
  const hasPrimaryModifier = e.ctrlKey || e.altKey || e.metaKey;
  const isFunctionKey = /^F\d{1,2}$/.test(key);
  // Empêche d'enregistrer une lettre nue (ex. "K" ou "Shift+A") qui bloquerait la saisie dans les champs texte
  if (!hasPrimaryModifier && !isFunctionKey) return null;

  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Super");
  parts.push(key);
  return parts.join("+");
}

function parseShortcutTokens(shortcut: string): string[] {
  const trimmed = shortcut.trim();
  if (!trimmed) return [];
  // Gère le cas où le raccourci se termine par "+" (ex. "Ctrl++")
  const hasTrailingPlus = trimmed === "+" || trimmed.endsWith("++");
  const base = hasTrailingPlus
    ? trimmed === "+"
      ? ""
      : trimmed.slice(0, -1)
    : trimmed;
  const tokens = base
    .split("+")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (hasTrailingPlus) tokens.push("plus");
  return tokens;
}

/** Vérifie si un KeyboardEvent correspond à une chaîne de raccourci (ex. "Ctrl+1", "Alt+Space", "Ctrl+,") */
export function matchesShortcut(e: KeyboardEvent, shortcut?: string): boolean {
  if (!shortcut || !shortcut.trim()) return false;
  const tokens = parseShortcutTokens(shortcut);
  if (tokens.length === 0) return false;

  const needCtrl =
    tokens.includes("ctrl") ||
    tokens.includes("control") ||
    tokens.includes("commandorcontrol");
  const needAlt = tokens.includes("alt");
  const needShift = tokens.includes("shift");
  const needMeta =
    tokens.includes("super") || tokens.includes("meta") || tokens.includes("cmd");

  if (e.ctrlKey !== needCtrl) return false;
  if (e.altKey !== needAlt) return false;
  if (e.shiftKey !== needShift) return false;
  if (e.metaKey !== needMeta) return false;

  const mainKey = tokens.find(
    (t) =>
      ![
        "ctrl",
        "control",
        "commandorcontrol",
        "alt",
        "shift",
        "super",
        "meta",
        "cmd",
      ].includes(t),
  );
  if (!mainKey) return false;

  const actual = normalizeKeyName(e)?.toLowerCase();
  return actual === mainKey;
}
