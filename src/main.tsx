import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import "./styles.css";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            height: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            textAlign: "center",
            background: "var(--bg-canvas)",
            color: "var(--text-primary)",
            gap: 12,
          }}
        >
          <h2 style={{ margin: 0, fontFamily: "var(--font-display)" }}>
            Une erreur inattendue est survenue
          </h2>
          <p
            style={{
              margin: 0,
              color: "var(--text-muted)",
              maxWidth: 520,
              fontSize: 13,
            }}
          >
            {this.state.message || "Erreur d'affichage dans Lamang Companion."}
          </p>
          <button
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Recharger l'application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

if (window.location.hash === "#spotlight") {
  document.documentElement.classList.add("spotlight-body");
  document.body.classList.add("spotlight-body");
} else {
  window.setTimeout(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap";
    document.head.appendChild(link);
  }, 0);
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>,
);
