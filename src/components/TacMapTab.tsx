import React, { useMemo, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  ExternalLink,
  Home,
  RefreshCw,
} from "lucide-react";
import { TACMAP_REGION_PRESETS } from "../data/productionData";
import { getGzw, isElectronEnv } from "../utils/gzwBridge";
import type { ToastNotice } from "../App";

interface TacMapTabProps {
  visible: boolean;
  onToast: (msg: string, tone?: ToastNotice["tone"]) => void;
}

const TACMAP_HOME = "https://gzwtacmap.com";
const QUICK_POIS = [
  "Fort Narith",
  "Tiger Bay",
  "Midnight Sapphire",
  "Ban Pa",
  "YBL-1",
  "Scierie",
  "Northern Reach",
  "Hunter's Paradise",
];

const WebviewTag = "webview" as unknown as React.ElementType;

type WebviewEl = HTMLElement & {
  goBack?: () => void;
  goForward?: () => void;
  reload?: () => void;
  loadURL?: (url: string) => void;
};

export function TacMapTab({ visible, onToast }: TacMapTabProps) {
  const gzw = useMemo(() => getGzw(), []);
  const webviewRef = useRef<WebviewEl | null>(null);
  const inElectron = isElectronEnv();

  const navigateWebview = (url: string, label?: string) => {
    if (webviewRef.current?.loadURL) {
      webviewRef.current.loadURL(url);
      if (label) onToast(`TacMap centré sur ${label}`);
    } else {
      gzw.openExternal(url);
    }
  };

  return (
    <section className={`workspace ${visible ? "" : "workspace-hidden"}`}>
      <div className="tacmap-bar">
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            className="btn btn-ghost btn-icon btn-sm"
            onClick={() => webviewRef.current?.goBack?.()}
            title="Précédent"
          >
            <ArrowLeft size={14} />
          </button>
          <button
            className="btn btn-ghost btn-icon btn-sm"
            onClick={() => webviewRef.current?.goForward?.()}
            title="Suivant"
          >
            <ArrowRight size={14} />
          </button>
          <button
            className="btn btn-ghost btn-icon btn-sm"
            onClick={() => webviewRef.current?.reload?.()}
            title="Recharger"
          >
            <RefreshCw size={14} />
          </button>
          <button
            className="btn btn-ghost btn-icon btn-sm"
            onClick={() => navigateWebview(TACMAP_HOME)}
            title="Accueil TacMap"
          >
            <Home size={14} />
          </button>
        </div>

        <div className="chip-row" style={{ flex: 1, margin: "0 8px" }}>
          {QUICK_POIS.map((poi) => {
            const preset = TACMAP_REGION_PRESETS[poi];
            if (!preset) return null;
            return (
              <button
                key={poi}
                className="chip"
                onClick={() =>
                  navigateWebview(
                    `https://gzwtacmap.com/maps/lamang?x=${preset.x}&y=${preset.y}&z=${preset.z}`,
                    preset.label,
                  )
                }
              >
                <span>{preset.label}</span>
                <span className="chip-count">{preset.grid}</span>
              </button>
            );
          })}
        </div>

        <button
          className="btn btn-sm"
          onClick={() => gzw.openExternal(TACMAP_HOME)}
          title="Ouvrir gzwtacmap.com dans le navigateur"
        >
          <ExternalLink size={13} />
          Navigateur
        </button>
      </div>

      <div className="tacmap-stage">
        {inElectron ? (
          <WebviewTag
            ref={webviewRef}
            src={TACMAP_HOME}
            partition="persist:gzwtacmap"
            className="tacmap-webview"
          />
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Compass size={22} />
            </div>
            <h3>GZW TacMap intégré</h3>
            <p>
              Dans l'application de bureau Electron, <code>gzwtacmap.com</code> reste ouvert en permanence dans une session persistante sans jamais se recharger lors des changements d'onglets.
            </p>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => gzw.openExternal(TACMAP_HOME)}
            >
              <ExternalLink size={13} />
              Ouvrir gzwtacmap.com
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
