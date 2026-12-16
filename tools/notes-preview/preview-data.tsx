import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { Note, Project } from "../../src/types";

const date = "2026-12-16T12:00:00.000Z";
const project: Project = {
  id: "project",
  name: "Proyecto de integración de datos y seguimiento de entregables internacionales",
  color: "#0284C7",
  archived: false,
  position: 0,
  createdAt: date,
};

function note(id: string, text: string, extra: Partial<Note> = {}): Note {
  return {
    id,
    text,
    projectId: project.id,
    images: [],
    pinned: false,
    archived: false,
    color: null,
    createdAt: date,
    updatedAt: date,
    ...extra,
  };
}

const demo = [
  note("demo-1", "Reunión de seguimiento\nRevisar los acuerdos con el equipo.", { pinned: true }),
  note("demo-2", "- [ ] Revisar el informe\n- [x] Compartir los resultados", { projectId: null }),
];

const worst = [
  note("worst-1", "Seguimiento de entregables\nhttps://example.com/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved", { pinned: true }),
  note("worst-2", `Identificador de integración\n\`${"pipeline_ejecucion_de_datos_".repeat(12)}\``),
  note("worst-3", "- [ ] Confirmar el informe con Aleksandra Wiśniewska-Kowalczyk\n- [x] Revisar los datos\n- [ ] Verificar exportación\n- [ ] Acordar fecha\n- [ ] Compartir enlace\n- [ ] Aprobar informe\n- [ ] Documentar cambios\n- [ ] Crear seguimiento\n- [ ] Avisar al equipo"),
  note("worst-4", "Resumen de reunión\n" + "Se revisaron los entregables y los acuerdos del equipo. ".repeat(110).slice(0, 4979)),
  note("worst-5", "", { images: ["missing-1", "missing-2", "missing-3", "missing-4", "missing-5", "missing-6"] }),
  note("worst-6", "نور الهدى عبد الرحمن — Đặng Thị Ngọc Hân — 🦊\nNotas con texto en varios idiomas.", { projectId: null }),
];

export type Dataset = "demo" | "worst" | "empty" | "one" | "thousand";
export const datasets: Dataset[] = ["demo", "worst", "empty", "one", "thousand"];

function initialNotes(dataset: Dataset): Note[] {
  if (dataset === "empty") return [];
  if (dataset === "one") return [demo[0]];
  if (dataset === "thousand") {
    return Array.from({ length: 1000 }, (_, i) =>
      note(`note-${i}`, `Nota de seguimiento número ${i + 1}`),
    );
  }
  return dataset === "worst" ? worst : demo;
}

function usePreviewData(dataset: Dataset) {
  const [notes, setNotes] = useState(() => initialNotes(dataset));
  return useMemo(
    () => ({
      notes,
      noteUrls: {},
      projects: [project],
      projectById: (id: string | null) => id === project.id ? project : null,
      saveNote: (next: Note) => setNotes((prev) => [next, ...prev.filter((n) => n.id !== next.id)]),
      updateNote: (id: string, patch: Partial<Note>) =>
        setNotes((prev) => prev.map((n) => n.id === id ? { ...n, ...patch } : n)),
      deleteNote: (id: string) => setNotes((prev) => prev.filter((n) => n.id !== id)),
      addTask: () => ({ id: "preview-task" }),
    }),
    [notes],
  );
}

const Context = createContext<ReturnType<typeof usePreviewData> | null>(null);

export function PreviewProvider({ dataset, children }: { dataset: Dataset; children: ReactNode }) {
  const value = usePreviewData(dataset);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useData() {
  const value = useContext(Context);
  if (!value) throw new Error("Falta PreviewProvider");
  return value;
}

export function useToast() {
  return (message: string) => console.info(`[Vista de prueba] ${message}`);
}

export function useUi() {
  return { openTask: () => console.info("[Vista de prueba] Abrir tarea") };
}
