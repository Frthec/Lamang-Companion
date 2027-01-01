import type {
  AppConfig,
  DisplayInfo,
  GzwApi,
  SpotlightTarget,
  TodoItem,
  UpdateState,
  WikiEntryMeta,
} from "../types";
import { DEFAULT_CHARACTERS, DEFAULT_SHORTCUTS } from "../types";

export function isElectronEnv(): boolean {
  return typeof window !== "undefined" && typeof window.gzw !== "undefined";
}

export function getWikiAssetUrl(relativePath: string): string {
  const clean = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (isElectronEnv()) {
    return `wiki-asset://local/?rel=${encodeURIComponent(clean)}`;
  }
  return `./wiki/${clean.split("/").map(encodeURIComponent).join("/")}`;
}

export function getItemImageUrl(img?: string): string | null {
  if (!img) return null;
  if (/^(?:https?:|data:|wiki-asset:)/i.test(img)) return img;
  return getWikiAssetUrl(`images/${img}`);
}

const LS_PREFIX = "lamang_preview_";

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLS(key: string, value: unknown): void {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

const SAMPLE_WIKI_ENTRIES: WikiEntryMeta[] = [
  {
    id: "Quêtes/Validation du concept.md",
    name: "Proof of Concept",
    frenchTitle: "Validation du concept",
    category: "Quêtes",
    relativePath: "Quêtes/Validation du concept.md",
    filePath: "Quêtes/Validation du concept.md",
    aliases: "Lab Rat, Morphine, Laboratoire",
    location: "Camp de base / Pha Lang",
    searchText: "Quête Lab Rat permettant de débloquer la production de base de morphine.",
  },
  {
    id: "Armes/M4A1.md",
    name: "M4A1",
    frenchTitle: "Fusil d'assaut M4A1",
    category: "Armes",
    relativePath: "Armes/M4A1.md",
    filePath: "Armes/M4A1.md",
    aliases: "5.56x45, Gunny, Colt",
    location: "Gunny Rang 1",
    searchText: "Carabine 5.56x45mm NATO très modulable, disponible chez Gunny dès le rang 1.",
  },
  {
    id: "Matériaux & Outils/Acier.md",
    name: "Steel",
    frenchTitle: "Acier",
    category: "Matériaux & Outils",
    relativePath: "Matériaux & Outils/Acier.md",
    filePath: "Matériaux & Outils/Acier.md",
    aliases: "Steel, Repère, Construction",
    location: "Zones industrielles, Scierie, Fort Narith",
    searchText: "Matériau de construction essentiel pour améliorer de nombreux établis du Repère.",
  },
  {
    id: "Clés/Ban Pa Elder Room Key.md",
    name: "Ban Pa Elder Room Key",
    frenchTitle: "Clé de la chambre de l'Ancien (Ban Pa)",
    category: "Clés",
    relativePath: "Clés/Ban Pa Elder Room Key.md",
    filePath: "Clés/Ban Pa Elder Room Key.md",
    aliases: "BP Elder, Ban Pa",
    location: "Ban Pa (205, 137)",
    searchText: "Ouvre la pièce verrouillée de la maison sur pilotis à Ban Pa.",
  },
];

const SAMPLE_WIKI_CONTENT: Record<string, string> = {
  "Quêtes/Validation du concept.md": `# Validation du concept

**Marchand :** Lab Rat  
**Catégorie :** Production du Repère

## Objectifs
- Construire les modules de base du **Laboratoire** (Chaleur 1, Extraction/Réaction 3, Filtration 1, Sécurité 1)
- Lancer la première production de **Base de morphine basse qualité**

## Récompenses
| Élément | Valeur |
| --- | --- |
| Recette débloquée | Base de morphine basse qualité |
| Expérience | 450 EXP |
| Réputation | +100 Lab Rat |

> Astuce : Pense à préparer tes matériaux comme [[Matériaux & Outils/Acier|Acier]] avant de lancer l'amélioration.
`,
  "Armes/M4A1.md": `# M4A1

Carabine d'assaut chambrée en **5.56×45mm NATO**, référence polyvalente sur l'île de Lamang.

## Caractéristiques principales
| Statistique | Valeur |
| --- | --- |
| Calibre | 5.56×45mm NATO |
| Cadence | 800 RPM |
| Marchand | Gunny (Rang 1) |
| Mode de tir | Semi / Automatique |

- Compatible avec une vaste gamme de canons (10.5", 14.5", 16", 18", 20").
- Idéale avec munitions **M855** ou **M855A1** contre les cibles blindées.
`,
  "Matériaux & Outils/Acier.md": `# Acier (Steel)

Matériau métallique fondamental utilisé dans la majorité des établis du **Repère**.

## Où le trouver
- Caisses d'outils et entrepôts industriels
- **Scierie** (Sawmill) et hangars de **Fort Narith**
- Garages de **Pha Lang** et **Nam Thaven**
`,
  "Clés/Ban Pa Elder Room Key.md": `# Clé de la chambre de l'Ancien (Ban Pa)

Permet d'accéder à la chambre verrouillée de la maison de l'Ancien au centre de **Ban Pa** (\`205, 137\`).

## Obtention
- Butin sur les insurgés armés de Ban Pa
- Parfois posée sur les tables en bois du village
`,
};

function createBrowserFallbackApi(): GzwApi {
  let config: AppConfig = readLS<AppConfig>("config", {
    wikiPath: "./wiki",
    spotlightShortcut: "Alt+Space",
    spotlightDisplay: "cursor",
    updateChannel: "stable",
    shortcuts: { ...DEFAULT_SHORTCUTS },
    spotlightRegistered: true,
    mode: "PVE",
    characters: [...DEFAULT_CHARACTERS],
    activeCharacterId: DEFAULT_CHARACTERS[0].id,
  });

  const updateState: UpdateState = {
    status: "not-available",
    currentVersion: "0.2.0",
    latestVersion: "0.2.0",
    channel: config.updateChannel || "stable",
    isPrerelease: false,
    progress: 0,
    message: "Mode aperçu navigateur — à jour (v0.2.0).",
    releaseUrl: "https://github.com/Frthec/Lamang-Companion/releases",
    canAutoInstall: false,
    isPackaged: false,
    isPortable: false,
  };

  const noopUnsub = () => () => {};

  return {
    getConfig: async () => config,
    getDisplays: async (): Promise<DisplayInfo[]> => [
      { id: "1", label: "Écran 1 (1920×1080 — Principal)", isPrimary: true },
    ],
    setConfig: async (partial) => {
      config = {
        ...config,
        ...partial,
        shortcuts: {
          ...config.shortcuts,
          ...(partial.shortcuts || {}),
        },
      };
      writeLS("config", config);
      return config;
    },
    pickWikiDir: async () => config.wikiPath,
    scanWiki: async () => SAMPLE_WIKI_ENTRIES,
    readWikiFile: async (filePath) => ({
      content:
        SAMPLE_WIKI_CONTENT[filePath] ||
        `# ${filePath}\n\nContenu de démonstration disponible uniquement dans l'application Electron.`,
      rawLinks: [],
    }),
    loadTodos: async () => readLS<TodoItem[]>("todos", []),
    saveTodos: async (_wikiPath, items) => {
      writeLS("todos", items);
      return true;
    },
    loadHideout: async () => readLS("hideout", null),
    saveHideout: async (_wikiPath, state) => {
      writeLS("hideout", state);
      return true;
    },
    loadProductionQuests: async () => readLS<Record<string, string[]>>("prod_quests", {}),
    saveProductionQuests: async (_wikiPath, state) => {
      writeLS("prod_quests", state);
      return true;
    },
    loadWeaponBuilds: async () => readLS<unknown[]>("weapon_builds", []),
    saveWeaponBuilds: async (_wikiPath, builds) => {
      writeLS("weapon_builds", builds);
      return true;
    },
    toggleSpotlight: async () => {},
    hideSpotlight: async () => {},
    openFromSpotlight: async (_target: SpotlightTarget) => {},
    copyText: async (text) => {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text).catch(() => {});
      }
    },
    openExternal: async (url) => {
      window.open(url, "_blank", "noopener,noreferrer");
    },
    onNavigate: noopUnsub,
    onSpotlightFocus: noopUnsub,
    onTodosUpdated: noopUnsub,
    onHideoutUpdated: noopUnsub,
    onProductionQuestsUpdated: noopUnsub,
    onWeaponBuildsUpdated: noopUnsub,
    onConfigUpdated: noopUnsub,
    getUpdateState: async () => updateState,
    checkForUpdates: async () => updateState,
    downloadUpdate: async () => updateState,
    installUpdate: async () => false,
    onUpdateStatus: noopUnsub,
  };
}

let cachedBridge: GzwApi | null = null;

export function getGzw(): GzwApi {
  if (typeof window !== "undefined" && window.gzw) {
    return window.gzw;
  }
  if (!cachedBridge) {
    cachedBridge = createBrowserFallbackApi();
  }
  return cachedBridge;
}
