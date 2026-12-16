import { memo, useMemo, useState } from 'react'
import { addDays, startOfDay } from 'date-fns'
import {
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Copy,
  Edit3,
  Flag,
  MoreHorizontal,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SimpleTooltip } from '@/components/ui/tooltip'
import { DueChip, ProjectChip, RecurrenceChip, StatusChip } from '@/components/ui/bits'
import { CardQuickEdit } from './CardQuickEdit'
import { useAuth, useData } from '@/hooks'
import { formatMinutes } from '@/domain/metrics'
import { useCardMeta } from '@/domain/cardMeta'
import { PRIORITY_COLOR } from '@/theme'
import { cn } from '@/lib/utils'
import {
  PRIORITIES,
  PRIORITY_LABEL,
  type Priority,
  type Task,
} from '@/types'

interface Props {
  task: Task
  onOpen: (id: string) => void
  showStatus?: boolean
  dense?: boolean
  selectable?: boolean
  selected?: boolean
  onToggleSelect?: (id: string) => void
  subtaskSummary?: { done: number; total: number }
}

function TaskRowBase({
  task,
  onOpen,
  showStatus = true,
  dense = false,
  selectable = false,
  selected = false,
  onToggleSelect,
  subtaskSummary,
}: Props) {
  const { user } = useAuth()
  const uid = user?.id ?? 'local'
  const { tasks, toggleDone, deleteTask, updateTask, duplicateTask, projectById } = useData()
  const { coverColor } = useCardMeta(uid, task.id)

  const [quickEditOpen, setQuickEditOpen] = useState(false)
  const [expandedSubtasks, setExpandedSubtasks] = useState(false)

  const subtasks = useMemo(() => tasks.filter((t) => t.parentId === task.id), [tasks, task.id])
  const subtaskTotal = subtaskSummary ? subtaskSummary.total : subtasks.length
  const subtaskDone = subtaskSummary
    ? subtaskSummary.done
    : subtasks.filter((s) => s.completedAt).length
  const allSubtasksDone = subtaskTotal > 0 && subtaskDone === subtaskTotal

  const handleActivate = () => {
    if (selectable) onToggleSelect?.(task.id)
    else onOpen(task.id)
  }

  const handleSnooze = (daysFromNow: number | null) => {
    if (daysFromNow === null) {
      updateTask(task.id, { dueAt: null })
    } else {
      const d = startOfDay(addDays(new Date(), daysFromNow))
      updateTask(task.id, { dueAt: d.toISOString() })
    }
  }

  const handleSetPriority = (priority: Priority) => {
    updateTask(task.id, { priority })
  }

  const project = projectById(task.projectId)
  const hasMeta =
    subtaskTotal > 0 ||
    (!dense && (task.tags.length > 0 || task.spentMin > 0 || Boolean(task.recurrence))) ||
    Boolean(project) ||
    Boolean(task.dueAt) ||
    showStatus

  return (
    <div
      className={cn(
        "@container group relative flex items-start @[640px]:items-center gap-2.5 rounded-lg border border-border/40 bg-card/60 transition-all duration-150 w-full min-w-0",
        "hover:bg-card hover:border-border hover:shadow-xs",
        dense ? "py-1.5 px-2.5 min-h-[36px]" : "py-2 px-3 min-h-[42px]"
      )}
    >
      {/* Indicador de prioridad izquierdo (borde vertical limpio) */}
      <div
        className="w-1 h-5 mt-0.5 @[640px]:mt-0 rounded-full shrink-0 transition-transform group-hover:scale-y-110"
        style={{ backgroundColor: PRIORITY_COLOR[task.priority] }}
      />
      {coverColor ? (
        <div
          className="w-1 h-5 mt-0.5 @[640px]:mt-0 rounded-full shrink-0"
          style={{ backgroundColor: coverColor }}
        />
      ) : null}

      {/* Checkbox de estado */}
      <div onClick={(e) => e.stopPropagation()} className="shrink-0 flex items-center mt-0.5 @[640px]:mt-0">
        <Checkbox
          checked={Boolean(task.completedAt)}
          onCheckedChange={() => toggleDone(task.id)}
          aria-label={`Completar ${task.title}`}
        />
      </div>

      {selectable ? (
        <div onClick={(e) => e.stopPropagation()} className="shrink-0 flex items-center mt-0.5 @[640px]:mt-0">
          <Checkbox
            checked={selected}
            onCheckedChange={() => onToggleSelect?.(task.id)}
            aria-label={`Seleccionar ${task.title}`}
            className="rounded-[4px]"
          />
        </div>
      ) : null}

      {/* Título y metadatos: se apilan en contenedores estrechos (<640px) y van en una línea en anchos */}
      <div className="flex-1 min-w-0 flex flex-col gap-1.5 @[640px]:flex-row @[640px]:items-center @[640px]:gap-2.5">
        <div
          role="button"
          tabIndex={0}
          aria-label={task.title}
          onClick={handleActivate}
          onKeyDown={(e) => {
            if (e.defaultPrevented || e.repeat || e.nativeEvent.isComposing) return
            if (e.key === 'Enter') {
              e.preventDefault()
              handleActivate()
            } else if (e.key === 'e' || e.key === 'E') {
              e.preventDefault()
              setQuickEditOpen(true)
            } else if (e.key === ' ') {
              e.preventDefault()
              toggleDone(task.id)
            } else if (e.shiftKey && (e.key === 'Backspace' || e.key === 'Delete') && !selectable) {
              e.preventDefault()
              deleteTask(task.id)
            }
          }}
          title={task.title}
          className={cn(
            "flex-1 min-w-0 font-medium text-xs sm:text-sm leading-snug line-clamp-2 @[640px]:line-clamp-1 @[640px]:truncate cursor-pointer select-none",
            task.completedAt ? "line-through text-muted-foreground/70" : "text-foreground group-hover:text-primary transition-colors"
          )}
        >
          {task.title}
        </div>

        {/* Metadatos (Subtareas, Etiquetas, Tiempo, Recurrencia, Proyecto, Vencimiento, Estado) */}
        {hasMeta ? (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {subtaskTotal > 0 ? (
              <SimpleTooltip content={`${subtaskDone} de ${subtaskTotal} subtareas (clic para desplegar)`}>
                <button
                  type="button"
                  aria-label={`${subtaskDone} de ${subtaskTotal} subtareas. Clic para desplegar`}
                  onClick={(e) => {
                    e.stopPropagation()
                    setExpandedSubtasks((v) => !v)
                  }}
                  className={cn(
                    "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold transition-all shrink-0 cursor-pointer",
                    allSubtasksDone
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  )}
                >
                  <CheckSquare className="h-3 w-3" />
                  <span className="font-mono tabular-nums">
                    {subtaskDone}/{subtaskTotal}
                  </span>
                </button>
              </SimpleTooltip>
            ) : null}

            {!dense &&
              task.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="inline-block text-[11px] font-mono font-medium text-muted-foreground px-1.5 py-0.5 rounded-md bg-muted/60 border border-border/40 shrink-0"
                >
                  #{tag}
                </span>
              ))}

            {!dense && task.spentMin > 0 ? (
              <div className="flex items-center gap-1 text-muted-foreground shrink-0 text-xs">
                <Clock className="h-3 w-3" />
                <span className="font-mono text-[11px] tabular-nums">{formatMinutes(task.spentMin)}</span>
              </div>
            ) : null}

            {!dense && task.recurrence ? (
              <div className="block shrink-0">
                <RecurrenceChip recurrence={task.recurrence} />
              </div>
            ) : null}

            <ProjectChip project={project} />

            {task.dueAt ? (
              <DropdownMenu>
                <SimpleTooltip content="Clic para reprogramar">
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      onClick={(e) => e.stopPropagation()}
                      aria-label="Reprogramar fecha de vencimiento"
                      className="inline-flex rounded cursor-pointer shrink-0"
                    >
                      <DueChip dueAt={task.dueAt} completedAt={task.completedAt} />
                    </button>
                  </DropdownMenuTrigger>
                </SimpleTooltip>
                <DropdownMenuContent onClick={(e) => e.stopPropagation()} align="end">
                  <DropdownMenuItem onClick={() => handleSnooze(0)}>Hoy</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleSnooze(1)}>Mañana</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleSnooze(3)}>En 3 días</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleSnooze(7)}>La próxima semana</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => handleSnooze(null)}>Quitar fecha de vencimiento</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}

            {showStatus ? (
              <div className="hidden sm:block shrink-0">
                <StatusChip status={task.status} />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Acciones de fila (ancladas arriba a la derecha) */}
      <div className="flex items-center shrink-0 -mr-1 opacity-100 sm:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
          <DropdownMenu>
            <SimpleTooltip content="Más acciones">
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 sm:h-7 sm:w-7 text-muted-foreground hover:text-foreground"
                  onClick={(e) => e.stopPropagation()}
                  aria-label="Más acciones"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
            </SimpleTooltip>
            <DropdownMenuContent align="end" className="w-48" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem
                onClick={() => {
                  setQuickEditOpen(true)
                }}
              >
                <Edit3 className="mr-2 h-4 w-4" />
                <span>Edición rápida</span>
                <span className="ml-auto text-[10px] font-mono text-muted-foreground">E</span>
              </DropdownMenuItem>

              {/* Submenú Replanificar */}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Calendar className="mr-2 h-4 w-4" />
                  <span>Replanificar</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-44">
                  <DropdownMenuItem onClick={() => handleSnooze(0)}>Hoy</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleSnooze(1)}>Mañana</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleSnooze(3)}>En 3 días</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleSnooze(7)}>La próxima semana</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => handleSnooze(null)} className="text-destructive">
                    Quitar fecha
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              {/* Submenú Prioridad */}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Flag className="mr-2 h-4 w-4" style={{ color: PRIORITY_COLOR[task.priority] }} />
                  <span>Prioridad</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-36">
                  {PRIORITIES.map((p) => (
                    <DropdownMenuItem key={p} onClick={() => handleSetPriority(p)}>
                      <span
                        className="w-2 h-2 rounded-full mr-2 shrink-0"
                        style={{ backgroundColor: PRIORITY_COLOR[p] }}
                      />
                      <span>{PRIORITY_LABEL[p]}</span>
                      {task.priority === p && <Check className="ml-auto h-3.5 w-3.5 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuSeparator />

              <DropdownMenuItem onClick={() => duplicateTask(task.id)}>
                <Copy className="mr-2 h-4 w-4" />
                <span>Duplicar tarjeta</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => deleteTask(task.id)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                <span>Eliminar tarjeta</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
      </div>

      {/* Popover de edición rápida */}
      {quickEditOpen && (
        <CardQuickEdit task={task} open={quickEditOpen} onClose={() => setQuickEditOpen(false)} />
      )}
    </div>
  )
}

export const TaskRow = memo(TaskRowBase)
export default TaskRow
