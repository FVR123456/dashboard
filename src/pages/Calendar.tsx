import { useEffect, useMemo, useState } from 'react'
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
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import Collapse from '@mui/material/Collapse'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Popover from '@mui/material/Popover'
import { Stack, Typography } from '@/components/ui'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import { alpha, useTheme } from '@mui/material/styles'
import AddIcon from '@mui/icons-material/Add'
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth'
import CalendarViewWeekIcon from '@mui/icons-material/CalendarViewWeek'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import CloseIcon from '@mui/icons-material/Close'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted'
import InboxIcon from '@mui/icons-material/Inbox'
import TodayIcon from '@mui/icons-material/Today'
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  getMonth,
  getYear,
  isSameDay,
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
import { dayKey, isOverdue, LOCALE } from '@/utils/dates'
import { useData, useUi } from '@/hooks'
import { QuickAdd } from '@/components/tasks/QuickAdd'
import { PriorityDot, ProjectChip } from '@/components/ui/bits'
import { COMPONENT, PRIORITY_COLOR, mono } from '@/theme'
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
  const theme = useTheme()
  const project = projectById(task.projectId)
  const overdue = isOverdue(task.dueAt, task.completedAt)
  const color = overdue ? theme.palette.error.main : (project?.color ?? theme.palette.text.secondary)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id })

  return (
    <Chip
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      size="small"
      label={task.title}
      onClick={(e) => {
        e.stopPropagation()
        openTask(task.id)
      }}
      icon={
        project ? (
          <Box
            sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: project.color, ml: '6px !important' }}
          />
        ) : undefined
      }
    sx={{
      width: '100%',
      minWidth: 0,
      maxWidth: '100%',
      justifyContent: 'flex-start',
      bgcolor: overdue ? alpha(theme.palette.error.main, 0.12) : alpha(color, 0.12),
      color: 'text.primary',
      textDecoration: task.completedAt ? 'line-through' : 'none',
      opacity: isDragging ? 0.35 : task.completedAt ? 0.6 : 1,
      height: 22,
      borderRadius: `${COMPONENT.radiusChip}px`,
      fontSize: '0.6875rem',
      cursor: 'grab',
      touchAction: 'none',
      boxSizing: 'border-box',
      '& .MuiChip-label': {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        px: 0.75,
        minWidth: 0,
        width: '100%',
      },
    }}
  />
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
    <Paper
      ref={setNodeRef}
      variant="outlined"
      sx={{
        p: 1.25,
        borderRadius: `${COMPONENT.radiusButton}px`,
        cursor: 'pointer',
        opacity: isDragging ? 0.35 : task.completedAt ? 0.6 : 1,
        bgcolor: 'background.paper',
        borderColor: 'divider',
        transition: `all ${COMPONENT.transitionFast}`,
        '&:hover': {
          borderColor: 'primary.main',
          boxShadow: (t) =>
            t.palette.mode === 'dark'
              ? '0 4px 12px -2px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(56, 189, 248, 0.2)'
              : '0 4px 12px -2px rgba(16, 6, 159, 0.08), 0 0 0 1px rgba(16, 6, 159, 0.12)',
          transform: 'translateY(-1px)',
        },
      }}
      onClick={() => openTask(task.id)}
    >
      <Stack direction="row" spacing={0.75} alignItems="flex-start">
        <Checkbox
          size="small"
          checked={Boolean(task.completedAt)}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggleDone(task.id)}
          sx={{ p: 0, mt: 0.2 }}
        />
        <Box sx={{ mt: 0.45 }}>
          <PriorityDot priority={task.priority} />
        </Box>
        <Typography
          variant="body2"
          sx={{
            flex: 1,
            fontSize: '0.8125rem',
            lineHeight: 1.3,
            textDecoration: task.completedAt ? 'line-through' : 'none',
            color: task.completedAt ? 'text.secondary' : 'text.primary',
            wordBreak: 'break-word',
          }}
        >
          {task.title}
        </Typography>
        <Box
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          sx={{ cursor: 'grab', color: 'text.secondary', display: 'flex', touchAction: 'none' }}
        >
          <DragIndicatorIcon sx={{ fontSize: 15 }} />
        </Box>
      </Stack>

      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.75, flexWrap: 'wrap', gap: 0.5 }}>
        <ProjectChip project={project} />
        {overdue ? (
          <Chip
            size="small"
            color="error"
            label="Vencida"
            sx={{
              height: 18,
              fontSize: '0.6875rem',
              borderRadius: `${COMPONENT.radiusChip}px`,
              '& .MuiChip-label': { px: 0.5 },
            }}
          />
        ) : null}
      </Stack>
    </Paper>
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
    const d = new Date()
    d.setHours(9, 0, 0, 0)
    updateTask(task.id, { dueAt: d.toISOString() })
  }

  return (
    <Paper
      ref={setNodeRef}
      variant="outlined"
      sx={{
        p: 1.25,
        borderRadius: `${COMPONENT.radiusButton}px`,
        cursor: 'pointer',
        opacity: isDragging ? 0.35 : 1,
        bgcolor: 'background.paper',
        borderColor: 'divider',
        transition: `all ${COMPONENT.transitionFast}`,
        '&:hover': {
          borderColor: 'primary.main',
          bgcolor: (t) =>
            t.palette.mode === 'dark' ? 'action.hover' : alpha(t.palette.primary.main, 0.03),
          transform: 'translateY(-1px)',
        },
      }}
      onClick={() => openTask(task.id)}
    >
      <Stack direction="row" spacing={0.75} alignItems="flex-start">
        <Box
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          sx={{ cursor: 'grab', color: 'text.secondary', touchAction: 'none', mt: 0.2 }}
        >
          <DragIndicatorIcon sx={{ fontSize: 16 }} />
        </Box>
        <Box sx={{ mt: 0.45 }}>
          <PriorityDot priority={task.priority} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 500, lineHeight: 1.3 }}>
            {task.title}
          </Typography>
          <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.5 }}>
            <ProjectChip project={project} />
          </Stack>
        </Box>
        <Tooltip title="Agendar para hoy">
          <Button size="small" variant="text" onClick={scheduleForToday} sx={{ fontSize: '0.6875rem', p: 0.5 }}>
            Hoy
          </Button>
        </Tooltip>
      </Stack>
    </Paper>
  )
}

/** Popover de detalle y añadir del día */
function DayDetailPopover({
  anchorEl,
  day,
  tasks,
  onClose,
}: {
  anchorEl: HTMLElement
  day: Date
  tasks: Task[]
  onClose: () => void
}) {
  const { openTask, toggleDone } = useData() as unknown as {
    openTask?: (id: string) => void
    toggleDone: (id: string) => void
  }
  const { openTask: uiOpenTask } = useUi()
  const label = capitalize(format(day, "EEEE d 'de' MMMM", { locale: LOCALE }))
  const defaultDueAt = useMemo(
    () => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0).toISOString(),
    [day],
  )

  return (
    <Popover
      open
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
    >
      <Box sx={{ p: 2, width: 340, maxWidth: '90vw' }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
            {label}
          </Typography>
          <IconButton size="small" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>

        {tasks.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 1.5, textAlign: 'center' }}>
            Sin tareas programadas para este día.
          </Typography>
        ) : (
          <Stack spacing={0.75} sx={{ mb: 2, maxHeight: 260, overflowY: 'auto' }}>
            {tasks.map((t) => (
              <Stack
                key={t.id}
                direction="row"
                alignItems="center"
                spacing={0.75}
                onClick={() => {
                  uiOpenTask(t.id)
                  onClose()
                }}
                sx={{
                  px: 1,
                  py: 0.6,
                  borderRadius: 1,
                  cursor: 'pointer',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Checkbox
                  size="small"
                  checked={Boolean(t.completedAt)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggleDone(t.id)}
                  sx={{ p: 0.25 }}
                />
                <PriorityDot priority={t.priority} />
                <Typography
                  variant="body2"
                  sx={{
                    flex: 1,
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    textDecoration: t.completedAt ? 'line-through' : 'none',
                    color: t.completedAt ? 'text.secondary' : 'text.primary',
                  }}
                >
                  {t.title}
                </Typography>
              </Stack>
            ))}
          </Stack>
        )}

        <Divider sx={{ my: 1.5 }} />

        <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
          Añadir tarea para este día
        </Typography>
        <QuickAdd
          defaultDueAt={defaultDueAt}
          placeholder='Añadir tarea: "Revisar pipeline 9am #fabric !alta"'
        />
      </Box>
    </Popover>
  )
}

/** Popover de Mes / Año */
function MonthYearPopover({
  anchorEl,
  cursor,
  onChange,
  onClose,
}: {
  anchorEl: HTMLElement
  cursor: Date
  onChange: (next: Date) => void
  onClose: () => void
}) {
  const year = getYear(cursor)
  const month = getMonth(cursor)

  return (
    <Popover
      open
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
    >
      <Box sx={{ p: 2, width: 250 }}>
        <TextField
          select
          fullWidth
          size="small"
          label="Mes"
          value={month}
          onChange={(e) => onChange(setMonth(cursor, Number(e.target.value)))}
          sx={{ mb: 2 }}
        >
          {MONTH_NAMES.map((name, idx) => (
            <MenuItem key={name} value={idx}>
              {name}
            </MenuItem>
          ))}
        </TextField>
        <Stack direction="row" alignItems="center" justifyContent="center" spacing={1}>
          <IconButton size="small" onClick={() => onChange(setYear(cursor, year - 1))} aria-label="Año anterior">
            <ChevronLeftIcon fontSize="small" />
          </IconButton>
          <Typography sx={{ fontFamily: mono, fontWeight: 600, minWidth: 50, textAlign: 'center' }}>
            {year}
          </Typography>
          <IconButton size="small" onClick={() => onChange(setYear(cursor, year + 1))} aria-label="Año siguiente">
            <ChevronRightIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Box>
    </Popover>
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
  onOpenDay: (el: HTMLElement, day: Date) => void
}) {
  const theme = useTheme()
  const key = dayKey(day)
  const { setNodeRef, isOver } = useDroppable({ id: 'day:' + key })
  const visibleTasks = dayTasks.slice(0, MAX_VISIBLE_MONTH_TASKS)
  const extra = dayTasks.length - visibleTasks.length
  const today = isToday(day)
  const hasOverdue = dayTasks.some((t) => isOverdue(t.dueAt, t.completedAt))

  return (
    <Box
      ref={setNodeRef}
      role="button"
      tabIndex={0}
      onClick={(e) => onOpenDay(e.currentTarget, day)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpenDay(e.currentTarget, day)
        }
      }}
      sx={{
        width: '100%',
        minWidth: 0,
        minHeight: { xs: 88, sm: 112 },
        p: { xs: 0.5, sm: 0.75 },
        borderRight: isLastCol ? 'none' : '1px solid',
        borderBottom: '1px solid',
        borderColor: 'divider',
        boxSizing: 'border-box',
        overflow: 'hidden',
        position: 'relative',
        opacity: inMonth ? 1 : 0.45,
        bgcolor: isOver
          ? alpha(theme.palette.primary.main, 0.14)
          : today
            ? alpha(theme.palette.primary.main, 0.08)
            : 'transparent',
        display: 'flex',
        flexDirection: 'column',
        gap: 0.5,
        cursor: 'pointer',
        transition: `background-color ${COMPONENT.transitionFast}`,
        '&:hover': { bgcolor: isOver ? undefined : theme.palette.action.hover },
      }}
    >
      {hasOverdue ? (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            bgcolor: theme.palette.error.main,
            zIndex: 1,
          }}
        />
      ) : null}

      <Stack direction="row" alignItems="center" spacing={0.5}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 22,
            height: 22,
            borderRadius: `${COMPONENT.radiusPill}px`,
            fontFamily: mono,
            fontVariantNumeric: 'tabular-nums',
            fontSize: '0.75rem',
            fontWeight: today ? 700 : 500,
            color: today ? theme.palette.primary.contrastText : 'text.primary',
            bgcolor: today ? theme.palette.primary.main : 'transparent',
          }}
        >
          {format(day, 'd')}
        </Box>
        {hasOverdue ? (
          <Tooltip title="Tareas vencidas">
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: theme.palette.error.main }} />
          </Tooltip>
        ) : null}
      </Stack>

      <Stack spacing={0.4} sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
        {visibleTasks.map((t) => (
          <MonthTaskChip key={t.id} task={t} />
        ))}
        {extra > 0 ? (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              fontFamily: mono,
              fontVariantNumeric: 'tabular-nums',
              fontSize: '0.6875rem',
              pl: 0.5,
            }}
          >
            +{extra} más
          </Typography>
        ) : null}
      </Stack>
    </Box>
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
  const theme = useTheme()
  const key = dayKey(day)
  const { setNodeRef, isOver } = useDroppable({ id: 'day:' + key })
  const today = isToday(day)
  const hasOverdue = dayTasks.some((t) => isOverdue(t.dueAt, t.completedAt))

  const [isAdding, setIsAdding] = useState(false)

  return (
    <Paper
      ref={setNodeRef}
      variant="outlined"
      sx={{
        flex: 1,
        minWidth: { xs: 200, sm: 150 },
        display: 'flex',
        flexDirection: 'column',
        borderRadius: `${COMPONENT.radiusCard}px`,
        bgcolor: isOver
          ? alpha(theme.palette.primary.main, 0.08)
          : today
            ? alpha(theme.palette.primary.main, 0.03)
            : 'transparent',
        borderColor: today ? 'primary.main' : isOver ? 'primary.main' : 'divider',
        minHeight: 480,
      }}
    >
      {/* Cabecera del día */}
      <Box
        sx={{
          p: 1.25,
          borderBottom: '1px solid',
          borderColor: 'divider',
          textAlign: 'center',
          bgcolor: today ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
        }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textTransform: 'uppercase' }}>
          {format(day, 'EEE', { locale: LOCALE })}
        </Typography>
        <Typography
          variant="h6"
          sx={{
            fontFamily: mono,
            fontVariantNumeric: 'tabular-nums',
            fontWeight: today ? 700 : 600,
            color: today ? 'primary.main' : 'text.primary',
          }}
        >
          {format(day, 'd')}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontFamily: mono, fontVariantNumeric: 'tabular-nums' }}
        >
          {dayTasks.length} {dayTasks.length === 1 ? 'tarea' : 'tareas'}
        </Typography>
      </Box>

      {/* Lista de tareas del día */}
      <Stack spacing={1} sx={{ p: 1, flex: 1, minHeight: 120, overflowY: 'auto' }}>
        {dayTasks.map((t) => (
          <WeekTaskItem key={t.id} task={t} />
        ))}

        {dayTasks.length === 0 && !isAdding ? (
          <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', py: 4 }}>
            <Typography variant="caption" color="text.secondary" sx={{ opacity: 0.6 }}>
              Sin tareas
            </Typography>
          </Box>
        ) : null}

        {/* Añadir inline con clasificación completa */}
        {isAdding ? (
          <Box sx={{ mt: 1 }}>
            <QuickAdd
              autoFocus
              defaultProjectId={defaultProjectId}
              defaultDueAt={new Date(
                day.getFullYear(),
                day.getMonth(),
                day.getDate(),
                9,
                0,
              ).toISOString()}
              placeholder="Nueva tarea para este día..."
              onCreated={() => setIsAdding(false)}
              onCancel={() => setIsAdding(false)}
            />
          </Box>
        ) : (
          <Button
            size="small"
            startIcon={<AddIcon fontSize="small" />}
            onClick={() => setIsAdding(true)}
            sx={{ mt: 'auto', color: 'text.secondary', justifyContent: 'flex-start' }}
          >
            Añadir
          </Button>
        )}
      </Stack>
    </Paper>
  )
}

export function Calendar() {
  const { tasks, projects, updateTask, addTask } = useData()
  const [cursor, setCursor] = useState(() => new Date())
  const [viewMode, setViewMode] = useState<ViewMode>('month')
  const [dayPopover, setDayPopover] = useState<{ anchorEl: HTMLElement; day: Date } | null>(null)
  const [monthAnchorEl, setMonthAnchorEl] = useState<HTMLElement | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)

  // Filtros
  const [projectFilter, setProjectFilter] = useState('')
  const [showDone, setShowDone] = useState(false)
  const [unscheduledDrawerOpen, setUnscheduledDrawerOpen] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  )

  // Atajos de teclado para el calendario (T: Hoy, M: Mes, W: Semana, A: Agenda)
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

  // Días para la vista semanal (7 días de la semana actual)
  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor, { weekStartsOn: 1 })
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }, [cursor])

  // Tareas para la vista Agenda (orden cronológico)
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

  // Etiqueta de fecha superior según vista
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

  // Drag and Drop entre días o desde el panel sin fecha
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

  const handleAddCardToDay = (day: Date, title: string) => {
    const dueAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0).toISOString()
    addTask({
      title,
      dueAt,
      projectId: projectFilter || null,
      status: 'todo',
    })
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
      <Stack spacing={2}>
        {/* Barra superior de Controles y Selector de Vistas estilo Notion Calendar */}
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: `${COMPONENT.radiusCard}px` }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.5}
            alignItems={{ md: 'center' }}
            justifyContent="space-between"
          >
            {/* Navegación y Título de Fecha */}
            <Stack direction="row" alignItems="center" spacing={1}>
              <Stack
                direction="row"
                alignItems="center"
                spacing={0.5}
                onClick={(e) => setMonthAnchorEl(e.currentTarget)}
                sx={{
                  cursor: 'pointer',
                  borderRadius: `${COMPONENT.radiusChip}px`,
                  px: 1,
                  py: 0.5,
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  {dateHeading}
                </Typography>
                <ExpandMoreIcon fontSize="small" sx={{ color: 'text.secondary' }} />
              </Stack>

              <Tooltip title="Hoy (T)">
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => setCursor(new Date())}
                  sx={{ borderRadius: `${COMPONENT.radiusButton}px`, px: 1.5, textTransform: 'none', fontWeight: 600 }}
                >
                  Hoy
                </Button>
              </Tooltip>

              <Tooltip title="Anterior">
                <IconButton size="small" onClick={handlePrev} aria-label="Anterior">
                  <ChevronLeftIcon fontSize="small" />
                </IconButton>
              </Tooltip>

              <Tooltip title="Siguiente">
                <IconButton size="small" onClick={handleNext} aria-label="Siguiente">
                  <ChevronRightIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>

            {/* Selector de Vistas: Mes | Semana | Agenda */}
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flexWrap: 'wrap', gap: 1 }}>
              <ToggleButtonGroup
                size="small"
                exclusive
                value={viewMode}
                onChange={(_, v) => v && setViewMode(v as ViewMode)}
                sx={{ borderRadius: `${COMPONENT.radiusButton}px` }}
              >
                <ToggleButton value="month" sx={{ px: 1.5 }}>
                  <CalendarMonthIcon fontSize="small" sx={{ mr: 0.5 }} />
                  Mes
                </ToggleButton>
                <ToggleButton value="week" sx={{ px: 1.5 }}>
                  <CalendarViewWeekIcon fontSize="small" sx={{ mr: 0.5 }} />
                  Semana
                </ToggleButton>
                <ToggleButton value="agenda" sx={{ px: 1.5 }}>
                  <FormatListBulletedIcon fontSize="small" sx={{ mr: 0.5 }} />
                  Agenda
                </ToggleButton>
              </ToggleButtonGroup>

              {/* Filtro por Proyecto */}
              <TextField
                select
                size="small"
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                sx={{ minWidth: 160 }}
                slotProps={{
                  select: { displayEmpty: true },
                }}
              >
                <MenuItem value="">Todos los proyectos</MenuItem>
                {projects.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    <Box
                      component="span"
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: `${COMPONENT.radiusChip}px`,
                        bgcolor: p.color,
                        display: 'inline-block',
                        mr: 1,
                      }}
                    />
                    {p.name}
                  </MenuItem>
                ))}
              </TextField>

              {/* Ver completadas */}
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={showDone}
                    onChange={(e) => setShowDone(e.target.checked)}
                  />
                }
                label={<Typography variant="body2">Completadas</Typography>}
                sx={{ m: 0 }}
              />

              {/* Botón Bandeja Sin Programar */}
              <Tooltip title="Ver tareas sin fecha">
                <Button
                  size="small"
                  variant={unscheduledDrawerOpen ? 'contained' : 'outlined'}
                  color={unscheduledDrawerOpen ? 'primary' : 'inherit'}
                  startIcon={<InboxIcon fontSize="small" />}
                  onClick={() => setUnscheduledDrawerOpen((v) => !v)}
                  sx={{ borderRadius: `${COMPONENT.radiusButton}px`, whiteSpace: 'nowrap' }}
                >
                  Sin fecha (
                  <Box component="span" sx={{ fontFamily: mono, fontVariantNumeric: 'tabular-nums' }}>
                    {unscheduledTasks.length}
                  </Box>
                  )
                </Button>
              </Tooltip>
            </Stack>
          </Stack>
        </Paper>

        {/* 1. VISTA MES (Grid unificado e inmune a distorsión) */}
        {viewMode === 'month' && (
          <Card
            elevation={0}
            sx={{
              p: 0,
              borderRadius: `${COMPONENT.radiusCard}px`,
              border: '1px solid',
              borderColor: 'divider',
              overflow: 'hidden',
            }}
          >
            <Box sx={{ overflowX: 'auto', width: '100%' }}>
              <Box
                sx={{
                  minWidth: 720,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                  width: '100%',
                }}
              >
                {/* Cabecera de días de la semana (Fila 1 del grid único) */}
                {WEEKDAY_LABELS.map((label, idx) => (
                  <Box
                    key={label}
                    sx={{
                      textAlign: 'center',
                      py: 1.25,
                      px: 0.5,
                      borderBottom: '1px solid',
                      borderRight: idx < 6 ? '1px solid' : 'none',
                      borderColor: 'divider',
                      bgcolor: (t) =>
                        t.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.02)' : 'rgba(15, 23, 42, 0.02)',
                    }}
                  >
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontFamily: mono, fontWeight: 600, letterSpacing: '0.04em' }}
                    >
                      <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
                        {label}
                      </Box>
                      <Box component="span" sx={{ display: { xs: 'inline', md: 'none' } }}>
                        {WEEKDAY_SHORT[idx]}
                      </Box>
                    </Typography>
                  </Box>
                ))}

                {/* Cuadrícula de celdas (Filas subsecuentes del grid único) */}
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
                      onOpenDay={(el, d) => setDayPopover({ anchorEl: el, day: d })}
                    />
                  )
                })}
              </Box>
            </Box>
          </Card>
        )}

        {/* 2. VISTA SEMANA */}
        {viewMode === 'week' && (
          <Box
            sx={{
              display: 'flex',
              gap: 1.5,
              overflowX: 'auto',
              pb: 1,
            }}
          >
            {weekDays.map((day) => {
              const key = dayKey(day)
              const dayTasks = tasksByDay.get(key) ?? []

              return (
                <WeekDayColumn
                  key={key}
                  day={day}
                  dayTasks={dayTasks}
                  defaultProjectId={projectFilter || null}
                  onAddCard={handleAddCardToDay}
                />
              )
            })}
          </Box>
        )}

        {/* 3. VISTA AGENDA */}
        {viewMode === 'agenda' && (
          <Card sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: `${COMPONENT.radiusCard}px` }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2 }}>
              Próximos compromisos programados
            </Typography>

            {agendaDays.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                No hay tareas programadas con los filtros actuales.
              </Typography>
            ) : (
              <Stack spacing={2.5}>
                {agendaDays.map(({ key, date, tasks: dTasks }) => {
                  const today = isToday(date)

                  return (
                    <Box key={key}>
                      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1, flexWrap: 'wrap', gap: 1 }}>
                        <Box
                          sx={{
                            width: 26,
                            height: 26,
                            borderRadius: '50%',
                            display: 'grid',
                            placeItems: 'center',
                            bgcolor: today ? 'primary.main' : 'action.hover',
                            color: today ? '#fff' : 'text.primary',
                            fontFamily: mono,
                            fontVariantNumeric: 'tabular-nums',
                            fontWeight: 700,
                            fontSize: '0.8125rem',
                          }}
                        >
                          {format(date, 'd')}
                        </Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                          {capitalize(format(date, "EEEE, d 'de' MMMM", { locale: LOCALE }))}
                        </Typography>
                        {today ? (
                          <Chip size="small" label="Hoy" color="primary" sx={{ height: 20, fontSize: '0.6875rem' }} />
                        ) : null}
                        <Box sx={{ flex: 1 }} />
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontFamily: mono, fontVariantNumeric: 'tabular-nums' }}
                        >
                          {dTasks.length} {dTasks.length === 1 ? 'tarea' : 'tareas'}
                        </Typography>
                      </Stack>

                      <Stack spacing={0.75} sx={{ pl: { xs: 1, sm: 3.5 } }}>
                        {dTasks.map((t) => (
                          <WeekTaskItem key={t.id} task={t} />
                        ))}
                      </Stack>
                    </Box>
                  )
                })}
              </Stack>
            )}
          </Card>
        )}

        {/* Overlay para Drag & Drop */}
        <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
          {activeTask ? (
            <Chip
              size="small"
              label={activeTask.title}
              sx={{
                bgcolor: (t) => alpha(t.palette.primary.main, 0.22),
                color: 'text.primary',
                boxShadow: 4,
                cursor: 'grabbing',
              }}
            />
          ) : null}
        </DragOverlay>

        {/* Drawer lateral de Tareas Sin Programar estilo Notion Calendar / Cron */}
        <Drawer
          anchor="right"
          open={unscheduledDrawerOpen}
          onClose={() => setUnscheduledDrawerOpen(false)}
        >
          <Box sx={{ width: 340, p: 2, display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Sin fecha ({unscheduledTasks.length})
              </Typography>
              <IconButton size="small" onClick={() => setUnscheduledDrawerOpen(false)}>
                <CloseIcon fontSize="small" />
              </IconButton>
            </Stack>

            <Typography variant="caption" color="text.secondary" sx={{ mb: 2 }}>
              Arrastra cualquier tarea a un día del calendario para programarla, o haz clic en "Hoy".
            </Typography>

            <Stack spacing={1} sx={{ flex: 1, overflowY: 'auto' }}>
              {unscheduledTasks.map((t) => (
                <UnscheduledTaskItem key={t.id} task={t} />
              ))}
              {unscheduledTasks.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                  ¡Genial! Todas tus tareas tienen fecha asignada.
                </Typography>
              ) : null}
            </Stack>
          </Box>
        </Drawer>

        {/* Popover de Detalle del Día en Vista Mes */}
        {dayPopover ? (
          <DayDetailPopover
            anchorEl={dayPopover.anchorEl}
            day={dayPopover.day}
            tasks={tasksByDay.get(dayKey(dayPopover.day)) ?? []}
            onClose={() => setDayPopover(null)}
          />
        ) : null}

        {/* Popover de Mes / Año */}
        {monthAnchorEl ? (
          <MonthYearPopover
            anchorEl={monthAnchorEl}
            cursor={cursor}
            onChange={setCursor}
            onClose={() => setMonthAnchorEl(null)}
          />
        ) : null}
      </Stack>
    </DndContext>
  )
}
