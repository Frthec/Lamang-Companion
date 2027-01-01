import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  FolderOpen,
  Keyboard,
  Monitor,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  AppConfig,
  AppShortcuts,
  CharacterProfile,
  DisplayInfo,
  TodoMode,
  UpdateChannel,
  UpdateState,
} from "../types";
import { DEFAULT_SHORTCUTS } from "../types";
import type { ToastNotice } from "../App";
import { eventToShortcutString } from "../utils/shortcuts";
import { getGzw } from "../utils/gzwBridge";

interface SettingsModalProps {
  config: AppConfig;
  updateState: UpdateState | null;
  initialSection?: "general" | "shortcuts" | "updates";
  onSaveConfig: (partial: Partial<AppConfig>) => Promise<AppConfig>;
  onClose: () => void;
  onToast: (msg: string, tone?: ToastNotice["tone"]) => void;
}

const FACTIONS = ["LRI", "Mithras", "Crimson"] as const;

const SHORTCUT_FIELDS: { key: keyof AppShortcuts; label: string; desc?: string }[] = [
  {
    key: "spotlightGlobal",
    label: "Spotlight global (hors app / en jeu)",
    desc: "Raccourci système enregistré par Electron",
  },
  { key: "spotlightLocal", label: "Spotlight rapide dans l'application" },
  { key: "tabWiki", label: "Ouvrir l'onglet Wiki" },
  { key: "tabHideout", label: "Ouvrir l'onglet Repère" },
  { key: "tabProduction", label: "Ouvrir l'onglet Production" },
  { key: "tabArmory", label: "Ouvrir l'onglet Armurerie" },
  { key: "tabTodo", label: "Ouvrir l'onglet To-Do" },
  { key: "tabTacmap", label: "Ouvrir l'onglet TacMap" },
  { key: "toggleMode", label: "Basculer vers le profil suivant" },
  { key: "openSettings", label: "Ouvrir les Paramètres" },
];

export function SettingsModal({
  config,
  updateState,
  initialSection = "general",
  onSaveConfig,
  onClose,
  onToast,
}: SettingsModalProps) {
  const gzw = useMemo(() => getGzw(), []);
  const [section, setSection] = useState<"general" | "shortcuts" | "updates">(
    initialSection,
  );
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [recordingKey, setRecordingKey] = useState<keyof AppShortcuts | null>(
    null,
  );
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    gzw.getDisplays().then(setDisplays).catch(() => {});
  }, [gzw]);

  // Capture shortcut when recording
  useEffect(() => {
    if (!recordingKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setRecordingKey(null);
        return;
      }
      const combo = eventToShortcutString(e);
      if (!combo) return;
      const nextShortcuts: AppShortcuts = {
        ...config.shortcuts,
        [recordingKey]: combo,
      };
      onSaveConfig({
        shortcuts: nextShortcuts,
        ...(recordingKey === "spotlightGlobal" ? { spotlightShortcut: combo } : {}),
      });
      setRecordingKey(null);
      onToast(`Raccourci enregistré : ${combo}`, "success");
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [recordingKey, config.shortcuts, onSaveConfig, onToast]);

  const updateCharacter = (id: string, patch: Partial<CharacterProfile>) => {
    const nextChars = config.characters.map((c) =>
      c.id === id ? { ...c, ...patch } : c,
    );
    const active = nextChars.find((c) => c.id === config.activeCharacterId);
    onSaveConfig({
      characters: nextChars,
      ...(active ? { mode: active.mode } : {}),
    });
  };

  const addCharacter = () => {
    if (config.characters.length >= 4) return;
    const idx = config.characters.length + 1;
    const newChar: CharacterProfile = {
      id: `char-${Date.now().toString(36)}`,
      name: `Perso ${idx}`,
      mode: "PVE",
      faction: "LRI",
    };
    onSaveConfig({ characters: [...config.characters, newChar] });
    onToast(`Profil « ${newChar.name} » ajouté`, "success");
  };

  const deleteCharacter = (id: string) => {
    if (config.characters.length <= 1) return;
    const nextChars = config.characters.filter((c) => c.id !== id);
    const nextActive =
      config.activeCharacterId === id ? nextChars[0] : nextChars.find((c) => c.id === config.activeCharacterId) || nextChars[0];
    onSaveConfig({
      characters: nextChars,
      activeCharacterId: nextActive.id,
      mode: nextActive.mode,
    });
    onToast("Profil supprimé");
  };

  const handlePickWikiDir = async () => {
    const chosen = await gzw.pickWikiDir();
    if (chosen) {
      onToast("Dossier Wiki mis à jour", "success");
    }
  };

  const handleChannelChange = async (channel: UpdateChannel) => {
    await onSaveConfig({ updateChannel: channel });
    onToast(
      channel === "prerelease"
        ? "Canal Pré-release (bêta) sélectionné"
        : "Canal Release (stable) sélectionné",
    );
  };

  const handleCheckUpdates = async () => {
    setChecking(true);
    try {
      await gzw.checkForUpdates();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !recordingKey) onClose();
      }}
    >
      <div className="modal-dialog" role="dialog" aria-modal="true">
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <h2 className="modal-title">Paramètres</h2>
            <div className="segmented">
              <button
                className={`segmented-btn ${section === "general" ? "active" : ""}`}
                onClick={() => setSection("general")}
              >
                <Users size={13} />
                Profils & Général
              </button>
              <button
                className={`segmented-btn ${section === "shortcuts" ? "active" : ""}`}
                onClick={() => setSection("shortcuts")}
              >
                <Keyboard size={13} />
                Raccourcis
              </button>
              <button
                className={`segmented-btn ${section === "updates" ? "active" : ""}`}
                onClick={() => setSection("updates")}
              >
                <Download size={13} />
                Mises à jour
              </button>
            </div>
          </div>

          <button
            className="btn btn-ghost btn-icon btn-sm"
            onClick={onClose}
            aria-label="Fermer les paramètres"
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {section === "general" && (
            <div className="settings-grid">
              {/* Characters */}
              <div className="settings-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <strong style={{ fontSize: 13.5 }}>Profils opérateur (max 4)</strong>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      Chaque profil conserve son propre Repère, ses quêtes et sa To-Do.
                    </div>
                  </div>
                  <button
                    className="btn btn-sm"
                    disabled={config.characters.length >= 4}
                    onClick={addCharacter}
                  >
                    <Plus size={13} />
                    Ajouter
                  </button>
                </div>

                {config.characters.map((ch) => {
                  const isActive = ch.id === config.activeCharacterId;
                  return (
                    <div
                      key={ch.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "8px 10px",
                        borderRadius: "var(--radius-sm)",
                        background: "var(--bg-surface)",
                        border: `1px solid ${
                          isActive ? "var(--accent-border)" : "var(--border-subtle)"
                        }`,
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        className={`btn btn-xs ${isActive ? "btn-primary" : ""}`}
                        onClick={() =>
                          onSaveConfig({ activeCharacterId: ch.id, mode: ch.mode })
                        }
                        title="Activer ce profil"
                      >
                        {isActive ? <Check size={12} /> : "Activer"}
                      </button>

                      <input
                        type="text"
                        className="field-input"
                        style={{ flex: "1 1 130px", height: 30 }}
                        value={ch.name}
                        onChange={(e) =>
                          updateCharacter(ch.id, { name: e.target.value })
                        }
                        maxLength={28}
                      />

                      <select
                        className="field-select"
                        style={{ height: 30 }}
                        value={ch.mode}
                        onChange={(e) =>
                          updateCharacter(ch.id, {
                            mode: e.target.value as TodoMode,
                          })
                        }
                      >
                        <option value="PVE">PvE</option>
                        <option value="PVP">PvP</option>
                      </select>

                      <select
                        className="field-select"
                        style={{ height: 30 }}
                        value={ch.faction || "LRI"}
                        onChange={(e) =>
                          updateCharacter(ch.id, { faction: e.target.value })
                        }
                      >
                        {FACTIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>

                      <button
                        className="btn btn-ghost btn-icon btn-xs"
                        disabled={config.characters.length <= 1}
                        onClick={() => deleteCharacter(ch.id)}
                        title="Supprimer ce profil"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Wiki Directory */}
              <div className="settings-card">
                <div className="settings-row">
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: 13 }}>Dossier racine du Wiki</strong>
                    <div
                      className="mono"
                      style={{
                        fontSize: 11.5,
                        color: "var(--text-muted)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        maxWidth: 420,
                      }}
                    >
                      {config.wikiPath || "Wiki intégré par défaut"}
                    </div>
                  </div>
                  <button className="btn btn-sm" onClick={handlePickWikiDir}>
                    <FolderOpen size={13} />
                    Changer
                  </button>
                </div>

                <div className="settings-row">
                  <div>
                    <strong style={{ fontSize: 13, display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Monitor size={14} /> Écran du Spotlight flottant
                    </strong>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      Choisis sur quel moniteur afficher la fenêtre Spotlight.
                    </div>
                  </div>
                  <select
                    className="field-select"
                    value={config.spotlightDisplay || "cursor"}
                    onChange={(e) =>
                      onSaveConfig({ spotlightDisplay: e.target.value })
                    }
                  >
                    <option value="cursor">Suivre le curseur</option>
                    <option value="main">Écran de la fenêtre principale</option>
                    {displays.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {section === "shortcuts" && (
            <div className="settings-grid">
              <div className="settings-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Clique sur un raccourci puis appuie sur la nouvelle combinaison (Échap pour annuler).
                  </div>
                  <button
                    className="btn btn-xs"
                    onClick={() => {
                      onSaveConfig({
                        shortcuts: { ...DEFAULT_SHORTCUTS },
                        spotlightShortcut: DEFAULT_SHORTCUTS.spotlightGlobal,
                      });
                      onToast("Raccourcis réinitialisés par défaut");
                    }}
                  >
                    <RotateCcw size={12} />
                    Réinitialiser
                  </button>
                </div>

                {SHORTCUT_FIELDS.map((field) => {
                  const isRec = recordingKey === field.key;
                  const val = config.shortcuts[field.key] || "";
                  return (
                    <div key={field.key} className="settings-row">
                      <div>
                        <div style={{ fontWeight: 500, fontSize: 13 }}>{field.label}</div>
                        {field.desc && (
                          <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                            {field.desc}
                            {field.key === "spotlightGlobal" &&
                              config.spotlightRegistered === false && (
                                <span style={{ color: "var(--crimson)", marginLeft: 8 }}>
                                  (Non enregistré par l'OS)
                                </span>
                              )}
                          </div>
                        )}
                      </div>
                      <button
                        className={`shortcut-capture-btn ${isRec ? "recording" : ""}`}
                        onClick={() => setRecordingKey(isRec ? null : field.key)}
                      >
                        {isRec ? "Appuie sur une touche..." : val || "Aucun"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === "updates" && (
            <div className="settings-grid">
              <div className="settings-card">
                <div className="settings-row">
                  <div>
                    <strong style={{ fontSize: 13.5 }}>Version installée</strong>
                    <div className="mono" style={{ fontSize: 12.5, color: "var(--accent)" }}>
                      v{updateState?.currentVersion || "0.2.0"}
                    </div>
                  </div>

                  <div className="segmented">
                    <button
                      className={`segmented-btn ${
                        (config.updateChannel || "stable") === "stable"
                          ? "active"
                          : ""
                      }`}
                      onClick={() => handleChannelChange("stable")}
                    >
                      Release (stable)
                    </button>
                    <button
                      className={`segmented-btn ${
                        config.updateChannel === "prerelease" ? "active" : ""
                      }`}
                      onClick={() => handleChannelChange("prerelease")}
                    >
                      Pré-release (bêta)
                    </button>
                  </div>
                </div>

                {updateState && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 6 }}>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      {updateState.message || "Prêt à vérifier les mises à jour sur GitHub."}
                    </div>

                    {updateState.status === "downloading" && (
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${updateState.progress || 0}%` }}
                        />
                      </div>
                    )}

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        className="btn btn-sm"
                        disabled={checking || updateState.status === "downloading"}
                        onClick={handleCheckUpdates}
                      >
                        <RefreshCw size={13} />
                        {checking ? "Vérification..." : "Vérifier maintenant"}
                      </button>

                      {updateState.status === "available" && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => gzw.downloadUpdate()}
                        >
                          <Download size={13} />
                          {updateState.canAutoInstall
                            ? `Télécharger v${updateState.latestVersion}`
                            : "Ouvrir sur GitHub"}
                        </button>
                      )}

                      {updateState.status === "downloaded" && (
                        <button
                          className="btn btn-emerald btn-sm"
                          onClick={() => gzw.installUpdate()}
                        >
                          Installer et redémarrer
                        </button>
                      )}

                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => gzw.openExternal(updateState.releaseUrl)}
                      >
                        <ExternalLink size={13} />
                        GitHub Releases
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
