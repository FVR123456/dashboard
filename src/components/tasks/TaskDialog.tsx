import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { addDays, startOfDay } from 'date-fns'
import {
  Plus,
  CheckSquare,
  Check,
  X,
  Copy,
  Trash2,
  CalendarClock,
  History,
  Link as LinkIcon,
  ExternalLink,
  Palette,
  Play,
  Square,
  Timer,
  Clock,
  CheckCircle2,
  StickyNote,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { SimpleTooltip } from '@/components/ui/tooltip'
import { useAuth, useData, useFocusTimer, useToast } from '@/hooks'
import { taskBranchSlug, taskCommitMessage } from '@/utils/gitSlug'
import { sanitizeHttpUrl } from '@/utils/urls'
import { formatMinutes } from '@/domain/metrics'
import { RECURRENCE_LABEL } from '@/domain/recurrence'
import { TRELLO_COVER_COLORS, useCardMeta } from '@/domain/cardMeta'
import { STATUS_COLOR } from '@/theme'
import { cn } from '@/lib/utils'
import {
  PRIORITIES,
  PRIORITY_LABEL,
  STATUSES,
  STATUS_LABEL,
  type Note,
  type Priority,
  type RecurrenceFreq,
  type Task,
  type TaskStatus,
} from '@/types'

function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function TaskDialog({ taskId, onClose }: { taskId: string | null; onClose: () => void }) {
  const { user } = useAuth()
  const uid = user?.id ?? 'local'
  const {
    tasks,
    projects,
    resources,
    notes,
    noteUrls,
    updateTask,
    deleteTask,
    addTask,
    toggleDone,
    logTime,
    projectById,
    duplicateTask,
  } = useData()
  const notify = useToast()
  const focusTimer = useFocusTimer()
  const isFocusActive = focusTimer.isRunning && focusTimer.activeTaskId === taskId

  const task = tasks.find((t) => t.id === taskId) ?? null
  const [draft, setDraft] = useState<Task | null>(task)
  const [subtaskTitle, setSubtaskTitle] = useState('')
  const [tagInput, setTagInput] = useState('')

  // Enlaces vinculados y portada
  const { coverColor, setCover, links, addLink, removeLink } = useCardMeta(uid, taskId ?? '')
  const [newLinkTitle, setNewLinkTitle] = useState('')
  const [newLinkUrl, setNewLinkUrl] = useState('')
  const [selectedResourceId, setSelectedResourceId] = useState('')

  const dirtyKeysRef = useRef<Set<keyof Task>>(new Set())
  const prevTaskIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (taskId !== prevTaskIdRef.current) {
      prevTaskIdRef.current = taskId
      dirtyKeysRef.current.clear()
      setDraft(task)
      setSubtaskTitle('')
      setTagInput('')
      setNewLinkTitle('')
      setNewLinkUrl('')
      setSelectedResourceId('')
    } else if (task) {
      setDraft((cur) => {
        if (!cur) return task
        const merged: Task = { ...task }
        for (const k of dirtyKeysRef.current) {
          ;(merged as unknown as Record<string, unknown>)[k] = (cur as unknown as Record<string, unknown>)[k]
        }
        return merged
      })
    }
  }, [taskId, task])

  const allTags = useMemo(() => [...new Set(tasks.flatMap((t) => t.tags))].sort(), [tasks])
  const subtasks = useMemo(() => tasks.filter((t) => t.parentId === taskId), [tasks, taskId])

  if (!task || !draft) return null

  const set = (patch: Partial<Task>) => {
    for (const k of Object.keys(patch) as (keyof Task)[]) {
      dirtyKeysRef.current.add(k)
    }
    setDraft((cur) => (cur ? { ...cur, ...patch } : null))
  }

  const handleAttachResource = (resId: string) => {
    const res = resources.find((r) => r.id === resId)
    if (!res) return
    const safeUrl = sanitizeHttpUrl(res.url)
    if (!safeUrl) {
      notify('El recurso seleccionado no tiene una URL HTTP(S) válida', { severity: 'warning' })
      return
    }
    addLink({ title: res.title, url: safeUrl })
    setSelectedResourceId('')
    notify(`Recurso "${res.title}" vinculado`, { severity: 'success' })
  }

  const handleAddCustomLink = () => {
    if (!newLinkUrl.trim()) return
    const safeUrl = sanitizeHttpUrl(newLinkUrl)
    if (!safeUrl) {
      notify('Introduce una URL válida (http:// o https://)', { severity: 'warning' })
      return
    }
    const title = newLinkTitle.trim() || safeUrl
    addLink({ title, url: safeUrl })
    setNewLinkTitle('')
    setNewLinkUrl('')
    notify('Enlace vinculado a la tarjeta', { severity: 'success' })
  }

  const snooze = (newDueAt: string | null) => {
    updateTask(task.id, { dueAt: newDueAt })
    set({ dueAt: newDueAt })
  }

  const snoozeTo = (daysFromNow: number) => {
    const d = startOfDay(addDays(new Date(), daysFromNow))
    snooze(d.toISOString())
  }

  const copySlug = (slug: string) => {
    navigator.clipboard.writeText(slug)
    notify('Copiado: ' + slug, { severity: 'success' })
  }

  const handleDuplicate = () => {
    duplicateTask(task.id)
    onClose()
  }

  const commit = () => {
    updateTask(task.id, {
      title: draft.title.trim() || task.title,
      notes: draft.notes,
      projectId: draft.projectId,
      status: draft.status,
      priority: draft.priority,
      tags: draft.tags,
      dueAt: draft.dueAt,
      recurrence: draft.recurrence,
      estimateMin: draft.estimateMin,
      completedAt: draft.status === 'done' ? (task.completedAt ?? new Date().toISOString()) : null,
    })
    onClose()
  }

  const doneCount = subtasks.filter((s) => s.completedAt).length
  const checklistPercent =
    subtasks.length > 0 ? Math.round((doneCount / subtasks.length) * 100) : 0

  return (
    <Dialog open={Boolean(taskId)} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-4xl lg:max-w-5xl w-[95vw] max-h-[90vh] flex flex-col p-0 gap-0 border-border bg-background sm:rounded-xl overflow-hidden shadow-2xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Detalle de la tarjeta: {draft.title}</DialogTitle>
          <DialogDescription>Edita los detalles, etiquetas, fechas y subtareas</DialogDescription>
        </DialogHeader>

        {/* Banner de Portada Trello */}
        {coverColor ? (
          <div
            className="h-16 w-full relative flex items-end justify-end p-2.5 shrink-0"
            style={{ backgroundColor: coverColor }}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="secondary"
                  className="bg-black/50 text-white hover:bg-black/70 backdrop-blur-sm text-xs h-7 gap-1.5"
                >
                  <Palette className="h-3.5 w-3.5" />
                  Cambiar portada
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 p-3">
                <p className="text-xs font-semibold mb-2">Color de Portada</p>
                <div className="flex flex-wrap gap-2">
                  <SimpleTooltip content="Sin portada">
                    <button
                      type="button"
                      onClick={() => setCover(null)}
                      className={cn(
                        'w-7 h-7 rounded-full border-2 border-dashed border-border hover:border-primary flex items-center justify-center transition-colors cursor-pointer',
                        !coverColor && 'border-primary text-primary',
                      )}
                    >
                      {!coverColor && <Check className="h-3.5 w-3.5" />}
                    </button>
                  </SimpleTooltip>
                  {TRELLO_COVER_COLORS.map((c) => {
                    const active = coverColor === c.value
                    return (
                      <SimpleTooltip key={c.value} content={c.name}>
                        <button
                          type="button"
                          onClick={() => setCover(c.value)}
                          className="w-7 h-7 rounded-full flex items-center justify-center transition-transform hover:scale-110 shadow-sm cursor-pointer"
                          style={{
                            backgroundColor: c.value,
                            boxShadow: active ? `0 0 0 2px var(--background), 0 0 0 4px ${c.value}` : undefined,
                          }}
                        >
                          {active && <Check className="h-3.5 w-3.5 text-white" />}
                        </button>
                      </SimpleTooltip>
                    )
                  })}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : null}

        {/* Encabezado y Título */}
        <div className="p-6 pb-3 shrink-0">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              En la lista
            </span>
            <span
              className="px-2 py-0.5 rounded text-xs font-semibold tracking-wide"
              style={{
                backgroundColor: `${STATUS_COLOR[draft.status]}20`,
                color: STATUS_COLOR[draft.status],
              }}
            >
              {STATUS_LABEL[draft.status]}
            </span>
          </div>

          <input
            type="text"
            value={draft.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="Título de la tarjeta"
            className="w-full text-xl font-bold bg-transparent border-0 border-b border-border/80 pb-1.5 focus:outline-none focus:border-primary text-foreground placeholder:text-muted-foreground transition-colors"
          />
        </div>

        {/* Cuerpo Principal del Modal */}
        <div className="p-6 border-y border-border flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_240px] gap-8 items-start">
          {/* Columna Principal Izquierda */}
          <div className="space-y-6 min-w-0">
            {/* Campos principales: Estado, Prioridad, Proyecto, Vence, Repetición, Estimación */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 min-w-0">
                <label className="text-xs font-medium text-muted-foreground">Estado</label>
                <Select value={draft.status} onValueChange={(v) => set({ status: v as TaskStatus })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {STATUS_LABEL[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 min-w-0">
                <label className="text-xs font-medium text-muted-foreground">Prioridad</label>
                <Select value={draft.priority} onValueChange={(v) => set({ priority: v as Priority })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {PRIORITY_LABEL[p]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 min-w-0">
                <label className="text-xs font-medium text-muted-foreground">Proyecto</label>
                <Select
                  value={draft.projectId ?? '__none__'}
                  onValueChange={(v) => set({ projectId: v === '__none__' ? null : v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Sin proyecto</SelectItem>
                    {projects
                      .filter((p) => !p.archived)
                      .map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-muted-foreground">Vence</label>
                  {draft.dueAt ? (
                    <button
                      type="button"
                      onClick={() => snooze(null)}
                      className="text-[11px] text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                    >
                      Quitar fecha
                    </button>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  <Input
                    type="datetime-local"
                    value={toLocalInput(draft.dueAt)}
                    onChange={(e) =>
                      set({ dueAt: e.target.value ? new Date(e.target.value).toISOString() : null })
                    }
                    className="flex-1 min-w-0 text-xs"
                  />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" variant="outline" className="h-9 px-2 text-xs gap-1 shrink-0">
                        <CalendarClock className="h-3.5 w-3.5" />
                        Posponer
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => snoozeTo(0)}>Hoy</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => snoozeTo(1)}>Mañana</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => snoozeTo(3)}>En 3 días</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => snoozeTo(7)}>La próxima semana</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => snooze(null)} className="text-destructive">
                        Quitar fecha
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Repetición</label>
                <Select
                  value={draft.recurrence?.freq ?? '__none__'}
                  onValueChange={(v) =>
                    set({
                      recurrence:
                        v === '__none__'
                          ? null
                          : { freq: v as RecurrenceFreq, interval: draft.recurrence?.interval ?? 1 },
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No se repite</SelectItem>
                    {(Object.keys(RECURRENCE_LABEL) as RecurrenceFreq[]).map((f) => (
                      <SelectItem key={f} value={f}>
                        {RECURRENCE_LABEL[f]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">Al completarla se crea la siguiente</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Estimación</label>
                <div className="relative">
                  <Input
                    type="number"
                    min={0}
                    step={15}
                    value={draft.estimateMin ?? ''}
                    onChange={(e) => set({ estimateMin: e.target.value ? Number(e.target.value) : null })}
                    placeholder="Minutos"
                    className="pr-10"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-muted-foreground pointer-events-none">
                    min
                  </span>
                </div>
              </div>
            </div>

            {/* Etiquetas */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Etiquetas
              </label>
              <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-md border border-input bg-background min-h-[42px]">
                {draft.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1 pr-1 text-xs">
                    #{tag}
                    <button
                      type="button"
                      onClick={() => set({ tags: draft.tags.filter((t) => t !== tag) })}
                      className="hover:text-destructive rounded-full p-0.5 cursor-pointer"
                      aria-label={`Eliminar etiqueta ${tag}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                <input
                  type="text"
                  placeholder={draft.tags.length === 0 ? 'Añadir etiquetas (#dev, #bug...)' : 'Añadir...'}
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ',') && tagInput.trim()) {
                      e.preventDefault()
                      const clean = tagInput.trim().replace(/^#/, '').toLowerCase()
                      if (clean && !draft.tags.includes(clean)) {
                        set({ tags: [...draft.tags, clean] })
                      }
                      setTagInput('')
                    }
                  }}
                  className="flex-1 min-w-[130px] bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground px-1"
                />
              </div>
              {allTags.filter((t) => !draft.tags.includes(t)).length > 0 && (
                <div className="flex flex-wrap gap-1 items-center pt-1">
                  <span className="text-[11px] text-muted-foreground">Sugerencias:</span>
                  {allTags
                    .filter((t) => !draft.tags.includes(t))
                    .slice(0, 6)
                    .map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => set({ tags: [...draft.tags, tag] })}
                        className="text-[11px] px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80 text-muted-foreground transition-colors cursor-pointer"
                      >
                        +{tag}
                      </button>
                    ))}
                </div>
              )}
            </div>

            {/* Descripción / Notas */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Descripción / Notas
              </label>
              <Textarea
                placeholder="Añade una descripción más detallada o notas técnicas..."
                value={draft.notes}
                onChange={(e) => set({ notes: e.target.value })}
                rows={4}
                className="bg-background"
              />
            </div>

            {/* Checklists / Lista de verificación estilo Trello */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-primary">
                  <CheckSquare className="h-4 w-4" />
                  <span className="text-sm font-semibold text-foreground">Lista de tareas</span>
                </div>
                <span className="font-mono text-xs font-semibold text-muted-foreground">
                  {checklistPercent}%
                </span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    checklistPercent === 100 ? 'bg-emerald-500' : 'bg-primary',
                  )}
                  style={{ width: `${checklistPercent}%` }}
                />
              </div>

              <div className="space-y-1 pt-1">
                {subtasks.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center gap-2 p-1.5 rounded-md hover:bg-muted/50 group transition-colors"
                  >
                    <Checkbox
                      checked={Boolean(s.completedAt)}
                      onCheckedChange={() => toggleDone(s.id)}
                      aria-label={`Completar ${s.title}`}
                      className="h-4 w-4"
                    />
                    <span
                      className={cn(
                        'flex-1 text-sm transition-colors',
                        s.completedAt ? 'line-through text-muted-foreground' : 'text-foreground',
                      )}
                    >
                      {s.title}
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                      onClick={() => deleteTask(s.id)}
                      aria-label={`Eliminar subtarea ${s.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Input
                  size={1}
                  placeholder="Añadir un elemento a la lista..."
                  value={subtaskTitle}
                  onChange={(e) => setSubtaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && subtaskTitle.trim()) {
                      e.preventDefault()
                      addTask({
                        title: subtaskTitle,
                        parentId: task.id,
                        projectId: task.projectId,
                        status: 'todo',
                      })
                      setSubtaskTitle('')
                    }
                  }}
                  className="flex-1 h-8 text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!subtaskTitle.trim()}
                  onClick={() => {
                    addTask({
                      title: subtaskTitle,
                      parentId: task.id,
                      projectId: task.projectId,
                      status: 'todo',
                    })
                    setSubtaskTitle('')
                  }}
                  className="h-8 gap-1 text-xs shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Añadir
                </Button>
              </div>
            </div>

            {/* Recursos y Enlaces vinculados estilo Hub */}
            <div className="pt-4 border-t border-border space-y-3">
              <div className="flex items-center gap-2">
                <LinkIcon className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold text-foreground">Recursos y Enlaces vinculados</span>
                <Badge variant="outline" className="font-mono text-xs h-5 px-1.5">
                  {links.length}
                </Badge>
              </div>

              {/* Lista de enlaces actuales */}
              {links.length > 0 ? (
                <div className="space-y-1.5">
                  {links.map((link) => (
                    <div
                      key={link.id}
                      className="p-2 rounded-lg border border-border bg-card flex items-center justify-between gap-2 hover:border-primary/50 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <a
                          href={sanitizeHttpUrl(link.url) || undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-sm text-primary hover:underline truncate max-w-[65%]"
                        >
                          {link.title}
                        </a>
                        <span className="text-xs text-muted-foreground truncate hidden sm:inline">
                          {link.url}
                        </span>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-muted-foreground hover:text-foreground"
                        onClick={() => removeLink(link.id)}
                        aria-label={`Desvincular ${link.title}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Formulario para vincular recurso del Hub o enlace personalizado */}
              <div className="space-y-2">
                {resources.length > 0 ? (
                  <Select
                    value={selectedResourceId || ''}
                    onValueChange={(v) => {
                      if (v) handleAttachResource(v)
                    }}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Vincular desde el Hub de Enlaces..." />
                    </SelectTrigger>
                    <SelectContent>
                      {resources.map((res) => (
                        <SelectItem key={res.id} value={res.id} className="text-xs">
                          {res.title} ({res.url})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}

                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="Título del enlace (ej. Figma, PR...)"
                    value={newLinkTitle}
                    onChange={(e) => setNewLinkTitle(e.target.value)}
                    className="h-8 text-xs flex-1"
                  />
                  <Input
                    placeholder="URL (https://...)"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleAddCustomLink()
                      }
                    }}
                    className="h-8 text-xs sm:flex-[1.5]"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!newLinkUrl.trim()}
                    onClick={handleAddCustomLink}
                    className="h-8 text-xs gap-1 shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Vincular
                  </Button>
                </div>
              </div>
            </div>

            {/* Registro de tiempo */}
            <div className="pt-4 border-t border-border flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-muted-foreground mr-1">
                <Timer className="h-4 w-4" />
                <span className="text-xs">Tiempo registrado:</span>
                <span className="font-mono text-xs font-semibold text-foreground">
                  {formatMinutes(task.spentMin)}
                </span>
              </div>
              <div className="flex items-center gap-1 ml-auto">
                {[15, 30, 60].map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => logTime(task.id, m)}
                  >
                    +{m}m
                  </Button>
                ))}
                <SimpleTooltip content="Quitar 15 min">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={task.spentMin === 0}
                    className="h-7 px-2 text-xs text-muted-foreground"
                    onClick={() => logTime(task.id, -15)}
                  >
                    -15m
                  </Button>
                </SimpleTooltip>
              </div>
            </div>

            {/* Notas rápidas del proyecto */}
            {draft.projectId ? (
              <ProjectNotesPreview
                notes={notes.filter((n) => n.projectId === draft.projectId && !n.archived)}
                noteUrls={noteUrls}
              />
            ) : null}
          </div>

          {/* Columna Lateral Derecha (Acciones estilo Trello) */}
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Añadir a la tarjeta
              </p>
              <div className="space-y-1.5">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-start gap-2 h-8 text-xs font-medium"
                    >
                      <Palette className="h-3.5 w-3.5" />
                      {coverColor ? 'Cambiar Portada' : 'Portada'}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-56 p-3">
                    <p className="text-xs font-semibold mb-2">Color de Portada</p>
                    <div className="flex flex-wrap gap-2">
                      <SimpleTooltip content="Sin portada">
                        <button
                          type="button"
                          onClick={() => setCover(null)}
                          className={cn(
                            'w-7 h-7 rounded-full border-2 border-dashed border-border hover:border-primary flex items-center justify-center transition-colors cursor-pointer',
                            !coverColor && 'border-primary text-primary',
                          )}
                        >
                          {!coverColor && <Check className="h-3.5 w-3.5" />}
                        </button>
                      </SimpleTooltip>
                      {TRELLO_COVER_COLORS.map((c) => {
                        const active = coverColor === c.value
                        return (
                          <SimpleTooltip key={c.value} content={c.name}>
                            <button
                              type="button"
                              onClick={() => setCover(c.value)}
                              className="w-7 h-7 rounded-full flex items-center justify-center transition-transform hover:scale-110 shadow-sm cursor-pointer"
                              style={{
                                backgroundColor: c.value,
                                boxShadow: active ? `0 0 0 2px var(--background), 0 0 0 4px ${c.value}` : undefined,
                              }}
                            >
                              {active && <Check className="h-3.5 w-3.5 text-white" />}
                            </button>
                          </SimpleTooltip>
                        )
                      })}
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-start gap-2 h-8 text-xs font-medium"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Git Slug / Rama
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-56">
                    <DropdownMenuItem onClick={() => copySlug(taskBranchSlug(task, projectById(task.projectId)))}>
                      Copiar nombre de rama
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => copySlug(taskCommitMessage(task))}>
                      Copiar mensaje de commit
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <div className="pt-2 border-t border-border space-y-2">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Acciones
              </p>
              <div className="space-y-1.5">
                <Button
                  variant={isFocusActive ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    if (isFocusActive) {
                      focusTimer.stopAndSave()
                      notify('Enfoque finalizado y minutos registrados', { severity: 'success' })
                    } else {
                      focusTimer.startFocus(task.id, task.title, 'pomodoro')
                      notify('Modo Enfoque iniciado (25m)', { severity: 'info' })
                    }
                  }}
                  className="w-full justify-start gap-2 h-8 text-xs font-medium"
                >
                  {isFocusActive ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isFocusActive ? 'Detener Enfoque' : 'Iniciar Enfoque (25m)'}
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDuplicate}
                  className="w-full justify-start gap-2 h-8 text-xs font-medium"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicar tarjeta
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    deleteTask(task.id)
                    onClose()
                  }}
                  className="w-full justify-start gap-2 h-8 text-xs font-medium text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar tarjeta
                </Button>
              </div>
            </div>

            {/* Notas rápidas del proyecto */}
            {draft.projectId ? (
              <ProjectNotesPreview
                notes={notes.filter((n) => n.projectId === draft.projectId && !n.archived)}
                noteUrls={noteUrls}
              />
            ) : null}
          </div>
        </div>

        {/* Historial de Auditoría y Pie fijo */}
        <div className="shrink-0 bg-muted/10 border-t border-border">
          <div className="px-6 py-2.5 border-b border-border/50 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" />
              <span>
                Creada:{' '}
                {new Date(task.createdAt).toLocaleString('es-ES', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </span>
            </div>

            <span>•</span>

            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              <span>
                Actualizada:{' '}
                {new Date(task.updatedAt).toLocaleString('es-ES', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </span>
            </div>

            {task.completedAt ? (
              <>
                <span>•</span>
                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    Completada:{' '}
                    {new Date(task.completedAt).toLocaleString('es-ES', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
              </>
            ) : null}
          </div>

          <DialogFooter className="p-4 px-6 flex items-center justify-end gap-2 bg-transparent">
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={commit} disabled={!draft.title.trim()}>
              Guardar cambios
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ProjectNotesPreview({
  notes,
  noteUrls,
}: {
  notes: Note[]
  noteUrls: Record<string, string>
}) {
  const [open, setOpen] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const notesRef = useRef<HTMLDivElement>(null)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  useEffect(() => {
    if (notesRef.current) notesRef.current.inert = !open
  }, [open, notes.length])
  if (notes.length === 0) return null

  return (
    <div className="pt-4 border-t border-border">
      <Button
        type="button"
        variant="ghost"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center justify-between w-full h-auto px-1 py-1 text-left hover:bg-transparent group"
      >
        <div className="flex items-center gap-2">
          <StickyNote className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">Notas del proyecto</span>
          <Badge variant="outline" className="font-mono text-xs h-5 px-1.5">
            {notes.length}
          </Badge>
        </div>
        <span className="text-xs text-muted-foreground font-normal group-hover:text-foreground transition-colors">
          {open ? 'Ocultar' : 'Ver'}
        </span>
      </Button>

      <motion.div
        ref={notesRef}
        aria-hidden={!open}
        initial={false}
        animate={{ height: open ? 'auto' : 0, opacity: open ? 1 : 0 }}
        transition={{
          height: { duration: reducedMotion ? 0 : 0.2, ease: [0.23, 1, 0.32, 1] },
          opacity: { duration: reducedMotion ? 0.12 : 0.2, ease: [0.23, 1, 0.32, 1] },
        }}
        className="overflow-hidden"
      >
        <div className="space-y-2 pt-2.5">
          {notes.slice(0, 6).map((n) => (
            <div key={n.id} className="p-2.5 rounded-lg border border-border bg-muted/20 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-foreground whitespace-pre-wrap break-words line-clamp-4 flex-1">
                  {n.text || 'Nota con foto'}
                </p>
                {n.text ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Copiar nota"
                    onClick={() => {
                      void navigator.clipboard.writeText(n.text)
                      setCopiedId(n.id)
                      setTimeout(() => setCopiedId(null), 1500)
                    }}
                    className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    {copiedId === n.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  </Button>
                ) : null}
              </div>
              {n.images.length > 0 ? (
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {n.images.map((p) =>
                    noteUrls[p] ? (
                      <img key={p} src={noteUrls[p]} alt="" className="h-12 w-16 rounded object-cover border border-border/60 shrink-0" />
                    ) : null,
                  )}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  )
}
