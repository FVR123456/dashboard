import { memo, useMemo, useState } from 'react'
import { addDays } from 'date-fns'
import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import Collapse from '@mui/material/Collapse'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { Stack, Typography } from '@/components/ui'
import Tooltip from '@mui/material/Tooltip'
import { alpha } from '@mui/material/styles'
import CheckBoxOutlinedIcon from '@mui/icons-material/CheckBoxOutlined'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import EventIcon from '@mui/icons-material/Event'
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined'
import MoreHorizIcon from '@mui/icons-material/MoreHoriz'
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined'
import { DueChip, MonoText, PriorityDot, ProjectChip, RecurrenceChip, StatusChip } from '@/components/ui/bits'
import { CardQuickEdit } from './CardQuickEdit'
import { useAuth, useData } from '@/hooks'
import { formatMinutes } from '@/domain/metrics'
import { useCardMeta } from '@/domain/cardMeta'
import { COMPONENT, PRIORITY_COLOR, mono } from '@/theme'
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

  const [hovered, setHovered] = useState(false)
  const [quickEditOpen, setQuickEditOpen] = useState(false)
  const [snoozeAnchor, setSnoozeAnchor] = useState<HTMLElement | null>(null)
  const [priorityAnchor, setPriorityAnchor] = useState<HTMLElement | null>(null)
  const [moreAnchor, setMoreAnchor] = useState<HTMLElement | null>(null)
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
      const d = addDays(new Date(), daysFromNow)
      d.setHours(9, 0, 0, 0)
      updateTask(task.id, { dueAt: d.toISOString() })
    }
    setSnoozeAnchor(null)
  }

  const handleSetPriority = (priority: Priority) => {
    updateTask(task.id, { priority })
    setPriorityAnchor(null)
  }

  return (
    <Box
      sx={{
        borderRadius: `${COMPONENT.radiusButton + 2}px`,
        position: 'relative',
        border: '1px solid',
        borderColor: 'transparent',
        bgcolor: 'transparent',
        transition: `transform ${COMPONENT.transitionNormal}, box-shadow ${COMPONENT.transitionNormal}, background-color ${COMPONENT.transitionNormal}, border-color ${COMPONENT.transitionNormal}`,
        '&:hover': {
          bgcolor: (t) => (t.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.03)'),
          transform: 'translateY(-2px)',
          boxShadow: (t) =>
            t.palette.mode === 'dark'
              ? '0 6px 20px -2px rgba(0, 0, 0, 0.6), 0 0 14px -3px rgba(56, 189, 248, 0.18)'
              : '0 6px 16px -2px rgba(15, 23, 42, 0.08), 0 1px 3px rgba(15, 23, 42, 0.04)',
          borderColor: (t) => (t.palette.mode === 'dark' ? 'rgba(56, 189, 248, 0.25)' : 'rgba(16, 6, 159, 0.16)'),
        },
        '&:hover .row-actions, &:focus-within .row-actions': { opacity: 1 },
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Barra de Prioridad Indicadora (6px de ancho con bordes redondeados limpios) */}
      <Box
        sx={{
          position: 'absolute',
          top: 6,
          bottom: 6,
          insetInlineStart: 4,
          width: 6,
          borderRadius: `${COMPONENT.radiusChip}px`,
          bgcolor: PRIORITY_COLOR[task.priority],
          transition: `background-color ${COMPONENT.transitionFast}`,
          zIndex: 1,
        }}
      />
      {coverColor ? (
        <Box
          sx={{
            position: 'absolute',
            top: 6,
            bottom: 6,
            insetInlineStart: 12,
            width: 3,
            borderRadius: '2px',
            bgcolor: coverColor,
          }}
        />
      ) : null}

      <Box
        onClick={handleActivate}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          pl: coverColor ? 2.5 : 2,
          pr: 1,
          py: dense ? 0.5 : 0.85,
          cursor: 'pointer',
          minHeight: dense ? 36 : 44,
          '@media (pointer: coarse)': {
            minHeight: 48,
          },
        }}
      >
        <Checkbox
          size="small"
          checked={Boolean(task.completedAt)}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggleDone(task.id)}
          slotProps={{ input: { 'aria-label': `Completar ${task.title}` } }}
          sx={{
            p: 0.5,
            '@media (pointer: coarse)': {
              p: 1.25,
            },
          }}
        />

        {selectable ? (
          <Checkbox
            size="small"
            checked={selected}
            onClick={(e) => e.stopPropagation()}
            onChange={() => onToggleSelect?.(task.id)}
            slotProps={{ input: { 'aria-label': `Seleccionar ${task.title}` } }}
            sx={{
              p: 0.5,
              '@media (pointer: coarse)': {
                p: 1.25,
              },
            }}
          />
        ) : null}

        <Tooltip title={`Prioridad: ${PRIORITY_LABEL[task.priority]} (clic para cambiar)`}>
          <Box
            role="button"
            tabIndex={0}
            aria-label={`Prioridad: ${PRIORITY_LABEL[task.priority]}. Clic para cambiar`}
            onClick={(e) => {
              e.stopPropagation()
              setPriorityAnchor(e.currentTarget)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                e.stopPropagation()
                setPriorityAnchor(e.currentTarget)
              }
            }}
            sx={{
              p: 0.5,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              borderRadius: `${COMPONENT.radiusChip}px`,
              '@media (pointer: coarse)': {
                p: 1.25,
              },
              '&:focus-visible': {
                outline: (t) => `2px solid ${t.palette.primary.main}`,
                outlineOffset: 1,
              },
            }}
          >
            <PriorityDot priority={task.priority} />
          </Box>
        </Tooltip>

        <Typography
          role="button"
          tabIndex={0}
          aria-label={task.title}
          onClick={(e) => {
            e.stopPropagation()
            handleActivate()
          }}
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
          variant="body2"
          sx={{
            flex: '1 1 auto',
            minWidth: { xs: 90, sm: 130 },
            fontWeight: 500,
            textDecoration: task.completedAt ? 'line-through' : 'none',
            color: task.completedAt ? 'text.secondary' : 'text.primary',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            cursor: 'pointer',
            borderRadius: `${COMPONENT.radiusChip}px`,
            px: 0.5,
            py: 0.25,
            mx: -0.5,
            '&:focus-visible': {
              outline: (t) => `2px solid ${t.palette.primary.main}`,
              outlineOffset: 1,
            },
          }}
          title={task.title}
        >
          {task.title}
        </Typography>

        {/* Subtask Badge estilo Things 3 / Linear */}
        {subtaskTotal > 0 ? (
          <Tooltip title={`${subtaskDone} de ${subtaskTotal} subtareas (clic para desplegar)`}>
            <Box
              role="button"
              tabIndex={0}
              aria-label={`${subtaskDone} de ${subtaskTotal} subtareas. Clic para desplegar`}
              onClick={(e) => {
                e.stopPropagation()
                setExpandedSubtasks((v) => !v)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  e.stopPropagation()
                  setExpandedSubtasks((v) => !v)
                }
              }}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.35,
                px: 0.75,
                py: 0.2,
                borderRadius: `${COMPONENT.radiusChip}px`,
                cursor: 'pointer',
                bgcolor: (t) => (allSubtasksDone ? t.palette.success.main : t.palette.action.hover),
                color: (t) => (allSubtasksDone ? t.palette.common.white : t.palette.text.secondary),
                fontSize: '0.6875rem',
                fontWeight: 600,
                border: '1px solid',
                borderColor: allSubtasksDone ? 'transparent' : 'divider',
                transition: `all ${COMPONENT.transitionFast}`,
                flexShrink: 0,
                '&:hover': {
                  bgcolor: (t) => (allSubtasksDone ? t.palette.success.dark : t.palette.action.selected),
                },
                '&:focus-visible': {
                  outline: (t) => `2px solid ${t.palette.primary.main}`,
                  outlineOffset: 1,
                },
              }}
            >
              <CheckBoxOutlinedIcon sx={{ fontSize: 13 }} />
              <MonoText sx={{ fontSize: '0.6875rem', fontWeight: 600 }}>
                {subtaskDone}/{subtaskTotal}
              </MonoText>
            </Box>
          </Tooltip>
        ) : null}

        {/* Metadatos (Etiquetas, Tiempo, Proyecto, Vencimiento, Estado) */}
        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0, minWidth: 0 }}>
          {!dense &&
            task.tags.slice(0, 2).map((tag) => (
              <Typography
                key={tag}
                variant="caption"
                sx={{
                  color: 'text.secondary',
                  px: 0.75,
                  py: 0.15,
                  borderRadius: `${COMPONENT.radiusChip}px`,
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: (t) => (t.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.04)'),
                  fontFamily: mono,
                  fontSize: '0.6875rem',
                  fontWeight: 500,
                  display: { xs: 'none', xl: 'inline-block' },
                  flexShrink: 0,
                }}
              >
                #{tag}
              </Typography>
            ))}

          {!dense && task.spentMin > 0 ? (
            <Stack
              direction="row"
              spacing={0.25}
              alignItems="center"
              sx={{ color: 'text.secondary', display: { xs: 'none', lg: 'flex' } }}
            >
              <TimerOutlinedIcon sx={{ fontSize: 13 }} />
              <MonoText sx={{ fontSize: '0.6875rem' }}>{formatMinutes(task.spentMin)}</MonoText>
            </Stack>
          ) : null}

          {!dense && task.recurrence ? (
            <Box sx={{ display: { xs: 'none', md: 'block' } }}>
              <RecurrenceChip recurrence={task.recurrence} />
            </Box>
          ) : null}

          <ProjectChip project={projectById(task.projectId)} />

          {task.dueAt ? (
            <Tooltip title="Clic para reprogramar">
              <Box
                role="button"
                tabIndex={0}
                aria-label="Reprogramar fecha de vencimiento"
                onClick={(e) => {
                  e.stopPropagation()
                  setSnoozeAnchor(e.currentTarget)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    setSnoozeAnchor(e.currentTarget)
                  }
                }}
                sx={{
                  display: 'inline-flex',
                  borderRadius: `${COMPONENT.radiusChip}px`,
                  cursor: 'pointer',
                  '&:focus-visible': {
                    outline: (t) => `2px solid ${t.palette.primary.main}`,
                    outlineOffset: 1,
                  },
                }}
              >
                <DueChip dueAt={task.dueAt} completedAt={task.completedAt} />
              </Box>
            </Tooltip>
          ) : null}

          {showStatus ? (
            <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
              <StatusChip status={task.status} />
            </Box>
          ) : null}

          {/* Botón de acciones contextuales para pantallas táctiles / móviles */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, flexShrink: 0 }}>
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation()
                setMoreAnchor(e.currentTarget)
              }}
              aria-label={`Acciones para ${task.title}`}
              sx={{
                p: 0.5,
                '@media (pointer: coarse)': {
                  minWidth: 44,
                  minHeight: 44,
                  p: 1.25,
                },
              }}
            >
              <MoreHorizIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Box>

          {/* Acciones Rápidas en Hover para escritorio estilo Linear */}
          <Stack
            direction="row"
            spacing={0.25}
            className="row-actions"
            sx={{
              display: { xs: 'none', md: 'flex' },
              opacity: hovered ? 1 : 0,
              transition: `opacity ${COMPONENT.transitionFast}`,
              ml: 0.5,
              '&:focus-within': { opacity: 1 },
            }}
          >
            {/* Replanificar rápido */}
            <Tooltip title="Replanificar fecha">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation()
                  setSnoozeAnchor(e.currentTarget)
                }}
                aria-label="Replanificar"
                sx={{ p: 0.4 }}
              >
                <EventIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>

            {/* Prioridad rápida */}
            <Tooltip title="Cambiar prioridad">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation()
                  setPriorityAnchor(e.currentTarget)
                }}
                aria-label="Cambiar prioridad"
                sx={{ p: 0.4 }}
              >
                <FlagOutlinedIcon sx={{ fontSize: 16, color: PRIORITY_COLOR[task.priority] }} />
              </IconButton>
            </Tooltip>

            {/* Edición rápida popover */}
            <Tooltip title="Edición rápida (E)">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation()
                  setQuickEditOpen(true)
                }}
                aria-label="Edición rápida"
                sx={{ p: 0.4 }}
              >
                <EditOutlinedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>

            {/* Duplicar tarea */}
            <Tooltip title="Duplicar tarea">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation()
                  duplicateTask(task.id)
                }}
                aria-label="Duplicar"
                sx={{ p: 0.4 }}
              >
                <ContentCopyIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>

            {/* Eliminar tarea */}
            <Tooltip title="Eliminar (Shift+Backspace)">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation()
                  deleteTask(task.id)
                }}
                aria-label="Eliminar"
                sx={{ p: 0.4, color: 'text.secondary', '&:hover': { color: 'error.main' } }}
              >
                <DeleteIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>

      {/* Mini-checklist desplegable interactivo dentro de la fila */}
      <Collapse in={expandedSubtasks}>
        <Box
          onClick={(e) => e.stopPropagation()}
          sx={{
            px: 4.5,
            py: 1,
            bgcolor: (t) => alpha(t.palette.primary.main, 0.03),
            borderTop: '1px dashed',
            borderColor: 'divider',
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
            Subtareas ({subtaskDone}/{subtaskTotal})
          </Typography>
          <Stack spacing={0.25}>
            {subtasks.map((st) => (
              <Stack key={st.id} direction="row" alignItems="center" spacing={0.5}>
                <Checkbox
                  size="small"
                  checked={Boolean(st.completedAt)}
                  onChange={() => toggleDone(st.id)}
                  slotProps={{ input: { 'aria-label': `Completar subtarea ${st.title}` } }}
                  sx={{
                    p: 0.25,
                    '@media (pointer: coarse)': {
                      p: 1,
                    },
                  }}
                />
                <Typography
                  variant="body2"
                  sx={{
                    fontSize: '0.8125rem',
                    textDecoration: st.completedAt ? 'line-through' : 'none',
                    color: st.completedAt ? 'text.secondary' : 'text.primary',
                  }}
                >
                  {st.title}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Box>
      </Collapse>

      {/* Menú de replanificación rápida */}
      <Menu
        anchorEl={snoozeAnchor}
        open={Boolean(snoozeAnchor)}
        onClose={() => setSnoozeAnchor(null)}
      >
        <MenuItem onClick={() => handleSnooze(0)}>Hoy</MenuItem>
        <MenuItem onClick={() => handleSnooze(1)}>Mañana</MenuItem>
        <MenuItem onClick={() => handleSnooze(3)}>En 3 días</MenuItem>
        <MenuItem onClick={() => handleSnooze(7)}>La próxima semana</MenuItem>
        <MenuItem onClick={() => handleSnooze(null)}>Quitar fecha de vencimiento</MenuItem>
      </Menu>

      {/* Menú rápido de prioridad */}
      <Menu
        anchorEl={priorityAnchor}
        open={Boolean(priorityAnchor)}
        onClose={() => setPriorityAnchor(null)}
      >
        {PRIORITIES.map((p) => (
          <MenuItem key={p} onClick={() => handleSetPriority(p)}>
            <Box
              sx={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                bgcolor: PRIORITY_COLOR[p],
                mr: 1.5,
              }}
            />
            {PRIORITY_LABEL[p]}
          </MenuItem>
        ))}
      </Menu>

      {/* Menú contextual móvil para pantallas táctiles */}
      <Menu
        anchorEl={moreAnchor}
        open={Boolean(moreAnchor)}
        onClose={() => setMoreAnchor(null)}
        onClick={(e) => e.stopPropagation()}
        slotProps={{
          paper: {
            sx: {
              minWidth: 190,
              borderRadius: `${COMPONENT.radiusButton + 2}px`,
            },
          },
        }}
      >
        <MenuItem
          onClick={() => {
            const anchor = moreAnchor
            setMoreAnchor(null)
            setSnoozeAnchor(anchor)
          }}
        >
          <ListItemIcon>
            <EventIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Replanificar" />
        </MenuItem>
        <MenuItem
          onClick={() => {
            const anchor = moreAnchor
            setMoreAnchor(null)
            setPriorityAnchor(anchor)
          }}
        >
          <ListItemIcon>
            <FlagOutlinedIcon fontSize="small" sx={{ color: PRIORITY_COLOR[task.priority] }} />
          </ListItemIcon>
          <ListItemText primary="Cambiar prioridad" />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMoreAnchor(null)
            setQuickEditOpen(true)
          }}
        >
          <ListItemIcon>
            <EditOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Edición rápida" />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMoreAnchor(null)
            duplicateTask(task.id)
          }}
        >
          <ListItemIcon>
            <ContentCopyIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Duplicar" />
        </MenuItem>
        <Divider sx={{ my: 0.5 }} />
        <MenuItem
          onClick={() => {
            setMoreAnchor(null)
            deleteTask(task.id)
          }}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon sx={{ color: 'error.main' }}>
            <DeleteIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Eliminar" />
        </MenuItem>
      </Menu>

      {/* Popover de edición rápida */}
      <CardQuickEdit
        task={task}
        open={quickEditOpen}
        onClose={() => setQuickEditOpen(false)}
      />
    </Box>
  )
}

export const TaskRow = memo(TaskRowBase)
