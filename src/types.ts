export type TodoMode = "PVE" | "PVP";
export type MainTab = "wiki" | "hideout" | "production" | "armory" | "todo" | "tacmap";

export interface CharacterProfile {
  id: string;
  name: string;
  mode: TodoMode;
  faction?: string;
}

export const DEFAULT_CHARACTERS: CharacterProfile[] = [
  { id: "PVE", name: "Perso 1", mode: "PVE", faction: "LRI" },
  { id: "PVP", name: "Perso 2", mode: "PVP", faction: "Mithras" },
];

export interface WikiEntryMeta {
  id: string;
  name: string;
  category: string;
  relativePath: string;
  filePath: string;
  frenchTitle?: string;
  aliases?: string;
  location?: string;
  searchText?: string;
}

export interface TodoItem {
  id: string;
  title: string;
  mode: TodoMode;
  /** ID du personnage propriétaire (rétrocompatible avec PVE/PVP) */
  characterId?: string;
  current: number;
  target: number;
  done: boolean;
  note?: string;
  sources?: Record<string, number>;
  relativeEntryPath?: string;
  category?: string;
  createdAt: number;
}

export interface AppShortcuts {
  spotlightGlobal: string;
  spotlightLocal: string;
  tabWiki: string;
  tabHideout: string;
  tabTodo: string;
  tabTacmap: string;
  tabProduction: string;
  tabArmory: string;
  toggleMode: string;
  openSettings: string;
}

export const DEFAULT_SHORTCUTS: AppShortcuts = {
  spotlightGlobal: "Alt+Space",
  spotlightLocal: "Ctrl+K",
  tabWiki: "Ctrl+1",
  tabHideout: "Ctrl+2",
  tabTodo: "Ctrl+3",
  tabTacmap: "Ctrl+4",
  tabProduction: "Ctrl+5",
  tabArmory: "Ctrl+6",
  toggleMode: "Ctrl+M",
  openSettings: "Ctrl+,",
};

export interface DisplayInfo {
  id: string;
  label: string;
  isPrimary: boolean;
}

export type UpdateChannel = "stable" | "prerelease";

export interface AppConfig {
  wikiPath: string;
  spotlightShortcut: string;
  spotlightDisplay?: string;
  updateChannel?: UpdateChannel;
  shortcuts: AppShortcuts;
  spotlightRegistered?: boolean;
  mode: TodoMode;
  characters: CharacterProfile[];
  activeCharacterId: string;
}

export interface SpotlightTarget {
  tab: MainTab;
  entryPath?: string;
  stationId?: string;
  recipeId?: string;
  firearmCid?: number;
  buildId?: string;
  mode?: TodoMode;
  characterId?: string;
}

export type UpdateStatusKind =
  | "idle"
  | "checking"
  | "available"
  | "not-available"
  | "downloading"
  | "downloaded"
  | "error";

export interface UpdateState {
  status: UpdateStatusKind;
  currentVersion: string;
  latestVersion?: string;
  channel?: UpdateChannel;
  isPrerelease?: boolean;
  progress?: number;
  message?: string;
  releaseUrl: string;
  canAutoInstall: boolean;
  isPackaged: boolean;
  isPortable: boolean;
}

export interface GzwApi {
  getConfig: () => Promise<AppConfig>;
  getDisplays: () => Promise<DisplayInfo[]>;
  setConfig: (partial: Partial<AppConfig>) => Promise<AppConfig>;
  pickWikiDir: () => Promise<string | null>;
  scanWiki: (wikiPath?: string) => Promise<WikiEntryMeta[]>;
  readWikiFile: (
    filePath: string,
  ) => Promise<{ content: string; rawLinks: string[] }>;
  loadTodos: (wikiPath?: string) => Promise<TodoItem[]>;
  saveTodos: (wikiPath: string, items: TodoItem[]) => Promise<boolean>;
  loadHideout: (wikiPath?: string) => Promise<unknown>;
  saveHideout: (wikiPath: string, state: unknown) => Promise<boolean>;
  loadProductionQuests: (wikiPath?: string) => Promise<Record<string, string[]>>;
  saveProductionQuests: (
    wikiPath: string,
    state: Record<string, string[]>,
  ) => Promise<boolean>;
  loadWeaponBuilds: (wikiPath?: string) => Promise<unknown[]>;
  saveWeaponBuilds: (wikiPath: string, builds: unknown[]) => Promise<boolean>;
  toggleSpotlight: () => Promise<void>;
  hideSpotlight: () => Promise<void>;
  openFromSpotlight: (target: SpotlightTarget) => Promise<void>;
  copyText: (text: string) => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  onNavigate: (cb: (target: SpotlightTarget) => void) => () => void;
  onSpotlightFocus: (cb: () => void) => () => void;
  onTodosUpdated: (cb: (items: TodoItem[]) => void) => () => void;
  onHideoutUpdated: (cb: (state: unknown) => void) => () => void;
  onProductionQuestsUpdated: (
    cb: (state: Record<string, string[]>) => void,
  ) => () => void;
  onWeaponBuildsUpdated: (cb: (builds: unknown[]) => void) => () => void;
  onConfigUpdated: (cb: (cfg: AppConfig) => void) => () => void;
  getUpdateState: () => Promise<UpdateState>;
  checkForUpdates: () => Promise<UpdateState>;
  downloadUpdate: () => Promise<UpdateState>;
  installUpdate: () => Promise<boolean>;
  onUpdateStatus: (cb: (state: UpdateState) => void) => () => void;
}

declare global {
  interface Window {
    gzw: GzwApi;
  }
}
