import { memo, useEffect, useMemo, useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Clock,
  CheckSquare,
  GripVertical,
  Edit,
  Keyboard,
  FileText,
  Timer,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { SimpleTooltip } from '@/components/ui/tooltip'
import { DueChip, Kbd, ProjectChip, RecurrenceChip } from '@/components/ui/bits'
import { CardQuickEdit } from './CardQuickEdit'
import { useAuth, useData } from '@/hooks'
import { cn } from '@/lib/utils'
import { formatMinutes } from '@/domain/metrics'
import { daysSinceUpdate, isStale } from '@/domain/cardAging'
import { useCardMeta, useLabelsMode } from '@/domain/cardMeta'
import { getTagColors } from '@/utils/tagColors'
import { PRIORITY_COLOR } from '@/theme'
import { PRIORITIES, type Task } from '@/types'

const TAG_PALETTE = [
  '#0F766E',
  '#2563EB',
  '#0284C7',
  '#C026D3',
  '#DB2777',
  '#EA580C',
  '#D97706',
  '#16A34A',
  '#0284C7',
  '#475569',
]

function getTagColor(tag: string, customColors: Record<string, string>): string {
  if (customColors[tag]) return customColors[tag]
  let hash = 0
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash)
  const index = Math.abs(hash) % TAG_PALETTE.length
  return TAG_PALETTE[index]
}

interface Props {
  task: Task
  onOpen: (id: string) => void
  subtaskSummary?: { done: number; total: number }
}

function TaskCardBase({ task, onOpen, subtaskSummary }: Props) {
  const { user } = useAuth()
  const uid = user?.id ?? 'local'
  const { tasks, toggleDone, projectById, updateTask, deleteTask } = useData()
  const { coverColor } = useCardMeta(uid, task.id)
  const [labelsMode] = useLabelsMode()

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  })
  const [hovered, setHovered] = useState(false)
  const [quickEditOpen, setQuickEditOpen] = useState(false)
  const [expandedChecklist, setExpandedChecklist] = useState(false)

  const stale = useMemo(() => isStale(task), [task])
  const staleDays = useMemo(() => daysSinceUpdate(task), [task])
  const customTagColors = useMemo(() => getTagColors(uid), [uid])

  const subtasks = useMemo(() => tasks.filter((t) => t.parentId === task.id), [tasks, task.id])

  useEffect(() => {
    if (!hovered) return

    const onKeyDown = (e: KeyboardEvent) => {
      const target = document.activeElement as HTMLElement | null
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (typing) return
      if (e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return

      const key = e.key.toLowerCase()
      if (e.shiftKey && (e.key === 'Backspace' || e.key === 'Delete')) {
        e.preventDefault()
        deleteTask(task.id)
      } else if (key === 'e') {
        e.preventDefault()
        setQuickEditOpen(true)
      } else if (key === 'p') {
        e.preventDefault()
        const next = PRIORITIES[(PRIORITIES.indexOf(task.priority) + 1) % PRIORITIES.length]
        updateTask(task.id, { priority: next })
      } else if (e.key === ' ') {
        e.preventDefault()
        toggleDone(task.id)
      } else if (key === 's') {
        e.preventDefault()
        const next = task.status === 'backlog' ? 'todo' : task.status === 'todo' ? 'doing' : task.status === 'doing' ? 'blocked' : task.status === 'blocked' ? 'done' : 'backlog'
        updateTask(task.id, { status: next, completedAt: next === 'done' ? new Date().toISOString() : null })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hovered, task.id, task.priority, task.status, updateTask, toggleDone, deleteTask])

  const style = {
    transform: transform ? CSS.Translate.toString(transform) : undefined,
    transition,
    opacity: isDragging ? 0.4 : 1,
  }

  const allSubtasksDone = Boolean(
    subtaskSummary && subtaskSummary.total > 0 && subtaskSummary.done === subtaskSummary.total,
  )

  return (
    <>
      <Card
        id={`task-card-${task.id}`}
        ref={setNodeRef}
        style={style}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={() => onOpen(task.id)}
        className={cn(
          'group relative shrink-0 cursor-pointer overflow-hidden rounded-xl border border-border bg-card/90 p-2.5 pl-4 shadow-sm transition-all duration-150',
          'hover:border-primary/40 hover:shadow-md hover:-translate-y-[1px]',
        )}
      >
        {/* Barra de Prioridad Indicadora */}
        <div
          className="absolute top-1.5 bottom-1.5 left-1 w-1.5 rounded-full transition-colors z-10"
          style={{ backgroundColor: PRIORITY_COLOR[task.priority] }}
        />

        {/* Portada / Cover Bar de Trello */}
        {coverColor ? (
          <div
            className="h-1 w-full rounded mb-2"
            style={{ backgroundColor: coverColor }}
          />
        ) : null}

        {/* Fila del Título y Acciones rápidas (Lápiz, Atajos y Drag Handle) */}
        <div className="flex items-start gap-1.5">
          <SimpleTooltip content={task.completedAt ? 'Marcar como pendiente (Espacio)' : 'Completar tarea (Espacio)'}>
            <div
              className="mt-0.5"
              onClick={(e) => e.stopPropagation()}
            >
              <Checkbox
                checked={Boolean(task.completedAt)}
                onCheckedChange={() => toggleDone(task.id)}
                aria-label={`Completar ${task.title}`}
                className="h-4 w-4"
              />
            </div>
          </SimpleTooltip>

          <span
            className={cn(
              'flex-1 text-sm font-medium leading-snug break-words transition-colors',
              task.completedAt ? 'line-through text-muted-foreground' : 'text-card-foreground',
            )}
          >
            {task.title}
          </span>

          <div
            className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
            onClick={(e) => e.stopPropagation()}
          >
            <SimpleTooltip
              content={
                <div className="p-1 space-y-1.5 text-xs">
                  <p className="font-bold">Atajos al pasar el cursor:</p>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Kbd>E</Kbd>
                      <span>Edición rápida</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Kbd>P</Kbd>
                      <span>Cambiar prioridad</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Kbd>Espacio</Kbd>
                      <span>Completar / Desmarcar</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Kbd>S</Kbd>
                      <span>Mover a siguiente columna</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Kbd>Shift</Kbd>
                        <span className="text-muted-foreground">+</span>
                        <Kbd>⌫</Kbd>
                      </span>
                      <span>Eliminar</span>
                    </div>
                  </div>
                </div>
              }
            >
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                aria-label="Ver atajos de teclado"
              >
                <Keyboard className="h-3.5 w-3.5" />
              </Button>
            </SimpleTooltip>

            <SimpleTooltip content="Edición rápida (E)">
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                aria-label="Edición rápida"
                onClick={() => setQuickEditOpen(true)}
              >
                <Edit className="h-3.5 w-3.5" />
              </Button>
            </SimpleTooltip>

            <SimpleTooltip content="Arrastrar">
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground cursor-grab touch-none"
                aria-label="Reordenar tarea"
                {...attributes}
                {...listeners}
              >
                <GripVertical className="h-3.5 w-3.5" />
              </Button>
            </SimpleTooltip>
          </div>
        </div>

        {/* Etiquetas y Badges de Entorno / Dominio */}
        {task.tags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1 mt-2 ml-5">
            {task.tags.map((tag) => {
              const lower = tag.toLowerCase()
              const isEnv = ['prod', 'production', 'uat', 'staging', 'dev', 'development'].includes(lower)
              const envColor =
                lower === 'prod' || lower === 'production'
                  ? '#16A34A'
                  : lower === 'uat' || lower === 'staging'
                    ? '#D97706'
                    : '#0284C7'
              const envText =
                lower === 'prod' || lower === 'production'
                  ? 'PROD'
                  : lower === 'uat' || lower === 'staging'
                    ? 'UAT'
                    : 'DEV'

              if (isEnv) {
                return (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase border"
                    style={{
                      backgroundColor: `${envColor}1a`,
                      borderColor: `${envColor}4d`,
                      color: envColor,
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shadow-sm"
                      style={{ backgroundColor: envColor }}
                    />
                    {envText}
                  </span>
                )
              }

              const bg = getTagColor(tag, customTagColors)
              if (labelsMode === 'compact') {
                return (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold"
                    style={{
                      backgroundColor: `${bg}20`,
                      color: bg,
                    }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: bg }} />
                    #{tag}
                  </span>
                )
              }
              return (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 rounded text-[11px] font-semibold border"
                  style={{
                    backgroundColor: `${bg}20`,
                    borderColor: `${bg}40`,
                    color: bg,
                  }}
                >
                  #{tag}
                </span>
              )
            })}
          </div>
        ) : null}

        {/* Metadata: Proyecto, Vencimiento, Repetición */}
        {(task.projectId || task.dueAt || task.recurrence) ? (
          <div className="flex flex-wrap items-center gap-1 mt-2 ml-5">
            <ProjectChip project={projectById(task.projectId)} />
            {task.dueAt ? <DueChip dueAt={task.dueAt} completedAt={task.completedAt} /> : null}
            {task.recurrence ? <RecurrenceChip recurrence={task.recurrence} /> : null}
          </div>
        ) : null}

        {/* Badges de Trello (Tiempo, Checklists, Notas, Inactividad) */}
        {(task.spentMin > 0 || task.notes || subtaskSummary?.total || stale) ? (
          <div className="flex flex-wrap items-center gap-2 mt-2 ml-5 text-muted-foreground">
            {task.spentMin > 0 ? (
              <span className="inline-flex items-center gap-1 text-xs">
                <Timer className="h-3 w-3" />
                <span className="font-mono text-[11px]">{formatMinutes(task.spentMin)}</span>
              </span>
            ) : null}

            {/* Badge de Checklist estilo Trello */}
            {subtaskSummary?.total ? (
              <SimpleTooltip content="Ver subtareas en la tarjeta">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setExpandedChecklist((v) => !v)
                  }}
                  className={cn(
                    'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold border transition-colors cursor-pointer',
                    allSubtasksDone
                      ? 'bg-emerald-600 text-white border-transparent hover:bg-emerald-700'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80 border-border',
                  )}
                >
                  <CheckSquare className="h-3 w-3" />
                  <span className="font-mono">{subtaskSummary.done}/{subtaskSummary.total}</span>
                </button>
              </SimpleTooltip>
            ) : null}

            {subtaskSummary?.total && !allSubtasksDone ? (
              <div className="w-9 h-1 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all"
                  style={{ width: `${(subtaskSummary.done / subtaskSummary.total) * 100}%` }}
                />
              </div>
            ) : null}

            {task.notes ? (
              <SimpleTooltip content={task.notes.length > 80 ? task.notes.slice(0, 80) + '...' : task.notes}>
                <span className="inline-flex items-center text-muted-foreground">
                  <FileText className="h-3 w-3" />
                </span>
              </SimpleTooltip>
            ) : null}

            {stale ? (
              <SimpleTooltip content={`Sin cambios hace ${staleDays} días`}>
                <span className="inline-flex items-center text-muted-foreground">
                  <Clock className="h-3 w-3" />
                </span>
              </SimpleTooltip>
            ) : null}
          </div>
        ) : null}

        {/* Mini Checklist desplegable interactivo estilo Trello */}
        {expandedChecklist && (
          <div
            className="mt-2.5 ml-5 pt-2 border-t border-dashed border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[11px] font-semibold text-muted-foreground mb-1.5">
              Subtareas ({subtaskSummary?.done}/{subtaskSummary?.total})
            </p>
            <div className="space-y-1">
              {subtasks.map((st) => (
                <div key={st.id} className="flex items-center gap-2">
                  <Checkbox
                    checked={Boolean(st.completedAt)}
                    onCheckedChange={() => toggleDone(st.id)}
                    className="h-3.5 w-3.5"
                  />
                  <span
                    className={cn(
                      'text-xs',
                      st.completedAt ? 'line-through text-muted-foreground' : 'text-foreground',
                    )}
                  >
                    {st.title}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Modal de edición rápida */}
      <CardQuickEdit task={task} open={quickEditOpen} onClose={() => setQuickEditOpen(false)} />
    </>
  )
}

export const TaskCard = memo(TaskCardBase)
