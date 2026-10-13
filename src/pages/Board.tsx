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
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import { Stack, Typography } from '@/components/ui'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import { alpha, useTheme } from '@mui/material/styles'
import AddIcon from '@mui/icons-material/Add'
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined'
import CheckIcon from '@mui/icons-material/Check'
import ClearIcon from '@mui/icons-material/Clear'
import CloseIcon from '@mui/icons-material/Close'
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import FilterListIcon from '@mui/icons-material/FilterList'
import FlagIcon from '@mui/icons-material/Flag'
import FolderOffOutlinedIcon from '@mui/icons-material/FolderOffOutlined'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import SearchIcon from '@mui/icons-material/Search'
import SortIcon from '@mui/icons-material/Sort'
import SpeedIcon from '@mui/icons-material/Speed'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import ViewHeadlineIcon from '@mui/icons-material/ViewHeadline'
import ViewStreamIcon from '@mui/icons-material/ViewStream'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { addDays, format } from 'date-fns'
import { es } from 'date-fns/locale'
import { TaskCard } from '@/components/tasks/TaskCard'
import { EmptyState, Kbd } from '@/components/ui/bits'
import { useData, useUi } from '@/hooks'
import { useWipLimits } from '@/domain/settings'
import { useLabelsMode } from '@/domain/cardMeta'
import { dueLabel, isDueToday, isDueWithin, isOverdue } from '@/utils/dates'
import { fuzzyFilter } from '@/domain/search'
import { COMPONENT, PRIORITY_COLOR, PRIORITY_TEXT_TOKEN, STATUS_COLOR, mono } from '@/theme'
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
  onDeleteTask,
  onDeleteTasks,
  onAddCard,
  onSortColumn,
  onMoveAll,
  isCollapsed,
  onToggleCollapse,
  defaultProjectId,
  defaultPriority,
}: ColumnProps) {
  const theme = useTheme()
  const { openTask } = useUi()
  const { projects, deleteTasks } = useData()
  const droppableId = swimlaneKey ? `col:${status}:${swimlaneKey}` : `col:${status}`
  const { setNodeRef, isOver } = useDroppable({ id: droppableId })
  const { limits: wipLimits, setLimit } = useWipLimits()
  const color = STATUS_COLOR[status]
  const wipLimit = wipLimits[status]
  const overWip = wipLimit !== undefined && tasks.length >= wipLimit

  // Modales y menús
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [sortAnchor, setSortAnchor] = useState<HTMLElement | null>(null)
  const [moveAllAnchor, setMoveAllAnchor] = useState<HTMLElement | null>(null)
  const [confirmCleanup, setConfirmCleanup] = useState(false)
  const [wipDialogOpen, setWipDialogOpen] = useState(false)
  const [wipInputValue, setWipInputValue] = useState<string>(wipLimit ? String(wipLimit) : '')

  // Compositor inline de tarjeta con clasificación directa
  const [isAddingCard, setIsAddingCard] = useState(false)
  const [newCardTitle, setNewCardTitle] = useState('')
  const [cardProjectId, setCardProjectId] = useState<string | null | undefined>(undefined)
  const [cardPriority, setCardPriority] = useState<Priority | undefined>(undefined)
  const [cardDueAt, setCardDueAt] = useState<string | null | undefined>(undefined)

  const [cardProjAnchor, setCardProjAnchor] = useState<HTMLElement | null>(null)
  const [cardPrioAnchor, setCardPrioAnchor] = useState<HTMLElement | null>(null)
  const [cardDateAnchor, setCardDateAnchor] = useState<HTMLElement | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)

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
      <Box
        ref={setNodeRef}
        onClick={onToggleCollapse}
        sx={{
          border: '1px solid',
          width: 48,
          minWidth: 48,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          py: 1.5,
          cursor: 'pointer',
          bgcolor: isOver
            ? alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.16 : 0.08)
            : theme.palette.mode === 'dark'
              ? alpha(theme.palette.background.paper, 0.45)
              : 'rgba(241, 245, 249, 0.65)',
          borderColor: isOver ? 'primary.main' : overWip ? 'warning.main' : 'divider',
          boxShadow: isOver
            ? `0 0 0 1px ${theme.palette.primary.main}, 0 4px 20px ${alpha(theme.palette.primary.main, 0.22)}`
            : 'none',
          borderRadius: `${COMPONENT.radiusCard}px`,
          transition: `all ${COMPONENT.transitionNormal}`,
          height: '100%',
          minHeight: 0,
          '&:hover': {
            borderColor: 'primary.main',
            bgcolor: (t) =>
              t.palette.mode === 'dark'
                ? alpha(t.palette.primary.main, 0.1)
                : alpha(t.palette.primary.main, 0.05),
          },
          userSelect: 'none',
        }}
      >
        <Tooltip title={`Expandir columna ${STATUS_LABEL[status]}`}>
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation()
              onToggleCollapse?.()
            }}
            sx={{ mb: 1.5, width: 28, height: 28 }}
          >
            <ExpandMoreIcon sx={{ transform: 'rotate(-90deg)', fontSize: 18 }} />
          </IconButton>
        </Tooltip>

        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, mb: 1, boxShadow: `0 0 6px ${alpha(color, 0.5)}` }} />

        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            px: 0.75,
            py: 0.2,
            borderRadius: `${COMPONENT.radiusChip}px`,
            fontFamily: mono,
            fontVariantNumeric: 'tabular-nums',
            fontFeatureSettings: '"tnum" 1',
            fontSize: '0.6875rem',
            fontWeight: 600,
            mb: 2,
            bgcolor: overWip ? alpha(theme.palette.warning.main, 0.16) : alpha(theme.palette.text.primary, 0.07),
            color: overWip ? 'warning.main' : 'text.secondary',
            border: '1px solid',
            borderColor: overWip ? alpha(theme.palette.warning.main, 0.4) : 'transparent',
          }}
        >
          {tasks.length}
        </Box>

        {overdueCount > 0 ? (
          <Tooltip title={`${overdueCount} vencidas`}>
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'error.main', mb: 1.5 }} />
          </Tooltip>
        ) : null}

        <Typography
          variant="subtitle2"
          sx={{
            writingMode: 'vertical-rl',
            transform: 'rotate(180deg)',
            fontWeight: 650,
            letterSpacing: '0.04em',
            fontSize: '0.8125rem',
            color: 'text.secondary',
            mt: 'auto',
            mb: 'auto',
          }}
        >
          {STATUS_LABEL[status]}
        </Typography>
      </Box>
    )
  }

  return (
    <Box
      ref={setNodeRef}
      sx={{
        border: '1px solid',
        flex: { xs: '0 0 280px', md: '1 1 0' },
        minWidth: { xs: 260, md: 190, lg: 210 },
        maxWidth: { xs: 320, md: 'none' },
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        bgcolor: isOver
          ? (t) => (t.palette.mode === 'dark' ? alpha(t.palette.primary.main, 0.12) : alpha(t.palette.primary.main, 0.06))
          : (t) => (t.palette.mode === 'dark' ? alpha(t.palette.background.paper, 0.45) : 'rgba(241, 245, 249, 0.65)'),
        borderColor: isOver ? 'primary.main' : overWip ? 'warning.main' : 'divider',
        boxShadow: isOver
          ? (t) =>
              t.palette.mode === 'dark'
                ? `0 0 0 1px ${t.palette.primary.main}, 0 8px 24px ${alpha(t.palette.primary.main, 0.28)}`
                : `0 0 0 1px ${t.palette.primary.main}, 0 8px 20px ${alpha(t.palette.primary.main, 0.16)}`
          : 'none',
        borderRadius: `${COMPONENT.radiusCard}px`,
        transition: `all ${COMPONENT.transitionNormal}`,
        overflow: 'hidden',
      }}
    >
      {/* Cabecera de la columna con estilo Linear / Jira */}
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{
          px: 1.5,
          py: 1.25,
          borderBottom: '1px solid',
          borderColor: 'divider',
          borderTopLeftRadius: 'inherit',
          borderTopRightRadius: 'inherit',
          bgcolor: (t) =>
            t.palette.mode === 'dark'
              ? alpha(t.palette.common.black, 0.12)
              : alpha(t.palette.common.white, 0.4),
        }}
      >
        <Box
          sx={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            bgcolor: color,
            boxShadow: `0 0 8px ${alpha(color, 0.5)}`,
            flexShrink: 0,
          }}
        />
        <Typography component="h4" variant="subtitle2" sx={{ fontWeight: 650, fontSize: '0.8125rem' }}>
          {STATUS_LABEL[status]}
        </Typography>

        {/* Clean Count Badge */}
        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            px: 0.85,
            py: 0.15,
            borderRadius: `${COMPONENT.radiusChip}px`,
            fontFamily: mono,
            fontVariantNumeric: 'tabular-nums',
            fontFeatureSettings: '"tnum" 1',
            fontSize: '0.72rem',
            fontWeight: 600,
            lineHeight: 1.4,
            bgcolor: overWip
              ? alpha(theme.palette.warning.main, 0.14)
              : alpha(theme.palette.text.primary, 0.06),
            color: overWip ? 'warning.main' : 'text.secondary',
            border: '1px solid',
            borderColor: overWip
              ? alpha(theme.palette.warning.main, 0.35)
              : 'transparent',
            transition: 'all 160ms ease',
          }}
        >
          {wipLimit !== undefined ? `${tasks.length}/${wipLimit}` : tasks.length}
        </Box>

        {/* Sleek WIP limit warning */}
        {overWip ? (
          <Tooltip title={`Límite de trabajo en curso alcanzado (${tasks.length}/${wipLimit})`}>
            <Chip
              size="small"
              icon={<WarningAmberIcon sx={{ fontSize: '13px !important' }} />}
              label="WIP"
              color="warning"
              variant="outlined"
              sx={{
                height: 19,
                fontSize: '0.6875rem',
                fontWeight: 700,
                letterSpacing: '0.03em',
                borderRadius: `${COMPONENT.radiusChip}px`,
                '& .MuiChip-label': { px: 0.6 },
                '& .MuiChip-icon': { ml: '5px' },
                bgcolor: alpha(theme.palette.warning.main, 0.08),
              }}
            />
          </Tooltip>
        ) : null}

        {overdueCount > 0 ? (
          <Tooltip title={`${overdueCount} ${overdueCount === 1 ? 'tarea vencida' : 'tareas vencidas'}`}>
            <Chip
              size="small"
              variant="outlined"
              label={overdueCount}
              sx={{
                height: 19,
                fontSize: '0.6875rem',
                fontFamily: mono,
                fontVariantNumeric: 'tabular-nums',
                fontFeatureSettings: '"tnum" 1',
                fontWeight: 600,
                borderRadius: `${COMPONENT.radiusChip}px`,
                borderColor: alpha(theme.palette.error.main, 0.4),
                bgcolor: alpha(theme.palette.error.main, 0.08),
                color: (t) => (t.palette.mode === 'dark' ? t.palette.error.light : t.palette.error.dark),
                '& .MuiChip-label': { px: 0.75 },
              }}
            />
          </Tooltip>
        ) : null}

        <Box sx={{ flex: 1 }} />

        {/* Añadir tarjeta en esta columna */}
        <Tooltip title="Añadir tarjeta">
          <IconButton
            size="small"
            onClick={() => setIsAddingCard(true)}
            aria-label={`Añadir en ${STATUS_LABEL[status]}`}
            sx={{
              width: 26,
              height: 26,
              borderRadius: 1.25,
              '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' },
            }}
          >
            <AddIcon sx={{ fontSize: 17 }} />
          </IconButton>
        </Tooltip>

        {/* Menú de columna estilo Trello */}
        <Tooltip title="Acciones de la lista">
          <IconButton
            size="small"
            onClick={(e) => setMenuAnchor(e.currentTarget)}
            aria-label="Acciones de lista"
            sx={{
              width: 26,
              height: 26,
              borderRadius: 1.25,
            }}
          >
            <MoreVertIcon sx={{ fontSize: 17 }} />
          </IconButton>
        </Tooltip>

        {/* Plegar columna */}
        {onToggleCollapse ? (
          <Tooltip title="Plegar columna">
            <IconButton
              size="small"
              onClick={onToggleCollapse}
              aria-label={`Plegar columna ${STATUS_LABEL[status]}`}
              sx={{
                width: 26,
                height: 26,
                borderRadius: 1.25,
              }}
            >
              <ExpandLessIcon sx={{ transform: 'rotate(-90deg)', fontSize: 17 }} />
            </IconButton>
          </Tooltip>
        ) : null}
      </Stack>

      {/* Menú principal de columna */}
      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
        <MenuItem
          onClick={() => {
            setMenuAnchor(null)
            setIsAddingCard(true)
          }}
        >
          <AddIcon fontSize="small" sx={{ mr: 1 }} /> Añadir tarjeta...
        </MenuItem>

        <MenuItem
          onClick={(e) => {
            setSortAnchor(e.currentTarget)
          }}
        >
          <SortIcon fontSize="small" sx={{ mr: 1 }} /> Ordenar lista por...
        </MenuItem>

        <MenuItem
          onClick={(e) => {
            setMoveAllAnchor(e.currentTarget)
          }}
        >
          <SwapHorizIcon fontSize="small" sx={{ mr: 1 }} /> Mover todas las tarjetas a...
        </MenuItem>

        <MenuItem
          onClick={() => {
            setMenuAnchor(null)
            setWipInputValue(wipLimit ? String(wipLimit) : '')
            setWipDialogOpen(true)
          }}
        >
          <SpeedIcon fontSize="small" sx={{ mr: 1 }} />
          {wipLimit !== undefined ? `Límite WIP (${wipLimit})` : 'Establecer límite WIP'}
        </MenuItem>

        {tasks.length > 0 && (status === 'done' || tasks.some((t) => t.completedAt)) ? (
          <MenuItem
            onClick={() => {
              setMenuAnchor(null)
              setConfirmCleanup(true)
            }}
          >
            <DeleteSweepIcon fontSize="small" sx={{ mr: 1 }} /> Limpiar tarjetas hechas
          </MenuItem>
        ) : null}

        <Divider />

        {onToggleCollapse ? (
          <MenuItem
            onClick={() => {
              setMenuAnchor(null)
              onToggleCollapse()
            }}
          >
            {isCollapsed ? 'Expandir columna' : 'Colapsar columna'}
          </MenuItem>
        ) : null}
      </Menu>

      {/* Submenú Ordenar */}
      <Menu
        anchorEl={sortAnchor}
        open={Boolean(sortAnchor)}
        onClose={() => setSortAnchor(null)}
      >
        <MenuItem
          onClick={() => {
            onSortColumn(status, 'due')
            setSortAnchor(null)
            setMenuAnchor(null)
          }}
        >
          Fecha de vencimiento (más próximas)
        </MenuItem>
        <MenuItem
          onClick={() => {
            onSortColumn(status, 'priority')
            setSortAnchor(null)
            setMenuAnchor(null)
          }}
        >
          Prioridad (Urgente a Baja)
        </MenuItem>
        <MenuItem
          onClick={() => {
            onSortColumn(status, 'alpha')
            setSortAnchor(null)
            setMenuAnchor(null)
          }}
        >
          Nombre (Alfabético A-Z)
        </MenuItem>
        <MenuItem
          onClick={() => {
            onSortColumn(status, 'created')
            setSortAnchor(null)
            setMenuAnchor(null)
          }}
        >
          Fecha de creación (más recientes)
        </MenuItem>
      </Menu>

      {/* Submenú Mover todas */}
      <Menu
        anchorEl={moveAllAnchor}
        open={Boolean(moveAllAnchor)}
        onClose={() => setMoveAllAnchor(null)}
      >
        {STATUSES.filter((s) => s !== status).map((target) => (
          <MenuItem
            key={target}
            onClick={() => {
              onMoveAll(
                status,
                target,
                tasks.map((t) => t.id),
              )
              setMoveAllAnchor(null)
              setMenuAnchor(null)
            }}
          >
            Mover a {STATUS_LABEL[target]}
          </MenuItem>
        ))}
      </Menu>

      {/* Lista de tarjetas y compositor inline */}
      <Stack
        spacing={1}
        sx={{
          p: 1.25,
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          '&::-webkit-scrollbar': { width: 5 },
          '&::-webkit-scrollbar-thumb': {
            bgcolor: (t) =>
              t.palette.mode === 'dark'
                ? alpha(t.palette.common.white, 0.12)
                : alpha(t.palette.common.black, 0.12),
            borderRadius: 3,
          },
        }}
      >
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
          <Box
            onClick={() => setIsAddingCard(true)}
            sx={{
              textAlign: 'center',
              py: 4,
              px: 2,
              borderRadius: 2,
              border: '1px dashed',
              borderColor: (t) => alpha(t.palette.divider, 0.7),
              bgcolor: (t) =>
                t.palette.mode === 'dark'
                  ? alpha(t.palette.background.paper, 0.2)
                  : alpha(t.palette.background.paper, 0.35),
              cursor: 'pointer',
              my: 'auto',
              transition: 'all 160ms ease',
              '&:hover': {
                borderColor: 'primary.main',
                bgcolor: (t) => alpha(t.palette.primary.main, 0.04),
              },
            }}
          >
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', fontSize: '0.75rem', fontWeight: 500 }}
            >
              Arrastra tarjetas aquí o haz clic para añadir
            </Typography>
          </Box>
        ) : null}

          {/* Compositor inline de tarjetas estilo Linear / Trello */}
          <AnimatePresence>
            {isAddingCard ? (
              <motion.div
                key="composer"
                initial={{ opacity: 0, scale: 0.97, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                <Paper
                  variant="outlined"
                  sx={{
                    p: 1.5,
                    bgcolor: (t) =>
                      t.palette.mode === 'dark'
                        ? alpha(t.palette.background.paper, 0.95)
                        : t.palette.background.paper,
                    borderRadius: 2,
                    borderColor: 'primary.main',
                    boxShadow: (t) =>
                      t.palette.mode === 'dark'
                        ? `0 6px 20px -2px rgba(0, 0, 0, 0.6), 0 0 0 1px ${alpha(t.palette.primary.main, 0.3)}`
                        : `0 4px 16px -2px rgba(15, 23, 42, 0.12), 0 0 0 1px ${alpha(t.palette.primary.main, 0.25)}`,
                  }}
                >
                  <TextField
                    inputRef={inputRef}
                    autoFocus
                    multiline
                    minRows={2}
                    maxRows={4}
                    fullWidth
                    size="small"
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
                    sx={{
                      mb: 1.25,
                      '& .MuiOutlinedInput-root': {
                        fontSize: '0.875rem',
                        bgcolor: (t) =>
                          t.palette.mode === 'dark'
                            ? alpha(t.palette.common.black, 0.25)
                            : alpha(t.palette.grey[50], 0.6),
                      },
                    }}
                  />

                  {/* Mini barra de clasificación de tarjeta */}
                  <Stack direction="row" spacing={0.5} sx={{ mb: 1.5, flexWrap: 'wrap', gap: 0.6 }}>
                    {/* Chip Proyecto */}
                    <Chip
                      size="small"
                      variant="outlined"
                      icon={
                        effectiveCardProject ? (
                          <Box
                            sx={{
                              width: 7,
                              height: 7,
                              borderRadius: '50%',
                              bgcolor: effectiveCardProject.color,
                              ml: 0.75,
                            }}
                          />
                        ) : (
                          <FolderOutlinedIcon sx={{ fontSize: '13px !important' }} />
                        )
                      }
                      label={effectiveCardProject ? effectiveCardProject.name : 'Sin proyecto'}
                      onClick={(e) => setCardProjAnchor(e.currentTarget)}
                      onDelete={effectiveCardProject ? () => setCardProjectId(null) : undefined}
                      deleteIcon={<CloseIcon sx={{ fontSize: '12px !important' }} />}
                      sx={{
                        cursor: 'pointer',
                        fontSize: '0.6875rem',
                        height: 23,
                        fontWeight: effectiveCardProject ? 600 : 400,
                        borderColor: effectiveCardProject
                          ? alpha(effectiveCardProject.color, 0.45)
                          : 'divider',
                        bgcolor: effectiveCardProject
                          ? alpha(effectiveCardProject.color, 0.1)
                          : undefined,
                      }}
                    />

                    {/* Chip Criticidad */}
                    <Chip
                      size="small"
                      variant="outlined"
                      icon={
                        <FlagIcon
                          sx={{
                            fontSize: '13px !important',
                            color: `${PRIORITY_COLOR[effectiveCardPriority]} !important`,
                          }}
                        />
                      }
                      label={PRIORITY_LABEL[effectiveCardPriority]}
                      onClick={(e) => setCardPrioAnchor(e.currentTarget)}
                      sx={{
                        cursor: 'pointer',
                        fontSize: '0.6875rem',
                        height: 23,
                        fontWeight: 600,
                        color: PRIORITY_COLOR[effectiveCardPriority],
                        borderColor: alpha(PRIORITY_COLOR[effectiveCardPriority], 0.45),
                        bgcolor: alpha(PRIORITY_COLOR[effectiveCardPriority], 0.1),
                      }}
                    />

                    {/* Chip Fecha */}
                    <Chip
                      size="small"
                      variant="outlined"
                      icon={<CalendarTodayOutlinedIcon sx={{ fontSize: '12px !important' }} />}
                      label={effectiveCardDueAt ? dueLabel(effectiveCardDueAt) : 'Sin fecha'}
                      onClick={(e) => setCardDateAnchor(e.currentTarget)}
                      onDelete={effectiveCardDueAt ? () => setCardDueAt(null) : undefined}
                      deleteIcon={<CloseIcon sx={{ fontSize: '12px !important' }} />}
                      sx={{
                        cursor: 'pointer',
                        fontSize: '0.6875rem',
                        height: 23,
                        fontWeight: effectiveCardDueAt ? 600 : 400,
                        borderColor: effectiveCardDueAt ? 'primary.light' : 'divider',
                        bgcolor: effectiveCardDueAt
                          ? (t) => alpha(t.palette.primary.main, 0.1)
                          : undefined,
                        color: effectiveCardDueAt ? 'primary.main' : 'text.secondary',
                      }}
                    />
                  </Stack>

                  <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Button
                        size="small"
                        variant="contained"
                        disabled={!newCardTitle.trim()}
                        onClick={handleCreateCard}
                        sx={{ textTransform: 'none', fontWeight: 600, px: 1.5 }}
                      >
                        Añadir tarjeta
                      </Button>
                      <IconButton
                        size="small"
                        onClick={() => {
                          setIsAddingCard(false)
                          setNewCardTitle('')
                          setCardProjectId(undefined)
                          setCardPriority(undefined)
                          setCardDueAt(undefined)
                        }}
                        aria-label="Cancelar"
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </Stack>

                    <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.6875rem', pr: 0.5 }}>
                      Enter ↵ para guardar
                    </Typography>
                  </Stack>
                </Paper>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </Stack>

        {/* Footer fijo al pie de la columna estilo Linear / Trello */}
        {!isAddingCard ? (
          <Box
            sx={{
              p: 0.85,
              px: 1,
              borderTop: '1px solid',
              borderColor: (t) => alpha(t.palette.divider, 0.6),
              bgcolor: (t) =>
                t.palette.mode === 'dark'
                  ? alpha(t.palette.common.black, 0.12)
                  : alpha(t.palette.common.white, 0.45),
              flexShrink: 0,
            }}
          >
            <Button
              fullWidth
              size="small"
              startIcon={<AddIcon sx={{ fontSize: 16 }} />}
              onClick={() => setIsAddingCard(true)}
              sx={{
                justifyContent: 'flex-start',
                color: 'text.secondary',
                py: 0.65,
                px: 1,
                fontSize: '0.75rem',
                fontWeight: 600,
                borderRadius: 1.5,
                '&:hover': {
                  color: 'primary.main',
                  bgcolor: (t) => alpha(t.palette.primary.main, 0.08),
                },
              }}
            >
              Añadir una tarjeta
            </Button>
          </Box>
        ) : null}

      {/* Diálogo para configurar límite WIP */}
      <Dialog open={wipDialogOpen} onClose={() => setWipDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Límite WIP para {STATUS_LABEL[status]}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Define la cantidad máxima recomendada de tarjetas en esta columna para evitar cuellos de
            botella (deja vacío para quitar el límite).
          </DialogContentText>
          <TextField
            autoFocus
            fullWidth
            type="number"
            label="Límite de tarjetas"
            value={wipInputValue}
            onChange={(e) => setWipInputValue(e.target.value)}
            slotProps={{ htmlInput: { min: 1 } }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setWipDialogOpen(false)}>
            Cancelar
          </Button>
          <Button variant="contained" onClick={handleSaveWipLimit}>
            Guardar límite
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo para limpiar hechas */}
      <Dialog open={confirmCleanup} onClose={() => setConfirmCleanup(false)}>
        <DialogTitle>Limpiar tareas hechas</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Se eliminarán las tareas hechas de esta columna. Podrás deshacer la acción desde la notificación.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setConfirmCleanup(false)}>
            Cancelar
          </Button>
          <Button color="error" variant="contained" onClick={cleanupDone}>
            Sí, eliminar
          </Button>
        </DialogActions>
      </Dialog>
      {/* Menús de clasificación para el compositor de tarjeta */}
      <Menu
        anchorEl={cardProjAnchor}
        open={Boolean(cardProjAnchor)}
        onClose={() => setCardProjAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 190, maxHeight: 280, borderRadius: 2 } } }}
      >
        <MenuItem
          selected={effectiveCardProjId === null}
          onClick={() => {
            setCardProjectId(null)
            setCardProjAnchor(null)
          }}
        >
          <ListItemIcon>
            <FolderOffOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Sin proyecto" />
          {effectiveCardProjId === null ? <CheckIcon fontSize="small" sx={{ ml: 1 }} /> : null}
        </MenuItem>
        <Divider />
        {projects
          .filter((p) => !p.archived)
          .map((p) => (
            <MenuItem
              key={p.id}
              selected={effectiveCardProjId === p.id}
              onClick={() => {
                setCardProjectId(p.id)
                setCardProjAnchor(null)
              }}
            >
              <ListItemIcon>
                <Box
                  sx={{
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    bgcolor: p.color,
                  }}
                />
              </ListItemIcon>
              <ListItemText primary={p.name} />
              {effectiveCardProjId === p.id ? <CheckIcon fontSize="small" sx={{ ml: 1 }} /> : null}
            </MenuItem>
          ))}
      </Menu>

      <Menu
        anchorEl={cardPrioAnchor}
        open={Boolean(cardPrioAnchor)}
        onClose={() => setCardPrioAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 160, borderRadius: 2 } } }}
      >
        {PRIORITIES.map((p) => (
          <MenuItem
            key={p}
            selected={effectiveCardPriority === p}
            onClick={() => {
              setCardPriority(p)
              setCardPrioAnchor(null)
            }}
          >
            <ListItemIcon>
              <FlagIcon fontSize="small" sx={{ color: PRIORITY_COLOR[p] }} />
            </ListItemIcon>
            <ListItemText
              primary={
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: effectiveCardPriority === p ? 700 : 500,
                    color: PRIORITY_COLOR[p],
                  }}
                >
                  {PRIORITY_LABEL[p]}
                </Typography>
              }
            />
            {effectiveCardPriority === p ? <CheckIcon fontSize="small" sx={{ ml: 1 }} /> : null}
          </MenuItem>
        ))}
      </Menu>

      <Menu
        anchorEl={cardDateAnchor}
        open={Boolean(cardDateAnchor)}
        onClose={() => setCardDateAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 200, borderRadius: 2, p: 0.5 } } }}
      >
        <MenuItem
          onClick={() => {
            setCardDueAt(new Date().toISOString())
            setCardDateAnchor(null)
          }}
        >
          <ListItemIcon>
            <CalendarTodayOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="Hoy"
            secondary={format(new Date(), 'EEEE d MMM', { locale: es })}
          />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setCardDueAt(addDays(new Date(), 1).toISOString())
            setCardDateAnchor(null)
          }}
        >
          <ListItemIcon>
            <CalendarTodayOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="Mañana"
            secondary={format(addDays(new Date(), 1), 'EEEE d MMM', { locale: es })}
          />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setCardDueAt(addDays(new Date(), 3).toISOString())
            setCardDateAnchor(null)
          }}
        >
          <ListItemIcon>
            <CalendarTodayOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="En 3 días"
            secondary={format(addDays(new Date(), 3), 'EEEE d MMM', { locale: es })}
          />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setCardDueAt(addDays(new Date(), 7).toISOString())
            setCardDateAnchor(null)
          }}
        >
          <ListItemIcon>
            <CalendarTodayOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="Próxima semana"
            secondary={format(addDays(new Date(), 7), 'EEEE d MMM', { locale: es })}
          />
        </MenuItem>
        <Divider sx={{ my: 0.5 }} />
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
            Elegir otra fecha:
          </Typography>
          <TextField
            type="date"
            size="small"
            fullWidth
            slotProps={{
              input: {
                sx: { fontSize: '0.8125rem' },
              },
            }}
            onChange={(e) => {
              if (e.target.value) {
                const picked = new Date(e.target.value + 'T09:00:00')
                setCardDueAt(picked.toISOString())
                setCardDateAnchor(null)
              }
            }}
          />
        </Box>
        {effectiveCardDueAt ? (
          <>
            <Divider sx={{ my: 0.5 }} />
            <MenuItem
              onClick={() => {
                setCardDueAt(null)
                setCardDateAnchor(null)
              }}
              sx={{ color: 'error.main' }}
            >
              <ListItemText primary="Quitar fecha" />
            </MenuItem>
          </>
        ) : null}
      </Menu>
    </Box>
  )
}

export function Board() {
  const theme = useTheme()
  const {
    tasks,
    projects,
    moveTask,
    updateTask,
    toggleDone,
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
  const [tagFilter, setTagFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<Priority | ''>('')
  const [dueFilter, setDueFilter] = useState<'' | 'overdue' | 'today' | 'week' | 'nodue'>('')

  // Modo de etiquetas Trello
  const [labelsMode, setLabelsMode] = useLabelsMode()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const allTags = useMemo(() => [...new Set(tasks.flatMap((t) => t.tags))].sort(), [tasks])

  const hasActiveFilters = Boolean(
    searchQuery.trim() || projectFilter || tagFilter || priorityFilter || dueFilter,
  )

  const clearAllFilters = () => {
    setSearchQuery('')
    setProjectFilter('')
    setTagFilter('')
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
      const activeProjectIds = new Set(projects.filter((p) => !p.archived).map((p) => p.id))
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
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: 0,
        height: '100%',
        width: '100%',
        gap: 1.25,
      }}
    >
      {/* Barra de Filtros y Comandos estilo Engineering Command Deck */}
      <Box
        sx={{
          p: 1.25,
          px: 1.75,
          borderRadius: `${COMPONENT.radiusCard}px`,
          bgcolor: (t) => (t.palette.mode === 'dark' ? alpha(t.palette.background.paper, 0.45) : '#ffffff'),
          border: '1px solid',
          borderColor: 'divider',
          boxShadow: (t) => (t.palette.mode === 'dark' ? 'none' : COMPONENT.shadowLight.card),
        }}
      >
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.25} alignItems={{ lg: 'center' }}>
          {/* Buscador de texto instantáneo con atajo / */}
          <TextField
            inputRef={searchInputRef}
            size="small"
            placeholder="Buscar tarjetas o #etiqueta..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                endAdornment: searchQuery ? (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setSearchQuery('')}>
                      <ClearIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
            sx={{ flex: { lg: 1 }, minWidth: { md: 220 } }}
          />

          {/* Filtro de Proyecto */}
          <TextField
            select
            size="small"
            label="Proyecto"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            slotProps={{
              select: { displayEmpty: true },
              inputLabel: { shrink: true },
            }}
            sx={{ minWidth: 155 }}
          >
            <MenuItem value="">Todos los proyectos</MenuItem>
            {projects.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                <Box
                  component="span"
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '2px',
                    bgcolor: p.color,
                    display: 'inline-block',
                    mr: 1,
                  }}
                />
                {p.name}
              </MenuItem>
            ))}
          </TextField>

          {/* Selector de Carriles (Swimlanes) */}
          <TextField
            select
            size="small"
            label="Carriles"
            value={swimlaneMode}
            onChange={(e) => handleSetSwimlaneMode(e.target.value as SwimlaneMode)}
            slotProps={{
              select: { displayEmpty: true },
              inputLabel: { shrink: true },
            }}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="none">Sin carriles</MenuItem>
            <MenuItem value="project">Por Proyecto</MenuItem>
            <MenuItem value="priority">Por Prioridad</MenuItem>
          </TextField>

          {/* Chips de Prioridad */}
          <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
            {PRIORITIES.map((pr) => {
              const isSelected = priorityFilter === pr
              const prioTextColor =
                theme.palette.mode === 'dark'
                  ? PRIORITY_TEXT_TOKEN.dark[pr]
                  : PRIORITY_TEXT_TOKEN.light[pr]
              return (
                <Chip
                  key={pr}
                  size="small"
                  label={PRIORITY_LABEL[pr]}
                  variant={isSelected ? 'filled' : 'outlined'}
                  onClick={() => setPriorityFilter(isSelected ? '' : pr)}
                  sx={{
                    cursor: 'pointer',
                    fontSize: '0.6875rem',
                    height: 24,
                    fontWeight: 600,
                    borderColor: isSelected ? 'transparent' : alpha(PRIORITY_COLOR[pr], 0.35),
                    color: isSelected ? '#fff' : prioTextColor,
                    bgcolor: isSelected ? PRIORITY_COLOR[pr] : alpha(PRIORITY_COLOR[pr], 0.08),
                  }}
                />
              )
            })}
          </Stack>

          {/* Filtros rápidos de Fecha */}
          <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
            <Chip
              size="small"
              label="Vencidas"
              onClick={() => setDueFilter(dueFilter === 'overdue' ? '' : 'overdue')}
              sx={{
                cursor: 'pointer',
                fontSize: '0.6875rem',
                height: 24,
                fontWeight: 600,
                bgcolor: dueFilter === 'overdue' ? 'error.main' : (t) => alpha(t.palette.error.main, 0.08),
                color: dueFilter === 'overdue' ? '#fff' : (t) => (t.palette.mode === 'dark' ? t.palette.error.light : t.palette.error.dark),
                borderColor: dueFilter === 'overdue' ? 'transparent' : (t) => alpha(t.palette.error.main, 0.35),
                border: '1px solid',
              }}
            />
            <Chip
              size="small"
              label="Hoy"
              onClick={() => setDueFilter(dueFilter === 'today' ? '' : 'today')}
              sx={{
                cursor: 'pointer',
                fontSize: '0.6875rem',
                height: 24,
                fontWeight: 600,
                bgcolor: dueFilter === 'today' ? 'warning.main' : (t) => alpha(t.palette.warning.main, 0.08),
                color: dueFilter === 'today' ? '#fff' : (t) => (t.palette.mode === 'dark' ? t.palette.warning.light : t.palette.warning.dark),
                borderColor: dueFilter === 'today' ? 'transparent' : (t) => alpha(t.palette.warning.main, 0.35),
                border: '1px solid',
              }}
            />
          </Stack>

          {/* Toggle de etiquetas detalladas / compactas */}
          <Tooltip title={labelsMode === 'expanded' ? 'Cambiar a etiquetas compactas' : 'Cambiar a etiquetas detalladas'}>
            <IconButton
              size="small"
              onClick={() => setLabelsMode(labelsMode === 'expanded' ? 'compact' : 'expanded')}
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: `${COMPONENT.radiusButton}px`,
                p: 0.5,
              }}
            >
              {labelsMode === 'expanded' ? <ViewHeadlineIcon fontSize="small" /> : <ViewStreamIcon fontSize="small" />}
            </IconButton>
          </Tooltip>

          {/* Botón limpiar filtros */}
          {hasActiveFilters ? (
            <Button
              size="small"
              variant="outlined"
              color="warning"
              startIcon={<FilterListIcon />}
              onClick={clearAllFilters}
              sx={{
                whiteSpace: 'nowrap',
                height: 28,
                fontSize: '0.75rem',
                borderRadius: `${COMPONENT.radiusButton}px`,
              }}
            >
              Limpiar
            </Button>
          ) : null}

          {/* Contador de telemetría */}
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              px: 1,
              py: 0.3,
              borderRadius: `${COMPONENT.radiusChip}px`,
              bgcolor: (t) => alpha(t.palette.text.secondary, 0.08),
              ml: { lg: 'auto' },
              flexShrink: 0,
            }}
          >
            <Typography
              variant="caption"
              sx={{
                fontFamily: mono,
                fontVariantNumeric: 'tabular-nums',
                fontFeatureSettings: '"tnum" 1',
                fontWeight: 600,
                color: 'text.secondary',
                fontSize: '0.75rem',
                whiteSpace: 'nowrap',
              }}
            >
              {visible.length} / {totalRootTasks}
            </Typography>
          </Box>
        </Stack>
      </Box>

      {/* Estado vacío si no hay coincidencias con los filtros */}
      {visible.length === 0 ? (
        <Card sx={{ borderRadius: 2 }}>
          <EmptyState
            icon={<FilterListIcon fontSize="inherit" />}
            title="No hay tarjetas con estos filtros"
            description="Intenta cambiar los términos de búsqueda o haz clic en 'Limpiar filtros' para ver todas las tarjetas."
            action={
              <Button variant="outlined" size="small" onClick={clearAllFilters} startIcon={<FilterListIcon />}>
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
            <Box
              sx={{
                display: 'flex',
                gap: 1.5,
                overflowX: 'auto',
                overflowY: 'hidden',
                alignItems: 'stretch',
                flex: 1,
                minHeight: 0,
                height: '100%',
                px: 0.5,
                pt: 0.25,
                pb: 0.5,
                '&::-webkit-scrollbar': { height: 8 },
                '&::-webkit-scrollbar-track': {
                  bgcolor: (t) =>
                    t.palette.mode === 'dark'
                      ? alpha(t.palette.common.white, 0.03)
                      : alpha(t.palette.common.black, 0.03),
                  borderRadius: 4,
                },
                '&::-webkit-scrollbar-thumb': {
                  bgcolor: (t) =>
                    t.palette.mode === 'dark'
                      ? alpha(t.palette.common.white, 0.16)
                      : alpha(t.palette.common.black, 0.16),
                  borderRadius: 4,
                  '&:hover': {
                    bgcolor: (t) =>
                      t.palette.mode === 'dark'
                        ? alpha(t.palette.common.white, 0.28)
                        : alpha(t.palette.common.black, 0.28),
                  },
                },
              }}
            >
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
            </Box>
          ) : (
            <Stack spacing={2} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pr: 0.5, pb: 1 }}>
              {swimlanes.map((lane) => {
                const isLaneCollapsed = Boolean(collapsedLanes[lane.key])
                return (
                  <Box
                    key={lane.key}
                    sx={{
                      p: 1.5,
                      borderRadius: `${COMPONENT.radiusCard}px`,
                      bgcolor: (t) =>
                        t.palette.mode === 'dark'
                          ? alpha(t.palette.background.paper, 0.4)
                          : alpha(t.palette.action.hover, 0.5),
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    {/* Encabezado del carril horizontal */}
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={1.25}
                      onClick={() => toggleCollapseLane(lane.key)}
                      sx={{
                        cursor: 'pointer',
                        userSelect: 'none',
                        pb: isLaneCollapsed ? 0 : 1.25,
                        borderBottom: isLaneCollapsed ? 'none' : '1px solid',
                        borderColor: 'divider',
                        '&:hover': { opacity: 0.85 },
                      }}
                    >
                      <IconButton size="small">
                        <motion.div
                          animate={{ rotate: isLaneCollapsed ? -90 : 0 }}
                          transition={{ type: 'spring', stiffness: 350, damping: 24 }}
                          style={{ display: 'inline-flex', alignItems: 'center' }}
                        >
                          <ExpandLessIcon fontSize="small" />
                        </motion.div>
                      </IconButton>
                      {lane.color ? (
                        <Box
                          sx={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            bgcolor: lane.color,
                          }}
                        />
                      ) : null}
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>
                        {lane.title}
                      </Typography>
                      <Chip
                        size="small"
                        label={lane.tasks.length}
                        sx={{
                          fontFamily: mono,
                          fontSize: '0.6875rem',
                          height: 20,
                          fontWeight: 600,
                        }}
                      />
                    </Stack>

                    {/* Columnas del carril */}
                    <AnimatePresence initial={false}>
                      {!isLaneCollapsed && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] as const }}
                          style={{ overflow: 'hidden' }}
                        >
                          <Box
                            sx={{
                              display: 'flex',
                              gap: 1.5,
                              overflowX: 'auto',
                              alignItems: 'flex-start',
                              pt: 1.5,
                            }}
                          >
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
                          </Box>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Box>
                )
              })}
            </Stack>
          )}

          <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
            {activeTask ? (
              <Box sx={{ width: { xs: 280, sm: 300, md: 320 }, cursor: 'grabbing', filter: 'drop-shadow(0 14px 28px rgba(0,0,0,0.22))' }}>
                <TaskCard task={activeTask} onOpen={openTask} />
              </Box>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}
    </Box>
  )
}
