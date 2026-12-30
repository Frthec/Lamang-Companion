import { useEffect, useMemo, useRef, useState } from "react";
import {
  MapPin,
  X,
  RotateCw,
  ExternalLink,
  Filter,
  ShieldCheck,
  Lock,
} from "lucide-react";
import type {
  ProductionRecipe,
  TacMapRegionPreset,
} from "../data/productionData";

interface DisassemblyMapModalProps {
  recipe: ProductionRecipe;
  regions: TacMapRegionPreset[];
  onClose: () => void;
}

const TACMAP_BASE = "https://gzwtacmap.com/maps/lamang";

function buildRegionMapUrl(region?: TacMapRegionPreset): string {
  if (!region) return TACMAP_BASE;
  return `${TACMAP_BASE}?x=${region.x}&y=${region.y}&z=${region.z}`;
}

/**
 * Script injecté dans le webview isolé (partition éphémère) pour :
 * 1) Fermer automatiquement le bandeau d'avertissement ("I understand. Continue.")
 * 2) Ne garder activés QUE :
 *    - Disassembly Item (groupe 74)
 *    - Key-locked Doors (groupe 3)
 *    - Code-locked Doors (groupe 48)
 * Aucun impact sur la partition `persist:tacmap` de l'onglet GZW TacMap principal.
 */
const AUTO_FILTER_SCRIPT = `
(() => {
  const WANTED_IDS = new Set([74, 3, 48]);
  const WANTED_LABELS = new Set([
    "disassembly item",
    "key-locked doors",
    "code-locked doors",
  ]);

  const dismissDisclaimer = () => {
    const btns = Array.from(document.querySelectorAll("button"));
    for (const btn of btns) {
      const txt = (btn.textContent || "").trim().toLowerCase();
      if (txt.includes("i understand") || txt === "continue" || txt === "continue.") {
        btn.click();
        return true;
      }
    }
    return false;
  };

  const isBlueActive = (el) => {
    if (!el) return false;
    const bg = window.getComputedStyle(el).backgroundColor || "";
    const m = bg.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
    if (!m) return false;
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    const a = m[4] !== undefined ? Number(m[4]) : 1;
    return a > 0.2 && b > 120 && b > r + 40 && b > g + 20;
  };

  const isRowActive = (row, toggleEl) => {
    const cb = row.querySelector('input[type="checkbox"]');
    if (cb) return cb.checked;

    const target = toggleEl || row;
    const ariaPressed = target.getAttribute?.("aria-pressed");
    if (ariaPressed === "true") return true;
    if (ariaPressed === "false") return false;

    const ariaChecked = target.getAttribute?.("aria-checked");
    if (ariaChecked === "true") return true;
    if (ariaChecked === "false") return false;

    const dataState = target.getAttribute?.("data-state") || row.getAttribute?.("data-state");
    if (dataState === "checked" || dataState === "on" || dataState === "active") return true;
    if (dataState === "unchecked" || dataState === "off" || dataState === "inactive") return false;

    if (isBlueActive(row) || isBlueActive(target) || isBlueActive(row.parentElement)) {
      return true;
    }

    const cls = ((target.className || "") + " " + (row.className || "")).toLowerCase();
    if (cls.includes("bg-blue") || cls.includes("bg-primary")) return true;
    if (cls.includes("line-through")) return false;

    return false;
  };

  const applyFiltersOnce = () => {
    dismissDisclaimer();

    const detailLinks = Array.from(
      document.querySelectorAll('a[href*="/maps/lamang/group/"]'),
    );
    if (detailLinks.length < 3) {
      return { ready: false, toggled: 0, found: detailLinks.length };
    }

    const seenRows = new Set();
    let toggled = 0;

    for (const link of detailLinks) {
      const href = link.getAttribute("href") || "";
      const match = href.match(/\\/maps\\/lamang\\/group\\/(\\d+)/);
      if (!match) continue;
      const groupId = Number(match[1]);

      // Remonter au conteneur de la ligne qui contient le bouton/label + le lien Details
      let row = link.parentElement;
      if (row && row.children.length <= 1 && row.parentElement) {
        row = row.parentElement;
      }
      if (!row || seenRows.has(row)) continue;
      seenRows.add(row);

      // Trouver l'élément cliquable qui active/désactive ce groupe (pas le lien Details)
      let toggleEl =
        row.querySelector('input[type="checkbox"]') ||
        Array.from(row.querySelectorAll("button")).find(
          (b) => !b.contains(link) && (b.textContent || "").trim().toLowerCase() !== "details",
        ) ||
        Array.from(row.children).find((el) => el !== link && !el.contains(link)) ||
        null;

      const labelText = (toggleEl?.textContent || row.textContent || "")
        .replace(/details/gi, "")
        .trim()
        .toLowerCase();

      const shouldBeOn = WANTED_IDS.has(groupId) || WANTED_LABELS.has(labelText);
      const currentlyOn = isRowActive(row, toggleEl);

      if (shouldBeOn !== currentlyOn && toggleEl) {
        toggleEl.click();
        toggled++;
      }
    }

    return { ready: true, toggled, found: seenRows.size };
  };

  if (window.__gzwFilterTimer) {
    clearInterval(window.__gzwFilterTimer);
  }

  let attempts = 0;
  let applied = false;

  const tick = () => {
    attempts++;
    const res = applyFiltersOnce();
    if (res.ready && !applied) {
      applied = true;
      // Deuxième passe rapide après 350ms pour vérifier que le disclaimer n'a pas bloqué un clic
      setTimeout(() => {
        applyFiltersOnce();
      }, 350);
      clearInterval(window.__gzwFilterTimer);
      window.__gzwFilterTimer = null;
    } else if (attempts >= 24) {
      clearInterval(window.__gzwFilterTimer);
      window.__gzwFilterTimer = null;
    }
  };

  tick();
  if (!applied) {
    window.__gzwFilterTimer = setInterval(tick, 350);
  }
  return "started";
})();
`;

export function DisassemblyMapModal({
  recipe,
  regions,
  onClose,
}: DisassemblyMapModalProps) {
  const webviewRef = useRef<any>(null);
  const [activeRegionIdx, setActiveRegionIdx] = useState(0);
  const [filterStatus, setFilterStatus] = useState<"loading" | "applied">(
    "loading",
  );

  const activeRegion = regions[activeRegionIdx] ?? regions[0];

  const [initialUrl] = useState(() => buildRegionMapUrl(regions[0]));

  const currentUrl = useMemo(
    () => buildRegionMapUrl(activeRegion),
    [activeRegion],
  );

  // Fermer avec Échap
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const runFilterScript = () => {
    const wv = webviewRef.current;
    if (!wv || typeof wv.executeJavaScript !== "function") return;
    wv.executeJavaScript(AUTO_FILTER_SCRIPT)
      .then(() => {
        setFilterStatus("applied");
      })
      .catch(() => {
        // Ignorer si la page est en cours de navigation
      });
  };

  // Appliquer le filtre automatique dès que la carte est prête
  useEffect(() => {
    const wv = webviewRef.current;
    if (!wv) return;

    const handleDomReady = () => {
      runFilterScript();
    };

    const handleStartLoading = () => {
      setFilterStatus("loading");
    };

    const handleStopLoading = () => {
      setFilterStatus("applied");
    };

    wv.addEventListener("dom-ready", handleDomReady);
    wv.addEventListener("did-start-loading", handleStartLoading);
    wv.addEventListener("did-stop-loading", handleStopLoading);
    return () => {
      wv.removeEventListener("dom-ready", handleDomReady);
      wv.removeEventListener("did-start-loading", handleStartLoading);
      wv.removeEventListener("did-stop-loading", handleStopLoading);
    };
  }, [activeRegionIdx]);

  const handleSelectRegion = (idx: number) => {
    setActiveRegionIdx(idx);
    setFilterStatus("loading");
    const target = regions[idx];
    if (webviewRef.current?.loadURL) {
      webviewRef.current.loadURL(buildRegionMapUrl(target));
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.78)",
        zIndex: 9000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 18,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: "94vw",
          height: "90vh",
          maxWidth: 1600,
          background: "var(--bg)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.65)",
        }}
      >
        {/* En-tête de la modale */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "10px 14px",
            background: "var(--panel)",
            borderBottom: "1px solid var(--border)",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <MapPin size={17} style={{ color: "var(--accent)", flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: 14,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                Emplacements — {recipe.nameFr}
              </div>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>
                {recipe.nameEn} • Filtre : Objets à démonter + Portes barrées (clés & codes)
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <span
              className="tag tag-green"
              title="Cette carte utilise une session éphémère séparée : tes filtres et marqueurs dans l'onglet GZW TacMap principal ne sont jamais modifiés."
            >
              <ShieldCheck size={12} /> Session isolée
            </span>
            <button
              className="btn btn-sm"
              onClick={onClose}
              title="Fermer (Échap)"
            >
              <X size={14} /> Fermer
            </button>
          </div>
        </div>

        {/* Barre de contrôles (régions + filtres + actions) */}
        <div
          className="tacmap-bar"
          style={{
            flexWrap: "wrap",
            gap: 6,
            padding: "7px 14px",
          }}
        >
          {regions.map((reg, idx) => {
            const isSelected = idx === activeRegionIdx;
            return (
              <button
                key={reg.label}
                className={`btn btn-sm ${isSelected ? "btn-accent" : ""}`}
                onClick={() => handleSelectRegion(idx)}
                title={`Centrer sur ${reg.label} (${reg.grid})`}
              >
                <MapPin size={12} /> {reg.label} ({reg.grid})
              </button>
            );
          })}

          <div
            style={{
              width: 1,
              height: 18,
              background: "var(--border)",
              margin: "0 4px",
            }}
          />

          <button
            className="btn btn-sm"
            onClick={runFilterScript}
            title="Réappliquer le filtre : uniquement Objets à démonter + Portes à clé + Portes à code"
          >
            <Filter size={12} /> Réappliquer filtres
          </button>

          <button
            className="btn btn-sm"
            onClick={() => webviewRef.current?.reload?.()}
            title="Recharger la carte"
          >
            <RotateCw size={12} />
          </button>

          <span
            style={{
              fontSize: 11,
              color: "var(--muted)",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              marginLeft: 4,
            }}
          >
            <Lock size={11} />
            {filterStatus === "loading"
              ? "Chargement de la zone..."
              : "Objets à démonter + Portes barrées"}
          </span>

          <button
            className="btn btn-sm"
            style={{ marginLeft: "auto" }}
            onClick={() => window.gzw.openExternal(currentUrl)}
            title="Ouvrir cette vue dans le navigateur externe"
          >
            <ExternalLink size={12} /> Navigateur externe
          </button>
        </div>

        {/* Webview isolée (partition sans "persist:" = éphémère, indépendante de persist:tacmap) */}
        <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
          {/* @ts-expect-error Electron webview tag */}
          <webview
            ref={webviewRef}
            src={initialUrl}
            partition="tacmap-disassembly-preview"
            className="tacmap-webview"
            style={{ width: "100%", height: "100%" }}
          />
        </div>
      </div>
    </div>
  );
}
