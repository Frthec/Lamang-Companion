const MODIFIER_KEYS = new Set(["Control", "Shift", "Alt", "Meta"]);

function normalizeKeyName(e: KeyboardEvent): string | null {
  if (MODIFIER_KEYS.has(e.key)) return null;
  if (e.code === "Space" || e.key === " ") return "Space";
  if (e.key === "Escape") return null;
  if (e.key === "Tab") return "Tab";
  if (e.key === "Enter") return "Enter";
  if (e.key === "Backspace") return "Backspace";
  if (e.key === "Delete") return "Delete";
  if (e.key.startsWith("Arrow")) return e.key.replace("Arrow", "");
  if (/^F\d{1,2}$/i.test(e.key)) return e.key.toUpperCase();
  if (/^Digit\d$/.test(e.code)) return e.code.slice(5);
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3);
  if (e.key.length === 1) return e.key.toUpperCase();
  return e.key;
}

/** Convertit un KeyboardEvent en raccourci compatible Electron (ex. "Ctrl+Shift+K", "Alt+Space", "F8") */
export function eventToShortcutString(e: KeyboardEvent): string | null {
  const key = normalizeKeyName(e);
  if (!key) return null;
  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Super");
  parts.push(key);
  return parts.join("+");
}

/** Vérifie si un KeyboardEvent correspond à une chaîne de raccourci (ex. "Ctrl+1", "Alt+Space") */
export function matchesShortcut(e: KeyboardEvent, shortcut?: string): boolean {
  if (!shortcut || !shortcut.trim()) return false;
  const tokens = shortcut
    .split("+")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return false;

  const needCtrl = tokens.includes("ctrl") || tokens.includes("control") || tokens.includes("commandorcontrol");
  const needAlt = tokens.includes("alt");
  const needShift = tokens.includes("shift");
  const needMeta = tokens.includes("super") || tokens.includes("meta") || tokens.includes("cmd");

  if (e.ctrlKey !== needCtrl) return false;
  if (e.altKey !== needAlt) return false;
  if (e.shiftKey !== needShift) return false;
  if (e.metaKey !== needMeta) return false;

  const mainKey = tokens.find(
    (t) => !["ctrl", "control", "commandorcontrol", "alt", "shift", "super", "meta", "cmd"].includes(t),
  );
  if (!mainKey) return false;

  const actual = normalizeKeyName(e)?.toLowerCase();
  return actual === mainKey;
}
