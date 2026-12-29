import { memo, useRef } from "react";
import { ArrowLeft, ArrowRight, RotateCw, Home, ExternalLink } from "lucide-react";

const TACMAP_URL = "https://gzwtacmap.com";

export const TacMapTab = memo(function TacMapTab() {
  const webviewRef = useRef<any>(null);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div className="tacmap-bar">
        <button
          className="btn btn-sm"
          title="Précédent"
          onClick={() => webviewRef.current?.goBack?.()}
        >
          <ArrowLeft size={13} />
        </button>
        <button
          className="btn btn-sm"
          title="Suivant"
          onClick={() => webviewRef.current?.goForward?.()}
        >
          <ArrowRight size={13} />
        </button>
        <button
          className="btn btn-sm"
          title="Recharger"
          onClick={() => webviewRef.current?.reload?.()}
        >
          <RotateCw size={13} />
        </button>
        <button
          className="btn btn-sm"
          title="Accueil GZW TacMap"
          onClick={() => webviewRef.current?.loadURL?.(TACMAP_URL)}
        >
          <Home size={13} /> gzwtacmap.com
        </button>
        <span style={{ fontSize: 12, color: "var(--muted)", marginLeft: 8 }}>
          Session & marqueurs sauvegardés automatiquement
        </span>
        <button
          className="btn btn-sm"
          style={{ marginLeft: "auto" }}
          onClick={() => window.gzw.openExternal(TACMAP_URL)}
        >
          <ExternalLink size={13} /> Ouvrir dans le navigateur externe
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
