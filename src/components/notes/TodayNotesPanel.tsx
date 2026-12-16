import { useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { nanoid } from "nanoid";
import {
  Check,
  Copy,
  ExternalLink,
  ListPlus,
  Pencil,
  Pin,
  StickyNote,
  Trash2,
} from "lucide-react";
import {
  Button,
  Card,
  Checkbox,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SimpleTooltip,
  Textarea,
} from "@/components/ui";
import { parseNoteLines, toggleChecklistLine } from "@/domain/noteFormat";
import { useData, useToast, useUi } from "@/hooks";
import { cn } from "@/lib/utils";
import { mono } from "@/theme";
import { fmt } from "@/utils/dates";
import { sanitizeHttpUrl } from "@/utils/urls";
import type { Note, Project } from "@/types";

const NO_PROJECT = "__none__";
const MAX_TEXT = 5000;
const VISIBLE_LIMIT = 8;

const NOTE_COLORS = [
  { value: null, label: "Sin color" },
  { value: "#0284C7", label: "Azul" },
  { value: "#0F766E", label: "Verde" },
  { value: "#D97706", label: "Ámbar" },
  { value: "#BE123C", label: "Rosa" },
  { value: "#6D28D9", label: "Violeta" },
] as const;

const firstLine = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .find(Boolean) ?? "";

function splitNoteHeadline(
  text: string,
): { headline: string; body: string } | null {
  const lines = text.split("\n");
  if (lines.length < 2) return null;
  const firstIdx = lines.findIndex((l) => l.trim().length > 0);
  if (firstIdx < 0) return null;
  const first = lines[firstIdx].trim();
  if (/^\s*[-*]\s*\[[ xX]\]\s+/.test(first)) return null;
  const rest = lines
    .slice(firstIdx + 1)
    .join("\n")
    .trim();
  if (!rest || first.length > 72) return null;
  return { headline: first, body: rest };
}

function renderInlineRichText(
  text: string,
  onCopyToken: (token: string) => void,
) {
  const parts = text.split(/(`[^`\n]+`|https?:\/\/[^\s<>()]+)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      const token = part.slice(1, -1);
      return (
        <button
          key={i}
          type="button"
          title={`Copiar fragmento: ${token}`}
          onClick={(e) => {
            e.stopPropagation();
            onCopyToken(token);
          }}
          className="inline-block max-w-full whitespace-normal break-all align-bottom rounded px-1 py-0.5 text-[12px] bg-muted hover:bg-primary/15 text-foreground border border-border/60 transition-colors cursor-copy"
          style={{ fontFamily: mono }}
        >
          {token}
        </button>
      );
    }
    if (/^https?:\/\//.test(part)) {
      const safe = sanitizeHttpUrl(part);
      if (safe) {
        return (
          <a
            key={i}
            href={safe}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-primary underline underline-offset-2 hover:opacity-80 break-all"
          >
            {part}
          </a>
        );
      }
    }
    return <span key={i}>{part}</span>;
  });
}

function ColorSwatchRow({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (next: string | null) => void;
}) {
  return (
    <div
      className="flex items-center gap-1 px-0.5"
      role="group"
      aria-label="Color de nota"
    >
      {NOTE_COLORS.map((c) => {
        const active = (value ?? null) === c.value;
        return (
          <SimpleTooltip key={c.label} content={c.label}>
            <button
              type="button"
              aria-label={c.label}
              onClick={() => onChange(c.value)}
              style={c.value ? { backgroundColor: c.value } : undefined}
              className={cn(
                "h-3.5 w-3.5 rounded-full border transition-transform cursor-pointer",
                c.value ? "border-transparent" : "bg-card border-border",
                active
                  ? "ring-2 ring-ring ring-offset-1 ring-offset-background scale-110"
                  : "opacity-70 hover:opacity-100",
              )}
            />
          </SimpleTooltip>
        );
      })}
    </div>
  );
}

function ProjectSelect({
  value,
  projects,
  onChange,
}: {
  value: string | null;
  projects: Project[];
  onChange: (next: string | null) => void;
}) {
  return (
    <Select
      value={value ?? NO_PROJECT}
      onValueChange={(v) => onChange(v === NO_PROJECT ? null : v)}
    >
      <SelectTrigger
        aria-label="Proyecto"
        className="h-7 w-auto max-w-[155px] text-xs rounded-lg"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_PROJECT} className="text-xs">
          Sin proyecto
        </SelectItem>
        {projects.map((p) => (
          <SelectItem key={p.id} value={p.id} className="text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: p.color }}
              />
              <span className="truncate max-w-[125px]">{p.name}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface TodayNotesPanelProps {
  selectedProject: string;
}

export function TodayNotesPanel({ selectedProject }: TodayNotesPanelProps) {
  const {
    notes,
    noteUrls,
    projects,
    saveNote,
    updateNote,
    deleteNote,
    addTask,
    projectById,
  } = useData();
  const notify = useToast();
  const { openTask } = useUi();

  const activeProjects = useMemo(
    () => projects.filter((p) => !p.archived),
    [projects],
  );
  const defaultProject = selectedProject !== "all" ? selectedProject : null;

  const [tab, setTab] = useState<"all" | "pinned">("all");
  const [composerText, setComposerText] = useState("");
  const [composerProjectId, setComposerProjectId] = useState<string | null>(
    defaultProject,
  );
  const [composerProjectManual, setComposerProjectManual] = useState(false);
  const [composerColor, setComposerColor] = useState<string | null>(null);
  const [composerPinned, setComposerPinned] = useState(false);
  const [composerFocused, setComposerFocused] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editProjectId, setEditProjectId] = useState<string | null>(null);
  const [editColor, setEditColor] = useState<string | null>(null);
  const [editPinned, setEditPinned] = useState(false);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  const editTriggerRef = useRef<HTMLButtonElement | null>(null);
  const wasEditingRef = useRef(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!composerProjectManual) {
      setComposerProjectId(defaultProject);
    }
  }, [defaultProject, composerProjectManual]);

  useEffect(() => {
    if (editingId) {
      editTextareaRef.current?.focus();
      wasEditingRef.current = true;
    } else if (wasEditingRef.current) {
      editTriggerRef.current?.focus();
      wasEditingRef.current = false;
    }
  }, [editingId]);

  const activeNotes = useMemo(() => {
    return notes
      .filter((n) => !n.archived)
      .filter((n) =>
        selectedProject === "all" ? true : n.projectId === selectedProject,
      )
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) ||
          b.updatedAt.localeCompare(a.updatedAt),
      );
  }, [notes, selectedProject]);

  const pinnedCount = useMemo(
    () => activeNotes.filter((n) => n.pinned).length,
    [activeNotes],
  );

  const filteredNotes = useMemo(
    () =>
      tab === "pinned" ? activeNotes.filter((n) => n.pinned) : activeNotes,
    [activeNotes, tab],
  );

  const visibleNotes = useMemo(
    () => filteredNotes.slice(0, VISIBLE_LIMIT),
    [filteredNotes],
  );

  const showComposerToolbar =
    composerFocused ||
    composerText.trim().length > 0 ||
    composerPinned ||
    composerColor !== null;

  const resetComposer = () => {
    setComposerText("");
    setComposerPinned(false);
    setComposerColor(null);
    setComposerProjectManual(false);
    setComposerProjectId(defaultProject);
    setComposerFocused(false);
  };

  const handleSaveNew = () => {
    const trimmed = composerText.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    saveNote({
      id: nanoid(10),
      projectId: composerProjectId,
      text: trimmed,
      images: [],
      pinned: composerPinned,
      archived: false,
      color: composerColor,
      createdAt: now,
      updatedAt: now,
    });
    resetComposer();
  };

  const startEditing = (note: Note) => {
    setEditingId(note.id);
    setEditText(note.text);
    setEditProjectId(note.projectId);
    setEditColor(note.color ?? null);
    setEditPinned(note.pinned);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditText("");
  };

  const handleSaveEdit = (note: Note) => {
    const trimmed = editText.trim();
    if (!trimmed && note.images.length === 0) return;
    saveNote({
      ...note,
      text: trimmed,
      projectId: editProjectId,
      color: editColor,
      pinned: editPinned,
      updatedAt: new Date().toISOString(),
    });
    cancelEditing();
  };

  const handleCopyToken = (token: string) => {
    void navigator.clipboard.writeText(token);
    notify("Fragmento copiado", { severity: "success", duration: 2000 });
  };

  const handleCopyNote = (note: Note) => {
    if (!note.text) return;
    void navigator.clipboard.writeText(note.text);
    setCopiedId(note.id);
    setTimeout(
      () => setCopiedId((curr) => (curr === note.id ? null : curr)),
      1500,
    );
  };

  const handleConvertToTask = (note: Note) => {
    const lines = note.text.split("\n");
    const first = firstLine(note.text);
    const cleanFirst = first.replace(/^\s*[-*]\s*\[[ xX]\]\s+/, "");
    const title = cleanFirst ? cleanFirst.slice(0, 120) : "Tarea desde nota";
    const rest = lines
      .slice(lines.findIndex((l) => l.trim() === first) + 1)
      .join("\n")
      .trim();
    const created = addTask({
      title,
      notes: rest || (cleanFirst.length > 120 ? note.text : ""),
      projectId: note.projectId,
    });
    notify("Tarea creada desde nota", {
      severity: "success",
      actionLabel: "Abrir",
      onAction: () => openTask(created.id),
    });
  };

  const composerTintStyle = composerColor
    ? {
        backgroundColor: `${composerColor}12`,
        borderColor: `${composerColor}40`,
      }
    : undefined;

  return (
    <Card className="p-4 sm:p-5 bg-card border-border shadow-none flex flex-col gap-3.5 min-w-0">
      {/* Encabezado del panel */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-sm font-semibold tracking-tight text-foreground">
            Notas
          </h3>
          <span
            className="text-xs font-semibold tabular-nums text-muted-foreground"
            style={{ fontFamily: mono }}
          >
            {filteredNotes.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div
            role="tablist"
            aria-label="Filtrar notas"
            className="inline-flex items-center rounded-lg border border-border p-0.5 bg-muted/50"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "all"}
              onClick={() => setTab("all")}
              className={cn(
                "h-6 px-2 text-[11px] rounded-md transition-colors cursor-pointer",
                tab === "all"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground font-medium",
              )}
            >
              Todas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "pinned"}
              onClick={() => setTab("pinned")}
              className={cn(
                "inline-flex items-center gap-1 h-6 px-2 text-[11px] rounded-md transition-colors cursor-pointer",
                tab === "pinned"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground font-medium",
              )}
            >
              <span>Fijadas</span>
              {pinnedCount > 0 ? (
                <span
                  className="tabular-nums opacity-75"
                  style={{ fontFamily: mono }}
                >
                  {pinnedCount}
                </span>
              ) : null}
            </button>
          </div>

          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
          >
            <RouterLink to="/notas">Abrir Notas</RouterLink>
          </Button>
        </div>
      </div>

      {/* Captura rápida inline */}
      <div
        style={composerTintStyle}
        onFocus={() => setComposerFocused(true)}
        className="rounded-xl border border-border/80 bg-muted/25 p-3 space-y-2 transition-colors focus-within:bg-card focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10"
      >
        <Textarea
          ref={composerRef}
          value={composerText}
          maxLength={MAX_TEXT}
          rows={
            composerText
              ? Math.min(6, Math.max(2, composerText.split("\n").length + 1))
              : 2
          }
          placeholder="Apunta una nota rápida... (- [ ] checklist, `código`)"
          aria-label="Apuntar nota rápida"
          onChange={(e) => setComposerText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              handleSaveNew();
            } else if (e.key === "Escape") {
              e.preventDefault();
              resetComposer();
              composerRef.current?.blur();
            }
          }}
          className="min-h-0 resize-none border-0 shadow-none bg-transparent px-0 py-0.5 text-[13px] leading-relaxed focus-visible:ring-0"
        />

        {showComposerToolbar ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/50">
            <ProjectSelect
              value={composerProjectId}
              projects={activeProjects}
              onChange={(next) => {
                setComposerProjectId(next);
                setComposerProjectManual(true);
              }}
            />

            <ColorSwatchRow value={composerColor} onChange={setComposerColor} />

            <SimpleTooltip
              content={composerPinned ? "Quitar fijado" : "Fijar arriba"}
            >
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={composerPinned ? "Quitar fijado" : "Fijar arriba"}
                onClick={() => setComposerPinned((v) => !v)}
                className={cn(
                  "h-7 w-7 rounded-md",
                  composerPinned
                    ? "text-amber-500 bg-amber-500/10 hover:bg-amber-500/20"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Pin
                  className={cn(
                    "h-3.5 w-3.5",
                    composerPinned && "fill-amber-500",
                  )}
                />
              </Button>
            </SimpleTooltip>

            <div className="ml-auto flex items-center gap-1.5">
              {composerText.length > 0 ||
              composerColor !== null ||
              composerPinned ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    resetComposer();
                    composerRef.current?.blur();
                  }}
                  className="h-7 px-2 text-xs text-muted-foreground"
                >
                  Limpiar
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                disabled={!composerText.trim()}
                onClick={handleSaveNew}
                className="h-7 px-3 text-xs font-semibold rounded-lg"
              >
                Guardar
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Lista de notas */}
      {visibleNotes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-7 px-4 text-center rounded-xl border border-dashed border-border/70 bg-muted/10">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 mb-2.5">
            {tab === "pinned" ? (
              <Pin className="h-4 w-4" />
            ) : (
              <StickyNote className="h-4 w-4" />
            )}
          </div>
          <p className="text-sm font-semibold text-foreground">
            {tab === "pinned"
              ? "Sin notas fijadas"
              : selectedProject !== "all"
                ? "Sin notas en este proyecto"
                : "Tu cuaderno diario está listo"}
          </p>
          <p className="text-xs text-muted-foreground max-w-xs mt-1">
            {tab === "pinned"
              ? "Fija notas clave arriba para tenerlas siempre visibles al arrancar el día."
              : "Guarda acuerdos de reunión, IDs, fragmentos de código o checklists rápidos sin crear tareas."}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (tab === "pinned") {
                setTab("all");
              } else {
                composerRef.current?.focus();
              }
            }}
            className="mt-3.5 h-7 text-xs"
          >
            {tab === "pinned" ? "Ver todas las notas" : "Escribir primera nota"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 min-w-0 lg:max-h-[540px] lg:overflow-y-auto lg:pr-1">
          {visibleNotes.map((n) => {
            const isEditing = editingId === n.id;
            const proj = projectById(n.projectId);
            const tintStyle = n.color
              ? {
                  backgroundColor: `${n.color}12`,
                  borderColor: `${n.color}40`,
                }
              : undefined;

            if (isEditing) {
              const editTintStyle = editColor
                ? {
                    backgroundColor: `${editColor}12`,
                    borderColor: `${editColor}40`,
                  }
                : undefined;
              return (
                <div
                  key={n.id}
                  style={editTintStyle}
                  className="rounded-xl border border-primary/50 bg-card p-3 space-y-2.5 ring-2 ring-primary/10"
                >
                  <Textarea
                    ref={editTextareaRef}
                    value={editText}
                    maxLength={MAX_TEXT}
                    rows={Math.min(
                      10,
                      Math.max(3, editText.split("\n").length + 1),
                    )}
                    onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        handleSaveEdit(n);
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        cancelEditing();
                      }
                    }}
                    className="min-h-0 resize-none border-0 shadow-none bg-transparent px-0 py-0.5 text-[13px] leading-relaxed focus-visible:ring-0"
                  />

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/50">
                    <ProjectSelect
                      value={editProjectId}
                      projects={activeProjects}
                      onChange={setEditProjectId}
                    />
                    <ColorSwatchRow value={editColor} onChange={setEditColor} />

                    <SimpleTooltip
                      content={editPinned ? "Quitar fijado" : "Fijar arriba"}
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={
                          editPinned ? "Quitar fijado" : "Fijar arriba"
                        }
                        onClick={() => setEditPinned((v) => !v)}
                        className={cn(
                          "h-7 w-7 rounded-md",
                          editPinned
                            ? "text-amber-500 bg-amber-500/10 hover:bg-amber-500/20"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Pin
                          className={cn(
                            "h-3.5 w-3.5",
                            editPinned && "fill-amber-500",
                          )}
                        />
                      </Button>
                    </SimpleTooltip>

                    <SimpleTooltip content="Abrir en Notas para adjuntar fotos">
                      <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
                      >
                        <RouterLink
                          to={`/notas?note=${n.id}`}
                          aria-label="Abrir nota completa"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </RouterLink>
                      </Button>
                    </SimpleTooltip>

                    <div className="ml-auto flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={cancelEditing}
                        className="h-7 px-2.5 text-xs"
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={!editText.trim() && n.images.length === 0}
                        onClick={() => handleSaveEdit(n)}
                        className="h-7 px-3 text-xs font-semibold rounded-lg"
                      >
                        Guardar
                      </Button>
                    </div>
                  </div>
                </div>
              );
            }

            const parsedLines = n.text ? parseNoteLines(n.text) : [];
            const hasChecklist = parsedLines.some((l) => l.kind === "check");
            const structured =
              !hasChecklist && n.text ? splitNoteHeadline(n.text) : null;
            const isCopied = copiedId === n.id;
            const extraImgs = n.images.length > 3 ? n.images.length - 3 : 0;

            return (
              <div
                key={n.id}
                style={tintStyle}
                className="group rounded-xl border border-border/70 bg-muted/20 p-3 space-y-2 transition-colors hover:border-primary/35"
              >
                {n.images.length > 0 ? (
                  <RouterLink
                    to={`/notas?note=${n.id}`}
                    className="flex items-center gap-1.5 w-fit rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Ver imágenes adjuntas en Notas"
                  >
                    {n.images.slice(0, 3).map((path, idx) => (
                      <div
                        key={path}
                        className="relative h-14 w-14 rounded-md overflow-hidden border border-border/60 bg-muted/40 shrink-0"
                      >
                        {noteUrls[path] ? (
                          <img
                            src={noteUrls[path]}
                            alt={`Miniatura ${idx + 1} de la nota`}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full motion-safe:animate-pulse bg-muted" />
                        )}
                        {idx === 2 && extraImgs > 0 ? (
                          <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center">
                            <span
                              className="text-xs font-semibold text-white tabular-nums"
                              style={{ fontFamily: mono }}
                            >
                              +{extraImgs}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </RouterLink>
                ) : null}

                {n.text ? (
                  <div
                    onClick={() => startEditing(n)}
                    className="cursor-text space-y-1.5 min-w-0"
                  >
                    {hasChecklist ? (
                      <div className="space-y-1.5">
                        {parsedLines.slice(0, 8).map((line) =>
                          line.kind === "check" ? (
                            <div
                              key={line.index}
                              onClick={(e) => {
                                e.stopPropagation();
                                updateNote(n.id, {
                                  text: toggleChecklistLine(n.text, line.index),
                                });
                              }}
                              className="flex items-start gap-2 text-[13px] leading-snug cursor-pointer"
                            >
                              <Checkbox
                                checked={line.checked}
                                onCheckedChange={() =>
                                  updateNote(n.id, {
                                    text: toggleChecklistLine(
                                      n.text,
                                      line.index,
                                    ),
                                  })
                                }
                                onClick={(e) => e.stopPropagation()}
                                aria-label={line.text}
                                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              />
                              <span
                                className={cn(
                                  "break-words min-w-0",
                                  line.checked
                                    ? "line-through text-muted-foreground"
                                    : "text-foreground",
                                )}
                              >
                                {renderInlineRichText(
                                  line.text,
                                  handleCopyToken,
                                )}
                              </span>
                            </div>
                          ) : line.text.trim() ? (
                            <p
                              key={line.index}
                              className="text-[13px] leading-relaxed text-foreground/90 break-words"
                            >
                              {renderInlineRichText(line.text, handleCopyToken)}
                            </p>
                          ) : null,
                        )}
                        {parsedLines.length > 8 ? (
                          <span className="text-[11px] text-muted-foreground block">
                            +{parsedLines.length - 8} líneas más…
                          </span>
                        ) : null}
                      </div>
                    ) : structured ? (
                      <div className="space-y-1">
                        <p className="font-semibold text-[13.5px] leading-snug text-foreground break-words line-clamp-2">
                          {structured.headline}
                        </p>
                        <p className="text-[12.5px] leading-relaxed text-muted-foreground whitespace-pre-wrap break-words line-clamp-5">
                          {renderInlineRichText(
                            structured.body,
                            handleCopyToken,
                          )}
                        </p>
                      </div>
                    ) : (
                      <p className="text-[13px] leading-relaxed text-foreground/90 whitespace-pre-wrap break-words line-clamp-6">
                        {renderInlineRichText(n.text, handleCopyToken)}
                      </p>
                    )}
                  </div>
                ) : null}

                {/* Pie de nota */}
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 pt-1 min-w-0">
                  {selectedProject === "all" && proj ? (
                    <span
                      style={{
                        backgroundColor: `${proj.color}14`,
                        borderColor: `${proj.color}28`,
                      }}
                      title={proj.name}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-[7px] border px-2 py-0.5 text-[11px] font-medium text-foreground max-w-[120px]"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: proj.color }}
                      />
                      <span className="truncate">{proj.name}</span>
                    </span>
                  ) : null}

                  <span
                    className="shrink-0 text-[11px] tabular-nums text-muted-foreground"
                    style={{ fontFamily: mono }}
                  >
                    {fmt(n.updatedAt, "d MMM")}
                  </span>

                  <div
                    className={cn(
                      "ml-auto flex shrink-0 items-center gap-0.5 transition-opacity duration-150",
                      n.pinned
                        ? "opacity-100"
                        : "opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100",
                    )}
                  >
                    {n.text ? (
                      <>
                        <SimpleTooltip
                          content={isCopied ? "¡Copiado!" : "Copiar texto"}
                        >
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Copiar texto"
                            onClick={() => handleCopyNote(n)}
                            className={cn(
                              "h-7 w-7 rounded-md",
                              isCopied
                                ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </SimpleTooltip>

                        <SimpleTooltip content="Convertir en tarea">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Convertir en tarea"
                            onClick={() => handleConvertToTask(n)}
                            className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
                          >
                            <ListPlus className="h-3.5 w-3.5" />
                          </Button>
                        </SimpleTooltip>
                      </>
                    ) : null}

                    <SimpleTooltip
                      content={n.pinned ? "Desfijar" : "Fijar arriba"}
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={n.pinned ? "Desfijar" : "Fijar"}
                        onClick={() => updateNote(n.id, { pinned: !n.pinned })}
                        className={cn(
                          "h-7 w-7 rounded-md",
                          n.pinned
                            ? "text-amber-500 bg-amber-500/10 hover:bg-amber-500/20"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Pin
                          className={cn(
                            "h-3.5 w-3.5",
                            n.pinned && "fill-amber-500",
                          )}
                        />
                      </Button>
                    </SimpleTooltip>

                    <SimpleTooltip content="Editar nota">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Editar nota"
                        ref={editTriggerRef}
                        onClick={() => startEditing(n)}
                        className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </SimpleTooltip>

                    <SimpleTooltip content="Eliminar">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Eliminar nota"
                        onClick={() => deleteNote(n.id, { withUndo: true })}
                        className="h-7 w-7 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </SimpleTooltip>
                  </div>
                </div>
              </div>
            );
          })}

          {filteredNotes.length > VISIBLE_LIMIT ? (
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="w-full h-8 text-xs text-muted-foreground hover:text-foreground"
            >
              <RouterLink to="/notas">
                Ver las {filteredNotes.length} notas en Notas
              </RouterLink>
            </Button>
          ) : null}
        </div>
      )}
    </Card>
  );
}
