import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  addDays,
  startOfDay,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  getMonth,
  getYear,
  isSameMonth,
  isToday,
  parseISO,
  setMonth,
  setYear,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns'
import {
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  GripVertical,
  Inbox,
  List,
  Plus,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { SimpleTooltip } from '@/components/ui/tooltip'
import { dayKey, isOverdue, LOCALE } from '@/utils/dates'
import { useData, useUi } from '@/hooks'
import { QuickAdd } from '@/components/tasks/QuickAdd'
import { PriorityDot, ProjectChip } from '@/components/ui/bits'
import { mono } from '@/theme'
import type { Task } from '@/types'

const WEEKDAY_LABELS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const WEEKDAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const MAX_VISIBLE_MONTH_TASKS = 3

type ViewMode = 'month' | 'week' | 'agenda'

function capitalize(text: string): string {
  return text.length ? text[0].toUpperCase() + text.slice(1) : text
}

const MONTH_NAMES = Array.from({ length: 12 }, (_, m) =>
  capitalize(format(new Date(2000, m, 1), 'MMMM', { locale: LOCALE })),
)

/** Chip de tarea en celda mensual */
function MonthTaskChip({ task }: { task: Task }) {
  const { projectById } = useData()
  const { openTask } = useUi()
  const project = projectById(task.projectId)
  const overdue = isOverdue(task.dueAt, task.completedAt)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id })

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={(e) => {
        e.stopPropagation()
        openTask(task.id)
      }}
      className={`group flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium truncate cursor-grab active:cursor-grabbing select-none transition-all ${
        isDragging ? 'opacity-35' : task.completedAt ? 'opacity-60 line-through' : 'opacity-100'
      } ${
        overdue
          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
          : 'bg-muted/80 text-foreground hover:bg-muted'
      }`}
    >
      {project && (
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: project.color }}
        />
      )}
      <span className="truncate">{task.title}</span>
    </div>
  )
}

/** Tarea en la vista semanal con checkbox y detalles */
function WeekTaskItem({ task }: { task: Task }) {
  const { toggleDone, projectById } = useData()
  const { openTask } = useUi()
  const project = projectById(task.projectId)
  const overdue = isOverdue(task.dueAt, task.completedAt)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id })

  return (
    <div
      ref={setNodeRef}
      onClick={() => openTask(task.id)}
      className={`group p-2 rounded-lg border border-border bg-card shadow-xs transition-all hover:border-primary/50 hover:shadow-sm cursor-pointer ${
        isDragging ? 'opacity-35' : task.completedAt ? 'opacity-60' : 'opacity-100'
      }`}
    >
      <div className="flex items-start gap-2">
        <div onClick={(e) => e.stopPropagation()} className="pt-0.5">
          <Checkbox
            checked={Boolean(task.completedAt)}
            onCheckedChange={() => toggleDone(task.id)}
          />
        </div>
        <div className="pt-1">
          <PriorityDot priority={task.priority} />
        </div>
        <span
          className={`flex-1 text-xs leading-snug break-words ${
            task.completedAt ? 'line-through text-muted-foreground' : 'text-foreground'
          }`}
        >
          {task.title}
        </span>
        <div
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="cursor-grab active:cursor-grabbing text-muted-foreground/60 hover:text-foreground touch-none"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </div>
      </div>

      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
        <ProjectChip project={project} />
        {overdue && (
          <Badge variant="destructive" className="h-4 px-1 text-[10px] uppercase font-mono">
            Vencida
          </Badge>
        )}
      </div>
    </div>
  )
}

/** Tarea no programada en el panel lateral */
function UnscheduledTaskItem({ task }: { task: Task }) {
  const { updateTask, projectById } = useData()
  const { openTask } = useUi()
  const project = projectById(task.projectId)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id })

  const scheduleForToday = (e: React.MouseEvent) => {
    e.stopPropagation()
    const d = startOfDay(new Date())
    updateTask(task.id, { dueAt: d.toISOString() })
  }

  return (
    <div
      ref={setNodeRef}
      onClick={() => openTask(task.id)}
      className={`group p-2.5 rounded-lg border border-border bg-card shadow-xs transition-all hover:border-primary/50 cursor-pointer ${
        isDragging ? 'opacity-35' : 'opacity-100'
      }`}
    >
      <div className="flex items-start gap-2">
        <div
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="cursor-grab active:cursor-grabbing text-muted-foreground/60 hover:text-foreground touch-none pt-0.5"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </div>
        <div className="pt-1">
          <PriorityDot priority={task.priority} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-foreground leading-snug break-words">
            {task.title}
          </p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <ProjectChip project={project} />
          </div>
        </div>
        <SimpleTooltip content="Agendar para hoy">
          <Button
            size="sm"
            variant="ghost"
            onClick={scheduleForToday}
            className="h-6 px-1.5 text-[11px] font-medium text-primary hover:bg-primary/10"
          >
            Hoy
          </Button>
        </SimpleTooltip>
      </div>
    </div>
  )
}

/** Modal / Popover de detalle y añadir del día */
function DayDetailModal({
  day,
  tasks,
  onClose,
}: {
  day: Date
  tasks: Task[]
  onClose: () => void
}) {
  const { toggleDone } = useData()
  const { openTask: uiOpenTask } = useUi()
  const label = capitalize(format(day, "EEEE d 'de' MMMM", { locale: LOCALE }))
  const defaultDueAt = useMemo(
    () => startOfDay(day).toISOString(),
    [day],
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="relative w-full max-w-sm rounded-xl border border-border bg-card p-4 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
          <h3 className="text-sm font-semibold text-foreground">{label}</h3>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {tasks.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            Sin tareas programadas para este día.
          </p>
        ) : (
          <div className="space-y-1 mb-4 max-h-56 overflow-y-auto">
            {tasks.map((t) => (
              <div
                key={t.id}
                onClick={() => {
                  uiOpenTask(t.id)
                  onClose()
                }}
                className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-muted/70 cursor-pointer text-xs transition-colors"
              >
                <div onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={Boolean(t.completedAt)}
                    onCheckedChange={() => toggleDone(t.id)}
                  />
                </div>
                <PriorityDot priority={t.priority} />
                <span
                  className={`flex-1 truncate ${
                    t.completedAt ? 'line-through text-muted-foreground' : 'text-foreground'
                  }`}
                >
                  {t.title}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="pt-2 border-t border-border">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">
            Añadir tarea para este día
          </span>
          <QuickAdd
            defaultDueAt={defaultDueAt}
            placeholder='Añadir: "Revisar pipeline 9am #fabric !alta"'
          />
        </div>
      </div>
    </div>
  )
}

/** Celda del calendario mensual */
function MonthDayCell({
  day,
  inMonth,
  dayTasks,
  isLastCol = false,
  onOpenDay,
}: {
  day: Date
  inMonth: boolean
  dayTasks: Task[]
  isLastCol?: boolean
  onOpenDay: (day: Date) => void
}) {
  const key = dayKey(day)
  const { setNodeRef, isOver } = useDroppable({ id: 'day:' + key })
  const visibleTasks = dayTasks.slice(0, MAX_VISIBLE_MONTH_TASKS)
  const extra = dayTasks.length - visibleTasks.length
  const today = isToday(day)
  const hasOverdue = dayTasks.some((t) => isOverdue(t.dueAt, t.completedAt))

  return (
    <div
      ref={setNodeRef}
      role="button"
      tabIndex={0}
      onClick={() => onOpenDay(day)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpenDay(day)
        }
      }}
      className={`relative flex flex-col gap-1 p-1.5 min-h-[92px] sm:min-h-[112px] border-b border-border transition-colors cursor-pointer select-none overflow-hidden ${
        isLastCol ? '' : 'border-r'
      } ${
        isOver
          ? 'bg-primary/10'
          : today
            ? 'bg-primary/5 hover:bg-primary/10'
            : inMonth
              ? 'hover:bg-muted/40'
              : 'opacity-40 hover:bg-muted/20'
      }`}
    >
      {hasOverdue && (
        <span className="absolute top-0 left-0 right-0 h-0.5 bg-rose-500 z-10" />
      )}

      <div className="flex items-center gap-1">
        <span
          className={`flex items-center justify-center w-5 h-5 rounded-full text-xs font-mono font-medium ${
            today
              ? 'bg-primary text-primary-foreground font-bold'
              : 'text-foreground'
          }`}
          style={{ fontFamily: mono }}
        >
          {format(day, 'd')}
        </span>
        {hasOverdue && <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
      </div>

      <div className="flex flex-col gap-1 w-full overflow-hidden">
        {visibleTasks.map((t) => (
          <MonthTaskChip key={t.id} task={t} />
        ))}
        {extra > 0 && (
          <span className="text-[10px] text-muted-foreground font-mono pl-1">
            +{extra} más
          </span>
        )}
      </div>
    </div>
  )
}

/** Columna de día en la Vista Semanal */
function WeekDayColumn({
  day,
  dayTasks,
  defaultProjectId = null,
}: {
  day: Date
  dayTasks: Task[]
  defaultProjectId?: string | null
  onAddCard?: (day: Date, title: string) => void
}) {
  const key = dayKey(day)
  const { setNodeRef, isOver } = useDroppable({ id: 'day:' + key })
  const today = isToday(day)
  const [isAdding, setIsAdding] = useState(false)

  return (
    <Card
      ref={setNodeRef}
      className={`flex-1 min-w-[180px] sm:min-w-[150px] flex flex-col rounded-xl min-h-[480px] transition-colors ${
        today
          ? 'border-primary ring-1 ring-primary/30 bg-primary/2'
          : isOver
            ? 'border-primary bg-primary/5'
            : 'border-border'
      }`}
    >
      {/* Cabecera del día */}
      <div
        className={`p-2.5 border-b border-border text-center ${
          today ? 'bg-primary/10' : ''
        }`}
      >
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
          {format(day, 'EEE', { locale: LOCALE })}
        </span>
        <span
          className={`text-lg font-bold font-mono ${
            today ? 'text-primary' : 'text-foreground'
          }`}
          style={{ fontFamily: mono }}
        >
          {format(day, 'd')}
        </span>
        <span className="block text-[11px] text-muted-foreground font-mono">
          {dayTasks.length} {dayTasks.length === 1 ? 'tarea' : 'tareas'}
        </span>
      </div>

      {/* Lista de tareas */}
      <div className="flex-1 p-2 space-y-2 overflow-y-auto">
        {dayTasks.map((t) => (
          <WeekTaskItem key={t.id} task={t} />
        ))}

        {dayTasks.length === 0 && !isAdding && (
          <div className="flex items-center justify-center py-8 text-xs text-muted-foreground/60">
            Sin tareas
          </div>
        )}

        {isAdding ? (
          <div className="mt-2">
            <QuickAdd
              autoFocus
              defaultProjectId={defaultProjectId}
              defaultDueAt={startOfDay(day).toISOString()}
              placeholder="Nueva tarea para este día..."
              onCreated={() => setIsAdding(false)}
              onCancel={() => setIsAdding(false)}
            />
          </div>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setIsAdding(true)}
            className="w-full justify-start text-xs text-muted-foreground hover:text-foreground h-8 gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Añadir
          </Button>
        )}
      </div>
    </Card>
  )
}

export function Calendar() {
  const { tasks, projects, updateTask } = useData()
  const [cursor, setCursor] = useState(() => new Date())
  const [viewMode, setViewMode] = useState<ViewMode>('month')
  const [selectedDayModal, setSelectedDayModal] = useState<Date | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)

  // Filtros
  const [projectFilter, setProjectFilter] = useState('')
  const [showDone, setShowDone] = useState(false)
  const [unscheduledDrawerOpen, setUnscheduledDrawerOpen] = useState(false)
  const [unscheduledDrawerPresent, setUnscheduledDrawerPresent] = useState(false)
  const unscheduledDrawerRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (unscheduledDrawerRef.current) unscheduledDrawerRef.current.inert = !unscheduledDrawerOpen
  }, [unscheduledDrawerOpen])
  useEffect(() => {
    if (unscheduledDrawerOpen) {
      setUnscheduledDrawerPresent(true)
      return
    }
    if (!unscheduledDrawerPresent) return
    // A fallback for interrupted or disabled transitions, which may not emit transitionend.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => setUnscheduledDrawerPresent(false), reduced ? 170 : 330)
    return () => window.clearTimeout(timer)
  }, [unscheduledDrawerOpen, unscheduledDrawerPresent])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  )

  // Atajos de teclado (T: Hoy, M: Mes, W: Semana, A: Agenda)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = document.activeElement as HTMLElement | null
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (typing) return
      if (e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return

      const key = e.key.toLowerCase()
      if (key === 't') {
        e.preventDefault()
        setCursor(new Date())
      } else if (key === 'm') {
        e.preventDefault()
        setViewMode('month')
      } else if (key === 'w') {
        e.preventDefault()
        setViewMode('week')
      } else if (key === 'a') {
        e.preventDefault()
        setViewMode('agenda')
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Tareas filtradas para el calendario
  const calendarTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.parentId) return false
      if (!showDone && t.completedAt) return false
      if (projectFilter && t.projectId !== projectFilter) return false
      return true
    })
  }, [tasks, showDone, projectFilter])

  // Tareas sin fecha (para el panel lateral)
  const unscheduledTasks = useMemo(() => {
    return tasks.filter((t) => !t.dueAt && !t.completedAt && !t.parentId)
  }, [tasks])

  // Mapa de tareas por día
  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const t of calendarTasks) {
      if (!t.dueAt) continue
      const key = dayKey(t.dueAt)
      const list = map.get(key) ?? []
      list.push(t)
      map.set(key, list)
    }
    return map
  }, [calendarTasks])

  // Días para la vista mensual
  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 })
    const result: Date[] = []
    let d = start
    while (d <= end) {
      result.push(d)
      d = addDays(d, 1)
    }
    return result
  }, [cursor])

  // Días para la vista semanal (7 días)
  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor, { weekStartsOn: 1 })
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }, [cursor])

  // Agenda
  const agendaDays = useMemo(() => {
    const dates = new Set<string>()
    for (const t of calendarTasks) {
      if (t.dueAt) dates.add(dayKey(t.dueAt))
    }
    const sorted = [...dates].sort()
    return sorted.map((key) => ({
      key,
      date: parseISO(key + 'T00:00:00'),
      tasks: tasksByDay.get(key) ?? [],
    }))
  }, [calendarTasks, tasksByDay])

  const dateHeading = useMemo(() => {
    if (viewMode === 'month') {
      return capitalize(format(cursor, 'MMMM yyyy', { locale: LOCALE }))
    }
    if (viewMode === 'week') {
      const start = weekDays[0]
      const end = weekDays[6]
      if (isSameMonth(start, end)) {
        return `${format(start, 'd')} - ${format(end, 'd MMMM yyyy', { locale: LOCALE })}`
      }
      return `${format(start, 'd MMM', { locale: LOCALE })} - ${format(end, 'd MMM yyyy', { locale: LOCALE })}`
    }
    return 'Agenda de tareas'
  }, [viewMode, cursor, weekDays])

  // Navegación
  const handlePrev = () => {
    if (viewMode === 'month') setCursor((c) => subMonths(c, 1))
    else if (viewMode === 'week') setCursor((c) => subWeeks(c, 1))
    else setCursor((c) => subMonths(c, 1))
  }

  const handleNext = () => {
    if (viewMode === 'month') setCursor((c) => addMonths(c, 1))
    else if (viewMode === 'week') setCursor((c) => addWeeks(c, 1))
    else setCursor((c) => addMonths(c, 1))
  }

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id))

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = e
    if (!over) return
    const overId = String(over.id)
    if (!overId.startsWith('day:')) return

    const newDayKey = overId.slice(4)
    const task = tasks.find((t) => t.id === String(active.id))
    if (!task) return

    const targetDate = parseISO(newDayKey + 'T09:00:00')
    updateTask(task.id, { dueAt: targetDate.toISOString() })
  }

  const activeTask = activeId ? tasks.find((t) => t.id === activeId) : null

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="space-y-4">
        {/* Barra superior estilo Notion Calendar */}
        <Card className="p-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Navegación y título */}
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                {dateHeading}
              </h2>

              <SimpleTooltip content="Hoy (T)">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCursor(new Date())}
                  className="h-8 px-2.5 text-xs font-semibold"
                >
                  Hoy
                </Button>
              </SimpleTooltip>

              <div className="flex items-center gap-0.5">
                <SimpleTooltip content="Anterior">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={handlePrev}
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                </SimpleTooltip>
                <SimpleTooltip content="Siguiente">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={handleNext}
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </SimpleTooltip>
              </div>
            </div>

            {/* Selectores y filtros */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Selector de vistas */}
              <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('month')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                    viewMode === 'month'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <CalendarIcon className="w-3.5 h-3.5" />
                  Mes
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('week')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                    viewMode === 'week'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  Semana
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('agenda')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                    viewMode === 'agenda'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  Agenda
                </button>
              </div>

              {/* Filtro por proyecto */}
              <Select
                value={projectFilter || '__all__'}
                onValueChange={(v) => setProjectFilter(v === '__all__' ? '' : v)}
              >
                <SelectTrigger aria-label="Filtrar por proyecto" className="h-8 w-auto min-w-[150px] rounded-lg text-xs font-medium">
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

              {/* Mostrar completadas */}
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
                <Checkbox
                  checked={showDone}
                  onCheckedChange={(c) => setShowDone(Boolean(c))}
                />
                <span>Completadas</span>
              </label>

              {/* Tareas sin fecha */}
              <Button
                size="sm"
                variant={unscheduledDrawerOpen ? 'default' : 'outline'}
                onClick={() => setUnscheduledDrawerOpen((v) => !v)}
                className="h-8 gap-1.5 text-xs"
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>Sin fecha ({unscheduledTasks.length})</span>
              </Button>
            </div>
          </div>
        </Card>

        {/* 1. VISTA MES */}
        {viewMode === 'month' && (
          <Card className="p-0 overflow-hidden border border-border">
            <div className="overflow-x-auto w-full">
              <div className="min-w-[680px] grid grid-cols-7 w-full border-collapse">
                {WEEKDAY_LABELS.map((label, idx) => (
                  <div
                    key={label}
                    className={`py-2 px-1 text-center border-b border-border bg-muted/30 ${
                      idx < 6 ? 'border-r' : ''
                    }`}
                  >
                    <span className="text-xs font-mono font-semibold text-muted-foreground tracking-wider uppercase hidden md:inline">
                      {label}
                    </span>
                    <span className="text-xs font-mono font-semibold text-muted-foreground tracking-wider uppercase md:hidden">
                      {WEEKDAY_SHORT[idx]}
                    </span>
                  </div>
                ))}

                {monthDays.map((day, cellIndex) => {
                  const key = dayKey(day)
                  const dayTasks = tasksByDay.get(key) ?? []
                  const inMonth = isSameMonth(day, cursor)
                  const colIndex = cellIndex % 7

                  return (
                    <MonthDayCell
                      key={key}
                      day={day}
                      inMonth={inMonth}
                      dayTasks={dayTasks}
                      isLastCol={colIndex === 6}
                      onOpenDay={(d) => setSelectedDayModal(d)}
                    />
                  )
                })}
              </div>
            </div>
          </Card>
        )}

        {/* 2. VISTA SEMANA */}
        {viewMode === 'week' && (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {weekDays.map((day) => {
              const key = dayKey(day)
              const dayTasks = tasksByDay.get(key) ?? []

              return (
                <WeekDayColumn
                  key={key}
                  day={day}
                  dayTasks={dayTasks}
                  defaultProjectId={projectFilter || null}
                />
              )
            })}
          </div>
        )}

        {/* 3. VISTA AGENDA */}
        {viewMode === 'agenda' && (
          <Card className="p-4 sm:p-6">
            <h3 className="text-sm font-semibold text-foreground mb-4">
              Próximos compromisos programados
            </h3>

            {agendaDays.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">
                No hay tareas programadas con los filtros actuales.
              </p>
            ) : (
              <div className="space-y-6">
                {agendaDays.map(({ key, date, tasks: dTasks }) => {
                  const today = isToday(date)

                  return (
                    <div key={key} className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold ${
                            today
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted text-foreground'
                          }`}
                          style={{ fontFamily: mono }}
                        >
                          {format(date, 'd')}
                        </span>
                        <span className="text-xs font-semibold text-foreground">
                          {capitalize(format(date, "EEEE, d 'de' MMMM", { locale: LOCALE }))}
                        </span>
                        {today && (
                          <Badge variant="default" className="text-[10px] h-4 px-1.5">
                            Hoy
                          </Badge>
                        )}
                        <span className="flex-1" />
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {dTasks.length} {dTasks.length === 1 ? 'tarea' : 'tareas'}
                        </span>
                      </div>

                      <div className="space-y-1.5 pl-8">
                        {dTasks.map((t) => (
                          <WeekTaskItem key={t.id} task={t} />
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        )}

        {/* Overlay para Drag & Drop */}
        <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
          {activeTask ? (
            <div className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium shadow-2xl cursor-grabbing">
              {activeTask.title}
            </div>
          ) : null}
        </DragOverlay>

        {/* Panel lateral deslizable de tareas sin fecha */}
        {(unscheduledDrawerOpen || unscheduledDrawerPresent) && (
          <div
            ref={unscheduledDrawerRef}
            aria-hidden={!unscheduledDrawerOpen}
            data-open={unscheduledDrawerOpen}
            className="unscheduled-drawer fixed inset-0 z-50 flex justify-end"
            onTransitionEnd={(event) => {
              if (!unscheduledDrawerOpen && event.target === event.currentTarget &&
                  event.propertyName === 'visibility') {
                setUnscheduledDrawerPresent(false)
              }
            }}
          >
            <div className="unscheduled-drawer-backdrop absolute inset-0 bg-black/40 backdrop-blur-xs" />
            <div className="unscheduled-drawer-panel relative w-full max-w-sm h-full bg-card border-l border-border p-4 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
                <h3 className="text-sm font-semibold text-foreground">
                  Sin fecha ({unscheduledTasks.length})
                </h3>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  aria-label="Cerrar tareas sin fecha"
                  onClick={() => setUnscheduledDrawerOpen(false)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              <p className="text-xs text-muted-foreground mb-3">
                Arrastra cualquier tarea a un día del calendario para programarla, o haz clic en "Hoy".
              </p>

              <div className="flex-1 overflow-y-auto space-y-2">
                {unscheduledTasks.map((t) => (
                  <UnscheduledTaskItem key={t.id} task={t} />
                ))}
                {unscheduledTasks.length === 0 && (
                  <p className="text-xs text-muted-foreground py-8 text-center">
                    ¡Genial! Todas tus tareas tienen fecha asignada.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal de detalle del día */}
        {selectedDayModal && (
          <DayDetailModal
            day={selectedDayModal}
            tasks={tasksByDay.get(dayKey(selectedDayModal)) ?? []}
            onClose={() => setSelectedDayModal(null)}
          />
        )}
      </div>
    </DndContext>
  )
}
export default Calendar
