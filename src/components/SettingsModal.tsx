import { useEffect, useState } from "react";
import {
  X,
  RotateCcw,
  Keyboard,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Users,
  Plus,
  Trash2,
  RefreshCw,
  Download,
  ExternalLink,
  Settings,
  Monitor,
} from "lucide-react";
import {
  DEFAULT_SHORTCUTS,
  type AppConfig,
  type AppShortcuts,
  type CharacterProfile,
  type DisplayInfo,
  type TodoMode,
  type UpdateChannel,
  type UpdateState,
} from "../types";
import { eventToShortcutString } from "../utils/shortcuts";

export type SettingsSection = "characters" | "shortcuts" | "spotlight" | "updates";

interface SettingsModalProps {
  config: AppConfig;
  updateState: UpdateState;
  initialSection?: SettingsSection;
  onUpdateShortcuts: (next: AppShortcuts) => Promise<void>;
  onUpdateSpotlightDisplay: (displayId: string) => Promise<void>;
  onUpdateChannel: (channel: UpdateChannel) => Promise<void>;
  onUpdateCharacters: (characters: CharacterProfile[], activeId?: string) => Promise<void>;
  onClose: () => void;
  notify: (msg: string) => void;
}

const SHORTCUT_FIELDS: {
  key: keyof AppShortcuts;
  label: string;
  description: string;
  isGlobal?: boolean;
}[] = [
  {
    key: "spotlightGlobal",
    label: "Spotlight global (même en jeu)",
    description: "Ouvre/ferme la barre de recherche flottante par-dessus le jeu",
    isGlobal: true,
  },
  {
    key: "spotlightLocal",
    label: "Spotlight (dans l'application)",
    description: "Raccourci interne quand la fenêtre Lamang Companion est active",
  },
  {
    key: "tabWiki",
    label: "Onglet Wiki",
    description: "Afficher le lecteur de fiches Markdown",
  },
  {
    key: "tabHideout",
    label: "Onglet Repère (Hideout)",
    description: "Afficher la progression des établis et capacités",
  },
  {
    key: "tabTodo",
    label: "Onglet To-Do",
    description: "Afficher la liste de matériaux regroupés",
  },
  {
    key: "tabTacmap",
    label: "Onglet GZW TacMap",
    description: "Afficher la carte interactive intégrée",
  },
  {
    key: "tabProduction",
    label: "Onglet Production",
    description: "Afficher les recettes, démontages et arbres de quêtes",
  },
  {
    key: "tabArmory",
    label: "Onglet Armurerie (Builds)",
    description: "Afficher le constructeur de builds d'armes et accessoires",
  },
  {
    key: "toggleMode",
    label: "Personnage suivant",
    description: "Bascule rapidement vers le personnage suivant (jusqu'à 4)",
  },
  {
    key: "openSettings",
    label: "Ouvrir les Paramètres",
    description: "Ouvre cette fenêtre de configuration",
  },
];

export function SettingsModal({
  config,
  updateState,
  initialSection = "characters",
  onUpdateShortcuts,
  onUpdateSpotlightDisplay,
  onUpdateChannel,
  onUpdateCharacters,
  onClose,
  notify,
}: SettingsModalProps) {
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [recordingKey, setRecordingKey] = useState<keyof AppShortcuts | null>(
    null,
  );
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const activeChannel: UpdateChannel =
    config.updateChannel ||
    updateState.channel ||
    (/-/.test(updateState.currentVersion) ? "prerelease" : "stable");

  useEffect(() => {
    window.gzw?.getDisplays().then(setDisplays).catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (recordingKey) {
          setRecordingKey(null);
        } else {
          onClose();
        }
        return;
      }
      if (!recordingKey) return;
      e.preventDefault();
      e.stopPropagation();

      const combo = eventToShortcutString(e);
      if (!combo) return;

      const nextShortcuts: AppShortcuts = {
        ...config.shortcuts,
        [recordingKey]: combo,
      };
      setRecordingKey(null);
      onUpdateShortcuts(nextShortcuts);
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [recordingKey, config.shortcuts, onUpdateShortcuts, onClose]);

  const handleReset = async () => {
    await onUpdateShortcuts({ ...DEFAULT_SHORTCUTS });
    notify("Raccourcis réinitialisés par défaut");
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="brand-mark" style={{ width: 28, height: 28 }}>
              <Settings size={15} />
            </span>
            <div>
              <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>Paramètres</h2>
              <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                Lamang Companion • v{updateState.currentVersion}
              </div>
            </div>
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={14} /> Fermer
          </button>
        </div>

        {/* Section Tabs */}
        <div className="modal-tabs" role="tablist">
          <button
            type="button"
            className={`modal-tab ${section === "characters" ? "active" : ""}`}
            onClick={() => setSection("characters")}
          >
            <Users size={14} /> Personnages
          </button>
          <button
            type="button"
            className={`modal-tab ${section === "shortcuts" ? "active" : ""}`}
            onClick={() => setSection("shortcuts")}
          >
            <Keyboard size={14} /> Raccourcis
          </button>
          <button
            type="button"
            className={`modal-tab ${section === "spotlight" ? "active" : ""}`}
            onClick={() => setSection("spotlight")}
          >
            <Monitor size={14} /> Spotlight
          </button>
          <button
            type="button"
            className={`modal-tab ${section === "updates" ? "active" : ""}`}
            onClick={() => setSection("updates")}
          >
            <RefreshCw size={14} /> Mises à jour
            {(updateState.status === "available" || updateState.status === "downloaded") && (
              <span className="badge-pill" style={{ background: "var(--accent-soft)", color: "var(--accent-hover)" }}>
                1
              </span>
            )}
          </button>
        </div>

        <div className="modal-body">
          {/* SECTION: CHARACTERS */}
          {section === "characters" && (
            <div key="characters" className="animate-content">
              <div className="card" style={{ marginBottom: 0 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Users size={16} color="var(--accent-hover)" />
                      <strong style={{ fontSize: 14 }}>
                        Profils de personnages ({config.characters.length} / 4)
                      </strong>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 3 }}>
                      Chaque personnage conserve sa propre progression du Repère, de la Production et de la To-Do.
                    </div>
                  </div>
                  {config.characters.length < 4 && (
                    <button
                      className="btn btn-accent btn-sm"
                      onClick={() => {
                        const nextNum = config.characters.length + 1;
                        const newChar: CharacterProfile = {
                          id: `char-${Date.now()}`,
                          name: `Perso ${nextNum}`,
                          mode: "PVE",
                          faction: "LRI",
                        };
                        onUpdateCharacters([...config.characters, newChar], newChar.id);
                      }}
                    >
                      <Plus size={13} /> Ajouter un personnage
                    </button>
                  )}
                </div>

                {config.characters.map((ch) => {
                  const isActive = ch.id === config.activeCharacterId;
                  return (
                    <div
                      key={ch.id}
                      className={`req-row ${isActive ? "ok" : ""}`}
                      style={{ marginBottom: 7, padding: "9px 11px" }}
                    >
                      <input
                        className="input"
                        style={{ maxWidth: 185, padding: "6px 9px", fontSize: 12.5, fontWeight: 600 }}
                        value={ch.name}
                        onChange={(e) => {
                          const next = config.characters.map((c) =>
                            c.id === ch.id ? { ...c, name: e.target.value } : c,
                          );
                          onUpdateCharacters(next);
                        }}
                      />
                      <select
                        className="select"
                        style={{ width: 96, padding: "6px 8px", fontSize: 12 }}
                        value={ch.mode}
                        onChange={(e) => {
                          const next = config.characters.map((c) =>
                            c.id === ch.id
                              ? { ...c, mode: e.target.value as TodoMode }
                              : c,
                          );
                          onUpdateCharacters(next);
                        }}
                      >
                        <option value="PVE">PvE</option>
                        <option value="PVP">PvP</option>
                      </select>
                      <select
                        className="select"
                        style={{ width: 130, padding: "6px 8px", fontSize: 12 }}
                        value={ch.faction || "LRI"}
                        onChange={(e) => {
                          const next = config.characters.map((c) =>
                            c.id === ch.id ? { ...c, faction: e.target.value } : c,
                          );
                          onUpdateCharacters(next);
                        }}
                      >
                        <option value="LRI">Lamang (LRI)</option>
                        <option value="Mithras">Mithras (MSS)</option>
                        <option value="Crimson">Crimson (CSI)</option>
                      </select>
                      <button
                        className="btn btn-sm btn-red"
                        disabled={config.characters.length <= 1}
                        title="Supprimer ce personnage"
                        onClick={() => {
                          if (config.characters.length <= 1) return;
                          const next = config.characters.filter((c) => c.id !== ch.id);
                          const nextActive =
                            config.activeCharacterId === ch.id
                              ? next[0].id
                              : config.activeCharacterId;
                          onUpdateCharacters(next, nextActive);
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION: SHORTCUTS */}
          {section === "shortcuts" && (
            <div key="shortcuts" className="animate-content">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 12,
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  Clique sur un raccourci puis appuie sur ta nouvelle combinaison (<kbd className="kbd">Échap</kbd> pour annuler).
                </div>
                <button className="btn btn-sm" onClick={handleReset}>
                  <RotateCcw size={12} /> Réinitialiser
                </button>
              </div>

              {SHORTCUT_FIELDS.map((field) => {
                const isRecording = recordingKey === field.key;
                const currentVal = config.shortcuts[field.key] || DEFAULT_SHORTCUTS[field.key];
                return (
                  <div key={field.key} className="req-row" style={{ marginBottom: 7 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
                        {field.label}
                        {field.isGlobal &&
                          (config.spotlightRegistered !== false ? (
                            <span className="tag tag-green">
                              <CheckCircle2 size={11} /> Actif
                            </span>
                          ) : (
                            <span className="tag tag-red" title="Déjà pris par le système ou bloqué par Wayland">
                              <AlertTriangle size={11} /> Bloqué / Wayland
                            </span>
                          ))}
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>
                        {field.description}
                      </div>
                    </div>

                    <button
                      className={`btn btn-sm ${isRecording ? "btn-accent shortcut-recording" : ""}`}
                      style={{ minWidth: 150, justifyContent: "center", fontFamily: isRecording ? "inherit" : "var(--font-mono)" }}
                      onClick={() => setRecordingKey(isRecording ? null : field.key)}
                    >
                      {isRecording ? "Appuie sur les touches..." : currentVal}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* SECTION: SPOTLIGHT */}
          {section === "spotlight" && (
            <div key="spotlight" className="animate-content">
              <div className="card" style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>Écran d'affichage du Spotlight</div>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 3 }}>
                      Suivre le curseur (auto) ou forcer sur ton écran de jeu si Wayland bloque la détection du curseur.
                    </div>
                  </div>
                  <select
                    className="select"
                    style={{ width: 250 }}
                    value={config.spotlightDisplay || "cursor"}
                    onChange={(e) => onUpdateSpotlightDisplay(e.target.value)}
                  >
                    <option value="cursor">Suivre le curseur (auto)</option>
                    <option value="main">Écran de la fenêtre principale</option>
                    {displays.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="card" style={{ marginBottom: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 5 }}>
                  Astuce Linux Wayland (KDE / GNOME / Hyprland)
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10, lineHeight: 1.5 }}>
                  Si le raccourci global est bloqué par Wayland, crée un raccourci système dans ton environnement de bureau qui lance l'application avec l'argument <code>--toggle-spotlight</code>.
                </div>
                <button
                  className="btn btn-sm"
                  onClick={async () => {
                    await window.gzw.copyText("--toggle-spotlight");
                    notify("Option --toggle-spotlight copiée !");
                  }}
                >
                  <Copy size={12} /> Copier --toggle-spotlight
                </button>
              </div>
            </div>
          )}

          {/* SECTION: UPDATES */}
          {section === "updates" && (
            <div key="updates" className="animate-content">
              <div className="card" style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <strong style={{ fontSize: 14 }}>Mises à jour (GitHub)</strong>
                      <span className="tag tag-blue tabular">v{updateState.currentVersion}</span>
                      {updateState.status === "available" && (
                        <span className="tag tag-amber">
                          v{updateState.latestVersion} {updateState.isPrerelease ? "(pré-release) " : ""}dispo
                        </span>
                      )}
                      {updateState.status === "downloaded" && (
                        <span className="tag tag-green">Prête à installer</span>
                      )}
                      {updateState.status === "not-available" && (
                        <span className="tag tag-green">À jour ✓</span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 4 }}>
                      {updateState.message ||
                        "Dépôt : Frthec/Lamang-Companion (auto-installation sur Linux AppImage & Windows NSIS)."}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button
                      className="btn btn-sm"
                      disabled={updateState.status === "checking" || updateState.status === "downloading"}
                      onClick={() => window.gzw.checkForUpdates()}
                    >
                      <RefreshCw size={13} className={updateState.status === "checking" ? "spin" : ""} />
                      {updateState.status === "checking" ? "Vérification..." : "Vérifier"}
                    </button>
                    {updateState.status === "available" && (
                      <button
                        className="btn btn-accent btn-sm"
                        onClick={() => window.gzw.downloadUpdate()}
                      >
                        {updateState.canAutoInstall ? (
                          <>
                            <Download size={13} /> Télécharger
                          </>
                        ) : (
                          <>
                            <ExternalLink size={13} /> Ouvrir GitHub
                          </>
                        )}
                      </button>
                    )}
                    {updateState.status === "downloaded" && (
                      <button
                        className="btn btn-green btn-sm"
                        onClick={() => window.gzw.installUpdate()}
                      >
                        <Download size={13} /> Redémarrer & installer
                      </button>
                    )}
                    <button
                      className="btn btn-sm"
                      title="Ouvrir la page des releases sur GitHub"
                      onClick={() => window.gzw.openExternal(updateState.releaseUrl)}
                    >
                      <ExternalLink size={13} /> Releases
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    marginTop: 14,
                    paddingTop: 12,
                    borderTop: "1px solid var(--border)",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>Canal de mise à jour</div>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>
                      Choisis entre les versions stables (Release) ou les versions de test (Pré-release / bêta).
                    </div>
                  </div>
                  <div className="mode-switch">
                    <button
                      type="button"
                      className={`mode-btn ${activeChannel === "stable" ? "active-pve" : ""}`}
                      disabled={updateState.status === "downloading"}
                      onClick={() => {
                        if (activeChannel !== "stable") onUpdateChannel("stable");
                      }}
                    >
                      Release (stable)
                    </button>
                    <button
                      type="button"
                      className={`mode-btn ${activeChannel === "prerelease" ? "active-pvp" : ""}`}
                      style={
                        activeChannel === "prerelease"
                          ? { background: "var(--accent-soft)", color: "var(--accent-hover)" }
                          : undefined
                      }
                      disabled={updateState.status === "downloading"}
                      onClick={() => {
                        if (activeChannel !== "prerelease") onUpdateChannel("prerelease");
                      }}
                    >
                      Pré-release (bêta)
                    </button>
                  </div>
                </div>

                {updateState.status === "downloading" && (
                  <div style={{ marginTop: 10 }}>
                    <div className="progress-bar">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, Math.max(0, updateState.progress || 0))}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div
            style={{
              marginTop: 16,
              paddingTop: 12,
              borderTop: "1px solid var(--border-subtle)",
              textAlign: "center",
              fontSize: 12,
              color: "var(--muted)",
            }}
          >
            Créé par <strong style={{ color: "var(--text-strong)" }}>Frthec</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
