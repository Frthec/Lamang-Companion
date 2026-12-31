import { useEffect, useState } from "react";
import { X, RotateCcw, Keyboard, CheckCircle2, AlertTriangle, Copy, Users, Plus, Trash2, RefreshCw, Download, ExternalLink } from "lucide-react";
import { DEFAULT_SHORTCUTS, type AppConfig, type AppShortcuts, type CharacterProfile, type DisplayInfo, type TodoMode, type UpdateChannel, type UpdateState } from "../types";
import { eventToShortcutString } from "../utils/shortcuts";

interface SettingsModalProps {
  config: AppConfig;
  updateState: UpdateState;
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
  onUpdateShortcuts,
  onUpdateSpotlightDisplay,
  onUpdateChannel,
  onUpdateCharacters,
  onClose,
  notify,
}: SettingsModalProps) {
  const [recordingKey, setRecordingKey] = useState<keyof AppShortcuts | null>(
    null,
  );
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const activeChannel: UpdateChannel =
    config.updateChannel || updateState.channel || (/-/.test(updateState.currentVersion) ? "prerelease" : "stable");

  useEffect(() => {
    window.gzw.getDisplays().then(setDisplays).catch(() => {});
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
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Keyboard size={18} color="#f59e0b" />
            <h2 style={{ margin: 0, fontSize: 17 }}>Paramètres & Raccourcis clavier</h2>
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={14} /> Fermer
          </button>
        </div>

        <div className="modal-body">
          <div className="card" style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 13 }}>Mises à jour (GitHub)</strong>
                  <span className="tag tag-blue">v{updateState.currentVersion}</span>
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
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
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
                  <RefreshCw size={13} />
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
                marginTop: 12,
                paddingTop: 10,
                borderTop: "1px solid var(--border)",
                flexWrap: "wrap",
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 12.5 }}>Canal de mise à jour</div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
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
                      ? { background: "var(--accent-soft)", color: "var(--accent)" }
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
              <div style={{ marginTop: 8 }}>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.min(100, Math.max(0, updateState.progress || 0))}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="card" style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>Écran d'affichage du Spotlight</div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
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


          <div className="card" style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Users size={16} color="#f59e0b" />
                <strong style={{ fontSize: 13 }}>
                  Personnages ({config.characters.length} / 4)
                </strong>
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

            {config.characters.map((ch) => (
              <div
                key={ch.id}
                className="req-row"
                style={{ marginBottom: 6, padding: "8px 10px" }}
              >
                <input
                  className="input"
                  style={{ maxWidth: 180, padding: "5px 8px", fontSize: 12 }}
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
                  style={{ width: 95, padding: "5px 8px", fontSize: 12 }}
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
                  style={{ width: 120, padding: "5px 8px", fontSize: 12 }}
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
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              Clique sur un raccourci puis appuie sur ta nouvelle combinaison de touches (Échap pour annuler).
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
                    {field.isGlobal && (
                      config.spotlightRegistered !== false ? (
                        <span className="tag tag-green">
                          <CheckCircle2 size={11} /> Actif
                        </span>
                      ) : (
                        <span className="tag tag-red" title="Déjà pris par le système ou bloqué par Wayland">
                          <AlertTriangle size={11} /> Bloqué / Wayland
                        </span>
                      )
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
                    {field.description}
                  </div>
                </div>

                <button
                  className={`btn btn-sm ${isRecording ? "btn-accent" : ""}`}
                  style={{ minWidth: 145, justifyContent: "center" }}
                  onClick={() => setRecordingKey(isRecording ? null : field.key)}
                >
                  {isRecording ? "Appuie sur les touches..." : currentVal}
                </button>
              </div>
            );
          })}

          <div className="card" style={{ marginTop: 14, marginBottom: 0, background: "var(--bg)" }}>
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              Astuce Linux Wayland (KDE / GNOME / Hyprland)
            </div>
            <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>
              Si le raccourci global est bloqué par Wayland, crée un raccourci système dans ton bureau qui lance l'app avec l'option <code>--toggle-spotlight</code>.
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

          <div
            style={{
              marginTop: 14,
              paddingTop: 10,
              borderTop: "1px solid var(--border)",
              textAlign: "center",
              fontSize: 12,
              color: "var(--muted)",
            }}
          >
            Créé par <strong style={{ color: "var(--text)" }}>Frthec</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
