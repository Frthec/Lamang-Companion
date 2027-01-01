import React, { useMemo, useRef, useState } from "react";
import { Copy, ExternalLink, MapPin, RefreshCw, X } from "lucide-react";
import {
  getDisassemblyTacMapRegions,
  type ProductionRecipe,
  type TacMapRegionPreset,
} from "../data/productionData";
import { getGzw, isElectronEnv } from "../utils/gzwBridge";
import type { ToastNotice } from "../App";

interface DisassemblyMapModalProps {
  recipe: ProductionRecipe;
  onClose: () => void;
  onToast: (msg: string, tone?: ToastNotice["tone"]) => void;
}

const WebviewTag = "webview" as unknown as React.ElementType;

function buildTacMapUrl(region?: TacMapRegionPreset): string {
  if (!region) return "https://gzwtacmap.com/maps/lamang";
  return `https://gzwtacmap.com/maps/lamang?x=${region.x}&y=${region.y}&z=${region.z}`;
}

export function DisassemblyMapModal({
  recipe,
  onClose,
  onToast,
}: DisassemblyMapModalProps) {
  const gzw = useMemo(() => getGzw(), []);
  const regions = useMemo(
    () => getDisassemblyTacMapRegions(recipe.sourceLocation),
    [recipe.sourceLocation],
  );
  const [selectedIdx, setSelectedIdx] = useState(0);
  const webviewRef = useRef<HTMLElement | null>(null);
  const inElectron = isElectronEnv();

  const currentRegion = regions[selectedIdx] || regions[0];
  const targetUrl = buildTacMapUrl(currentRegion);

  const handleReload = () => {
    const wv = webviewRef.current as (HTMLElement & { reload?: () => void }) | null;
    wv?.reload?.();
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog map-modal" role="dialog" aria-modal="true">
        <div className="modal-header">
          <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
            <h2 className="modal-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <MapPin size={16} style={{ color: "var(--accent)" }} />
              Emplacements — {recipe.nameFr}
            </h2>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Session TacMap isolée (tes filtres de l'onglet TacMap principal sont préservés)
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {currentRegion && (
              <button
                className="btn btn-sm"
                onClick={() => {
                  gzw.copyText(`${currentRegion.label} (${currentRegion.grid})`);
                  onToast(`Coordonnées copiées : ${currentRegion.grid}`);
                }}
              >
                <Copy size={13} />
                <span className="mono">{currentRegion.grid}</span>
              </button>
            )}
            <button
              className="btn btn-sm"
              onClick={handleReload}
              title="Recharger la carte"
            >
              <RefreshCw size={13} />
            </button>
            <button
              className="btn btn-sm"
              onClick={() => gzw.openExternal(targetUrl)}
              title="Ouvrir dans le navigateur"
            >
              <ExternalLink size={13} />
            </button>
            <button
              className="btn btn-ghost btn-icon btn-sm"
              onClick={onClose}
              aria-label="Fermer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {regions.length > 0 && (
          <div
            style={{
              padding: "9px 18px",
              borderBottom: "1px solid var(--border-subtle)",
              background: "var(--bg-rail)",
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <span style={{ fontSize: 11.5, color: "var(--text-muted)", fontWeight: 600 }}>
              Zones de spawn :
            </span>
            {regions.map((reg, idx) => (
              <button
                key={reg.label}
                className={`chip ${idx === selectedIdx ? "active" : ""}`}
                onClick={() => setSelectedIdx(idx)}
              >
                <span>{reg.label}</span>
                <span className="chip-count">{reg.grid}</span>
              </button>
            ))}
          </div>
        )}

        <div className="tacmap-stage">
          {inElectron ? (
            <WebviewTag
              ref={webviewRef}
              key={targetUrl}
              src={targetUrl}
              partition="disassembly-ephemeral"
              className="tacmap-webview"
            />
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">
                <MapPin size={22} />
              </div>
              <h3>Aperçu TacMap isolé</h3>
              <p>
                Dans l'application Electron, cette fenêtre ouvre directement{" "}
                <code>gzwtacmap.com</code> centré sur{" "}
                <strong>{currentRegion?.label || recipe.sourceLocation}</strong> (
                {currentRegion?.grid}).
              </p>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => gzw.openExternal(targetUrl)}
              >
                <ExternalLink size={13} />
                Ouvrir gzwtacmap.com
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
