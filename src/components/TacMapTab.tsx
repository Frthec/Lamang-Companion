import { memo, useRef } from "react";
import { ArrowLeft, ArrowRight, RotateCw, Home, ExternalLink, ShieldCheck } from "lucide-react";

const TACMAP_URL = "https://gzwtacmap.com";

export const TacMapTab = memo(function TacMapTab() {
  const webviewRef = useRef<any>(null);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div className="tacmap-bar">
        <div className="segmented" style={{ padding: 2 }}>
          <button
            className="seg-btn"
            style={{ padding: "5px 8px" }}
            title="Précédent"
            onClick={() => webviewRef.current?.goBack?.()}
          >
            <ArrowLeft size={13} />
          </button>
          <button
            className="seg-btn"
            style={{ padding: "5px 8px" }}
            title="Suivant"
            onClick={() => webviewRef.current?.goForward?.()}
          >
            <ArrowRight size={13} />
          </button>
          <button
            className="seg-btn"
            style={{ padding: "5px 8px" }}
            title="Recharger"
            onClick={() => webviewRef.current?.reload?.()}
          >
            <RotateCw size={13} />
          </button>
        </div>

        <button
          className="tacmap-address-pill"
          title="Retour à l'accueil GZW TacMap"
          onClick={() => webviewRef.current?.loadURL?.(TACMAP_URL)}
        >
          <Home size={13} color="var(--accent-hover)" />
          <span>gzwtacmap.com</span>
        </button>

        <span className="tag tag-green" style={{ marginLeft: 4 }}>
          <ShieldCheck size={12} /> Session & marqueurs persistants
        </span>

        <button
          className="btn btn-sm"
          style={{ marginLeft: "auto" }}
          onClick={() => window.gzw.openExternal(TACMAP_URL)}
        >
          <ExternalLink size={13} /> Ouvrir dans le navigateur
        </button>
      </div>
      {/* @ts-expect-error Electron webview tag */}
      <webview
        ref={webviewRef}
        src={TACMAP_URL}
        partition="persist:tacmap"
        className="tacmap-webview"
      />
    </div>
  );
});
