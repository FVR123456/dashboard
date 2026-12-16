import { useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { TodayNotesPanel } from "../../src/components/notes/TodayNotesPanel";
import "../../src/index.css";
import { datasets, PreviewProvider, type Dataset } from "./preview-data";

const labels: Record<Dataset, string> = {
  demo: "Ejemplo",
  worst: "Caso extremo",
  empty: "Vacío",
  one: "Una nota",
  thousand: "1.000 notas",
};

function App() {
  const current = new URLSearchParams(location.search).get("data");
  const [dataset, setDataset] = useState<Dataset>(
    datasets.find((item) => item === current) ?? "demo",
  );
  const select = (next: Dataset) => {
    const url = new URL(location.href);
    url.searchParams.set("data", next);
    history.replaceState(null, "", url);
    setDataset(next);
  };

  return (
    <MemoryRouter>
      <main style={{ maxWidth: 500, margin: "24px auto 110px", padding: "0 12px" }}>
        <p style={{ fontSize: 13, marginBottom: 12 }}>
          Vista aislada: los datos y acciones no se guardan.
        </p>
        <PreviewProvider key={dataset} dataset={dataset}>
          <TodayNotesPanel selectedProject="all" />
        </PreviewProvider>
      </main>
      <div
        role="group"
        aria-label="Datos de prueba"
        style={{
          position: "fixed", bottom: 12, left: "50%", transform: "translateX(-50%)",
          display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 4,
          width: "max-content", maxWidth: "96vw", padding: 5, borderRadius: 9,
          background: "#d1d5db", color: "#111827", font: "12px system-ui", zIndex: 1000,
        }}
      >
        {datasets.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={dataset === item}
            onClick={() => select(item)}
            style={{
              padding: "6px 8px", borderRadius: 6, cursor: "pointer",
              background: dataset === item ? "white" : "transparent",
            }}
          >
            {labels[item]}
          </button>
        ))}
      </div>
    </MemoryRouter>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
