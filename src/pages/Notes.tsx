import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { nanoid } from 'nanoid'
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  Layers,
  LayoutGrid,
  ListPlus,
  Loader2,
  Pin,
  RotateCcw,
  RotateCw,
  Search,
  StickyNote,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Kbd,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SimpleTooltip,
  Textarea,
} from '@/components/ui'
import { parseNoteLines, toggleChecklistLine } from '@/domain/noteFormat'
import { useAuth, useData, useToast, useUi } from '@/hooks'
import { supabase } from '@/services/supabase'
import { mono } from '@/theme'
import { fmt } from '@/utils/dates'
import { sanitizeHttpUrl } from '@/utils/urls'
import type { Note, Project } from '@/types'

const MAX_IMAGES = 6
const MAX_TEXT = 5000
const NO_PROJECT = '__none__' // Radix Select no admite value=""
const GROUP_STORAGE_KEY = 'notes_group_project'

const NOTE_COLORS = [
  { value: null, label: 'Sin color' },
  { value: '#0284C7', label: 'Azul' },
  { value: '#0F766E', label: 'Verde' },
  { value: '#D97706', label: 'Ámbar' },
  { value: '#BE123C', label: 'Rosa' },
  { value: '#6D28D9', label: 'Violeta' },
] as const

const newNote = (projectId: string | null): Note => {
  const now = new Date().toISOString()
  return { id: nanoid(10), projectId, text: '', images: [], pinned: false, archived: false, color: null, createdAt: now, updatedAt: now }
}

const firstLine = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean) ?? ''

function splitNoteHeadline(text: string): { headline: string; body: string } | null {
  const lines = text.split('\n')
  if (lines.length < 2) return null
  const firstIdx = lines.findIndex((l) => l.trim().length > 0)
  if (firstIdx < 0) return null
  const first = lines[firstIdx].trim()
  if (/^\s*[-*]\s*\[[ xX]\]\s+/.test(first)) return null
  const rest = lines.slice(firstIdx + 1).join('\n').trim()
  if (!rest || first.length > 72) return null
  return { headline: first, body: rest }
}

function renderInlineRichText(text: string, onCopyToken: (token: string) => void) {
  const parts = text.split(/(`[^`\n]+`|https?:\/\/[^\s<>()]+)/g)
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      const token = part.slice(1, -1)
      return (
        <button
          key={i}
          type="button"
          title="Copiar fragmento"
          onClick={(e) => {
            e.stopPropagation()
            onCopyToken(token)
          }}
          className="inline rounded px-1 py-0.5 text-[12px] bg-muted hover:bg-primary/15 text-foreground border border-border/60 transition-colors cursor-copy"
          style={{ fontFamily: mono }}
        >
          {token}
        </button>
      )
    }
    if (/^https?:\/\//.test(part)) {
      const safe = sanitizeHttpUrl(part)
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
        )
      }
    }
    return <span key={i}>{part}</span>
  })
}

type FilterKey = 'all' | 'none' | string

type LightboxState = {
  images: string[]
  index: number
  project?: Project | null
  caption?: string
}

export function Notes() {
  const { mode } = useAuth()
  const {
    projects,
    notes,
    noteUrls,
    loading,
    saveNote,
    updateNote,
    deleteNote,
    uploadNotePhotos,
    discardNoteImages,
    addTask,
    projectById,
  } = useData()
  const { openTask } = useUi()
  const notify = useToast()
  const cloud = mode === 'cloud' && Boolean(supabase)

  const [searchParams, setSearchParams] = useSearchParams()
  const [filter, setFilter] = useState<FilterKey>('all')
  const [query, setQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [groupByProject, setGroupByProject] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GROUP_STORAGE_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [editing, setEditing] = useState<Note | null>(null)
  const [lightbox, setLightbox] = useState<LightboxState | null>(null)
  const [composerKey, setComposerKey] = useState(0)
  const composerTextareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const targetId = searchParams.get('note')
    if (!targetId || loading) return
    const found = notes.find((n) => n.id === targetId)
    if (found) {
      if (found.archived) setShowArchived(true)
      setEditing(found)
    }
    setSearchParams({}, { replace: true })
  }, [searchParams, notes, loading, setSearchParams])

  const activeProjects = useMemo(() => projects.filter((p) => !p.archived), [projects])
  const defaultProjectId = filter === 'all' || filter === 'none' ? null : filter
  const composerInitial = useMemo(() => newNote(defaultProjectId), [composerKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleGroup = (next: boolean) => {
    setGroupByProject(next)
    try {
      localStorage.setItem(GROUP_STORAGE_KEY, String(next))
    } catch {
      // ignore
    }
  }

  const archivedCount = useMemo(() => notes.filter((n) => Boolean(n.archived)).length, [notes])
  const scopedNotes = useMemo(
    () => notes.filter((n) => Boolean(n.archived) === showArchived),
    [notes, showArchived],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return scopedNotes
      .filter((n) => (filter === 'all' ? true : filter === 'none' ? !n.projectId : n.projectId === filter))
      .filter((n) => {
        if (!q) return true
        const projName = n.projectId ? (projects.find((p) => p.id === n.projectId)?.name ?? '') : ''
        return n.text.toLowerCase().includes(q) || projName.toLowerCase().includes(q)
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt))
  }, [scopedNotes, filter, query, projects])

  const pinnedNotes = useMemo(() => visible.filter((n) => n.pinned), [visible])
  const otherNotes = useMemo(() => visible.filter((n) => !n.pinned), [visible])

  const grouped = useMemo(() => {
    if (!groupByProject || filter !== 'all') return null
    const map = new Map<string, { id: string | null; name: string; color?: string; items: Note[] }>()
    for (const p of activeProjects) {
      map.set(p.id, { id: p.id, name: p.name, color: p.color, items: [] })
    }
    const uncategorized: Note[] = []
    for (const n of visible) {
      if (!n.projectId) {
        uncategorized.push(n)
        continue
      }
      const existing = map.get(n.projectId)
      if (existing) {
        existing.items.push(n)
      } else {
        const proj = projectById(n.projectId)
        map.set(n.projectId, {
          id: n.projectId,
          name: proj?.name ?? 'Proyecto archivado',
          color: proj?.color,
          items: [n],
        })
      }
    }
    const sections = [...map.values()].filter((g) => g.items.length > 0)
    if (uncategorized.length > 0) {
      sections.push({ id: null, name: 'Sin proyecto', items: uncategorized })
    }
    return sections
  }, [groupByProject, filter, visible, activeProjects, projectById])

  const countFor = (key: FilterKey) =>
    key === 'all'
      ? scopedNotes.length
      : scopedNotes.filter((n) => (key === 'none' ? !n.projectId : n.projectId === key)).length

  const handleConvertToTask = (n: Note) => {
    const lines = n.text.split('\n')
    const first = firstLine(n.text)
    const cleanFirst = first.replace(/^\s*[-*]\s*\[[ xX]\]\s+/, '')
    const title = cleanFirst ? cleanFirst.slice(0, 120) : 'Tarea desde nota'
    const rest = lines
      .slice(lines.findIndex((l) => l.trim() === first) + 1)
      .join('\n')
      .trim()
    const created = addTask({
      title,
      notes: rest || (cleanFirst.length > 120 ? n.text : ''),
      projectId: n.projectId,
    })
    notify('Tarea creada desde nota', {
      severity: 'success',
      actionLabel: 'Abrir',
      onAction: () => openTask(created.id),
    })
  }

  const handleCopyToken = (token: string) => {
    void navigator.clipboard.writeText(token)
    notify('Fragmento copiado', { severity: 'success', duration: 2000 })
  }

  const editorProps = {
    projects: activeProjects,
    urls: noteUrls,
    cloud,
    onUpload: uploadNotePhotos,
    onDiscard: discardNoteImages,
    onPreview: (images: string[], index: number, projectId?: string | null, caption?: string) =>
      setLightbox({ images, index, project: projectById(projectId ?? null), caption }),
  }

  const filterPill = (key: FilterKey, label: string, color?: string) => {
    const active = filter === key
    return (
      <Button
        key={key}
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setFilter(key)}
        className={`h-8 gap-2 px-3 text-xs rounded-lg shrink-0 transition-all duration-150 ${
          active
            ? 'bg-card border border-border text-foreground shadow-xs font-semibold hover:bg-card'
            : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-card/60 font-medium'
        }`}
      >
        {color ? <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: color }} /> : null}
        <span className="truncate max-w-[160px]">{label}</span>
        <span
          className={`text-[11px] tabular-nums ${active ? 'text-foreground/70' : 'text-muted-foreground/70'}`}
          style={{ fontFamily: mono }}
        >
          {countFor(key)}
        </span>
      </Button>
    )
  }

  const renderCard = (n: Note, inMasonry: boolean) => (
    <NoteCard
      key={n.id}
      note={n}
      project={projectById(n.projectId)}
      showProjectPill={filter === 'all' && !(groupByProject && filter === 'all')}
      inMasonry={inMasonry}
      urls={noteUrls}
      onEdit={() => setEditing(n)}
      onOpenImage={(index) =>
        setLightbox({
          images: n.images,
          index,
          project: projectById(n.projectId),
          caption: firstLine(n.text),
        })
      }
      onTogglePin={() => updateNote(n.id, { pinned: !n.pinned })}
      onToggleArchive={() => updateNote(n.id, { archived: !n.archived, pinned: false })}
      onToggleCheck={(lineIdx) => updateNote(n.id, { text: toggleChecklistLine(n.text, lineIdx) })}
      onCopyToken={handleCopyToken}
      onConvertToTask={() => handleConvertToTask(n)}
      onDelete={() => deleteNote(n.id, { withUndo: true })}
    />
  )

  return (
    <div className="space-y-5">
      {/* Barra de comandos superior */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar texto, credenciales, IDs o proyecto..."
              className="pl-9 pr-20 h-9 text-xs bg-card rounded-lg"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {query ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Limpiar búsqueda"
                  onClick={() => setQuery('')}
                  className="h-6 w-6 rounded-sm text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              ) : null}
              <span
                className="text-[11px] tabular-nums text-muted-foreground select-none"
                style={{ fontFamily: mono }}
              >
                {visible.length}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            {archivedCount > 0 || showArchived ? (
              <Button
                type="button"
                variant={showArchived ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setShowArchived((v) => !v)}
                className="h-9 gap-1.5 px-2.5 text-xs rounded-lg"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>Archivadas</span>
                <span className="tabular-nums opacity-70" style={{ fontFamily: mono }}>
                  {archivedCount}
                </span>
              </Button>
            ) : null}

            {filter === 'all' ? (
              <div className="flex items-center rounded-lg border border-border p-0.5 bg-muted/50">
                <SimpleTooltip content="Vista muro (Keep)">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleGroup(false)}
                    className={`h-7 gap-1.5 px-2.5 text-xs rounded-md ${
                      !groupByProject
                        ? 'bg-card text-foreground shadow-xs font-semibold hover:bg-card'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span>Muro</span>
                  </Button>
                </SimpleTooltip>
                <SimpleTooltip content="Agrupar por proyecto">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleGroup(true)}
                    className={`h-7 gap-1.5 px-2.5 text-xs rounded-md ${
                      groupByProject
                        ? 'bg-card text-foreground shadow-xs font-semibold hover:bg-card'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>Por proyecto</span>
                  </Button>
                </SimpleTooltip>
              </div>
            ) : null}
          </div>
        </div>

        {/* Carril de filtros por proyecto */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {filterPill('all', 'Todas')}
          {activeProjects.map((p) => filterPill(p.id, p.name, p.color))}
          {filterPill('none', 'Sin proyecto')}
        </div>
      </div>

      {/* Captura rápida (solo en vista activa) */}
      {!showArchived ? (
        <div className="max-w-2xl mx-auto">
          <NoteEditor
            key={composerKey}
            variant="composer"
            textareaRef={composerTextareaRef}
            {...editorProps}
            initial={composerInitial}
            defaultProjectId={defaultProjectId}
            onSave={(n) => {
              saveNote(n)
              setComposerKey((k) => k + 1)
            }}
            onCancel={() => setComposerKey((k) => k + 1)}
          />
        </div>
      ) : null}

      {/* Contenido: skeleton, vacío, agrupado o muro */}
      {loading ? (
        <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-3.5">
          {[140, 210, 115, 180, 155, 130].map((h, idx) => (
            <div
              key={idx}
              style={{ height: h }}
              className="break-inside-avoid mb-3.5 rounded-[14px] border border-border/60 bg-muted/60 animate-pulse"
            />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="py-12 px-4 flex flex-col items-center text-center max-w-md mx-auto">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary border border-primary/15 mb-4">
            {showArchived ? <Archive className="h-5 w-5" /> : <StickyNote className="h-5 w-5" />}
          </div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {showArchived
              ? 'No hay notas archivadas'
              : scopedNotes.length
                ? 'Sin notas con estos filtros'
                : 'Tu cuaderno rápido por proyecto'}
          </h2>
          <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
            {showArchived
              ? 'Las notas que archives aparecerán aquí para consultarlas cuando las necesites.'
              : scopedNotes.length
                ? 'Prueba otra búsqueda o cambia el filtro de proyecto para ver tus notas guardadas.'
                : 'Guarda datos cortos sin crear tareas: accesos de prueba, IDs, acuerdos de reunión o capturas de pantalla.'}
          </p>
          {!scopedNotes.length && !showArchived ? (
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-card">
                Checklists <Kbd>- [ ]</Kbd>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-card">
                Pegar capturas <Kbd>Ctrl+V</Kbd>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-card">
                Código <Kbd>`token`</Kbd>
              </span>
            </div>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (showArchived) {
                setShowArchived(false)
              } else if (scopedNotes.length) {
                setQuery('')
                setFilter('all')
              } else {
                composerTextareaRef.current?.focus()
              }
            }}
            className="mt-5 h-8 text-xs font-medium"
          >
            {showArchived ? 'Volver a notas activas' : scopedNotes.length ? 'Limpiar filtros' : 'Escribir primera nota'}
          </Button>
        </div>
      ) : grouped ? (
        <div className="space-y-7">
          {grouped.map((section) => (
            <section key={section.id ?? 'none'} className="space-y-3">
              <div className="flex items-center gap-2 border-b border-border/70 pb-2">
                {section.color ? (
                  <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: section.color }} />
                ) : (
                  <span className="w-2.5 h-2.5 rounded-xs shrink-0 bg-muted-foreground/40" />
                )}
                <h2 className="text-sm font-semibold tracking-tight text-foreground">{section.name}</h2>
                <span className="text-xs tabular-nums text-muted-foreground" style={{ fontFamily: mono }}>
                  {section.items.length}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 items-start">
                {section.items.map((n) => renderCard(n, false))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {pinnedNotes.length > 0 ? (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Pin className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                <span
                  className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                  style={{ fontFamily: mono }}
                >
                  Fijadas
                </span>
                <span className="text-[11px] tabular-nums text-muted-foreground/80" style={{ fontFamily: mono }}>
                  {pinnedNotes.length}
                </span>
              </div>
              <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-3.5">
                {pinnedNotes.map((n) => renderCard(n, true))}
              </div>
            </section>
          ) : null}

          {otherNotes.length > 0 ? (
            <section className={pinnedNotes.length > 0 ? 'space-y-2.5 pt-2 border-t border-border/60' : undefined}>
              {pinnedNotes.length > 0 ? (
                <div className="flex items-center gap-2">
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                    style={{ fontFamily: mono }}
                  >
                    Otras
                  </span>
                  <span className="text-[11px] tabular-nums text-muted-foreground/80" style={{ fontFamily: mono }}>
                    {otherNotes.length}
                  </span>
                </div>
              ) : null}
              <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-3.5">
                {otherNotes.map((n) => renderCard(n, true))}
              </div>
            </section>
          ) : null}
        </div>
      )}

      {/* Diálogo de edición */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold tracking-tight">Editar nota</DialogTitle>
          </DialogHeader>
          {editing ? (
            <NoteEditor
              key={editing.id}
              variant="modal"
              {...editorProps}
              initial={editing}
              onSave={(n) => {
                saveNote({ ...n, updatedAt: new Date().toISOString() })
                setEditing(null)
              }}
              onCancel={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Lightbox de fotos */}
      <ImageLightbox
        state={lightbox}
        urls={noteUrls}
        onChangeIndex={(index) => setLightbox((l) => (l ? { ...l, index } : null))}
        onClose={() => setLightbox(null)}
      />
    </div>
  )
}

function NoteCard({
  note,
  project,
  showProjectPill,
  inMasonry,
  urls,
  onEdit,
  onOpenImage,
  onTogglePin,
  onToggleArchive,
  onToggleCheck,
  onCopyToken,
  onConvertToTask,
  onDelete,
}: {
  note: Note
  project: Project | null
  showProjectPill: boolean
  inMasonry: boolean
  urls: Record<string, string>
  onEdit: () => void
  onOpenImage: (index: number) => void
  onTogglePin: () => void
  onToggleArchive: () => void
  onToggleCheck: (lineIndex: number) => void
  onCopyToken: (token: string) => void
  onConvertToTask: () => void
  onDelete: () => void
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!note.text) return
    void navigator.clipboard.writeText(note.text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const parsedLines = useMemo(() => (note.text ? parseNoteLines(note.text) : []), [note.text])
  const hasChecklist = parsedLines.some((l) => l.kind === 'check')
  const structured = !hasChecklist && note.text ? splitNoteHeadline(note.text) : null
  const imgs = note.images
  const extraCount = imgs.length > 3 ? imgs.length - 3 : 0

  const renderTile = (path: string, idx: number, heightClass: string, overlayCount = 0) => (
    <button
      key={path}
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onOpenImage(idx)
      }}
      aria-label={`Ver foto ${idx + 1}`}
      className={`group/img relative block w-full overflow-hidden bg-muted/40 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${heightClass}`}
    >
      {urls[path] ? (
        <img
          src={urls[path]}
          alt={`Foto ${idx + 1} de la nota`}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-200 group-hover/img:scale-[1.02]"
        />
      ) : (
        <div className="h-full w-full animate-pulse bg-muted" />
      )}
      {overlayCount > 0 ? (
        <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center">
          <span className="text-sm font-semibold text-white tabular-nums" style={{ fontFamily: mono }}>
            +{overlayCount}
          </span>
        </div>
      ) : null}
    </button>
  )

  const tintStyle = note.color
    ? {
        backgroundColor: `${note.color}12`,
        borderColor: `${note.color}40`,
      }
    : undefined

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Editar nota"
      onClick={onEdit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onEdit()
        }
      }}
      style={tintStyle}
      className={`group rounded-[14px] border border-border bg-card text-card-foreground overflow-hidden cursor-pointer transition-all duration-150 hover:border-primary/35 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        inMasonry ? 'break-inside-avoid mb-3.5' : ''
      }`}
    >
      {imgs.length === 1 ? renderTile(imgs[0], 0, 'max-h-56 h-44') : null}
      {imgs.length === 2 ? (
        <div className="grid grid-cols-2 gap-0.5">{imgs.map((p, idx) => renderTile(p, idx, 'h-36'))}</div>
      ) : null}
      {imgs.length >= 3 ? (
        <div className="space-y-0.5">
          {renderTile(imgs[0], 0, 'h-36')}
          <div className="grid grid-cols-2 gap-0.5">
            {renderTile(imgs[1], 1, 'h-24')}
            {renderTile(imgs[2], 2, 'h-24', extraCount)}
          </div>
        </div>
      ) : null}

      <div className="p-3.5 space-y-2.5">
        {note.text ? (
          hasChecklist ? (
            <div className="space-y-1.5">
              {parsedLines.slice(0, 12).map((line) =>
                line.kind === 'check' ? (
                  <div
                    key={line.index}
                    onClick={(e) => {
                      e.stopPropagation()
                      onToggleCheck(line.index)
                    }}
                    className="flex items-start gap-2 text-[13px] leading-snug"
                  >
                    <Checkbox
                      checked={line.checked}
                      onCheckedChange={() => onToggleCheck(line.index)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={line.text}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    />
                    <span className={`break-words ${line.checked ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                      {renderInlineRichText(line.text, onCopyToken)}
                    </span>
                  </div>
                ) : line.text.trim() ? (
                  <p key={line.index} className="text-[13px] leading-relaxed text-foreground/90 break-words">
                    {renderInlineRichText(line.text, onCopyToken)}
                  </p>
                ) : null,
              )}
              {parsedLines.length > 12 ? (
                <span className="text-[11px] text-muted-foreground">+{parsedLines.length - 12} líneas más…</span>
              ) : null}
            </div>
          ) : structured ? (
            <div className="space-y-1">
              <p className="font-semibold text-[14px] leading-snug text-foreground break-words line-clamp-2">
                {structured.headline}
              </p>
              <p className="text-[13px] leading-relaxed text-muted-foreground whitespace-pre-wrap break-words line-clamp-[10]">
                {renderInlineRichText(structured.body, onCopyToken)}
              </p>
            </div>
          ) : (
            <p className="text-[13.5px] leading-relaxed text-foreground/90 whitespace-pre-wrap break-words line-clamp-[14]">
              {renderInlineRichText(note.text, onCopyToken)}
            </p>
          )
        ) : null}

        <div className="flex items-center gap-1.5 pt-0.5">
          {project && showProjectPill ? (
            <span
              style={{
                backgroundColor: `${project.color}14`,
                borderColor: `${project.color}28`,
              }}
              className="inline-flex items-center gap-1.5 rounded-[7px] border px-2 py-0.5 text-[11px] font-medium text-foreground max-w-[120px]"
            >
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: project.color }} />
              <span className="truncate">{project.name}</span>
            </span>
          ) : null}

          <span className="text-[11px] tabular-nums text-muted-foreground" style={{ fontFamily: mono }}>
            {fmt(note.updatedAt, 'd MMM')}
          </span>

          <div className="flex-1" />

          <div
            className={`flex items-center gap-0.5 transition-opacity duration-150 ${
              note.pinned ? 'opacity-100' : 'opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
            }`}
          >
            {note.text ? (
              <>
                <SimpleTooltip content="Convertir en tarea">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Convertir en tarea"
                    onClick={(e) => {
                      e.stopPropagation()
                      onConvertToTask()
                    }}
                    className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
                  >
                    <ListPlus className="h-3.5 w-3.5" />
                  </Button>
                </SimpleTooltip>

                <SimpleTooltip content={copied ? '¡Copiado!' : 'Copiar texto'}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Copiar texto"
                    onClick={handleCopy}
                    className={`h-7 w-7 rounded-md ${
                      copied
                        ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </Button>
                </SimpleTooltip>
              </>
            ) : null}

            {!note.archived ? (
              <SimpleTooltip content={note.pinned ? 'Desfijar' : 'Fijar arriba'}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={note.pinned ? 'Desfijar' : 'Fijar'}
                  onClick={(e) => {
                    e.stopPropagation()
                    onTogglePin()
                  }}
                  className={`h-7 w-7 rounded-md ${
                    note.pinned ? 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/20' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Pin className={`h-3.5 w-3.5 ${note.pinned ? 'fill-amber-500' : ''}`} />
                </Button>
              </SimpleTooltip>
            ) : null}

            <SimpleTooltip content={note.archived ? 'Restaurar del archivo' : 'Archivar'}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={note.archived ? 'Restaurar' : 'Archivar'}
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleArchive()
                }}
                className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
              >
                {note.archived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
              </Button>
            </SimpleTooltip>

            <SimpleTooltip content="Eliminar">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Eliminar nota"
                onClick={(e) => {
                  e.stopPropagation()
                  onDelete()
                }}
                className="h-7 w-7 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </SimpleTooltip>
          </div>
        </div>
      </div>
    </div>
  )
}

function NoteEditor({
  variant,
  initial,
  defaultProjectId,
  projects,
  urls,
  cloud,
  textareaRef,
  onUpload,
  onDiscard,
  onPreview,
  onSave,
  onCancel,
}: {
  variant: 'composer' | 'modal'
  initial: Note
  defaultProjectId?: string | null
  projects: Project[]
  urls: Record<string, string>
  cloud: boolean
  textareaRef?: React.RefObject<HTMLTextAreaElement>
  onUpload: (noteId: string, files: File[]) => Promise<string[]>
  onDiscard: (paths: string[]) => void
  onPreview?: (images: string[], index: number, projectId?: string | null, caption?: string) => void
  onSave: (n: Note) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [baseProjectId, setBaseProjectId] = useState<string | null>(initial.projectId)
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const room = MAX_IMAGES - draft.images.length

  const imagesChanged =
    draft.images.length !== initial.images.length || draft.images.some((p, i) => p !== initial.images[i])
  const dirty =
    draft.text !== initial.text ||
    draft.projectId !== baseProjectId ||
    draft.pinned !== initial.pinned ||
    (draft.color ?? null) !== (initial.color ?? null) ||
    imagesChanged

  useEffect(() => {
    if (variant !== 'composer' || defaultProjectId === undefined) return
    if (!dirty) {
      setBaseProjectId(defaultProjectId)
      setDraft((d) => ({ ...d, projectId: defaultProjectId }))
    }
  }, [defaultProjectId, dirty, variant])

  const canSave = (draft.text.trim().length > 0 || draft.images.length > 0) && dirty && !uploading

  const addFiles = async (files: File[]) => {
    if (!cloud || room <= 0 || files.length === 0) return
    const imageFiles = files.filter((f) => f.type.startsWith('image/')).slice(0, room)
    if (imageFiles.length === 0) return
    setUploading(true)
    const paths = await onUpload(draft.id, imageFiles)
    setDraft((d) => ({ ...d, images: [...d.images, ...paths] }))
    setUploading(false)
  }

  const save = () => {
    if (!canSave) return
    onDiscard(initial.images.filter((p) => !draft.images.includes(p)))
    onSave({ ...draft, text: draft.text.trim() })
  }

  const cancel = () => {
    onDiscard(draft.images.filter((p) => !initial.images.includes(p)))
    onCancel()
  }

  const handleDragOver = (e: React.DragEvent) => {
    if (!cloud || room <= 0) return
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault()
      setDragging(true)
    }
  }

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return
    setDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    setDragging(false)
    if (!cloud || room <= 0) return
    const files = [...e.dataTransfer.files]
    if (files.some((f) => f.type.startsWith('image/'))) {
      e.preventDefault()
      void addFiles(files)
    }
  }

  const tintStyle = draft.color
    ? {
        backgroundColor: `${draft.color}12`,
        borderColor: `${draft.color}40`,
      }
    : undefined

  const containerClass =
    variant === 'composer'
      ? 'relative rounded-[14px] border border-border bg-card p-3.5 space-y-2.5 transition-all duration-150 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10'
      : 'relative space-y-3'

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={variant === 'composer' ? tintStyle : undefined}
      className={containerClass}
    >
      {dragging ? (
        <div className="absolute inset-0 z-10 rounded-[14px] border-2 border-dashed border-primary bg-card/90 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1.5 pointer-events-none">
          <Upload className="h-5 w-5 text-primary" />
          <span className="text-xs font-semibold text-primary">Suelta las fotos aquí</span>
        </div>
      ) : null}

      {draft.images.length ? (
        <div className="grid grid-cols-3 gap-2">
          {draft.images.map((p, idx) => (
            <div key={p} className="relative group/thumb rounded-lg overflow-hidden border border-border/60 bg-muted/40">
              <button
                type="button"
                aria-label={`Ampliar foto ${idx + 1}`}
                onClick={() => onPreview?.(draft.images, idx, draft.projectId, firstLine(draft.text))}
                className="block w-full h-24 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {urls[p] ? (
                  <img src={urls[p]} alt={`Miniatura adjunta ${idx + 1}`} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full animate-pulse bg-muted" />
                )}
              </button>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Quitar foto"
                onClick={() => setDraft((d) => ({ ...d, images: d.images.filter((x) => x !== p) }))}
                className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full shadow-sm opacity-90 hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      ) : null}

      <Textarea
        ref={textareaRef}
        value={draft.text}
        maxLength={MAX_TEXT}
        rows={draft.text ? Math.min(12, Math.max(2, draft.text.split('\n').length + 1)) : variant === 'modal' ? 4 : 2}
        placeholder={
          cloud
            ? 'Apunta algo rápido... (- [ ] checklist, `código`, Ctrl+V para capturas)'
            : 'Apunta algo rápido... (- [ ] checklist, `código`)'
        }
        onChange={(e) => setDraft({ ...draft, text: e.target.value })}
        onPaste={(e) => {
          const files = [...e.clipboardData.files]
          if (files.length) {
            e.preventDefault()
            void addFiles(files)
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save()
        }}
        className="resize-none border-0 shadow-none px-0 py-0.5 text-[13.5px] leading-relaxed focus-visible:ring-0"
      />

      <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-border/50">
        <Select
          value={draft.projectId ?? NO_PROJECT}
          onValueChange={(v) => setDraft({ ...draft, projectId: v === NO_PROJECT ? null : v })}
        >
          <SelectTrigger aria-label="Proyecto" className="h-8 w-auto max-w-[180px] text-xs rounded-lg">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_PROJECT} className="text-xs">
              Sin proyecto
            </SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id} className="text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: p.color }} />
                  <span className="truncate max-w-[140px]">{p.name}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Selector de tinte suave */}
        <div className="flex items-center gap-1 px-1" role="group" aria-label="Color de nota">
          {NOTE_COLORS.map((c) => {
            const active = (draft.color ?? null) === c.value
            return (
              <SimpleTooltip key={c.label} content={c.label}>
                <button
                  type="button"
                  aria-label={c.label}
                  onClick={() => setDraft((d) => ({ ...d, color: c.value }))}
                  style={c.value ? { backgroundColor: c.value } : undefined}
                  className={`h-4 w-4 rounded-full border transition-transform ${
                    c.value ? 'border-transparent' : 'bg-card border-border'
                  } ${active ? 'ring-2 ring-ring ring-offset-1 ring-offset-background scale-110' : 'opacity-70 hover:opacity-100'}`}
                />
              </SimpleTooltip>
            )
          })}
        </div>

        {cloud ? (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                void addFiles([...(e.target.files ?? [])])
                e.target.value = ''
              }}
            />
            <SimpleTooltip content={room > 0 ? 'Añadir o soltar fotos' : `Máximo ${MAX_IMAGES} fotos`}>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Añadir fotos"
                disabled={uploading || room <= 0}
                onClick={() => fileRef.current?.click()}
                className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                {draft.images.length > 0 ? (
                  <span className="tabular-nums text-[11px]" style={{ fontFamily: mono }}>
                    {draft.images.length}/{MAX_IMAGES}
                  </span>
                ) : null}
              </Button>
            </SimpleTooltip>
          </>
        ) : null}

        <SimpleTooltip content={draft.pinned ? 'Quitar fijado' : 'Fijar arriba'}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={draft.pinned ? 'Quitar fijado' : 'Fijar arriba'}
            onClick={() => setDraft((d) => ({ ...d, pinned: !d.pinned }))}
            className={`h-8 w-8 rounded-lg ${
              draft.pinned ? 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/20' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Pin className={`h-3.5 w-3.5 ${draft.pinned ? 'fill-amber-500' : ''}`} />
          </Button>
        </SimpleTooltip>

        <div className="flex-1" />

        {draft.text.length > 4000 ? (
          <span
            className={`text-[11px] tabular-nums ${draft.text.length >= MAX_TEXT ? 'text-destructive' : 'text-muted-foreground'}`}
            style={{ fontFamily: mono }}
          >
            {draft.text.length}/{MAX_TEXT}
          </span>
        ) : null}

        {dirty ? (
          <Button type="button" variant="ghost" size="sm" onClick={cancel} className="h-8 text-xs">
            Cancelar
          </Button>
        ) : null}

        <Button type="button" size="sm" onClick={save} disabled={!canSave} className="h-8 gap-1.5 text-xs font-semibold">
          <span>Guardar</span>
          <Kbd className="hidden sm:inline-flex bg-primary-foreground/15 text-primary-foreground border-primary-foreground/25">
            Ctrl+↵
          </Kbd>
        </Button>
      </div>
    </div>
  )
}

function ImageLightbox({
  state,
  urls,
  onChangeIndex,
  onClose,
}: {
  state: LightboxState | null
  urls: Record<string, string>
  onChangeIndex: (index: number) => void
  onClose: () => void
}) {
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [panning, setPanning] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)

  const currentPath = state ? state.images[state.index] : ''
  const currentUrl = currentPath ? urls[currentPath] : undefined
  const total = state?.images.length ?? 0

  useEffect(() => {
    setZoom(1)
    setRotation(0)
    setPan({ x: 0, y: 0 })
    setPanning(false)
    dragStartRef.current = null
  }, [state?.index, state?.images])

  const resetTransform = () => {
    setZoom(1)
    setRotation(0)
    setPan({ x: 0, y: 0 })
  }

  const stepZoom = (delta: number) => {
    setZoom((z) => {
      const next = Math.min(4, Math.max(1, Math.round((z + delta) * 100) / 100))
      if (next <= 1) setPan({ x: 0, y: 0 })
      return next
    })
  }

  useEffect(() => {
    if (!state) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && total > 1) {
        e.preventDefault()
        onChangeIndex((state.index - 1 + total) % total)
      } else if (e.key === 'ArrowRight' && total > 1) {
        e.preventDefault()
        onChangeIndex((state.index + 1) % total)
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault()
        stepZoom(0.5)
      } else if (e.key === '-') {
        e.preventDefault()
        stepZoom(-0.5)
      } else if (e.key === '0') {
        e.preventDefault()
        resetTransform()
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault()
        setRotation((rot) => (rot + 90) % 360)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state, total, onChangeIndex])

  const handleDownload = async () => {
    if (!currentUrl || !state || downloading) return
    setDownloading(true)
    try {
      const res = await fetch(currentUrl)
      if (!res.ok) throw new Error('fetch failed')
      const blob = await res.blob()
      const objUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = objUrl
      a.download = `nota-foto-${state.index + 1}.jpg`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(objUrl)
    } catch {
      window.open(currentUrl, '_blank', 'noopener,noreferrer')
    } finally {
      setDownloading(false)
    }
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    stepZoom(e.deltaY < 0 ? 0.25 : -0.25)
  }

  const handleDoubleClick = () => {
    if (zoom > 1) {
      setZoom(1)
      setPan({ x: 0, y: 0 })
    } else {
      setZoom(2.25)
    }
  }

  const handlePointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1) return
    if ((e.target as HTMLElement).closest('button')) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
    setPanning(true)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStartRef.current) return
    setPan({
      x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y),
    })
  }

  const endPan = () => {
    dragStartRef.current = null
    setPanning(false)
  }

  return (
    <Dialog open={Boolean(state)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[96vw] max-w-[1440px] h-[92dvh] p-0 gap-0 border border-white/10 bg-[#0A0E1A]/95 text-slate-100 rounded-[14px] overflow-hidden flex flex-col shadow-2xl [&>button]:hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Visor de imagen</DialogTitle>
        </DialogHeader>

        {state ? (
          <>
            <header className="h-12 px-3 sm:px-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0 bg-black/25">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="text-xs font-semibold tabular-nums px-2 py-0.5 rounded-md bg-white/10 text-slate-100 shrink-0"
                  style={{ fontFamily: mono }}
                >
                  {state.index + 1} / {total}
                </span>
                {state.project ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 shrink-0 max-w-[140px]">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: state.project.color }} />
                    <span className="truncate">{state.project.name}</span>
                  </span>
                ) : null}
                {state.caption ? (
                  <span className="hidden md:inline text-xs text-slate-400 truncate max-w-[260px]">
                    · {state.caption}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-white/5 p-0.5 shrink-0">
                <SimpleTooltip content="Alejar (-)">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Alejar"
                    disabled={zoom <= 1}
                    onClick={() => stepZoom(-0.5)}
                    className="h-7 w-7 text-slate-200 hover:text-white hover:bg-white/10 disabled:opacity-35"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                </SimpleTooltip>

                <SimpleTooltip content="Restablecer zoom (0)">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setZoom(1)
                      setPan({ x: 0, y: 0 })
                    }}
                    className="px-2 h-7 text-[11px] font-semibold tabular-nums text-slate-200 hover:text-white rounded-md hover:bg-white/10"
                    style={{ fontFamily: mono }}
                  >
                    {Math.round(zoom * 100)}%
                  </Button>
                </SimpleTooltip>

                <SimpleTooltip content="Acercar (+)">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Acercar"
                    disabled={zoom >= 4}
                    onClick={() => stepZoom(0.5)}
                    className="h-7 w-7 text-slate-200 hover:text-white hover:bg-white/10 disabled:opacity-35"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>
                </SimpleTooltip>

                <div className="w-px h-4 bg-white/10 mx-0.5" />

                <SimpleTooltip content="Rotar 90° (R)">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Rotar 90 grados"
                    onClick={() => setRotation((rot) => (rot + 90) % 360)}
                    className="h-7 w-7 text-slate-200 hover:text-white hover:bg-white/10"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </Button>
                </SimpleTooltip>

                {zoom !== 1 || rotation !== 0 ? (
                  <SimpleTooltip content="Restablecer vista (0)">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Restablecer vista"
                      onClick={resetTransform}
                      className="h-7 w-7 text-[#38BDF8] hover:text-white hover:bg-white/10"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </Button>
                  </SimpleTooltip>
                ) : null}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {currentUrl ? (
                  <>
                    <SimpleTooltip content="Descargar imagen">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Descargar imagen"
                        disabled={downloading}
                        onClick={() => void handleDownload()}
                        className="h-8 w-8 text-slate-200 hover:text-white hover:bg-white/10"
                      >
                        {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                      </Button>
                    </SimpleTooltip>

                    <SimpleTooltip content="Abrir en pestaña nueva">
                      <Button
                        variant="ghost"
                        size="icon"
                        asChild
                        className="h-8 w-8 text-slate-200 hover:text-white hover:bg-white/10"
                      >
                        <a href={currentUrl} target="_blank" rel="noopener noreferrer" aria-label="Abrir original">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    </SimpleTooltip>
                  </>
                ) : null}

                <SimpleTooltip content="Cerrar (Esc)">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Cerrar visor"
                    onClick={onClose}
                    className="h-8 w-8 text-slate-300 hover:text-white hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </SimpleTooltip>
              </div>
            </header>

            <div
              onWheel={handleWheel}
              onDoubleClick={handleDoubleClick}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={endPan}
              onPointerCancel={endPan}
              className={`flex-1 relative overflow-hidden flex items-center justify-center p-4 sm:p-8 select-none ${
                zoom > 1 ? (panning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
              }`}
            >
              {currentUrl ? (
                <img
                  src={currentUrl}
                  alt={`Foto ${state.index + 1} de ${total}`}
                  draggable={false}
                  style={{
                    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom}) rotate(${rotation}deg)`,
                  }}
                  className={`max-h-full max-w-full object-contain rounded-md shadow-2xl ${
                    panning ? 'transition-none' : 'transition-transform duration-150 ease-out'
                  }`}
                />
              ) : (
                <Loader2 className="h-7 w-7 animate-spin text-slate-400" />
              )}

              {total > 1 ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Foto anterior"
                    onClick={(e) => {
                      e.stopPropagation()
                      onChangeIndex((state.index - 1 + total) % total)
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/55 border border-white/15 text-white hover:bg-black/80 hover:border-white/30 shadow-lg"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Foto siguiente"
                    onClick={(e) => {
                      e.stopPropagation()
                      onChangeIndex((state.index + 1) % total)
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/55 border border-white/15 text-white hover:bg-black/80 hover:border-white/30 shadow-lg"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                </>
              ) : null}
            </div>

            {total > 1 ? (
              <footer className="px-3 py-2.5 border-t border-white/10 bg-black/35 flex items-center justify-center gap-2 overflow-x-auto shrink-0">
                {state.images.map((path, idx) => {
                  const active = idx === state.index
                  return (
                    <button
                      key={path}
                      type="button"
                      aria-label={`Ver foto ${idx + 1}`}
                      onClick={() => onChangeIndex(idx)}
                      className={`relative h-10 w-14 rounded-md overflow-hidden shrink-0 transition-all duration-150 focus:outline-none ${
                        active
                          ? 'ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#0A0E1A] opacity-100 scale-105'
                          : 'opacity-50 hover:opacity-85'
                      }`}
                    >
                      {urls[path] ? (
                        <img src={urls[path]} alt={`Miniatura ${idx + 1}`} className="h-full w-full object-cover" />
                      ) : (
                        <div className="h-full w-full bg-white/10 animate-pulse" />
                      )}
                    </button>
                  )
                })}
              </footer>
            ) : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
