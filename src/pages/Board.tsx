import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import {
  Plus,
  Calendar,
  Check,
  X,
  Trash2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  Flag,
  Folder,
  FolderX,
  MoreVertical,
  Search,
  ArrowUpDown,
  Gauge,
  ArrowLeftRight,
  AlignJustify,
  Rows,
  AlertTriangle,
} from 'lucide-react'
import { addDays, format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { TaskCard } from '@/components/tasks/TaskCard'
import { EmptyState } from '@/components/ui/bits'
import { useData, useUi } from '@/hooks'
import { useWipLimits } from '@/domain/settings'
import { useLabelsMode } from '@/domain/cardMeta'
import { dueLabel, isDueToday, isDueWithin, isOverdue } from '@/utils/dates'
import { fuzzyFilter } from '@/domain/search'
import { PRIORITY_COLOR, STATUS_COLOR } from '@/theme'
import { cn } from '@/lib/utils'
import {
  PRIORITIES,
  PRIORITY_LABEL,
  STATUSES,
  STATUS_LABEL,
  type Priority,
  type Task,
  type TaskStatus,
} from '@/types'

export interface AddCardOptions {
  projectId?: string | null
  priority?: Priority
  dueAt?: string | null
}

interface ColumnProps {
  status: TaskStatus
  swimlaneKey?: string
  tasks: Task[]
  subtaskSummary: (id: string) => { done: number; total: number } | undefined
  onDeleteTask: (id: string) => void
  onDeleteTasks?: (ids: string[]) => void
  onAddCard: (
    status: TaskStatus,
    title: string,
    swimlaneKey?: string,
    options?: AddCardOptions,
  ) => void
  onSortColumn: (status: TaskStatus, criteria: 'due' | 'priority' | 'alpha' | 'created') => void
  onMoveAll: (from: TaskStatus, to: TaskStatus, taskIds?: string[]) => void
  isCollapsed?: boolean
  onToggleCollapse?: () => void
  defaultProjectId?: string | null
  defaultPriority?: Priority
}

function Column({
  status,
  swimlaneKey,
  tasks,
  subtaskSummary,
  onDeleteTasks,
  onAddCard,
  onSortColumn,
  onMoveAll,
  isCollapsed,
  onToggleCollapse,
  defaultProjectId,
  defaultPriority,
}: ColumnProps) {
  const { openTask } = useUi()
  const { projects, deleteTasks } = useData()
  const droppableId = swimlaneKey ? `col:${status}:${swimlaneKey}` : `col:${status}`
  const { setNodeRef, isOver } = useDroppable({ id: droppableId })
  const { limits: wipLimits, setLimit } = useWipLimits()
  const color = STATUS_COLOR[status]
  const wipLimit = wipLimits[status]
  const overWip = wipLimit !== undefined && tasks.length >= wipLimit

  // Modales
  const [confirmCleanup, setConfirmCleanup] = useState(false)
  const [wipDialogOpen, setWipDialogOpen] = useState(false)
  const [wipInputValue, setWipInputValue] = useState<string>(wipLimit ? String(wipLimit) : '')

  // Compositor inline de tarjeta con clasificación directa
  const [isAddingCard, setIsAddingCard] = useState(false)
  const [newCardTitle, setNewCardTitle] = useState('')
  const [cardProjectId, setCardProjectId] = useState<string | null | undefined>(undefined)
  const [cardPriority, setCardPriority] = useState<Priority | undefined>(undefined)
  const [cardDueAt, setCardDueAt] = useState<string | null | undefined>(undefined)

  const inputRef = useRef<HTMLTextAreaElement>(null)

  const effectiveCardProjId =
    cardProjectId !== undefined
      ? cardProjectId
      : swimlaneKey && projects.some((p) => p.id === swimlaneKey)
        ? swimlaneKey
        : (defaultProjectId ?? null)

  const effectiveCardProject = useMemo(
    () => projects.find((p) => p.id === effectiveCardProjId) ?? null,
    [projects, effectiveCardProjId],
  )

  const effectiveCardPriority: Priority =
    cardPriority !== undefined
      ? cardPriority
      : PRIORITIES.includes(swimlaneKey as Priority)
        ? (swimlaneKey as Priority)
        : (defaultPriority ?? 'medium')

  const effectiveCardDueAt = cardDueAt !== undefined ? cardDueAt : null

  const overdueCount = useMemo(
    () => tasks.filter((t) => isOverdue(t.dueAt, t.completedAt)).length,
    [tasks],
  )

  const cleanupDone = () => {
    const toDelete = status === 'done' ? tasks : tasks.filter((t) => Boolean(t.completedAt))
    if (toDelete.length > 0) {
      if (onDeleteTasks) {
        onDeleteTasks(toDelete.map((t) => t.id))
      } else {
        deleteTasks(toDelete.map((t) => t.id))
      }
    }
    setConfirmCleanup(false)
  }

  const handleCreateCard = () => {
    if (!newCardTitle.trim()) return
    onAddCard(status, newCardTitle.trim(), swimlaneKey, {
      projectId: effectiveCardProjId,
      priority: effectiveCardPriority,
      dueAt: effectiveCardDueAt,
    })
    setNewCardTitle('')
    setCardProjectId(undefined)
    setCardPriority(undefined)
    setCardDueAt(undefined)
    inputRef.current?.focus()
  }

  const handleSaveWipLimit = () => {
    const parsed = parseInt(wipInputValue.trim(), 10)
    setLimit(status, Number.isFinite(parsed) && parsed > 0 ? parsed : null)
    setWipDialogOpen(false)
  }

  if (isCollapsed) {
    return (
      <div
        ref={setNodeRef}
        onClick={onToggleCollapse}
        className={cn(
          'w-12 shrink-0 flex flex-col items-center py-3 cursor-pointer rounded-xl border select-none transition-all duration-150 h-full min-h-0',
          isOver
            ? 'bg-primary/10 border-primary ring-1 ring-primary'
            : 'bg-muted/40 hover:bg-muted/70 border-border',
          overWip && 'border-amber-500/50',
        )}
      >
        <SimpleTooltip content={`Expandir columna ${STATUS_LABEL[status]}`}>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 mb-2 text-muted-foreground"
            onClick={(e) => {
              e.stopPropagation()
              onToggleCollapse?.()
            }}
            aria-label={`Expandir columna ${STATUS_LABEL[status]}`}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </SimpleTooltip>

        <div
          className="w-2 h-2 rounded-full mb-2 shadow-sm"
          style={{ backgroundColor: color }}
        />

        <div
          className={cn(
            'px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold mb-3 border',
            overWip
              ? 'bg-amber-500/10 text-amber-600 border-amber-500/30'
              : 'bg-muted text-muted-foreground border-transparent',
          )}
        >
          {tasks.length}
        </div>

        {overdueCount > 0 ? (
          <SimpleTooltip content={`${overdueCount} vencidas`}>
            <div className="w-1.5 h-1.5 rounded-full bg-destructive mb-2" />
          </SimpleTooltip>
        ) : null}

        <span className="[writing-mode:vertical-rl] rotate-180 font-semibold tracking-wider text-xs text-muted-foreground my-auto">
          {STATUS_LABEL[status]}
        </span>
      </div>
    )
  }

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex flex-col h-full min-h-0 w-[280px] md:w-auto md:flex-1 shrink-0 md:shrink rounded-xl border bg-muted/20 overflow-hidden transition-all duration-150',
        isOver
          ? 'bg-primary/10 border-primary ring-1 ring-primary'
          : 'border-border',
        overWip && 'border-amber-500/50',
      )}
    >
      {/* Cabecera de la columna */}
      <div className="flex items-center gap-1.5 px-3 py-2.5 border-b border-border bg-card/40 shrink-0">
        <div
          className="w-2 h-2 rounded-full shadow-sm shrink-0"
          style={{ backgroundColor: color }}
        />
        <h4 className="text-xs font-semibold text-foreground tracking-tight">
          {STATUS_LABEL[status]}
        </h4>

        {/* Contador de tarjetas */}
        <span
          className={cn(
            'px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold leading-none border',
            overWip
              ? 'bg-amber-500/10 text-amber-600 border-amber-500/35'
              : 'bg-muted/80 text-muted-foreground border-transparent',
          )}
        >
          {wipLimit !== undefined ? `${tasks.length}/${wipLimit}` : tasks.length}
        </span>

        {/* Sleek WIP limit warning */}
        {overWip ? (
          <SimpleTooltip content={`Límite de trabajo en curso alcanzado (${tasks.length}/${wipLimit})`}>
            <Badge
              variant="outline"
              className="border-amber-500/40 text-amber-600 bg-amber-500/10 text-[10px] gap-1 px-1.5 py-0 h-4 font-bold"
            >
              <AlertTriangle className="h-3 w-3" />
              WIP
            </Badge>
          </SimpleTooltip>
        ) : null}

        {overdueCount > 0 ? (
          <SimpleTooltip content={`${overdueCount} ${overdueCount === 1 ? 'tarea vencida' : 'tareas vencidas'}`}>
            <Badge
              variant="outline"
              className="border-destructive/40 text-destructive bg-destructive/10 text-[10px] font-mono h-4 px-1.5"
            >
              {overdueCount}
            </Badge>
          </SimpleTooltip>
        ) : null}

        <div className="flex-1" />

        {/* Añadir tarjeta en esta columna */}
        <SimpleTooltip content="Añadir tarjeta">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsAddingCard(true)}
            aria-label={`Añadir en ${STATUS_LABEL[status]}`}
            className="h-6 w-6 text-muted-foreground hover:text-foreground hover:bg-muted"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </SimpleTooltip>

        {/* Menú de columna estilo Trello */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Acciones de lista"
              className="h-6 w-6 text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <MoreVertical className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onClick={() => setIsAddingCard(true)}>
              <Plus className="h-3.5 w-3.5 mr-2" />
              <span>Añadir tarjeta...</span>
            </DropdownMenuItem>

            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <ArrowUpDown className="h-3.5 w-3.5 mr-2" />
                <span>Ordenar lista por...</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-56">
                <DropdownMenuItem onClick={() => onSortColumn(status, 'due')}>
                  Fecha de vencimiento (más próximas)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onSortColumn(status, 'priority')}>
                  Prioridad (Urgente a Baja)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onSortColumn(status, 'alpha')}>
                  Nombre (Alfabético A-Z)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onSortColumn(status, 'created')}>
                  Fecha de creación (más recientes)
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>

            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <ArrowLeftRight className="h-3.5 w-3.5 mr-2" />
                <span>Mover todas a...</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-48">
                {STATUSES.filter((s) => s !== status).map((target) => (
                  <DropdownMenuItem
                    key={target}
                    onClick={() => onMoveAll(status, target, tasks.map((t) => t.id))}
                  >
                    Mover a {STATUS_LABEL[target]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>

            <DropdownMenuItem
              onClick={() => {
                setWipInputValue(wipLimit ? String(wipLimit) : '')
                setWipDialogOpen(true)
              }}
            >
              <Gauge className="h-3.5 w-3.5 mr-2" />
              <span>{wipLimit !== undefined ? `Límite WIP (${wipLimit})` : 'Establecer límite WIP'}</span>
            </DropdownMenuItem>

            {tasks.length > 0 && (status === 'done' || tasks.some((t) => t.completedAt)) ? (
              <DropdownMenuItem
                onClick={() => setConfirmCleanup(true)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                <span>Limpiar tarjetas hechas</span>
              </DropdownMenuItem>
            ) : null}

            {onToggleCollapse ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onToggleCollapse}>
                  <ChevronLeft className="h-3.5 w-3.5 mr-2" />
                  <span>Colapsar columna</span>
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Plegar columna */}
        {onToggleCollapse ? (
          <SimpleTooltip content="Plegar columna">
            <Button
              size="icon"
              variant="ghost"
              onClick={onToggleCollapse}
              aria-label={`Plegar columna ${STATUS_LABEL[status]}`}
              className="h-6 w-6 text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
          </SimpleTooltip>
        ) : null}
      </div>

      {/* Lista de tarjetas y compositor inline */}
      <div className="p-2 flex-1 min-h-0 overflow-y-auto space-y-2">
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onOpen={openTask}
              subtaskSummary={subtaskSummary(task.id)}
            />
          ))}
        </SortableContext>

        {tasks.length === 0 && !isAddingCard ? (
          <div
            onClick={() => setIsAddingCard(true)}
            className="text-center py-6 px-3 rounded-lg border border-dashed border-border/80 hover:border-primary/60 hover:bg-primary/5 cursor-pointer transition-colors my-auto"
          >
            <p className="text-xs font-medium text-muted-foreground">
              Arrastra tarjetas aquí o haz clic para añadir
            </p>
          </div>
        ) : null}

        {/* Compositor inline de tarjetas */}
        <AnimatePresence>
          {isAddingCard ? (
            <motion.div
              key="composer"
              initial={{ opacity: 0, scale: 0.97, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: 0.16 }}
            >
              <Card className="p-3 bg-card border-primary/50 shadow-md space-y-2.5">
                <Textarea
                  ref={inputRef}
                  autoFocus
                  rows={2}
                  placeholder="Título de la tarjeta..."
                  value={newCardTitle}
                  onChange={(e) => setNewCardTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleCreateCard()
                    }
                    if (e.key === 'Escape') {
                      setIsAddingCard(false)
                      setNewCardTitle('')
                      setCardProjectId(undefined)
                      setCardPriority(undefined)
                      setCardDueAt(undefined)
                    }
                  }}
                  className="text-xs bg-muted/30 p-2 resize-none focus-visible:ring-primary"
                />

                {/* Mini barra de clasificación de tarjeta */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Selector Proyecto */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs border font-medium transition-colors cursor-pointer',
                          effectiveCardProject
                            ? 'border-border/60 text-foreground'
                            : 'border-border text-muted-foreground hover:bg-muted',
                        )}
                        style={{
                          backgroundColor: effectiveCardProject ? `${effectiveCardProject.color}15` : undefined,
                          borderColor: effectiveCardProject ? `${effectiveCardProject.color}40` : undefined,
                        }}
                      >
                        {effectiveCardProject ? (
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: effectiveCardProject.color }}
                          />
                        ) : (
                          <Folder className="h-3 w-3" />
                        )}
                        <span>{effectiveCardProject ? effectiveCardProject.name : 'Sin proyecto'}</span>
                        {effectiveCardProject && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation()
                              setCardProjectId(null)
                            }}
                            className="hover:text-destructive p-0.5"
                          >
                            <X className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-52 max-h-64 overflow-y-auto">
                      <DropdownMenuItem onClick={() => setCardProjectId(null)}>
                        <FolderX className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                        <span>Sin proyecto</span>
                        {effectiveCardProjId === null && <Check className="h-3.5 w-3.5 ml-auto" />}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {projects
                        .filter((p) => !p.archived)
                        .map((p) => (
                          <DropdownMenuItem key={p.id} onClick={() => setCardProjectId(p.id)}>
                            <span className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: p.color }} />
                            <span className="truncate">{p.name}</span>
                            {effectiveCardProjId === p.id && <Check className="h-3.5 w-3.5 ml-auto" />}
                          </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Selector Criticidad */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs border font-semibold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: `${PRIORITY_COLOR[effectiveCardPriority]}15`,
                          borderColor: `${PRIORITY_COLOR[effectiveCardPriority]}40`,
                          color: PRIORITY_COLOR[effectiveCardPriority],
                        }}
                      >
                        <Flag className="h-3 w-3" />
                        <span>{PRIORITY_LABEL[effectiveCardPriority]}</span>
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-44">
                      {PRIORITIES.map((p) => (
                        <DropdownMenuItem
                          key={p}
                          onClick={() => setCardPriority(p)}
                          className="gap-2"
                          style={{ color: PRIORITY_COLOR[p] }}
                        >
                          <Flag className="h-3.5 w-3.5" />
                          <span className="font-semibold">{PRIORITY_LABEL[p]}</span>
                          {effectiveCardPriority === p && <Check className="h-3.5 w-3.5 ml-auto" />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Selector Fecha */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs border font-medium transition-colors cursor-pointer',
                          effectiveCardDueAt
                            ? 'border-primary/40 bg-primary/10 text-primary'
                            : 'border-border text-muted-foreground hover:bg-muted',
                        )}
                      >
                        <Calendar className="h-3 w-3" />
                        <span>{effectiveCardDueAt ? dueLabel(effectiveCardDueAt) : 'Sin fecha'}</span>
                        {effectiveCardDueAt && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation()
                              setCardDueAt(null)
                            }}
                            className="hover:text-destructive p-0.5"
                          >
                            <X className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-56 p-1">
                      <DropdownMenuItem onClick={() => setCardDueAt(new Date().toISOString())}>
                        <Calendar className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                        <div>
                          <p className="font-medium text-xs">Hoy</p>
                          <p className="text-[10px] text-muted-foreground">
                            {format(new Date(), 'EEEE d MMM', { locale: es })}
                          </p>
                        </div>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setCardDueAt(addDays(new Date(), 1).toISOString())}>
                        <Calendar className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                        <div>
                          <p className="font-medium text-xs">Mañana</p>
                          <p className="text-[10px] text-muted-foreground">
                            {format(addDays(new Date(), 1), 'EEEE d MMM', { locale: es })}
                          </p>
                        </div>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setCardDueAt(addDays(new Date(), 3).toISOString())}>
                        <Calendar className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                        <div>
                          <p className="font-medium text-xs">En 3 días</p>
                          <p className="text-[10px] text-muted-foreground">
                            {format(addDays(new Date(), 3), 'EEEE d MMM', { locale: es })}
                          </p>
                        </div>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setCardDueAt(addDays(new Date(), 7).toISOString())}>
                        <Calendar className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                        <div>
                          <p className="font-medium text-xs">Próxima semana</p>
                          <p className="text-[10px] text-muted-foreground">
                            {format(addDays(new Date(), 7), 'EEEE d MMM', { locale: es })}
                          </p>
                        </div>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <div className="p-2 space-y-1">
                        <label className="text-[10px] font-medium text-muted-foreground">
                          Elegir otra fecha:
                        </label>
                        <input
                          type="date"
                          className="w-full text-xs h-7 rounded border border-input bg-background px-2"
                          onChange={(e) => {
                            if (e.target.value) {
                              const picked = new Date(e.target.value + 'T09:00:00')
                              setCardDueAt(picked.toISOString())
                            }
                          }}
                        />
                      </div>
                      {effectiveCardDueAt && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setCardDueAt(null)}
                            className="text-destructive text-xs"
                          >
                            Quitar fecha
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      disabled={!newCardTitle.trim()}
                      onClick={handleCreateCard}
                      className="h-7 text-xs px-2.5 font-medium"
                    >
                      Añadir tarjeta
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        setIsAddingCard(false)
                        setNewCardTitle('')
                        setCardProjectId(undefined)
                        setCardPriority(undefined)
                        setCardDueAt(undefined)
                      }}
                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                      aria-label="Cancelar"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <span className="text-[10px] text-muted-foreground">Enter ↵ para guardar</span>
                </div>
              </Card>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Footer fijo al pie de la columna */}
      {!isAddingCard ? (
        <div className="p-1.5 px-2 border-t border-border bg-card/40 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsAddingCard(true)}
            className="w-full justify-start text-xs font-medium text-muted-foreground hover:text-foreground h-7 gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Añadir una tarjeta
          </Button>
        </div>
      ) : null}

      {/* Diálogo para configurar límite WIP */}
      <Dialog open={wipDialogOpen} onOpenChange={setWipDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Límite WIP para {STATUS_LABEL[status]}</DialogTitle>
            <DialogDescription>
              Define la cantidad máxima recomendada de tarjetas en esta columna para evitar cuellos de
              botella (deja vacío para quitar el límite).
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">
              Límite de tarjetas
            </label>
            <Input
              autoFocus
              type="number"
              min={1}
              value={wipInputValue}
              onChange={(e) => setWipInputValue(e.target.value)}
              placeholder="Ej. 5"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setWipDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveWipLimit}>Guardar límite</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo para limpiar hechas */}
      <Dialog open={confirmCleanup} onOpenChange={setConfirmCleanup}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Limpiar tareas hechas</DialogTitle>
            <DialogDescription>
              Se eliminarán las tareas hechas de esta columna. Podrás deshacer la acción desde la notificación.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirmCleanup(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={cleanupDone}>
              Sí, eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function Board() {
  const {
    tasks,
    projects,
    moveTask,
    updateTask,
    reorderInStatus,
    deleteTask,
    deleteTasks,
    addTask,
    sortColumn,
    moveAllInColumn,
  } = useData()
  const { openTask } = useUi()
  const [activeId, setActiveId] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Carriles Horizontales (Swimlanes) estilo Jira/Linear
  type SwimlaneMode = 'none' | 'project' | 'priority'
  const [swimlaneMode, setSwimlaneMode] = useState<SwimlaneMode>(() => {
    try {
      return (localStorage.getItem('dashboard:board:swimlanes') as SwimlaneMode) || 'none'
    } catch {
      return 'none'
    }
  })

  const handleSetSwimlaneMode = (mode: SwimlaneMode) => {
    setSwimlaneMode(mode)
    try {
      localStorage.setItem('dashboard:board:swimlanes', mode)
    } catch {
      // ignore
    }
  }

  // Plegado / Colapso de columnas estilo Kanban
  const [collapsedCols, setCollapsedCols] = useState<Record<TaskStatus, boolean>>(() => {
    try {
      const raw = localStorage.getItem('dashboard:board:collapsed_cols')
      return raw ? JSON.parse(raw) : {}
    } catch {
      return {}
    }
  })

  const toggleCollapseCol = (status: TaskStatus) => {
    setCollapsedCols((prev) => {
      const next = { ...prev, [status]: !prev[status] }
      try {
        localStorage.setItem('dashboard:board:collapsed_cols', JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  // Carriles plegados
  const [collapsedLanes, setCollapsedLanes] = useState<Record<string, boolean>>({})
  const toggleCollapseLane = (key: string) => {
    setCollapsedLanes((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // Filtros avanzados estilo Trello
  const [searchQuery, setSearchQuery] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [tagFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<Priority | ''>('')
  const [dueFilter, setDueFilter] = useState<'' | 'overdue' | 'today' | 'week' | 'nodue'>('')

  // Modo de etiquetas Trello
  const [labelsMode, setLabelsMode] = useLabelsMode()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const hasActiveFilters = Boolean(
    searchQuery.trim() || projectFilter || tagFilter || priorityFilter || dueFilter,
  )

  const clearAllFilters = () => {
    setSearchQuery('')
    setProjectFilter('')
    setPriorityFilter('')
    setDueFilter('')
  }

  // Filtrado reactivo en vivo con búsqueda difusa
  const visible = useMemo(() => {
    const q = searchQuery.trim()
    const base = tasks
      .filter((t) => !t.parentId)
      .filter((t) => (projectFilter ? t.projectId === projectFilter : true))
      .filter((t) => (tagFilter ? t.tags.includes(tagFilter) : true))
      .filter((t) => (priorityFilter ? t.priority === priorityFilter : true))
      .filter((t) => {
        if (!dueFilter) return true
        if (dueFilter === 'overdue') return isOverdue(t.dueAt, t.completedAt)
        if (dueFilter === 'today') return isDueToday(t.dueAt)
        if (dueFilter === 'week') return isDueWithin(t.dueAt, 7)
        if (dueFilter === 'nodue') return !t.dueAt
        return true
      })

    if (!q) return base

    return fuzzyFilter(base, q, {
      keys: [
        { name: 'title', weight: 0.7 },
        { name: 'tags', weight: 0.2 },
        { name: 'notes', weight: 0.1 },
      ],
    })
  }, [tasks, projectFilter, tagFilter, priorityFilter, dueFilter, searchQuery])

  const byStatus = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = {
      backlog: [],
      todo: [],
      doing: [],
      blocked: [],
      done: [],
    }
    for (const t of visible) map[t.status].push(t)
    for (const s of STATUSES) {
      map[s].sort((a, b) =>
        s === 'done'
          ? new Date(b.completedAt ?? b.updatedAt).getTime() -
            new Date(a.completedAt ?? a.updatedAt).getTime()
          : a.position - b.position,
      )
    }
    return map
  }, [visible])

  // Atajo '/' para enfocar el buscador y Escape para desenfocar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          target.getAttribute('role') === 'textbox')

      if (!isInput && e.key === '/' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        searchInputRef.current?.focus()
      } else if (e.key === 'Escape' && isInput) {
        target?.blur()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Grupos para carriles horizontales
  interface SwimlaneGroup {
    key: string
    title: string
    color?: string
    tasks: Task[]
    byStatus: Record<TaskStatus, Task[]>
  }

  const swimlanes = useMemo<SwimlaneGroup[]>(() => {
    if (swimlaneMode === 'none') return []

    if (swimlaneMode === 'project') {
      const groups: SwimlaneGroup[] = projects
        .filter((p) => !p.archived || visible.some((t) => t.projectId === p.id))
        .map((p) => {
          const laneTasks = visible.filter((t) => t.projectId === p.id)
          const laneByStatus: Record<TaskStatus, Task[]> = {
            backlog: [],
            todo: [],
            doing: [],
            blocked: [],
            done: [],
          }
          for (const t of laneTasks) laneByStatus[t.status].push(t)
          for (const s of STATUSES) {
            laneByStatus[s].sort((a, b) =>
              s === 'done'
                ? new Date(b.completedAt ?? b.updatedAt).getTime() -
                  new Date(a.completedAt ?? a.updatedAt).getTime()
                : a.position - b.position,
            )
          }
          return {
            key: p.id,
            title: p.name,
            color: p.color,
            tasks: laneTasks,
            byStatus: laneByStatus,
          }
        })

      const includedProjectIds = new Set(groups.map((g) => g.key))
      const noProjTasks = visible.filter((t) => !t.projectId || !includedProjectIds.has(t.projectId))
      if (noProjTasks.length > 0 || groups.length === 0) {
        const laneByStatus: Record<TaskStatus, Task[]> = {
          backlog: [],
          todo: [],
          doing: [],
          blocked: [],
          done: [],
        }
        for (const t of noProjTasks) laneByStatus[t.status].push(t)
        for (const s of STATUSES) {
          laneByStatus[s].sort((a, b) =>
            s === 'done'
              ? new Date(b.completedAt ?? b.updatedAt).getTime() -
                new Date(a.completedAt ?? a.updatedAt).getTime()
              : a.position - b.position,
          )
        }
        groups.push({
          key: 'none',
          title: 'Sin proyecto',
          color: '#64748B',
          tasks: noProjTasks,
          byStatus: laneByStatus,
        })
      }
      return groups
    }

    return PRIORITIES.map((pr) => {
      const laneTasks = visible.filter((t) => t.priority === pr)
      const laneByStatus: Record<TaskStatus, Task[]> = {
        backlog: [],
        todo: [],
        doing: [],
        blocked: [],
        done: [],
      }
      for (const t of laneTasks) laneByStatus[t.status].push(t)
      for (const s of STATUSES) {
        laneByStatus[s].sort((a, b) =>
          s === 'done'
            ? new Date(b.completedAt ?? b.updatedAt).getTime() -
              new Date(a.completedAt ?? a.updatedAt).getTime()
            : a.position - b.position,
        )
      }
      return {
        key: pr,
        title: PRIORITY_LABEL[pr],
        color: PRIORITY_COLOR[pr],
        tasks: laneTasks,
        byStatus: laneByStatus,
      }
    })
  }, [swimlaneMode, visible, projects])

  const subtaskIndex = useMemo(() => {
    const map = new Map<string, { done: number; total: number }>()
    for (const t of tasks) {
      if (!t.parentId) continue
      const cur = map.get(t.parentId) ?? { done: 0, total: 0 }
      cur.total += 1
      if (t.completedAt) cur.done += 1
      map.set(t.parentId, cur)
    }
    return map
  }, [tasks])

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id))

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = e
    if (!over) return
    const activeTaskId = String(active.id)
    const overId = String(over.id)

    const activeTaskObj = tasks.find((t) => t.id === activeTaskId)
    if (!activeTaskObj) return

    let toStatus: TaskStatus | null = null
    let toLaneKey: string | undefined = undefined

    if (overId.startsWith('col:')) {
      const parts = overId.split(':')
      toStatus = parts[1] as TaskStatus
      toLaneKey = parts[2]
    } else {
      const targetCard = tasks.find((t) => t.id === overId)
      if (targetCard) {
        toStatus = targetCard.status
        toLaneKey =
          swimlaneMode === 'project'
            ? (targetCard.projectId ?? 'none')
            : swimlaneMode === 'priority'
              ? targetCard.priority
              : undefined
      }
    }

    if (!toStatus) return

    const patch: Partial<Task> = {}
    if (toStatus !== activeTaskObj.status) {
      patch.status = toStatus
      if (toStatus === 'done' && !activeTaskObj.completedAt) {
        patch.completedAt = new Date().toISOString()
      } else if (toStatus !== 'done' && activeTaskObj.completedAt) {
        patch.completedAt = null
      }
    }

    if (swimlaneMode === 'project' && toLaneKey !== undefined) {
      const targetProj = toLaneKey === 'none' ? null : toLaneKey
      if (activeTaskObj.projectId !== targetProj) {
        patch.projectId = targetProj
      }
    } else if (swimlaneMode === 'priority' && toLaneKey !== undefined) {
      if (activeTaskObj.priority !== toLaneKey) {
        patch.priority = toLaneKey as Priority
      }
    }

    const targetColumn = byStatus[toStatus].filter((t) => t.id !== activeTaskId)
    const targetIndex = overId.startsWith('col:')
      ? targetColumn.length
      : Math.max(0, targetColumn.findIndex((t) => t.id === overId))

    if (toStatus !== activeTaskObj.status) {
      if (Object.keys(patch).length > 0) {
        updateTask(activeTaskId, patch)
      }
      moveTask(activeTaskId, toStatus, targetIndex >= 0 ? targetIndex : targetColumn.length)
      return
    }

    if (Object.keys(patch).length > 0) {
      updateTask(activeTaskId, patch)
    }

    // Reordenar dentro de la misma columna
    const column = byStatus[toStatus]
    const oldIndex = column.findIndex((t) => t.id === activeTaskId)
    const newIndex = overId.startsWith('col:')
      ? column.length - 1
      : column.findIndex((t) => t.id === overId)
    if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
      const ordered = arrayMove(column, oldIndex, newIndex).map((t) => t.id)
      reorderInStatus(toStatus, ordered)
    }
  }

  const handleAddCardToColumn = (
    colStatus: TaskStatus,
    title: string,
    swimlaneKey?: string,
    options?: AddCardOptions,
  ) => {
    let projId = options?.projectId !== undefined ? options.projectId : (projectFilter || null)
    let prio = options?.priority !== undefined ? options.priority : (priorityFilter || 'medium')
    if (options?.projectId === undefined && swimlaneMode === 'project' && swimlaneKey) {
      projId = swimlaneKey === 'none' ? null : swimlaneKey
    } else if (options?.priority === undefined && swimlaneMode === 'priority' && swimlaneKey) {
      prio = swimlaneKey as Priority
    }
    addTask({
      title,
      status: colStatus,
      projectId: projId,
      priority: prio,
      dueAt: options?.dueAt ?? null,
      tags: tagFilter ? [tagFilter] : [],
    })
  }

  const activeTask = activeId ? tasks.find((t) => t.id === activeId) : null
  const totalRootTasks = tasks.filter((t) => !t.parentId).length

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full gap-3">
      {/* Barra de Filtros y Comandos */}
      <Card className="p-3 px-4 border-border bg-card/80 shadow-sm shrink-0">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Buscador con atajo / */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar tarjetas o #etiqueta... (Presiona /)"
              className="pl-8 pr-8 h-9 text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Filtro de Proyecto */}
          <Select
            value={projectFilter || '__all__'}
            onValueChange={(v) => setProjectFilter(v === '__all__' ? '' : v)}
          >
            <SelectTrigger aria-label="Filtrar por proyecto" className="w-auto min-w-[150px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__" className="text-xs">
                Todos los proyectos
              </SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id} className="text-xs">
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Selector de Carriles (Swimlanes) */}
          <Select
            value={swimlaneMode}
            onValueChange={(v) => handleSetSwimlaneMode(v as SwimlaneMode)}
          >
            <SelectTrigger aria-label="Carriles" className="w-auto min-w-[130px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none" className="text-xs">
                Sin carriles
              </SelectItem>
              <SelectItem value="project" className="text-xs">
                Por Proyecto
              </SelectItem>
              <SelectItem value="priority" className="text-xs">
                Por Prioridad
              </SelectItem>
            </SelectContent>
          </Select>

          {/* Chips de Prioridad */}
          <div className="flex items-center gap-1 shrink-0 overflow-x-auto">
            {PRIORITIES.map((pr) => {
              const isSelected = priorityFilter === pr
              return (
                <button
                  key={pr}
                  type="button"
                  onClick={() => setPriorityFilter(isSelected ? '' : pr)}
                  className={cn(
                    'px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer',
                    isSelected
                      ? 'text-white border-transparent'
                      : 'text-muted-foreground hover:bg-muted border-border',
                  )}
                  style={{
                    backgroundColor: isSelected ? PRIORITY_COLOR[pr] : undefined,
                  }}
                >
                  {PRIORITY_LABEL[pr]}
                </button>
              )
            })}
          </div>

          {/* Filtros rápidos de Fecha */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setDueFilter(dueFilter === 'overdue' ? '' : 'overdue')}
              className={cn(
                'px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer',
                dueFilter === 'overdue'
                  ? 'bg-destructive text-destructive-foreground border-destructive'
                  : 'text-destructive border-destructive/30 hover:bg-destructive/10',
              )}
            >
              Vencidas
            </button>
            <button
              type="button"
              onClick={() => setDueFilter(dueFilter === 'today' ? '' : 'today')}
              className={cn(
                'px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer',
                dueFilter === 'today'
                  ? 'bg-amber-500 text-white border-amber-500'
                  : 'text-amber-600 border-amber-500/30 hover:bg-amber-500/10',
              )}
            >
              Hoy
            </button>
          </div>

          {/* Toggle de etiquetas detalladas / compactas */}
          <SimpleTooltip
            content={
              labelsMode === 'expanded'
                ? 'Cambiar a etiquetas compactas'
                : 'Cambiar a etiquetas detalladas'
            }
          >
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={() => setLabelsMode(labelsMode === 'expanded' ? 'compact' : 'expanded')}
              aria-label={
                labelsMode === 'expanded'
                  ? 'Cambiar a etiquetas compactas'
                  : 'Cambiar a etiquetas detalladas'
              }
            >
              {labelsMode === 'expanded' ? (
                <AlignJustify className="h-4 w-4" />
              ) : (
                <Rows className="h-4 w-4" />
              )}
            </Button>
          </SimpleTooltip>

          {/* Botón limpiar filtros */}
          {hasActiveFilters ? (
            <Button
              size="sm"
              variant="outline"
              onClick={clearAllFilters}
              className="h-8 text-xs text-amber-600 border-amber-500/40 hover:bg-amber-500/10 gap-1 shrink-0"
            >
              <Filter className="h-3.5 w-3.5" />
              Limpiar
            </Button>
          ) : null}

          {/* Contador de telemetría */}
          <div className="px-2 py-1 rounded bg-muted text-[11px] font-mono font-semibold text-muted-foreground ml-auto shrink-0">
            {visible.length} / {totalRootTasks}
          </div>
        </div>
      </Card>

      {/* Estado vacío si no hay coincidencias con los filtros */}
      {visible.length === 0 ? (
        <Card className="rounded-xl flex-1 flex items-center justify-center p-8">
          <EmptyState
            icon={<Filter className="h-10 w-10 text-muted-foreground mx-auto mb-2" />}
            title="No hay tarjetas con estos filtros"
            description="Intenta cambiar los términos de búsqueda o haz clic en 'Limpiar filtros' para ver todas las tarjetas."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={clearAllFilters}
                className="gap-1.5 mt-2"
              >
                <Filter className="h-4 w-4" />
                Limpiar filtros
              </Button>
            }
          />
        </Card>
      ) : (
        /* Tablero Kanban DndContext */
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          {swimlaneMode === 'none' ? (
            <div className="flex gap-3 overflow-x-auto overflow-y-hidden items-stretch flex-1 min-h-0 h-full p-1 pb-2">
              {STATUSES.map((status) => (
                <Column
                  key={status}
                  status={status}
                  tasks={byStatus[status]}
                  isCollapsed={collapsedCols[status]}
                  onToggleCollapse={() => toggleCollapseCol(status)}
                  subtaskSummary={(id) => subtaskIndex.get(id)}
                  onDeleteTask={deleteTask}
                  onDeleteTasks={deleteTasks}
                  onAddCard={(st, title, lKey, opts) => handleAddCardToColumn(st, title, lKey, opts)}
                  onSortColumn={sortColumn}
                  onMoveAll={moveAllInColumn}
                  defaultProjectId={projectFilter || null}
                  defaultPriority={priorityFilter || undefined}
                />
              ))}
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1 pb-3">
              {swimlanes.map((lane) => {
                const isLaneCollapsed = Boolean(collapsedLanes[lane.key])
                return (
                  <div
                    key={lane.key}
                    className="p-3 rounded-xl border border-border bg-card/60"
                  >
                    {/* Encabezado del carril horizontal */}
                    <div
                      onClick={() => toggleCollapseLane(lane.key)}
                      className={cn(
                        'flex items-center gap-2 cursor-pointer select-none transition-opacity hover:opacity-80',
                        !isLaneCollapsed && 'pb-2.5 border-b border-border',
                      )}
                    >
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-muted-foreground p-0"
                        aria-label={`${isLaneCollapsed ? 'Expandir' : 'Colapsar'} carril ${lane.title}`}
                      >
                        <motion.div
                          animate={{ rotate: isLaneCollapsed ? -90 : 0 }}
                          transition={{ type: 'spring', stiffness: 350, damping: 24 }}
                          className="flex items-center justify-center"
                        >
                          <ChevronDown className="h-4 w-4" />
                        </motion.div>
                      </Button>

                      {lane.color ? (
                        <div
                          className="w-2.5 h-2.5 rounded-full shadow-sm"
                          style={{ backgroundColor: lane.color }}
                        />
                      ) : null}

                      <span className="font-bold text-sm text-foreground">
                        {lane.title}
                      </span>

                      <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-muted text-muted-foreground">
                        {lane.tasks.length}
                      </span>
                    </div>

                    {/* Columnas del carril */}
                    <AnimatePresence initial={false}>
                      {!isLaneCollapsed && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] as const }}
                          className="overflow-hidden"
                        >
                          <div className="flex gap-3 overflow-x-auto items-start pt-3">
                            {STATUSES.map((status) => (
                              <Column
                                key={status}
                                status={status}
                                swimlaneKey={lane.key}
                                tasks={lane.byStatus[status]}
                                isCollapsed={collapsedCols[status]}
                                onToggleCollapse={() => toggleCollapseCol(status)}
                                subtaskSummary={(id) => subtaskIndex.get(id)}
                                onDeleteTask={deleteTask}
                                onDeleteTasks={deleteTasks}
                                onAddCard={(st, title, _laneKey, opts) =>
                                  handleAddCardToColumn(st, title, lane.key, opts)
                                }
                                onSortColumn={sortColumn}
                                onMoveAll={moveAllInColumn}
                                defaultProjectId={
                                  swimlaneMode === 'project'
                                    ? lane.key === 'none'
                                      ? null
                                      : lane.key
                                    : projectFilter || null
                                }
                                defaultPriority={
                                  swimlaneMode === 'priority'
                                    ? (lane.key as Priority)
                                    : priorityFilter || undefined
                                }
                              />
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          )}

          <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
            {activeTask ? (
              <div className="w-[280px] sm:w-[300px] cursor-grabbing shadow-2xl rotate-1">
                <TaskCard task={activeTask} onOpen={openTask} />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  )
}
