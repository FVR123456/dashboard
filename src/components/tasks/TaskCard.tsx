import { memo, useEffect, useMemo, useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import Checkbox from '@mui/material/Checkbox'
import Collapse from '@mui/material/Collapse'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import { Stack, Typography } from '@/components/ui'
import Tooltip from '@mui/material/Tooltip'
import { alpha, darken } from '@mui/material/styles'
import AccessTimeIcon from '@mui/icons-material/AccessTime'
import CheckBoxOutlinedIcon from '@mui/icons-material/CheckBoxOutlined'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import KeyboardOutlinedIcon from '@mui/icons-material/KeyboardOutlined'
import NotesIcon from '@mui/icons-material/Notes'
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined'
import { DueChip, Kbd, MonoText, ProjectChip, RecurrenceChip } from '@/components/ui/bits'
import { CardQuickEdit } from './CardQuickEdit'
import { useAuth, useData } from '@/hooks'
import { formatMinutes } from '@/domain/metrics'
import { daysSinceUpdate, isStale } from '@/domain/cardAging'
import { useCardMeta, useLabelsMode } from '@/domain/cardMeta'
import { getTagColors } from '@/utils/tagColors'
import { COMPONENT, PRIORITY_COLOR } from '@/theme'
import { PRIORITIES, PRIORITY_LABEL, STATUSES, type Task } from '@/types'

const TAG_PALETTE = [
  '#0F766E',
  '#2563EB',
  '#7C3AED',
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
      if (key === 'e') {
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
        const next = STATUSES[(STATUSES.indexOf(task.status) + 1) % STATUSES.length]
        updateTask(task.id, { status: next, completedAt: next === 'done' ? new Date().toISOString() : null })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hovered, task.id, task.priority, task.status, updateTask, toggleDone])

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
        sx={{
          p: 1.25,
          pl: 1.85,
          cursor: 'pointer',
          position: 'relative',
          flexShrink: 0,
          overflow: 'hidden',
          borderRadius: `${COMPONENT.radiusCard}px`,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: (t) => (t.palette.mode === 'dark' ? alpha(t.palette.background.paper, 0.85) : 'background.paper'),
          boxShadow: (t) => (t.palette.mode === 'dark' ? COMPONENT.shadowDark.card : COMPONENT.shadowLight.card),
          transition: `transform ${COMPONENT.transitionNormal}, box-shadow ${COMPONENT.transitionNormal}, border-color ${COMPONENT.transitionNormal}`,
          '&:hover': {
            borderColor: (t) => (t.palette.mode === 'dark' ? 'rgba(56, 189, 248, 0.40)' : 'rgba(16, 6, 159, 0.28)'),
            boxShadow: (t) =>
              t.palette.mode === 'dark' ? COMPONENT.shadowDark.cardHover : COMPONENT.shadowLight.cardHover,
            transform: transform ? undefined : 'translateY(-1px)',
          },
          '&:hover .card-actions': { opacity: 1 },
        }}
        onClick={() => onOpen(task.id)}
      >
        {/* Barra de Prioridad Indicadora (6px de ancho con bordes redondeados limpios) */}
        <Box
          sx={{
            position: 'absolute',
            top: coverColor ? 14 : 6,
            bottom: 6,
            insetInlineStart: 4,
            width: 6,
            borderRadius: `${COMPONENT.radiusChip}px`,
            bgcolor: PRIORITY_COLOR[task.priority],
            transition: `background-color ${COMPONENT.transitionFast}`,
            zIndex: 1,
          }}
        />

        {/* Portada / Cover Bar de Trello */}
        {coverColor ? (
          <Box
            sx={{
              height: 4,
              bgcolor: coverColor,
              borderRadius: `${COMPONENT.radiusChip}px`,
              mb: 1,
              width: '100%',
            }}
          />
        ) : null}

        {/* Fila del Título y Acciones rápidas (Lápiz, Atajos y Drag Handle) */}
        <Stack direction="row" spacing={0.5} alignItems="flex-start">
          <Tooltip title={task.completedAt ? 'Marcar como pendiente (Espacio)' : 'Completar tarea (Espacio)'}>
            <Checkbox
              size="small"
              checked={Boolean(task.completedAt)}
              onClick={(e) => e.stopPropagation()}
              onChange={() => toggleDone(task.id)}
              slotProps={{ input: { 'aria-label': `Completar ${task.title}` } }}
              sx={{ mt: -0.5, ml: -0.5 }}
            />
          </Tooltip>
          <Typography
            variant="body2"
            sx={{
              flex: 1,
              fontWeight: 500,
              lineHeight: 1.4,
              overflowWrap: 'break-word',
              wordBreak: 'break-word',
              textDecoration: task.completedAt ? 'line-through' : 'none',
              color: task.completedAt ? 'text.secondary' : 'text.primary',
            }}
          >
            {task.title}
          </Typography>

          <Stack direction="row" spacing={0.2} className="card-actions" sx={{ opacity: 0, transition: 'opacity 150ms ease' }}>
            <Tooltip
              title={
                <Box sx={{ p: 0.5 }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                    Atajos al pasar el cursor:
                  </Typography>
                  <Stack spacing={0.4}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <Kbd>E</Kbd>
                      <Typography variant="caption">Edición rápida</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <Kbd>P</Kbd>
                      <Typography variant="caption">Cambiar prioridad</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <Kbd>Espacio</Kbd>
                      <Typography variant="caption">Completar / Desmarcar</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <Kbd>S</Kbd>
                      <Typography variant="caption">Mover a siguiente columna</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.35 }}>
                        <Kbd>Shift</Kbd>
                        <Typography component="span" sx={{ fontSize: '0.6875rem', color: 'text.secondary', lineHeight: 1 }}>
                          +
                        </Typography>
                        <Kbd>⌫</Kbd>
                      </Box>
                      <Typography variant="caption">Eliminar</Typography>
                    </Box>
                  </Stack>
                </Box>
              }
            >
              <IconButton
                size="small"
                aria-label="Ver atajos de teclado"
                onClick={(e) => e.stopPropagation()}
                sx={{
                  p: 0.35,
                  color: 'text.secondary',
                  '&:focus-visible': { opacity: 1 },
                }}
              >
                <KeyboardOutlinedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>

            <Tooltip title="Edición rápida (E)">
              <IconButton
                size="small"
                aria-label="Edición rápida"
                onClick={(e) => {
                  e.stopPropagation()
                  setQuickEditOpen(true)
                }}
                sx={{
                  p: 0.35,
                  '&:focus-visible': { opacity: 1 },
                }}
              >
                <EditOutlinedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>

            <Tooltip title="Arrastrar">
              <IconButton
                size="small"
                className="drag-handle"
                aria-label="Reordenar tarea"
                {...attributes}
                {...listeners}
                onClick={(e) => e.stopPropagation()}
                sx={{
                  p: 0.35,
                  cursor: 'grab',
                  touchAction: 'none',
                  '&:focus-visible': { opacity: 1 },
                }}
              >
                <DragIndicatorIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        {/* Etiquetas y Badges de Entorno / Dominio */}
        {task.tags.length > 0 ? (
          <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 0.75, ml: 3.5 }} alignItems="center">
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
                  <Box
                    key={tag}
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.5,
                      px: 0.75,
                      py: 0.15,
                      borderRadius: `${COMPONENT.radiusChip}px`,
                      bgcolor: (t) => alpha(envColor, t.palette.mode === 'dark' ? 0.18 : 0.1),
                      border: '1px solid',
                      borderColor: (t) => alpha(envColor, t.palette.mode === 'dark' ? 0.4 : 0.3),
                      color: (t) => (t.palette.mode === 'dark' ? envColor : darken(envColor, 0.2)),
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                    }}
                  >
                    <Box
                      sx={{
                        width: 5,
                        height: 5,
                        borderRadius: '50%',
                        bgcolor: envColor,
                        boxShadow: `0 0 4px ${envColor}`,
                      }}
                    />
                    {envText}
                  </Box>
                )
              }

              const bg = getTagColor(tag, customTagColors)
              if (labelsMode === 'compact') {
                return (
                  <Box
                    key={tag}
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.5,
                      px: 0.6,
                      py: 0.15,
                      borderRadius: `${COMPONENT.radiusChip}px`,
                      bgcolor: (t) => (t.palette.mode === 'dark' ? alpha(bg, 0.16) : alpha(bg, 0.08)),
                      color: (t) => (t.palette.mode === 'dark' ? alpha(bg, 0.95) : darken(bg, 0.28)),
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      lineHeight: 1.2,
                    }}
                  >
                    <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: bg }} />
                    #{tag}
                  </Box>
                )
              }
              return (
                <Box
                  key={tag}
                  sx={{
                    px: 0.8,
                    py: 0.2,
                    borderRadius: `${COMPONENT.radiusChip}px`,
                    bgcolor: (t) => (t.palette.mode === 'dark' ? alpha(bg, 0.16) : alpha(bg, 0.1)),
                    color: (t) => (t.palette.mode === 'dark' ? alpha(bg, 0.95) : darken(bg, 0.28)),
                    border: '1px solid',
                    borderColor: (t) => (t.palette.mode === 'dark' ? alpha(bg, 0.32) : alpha(bg, 0.24)),
                    fontSize: '0.6875rem',
                    fontWeight: 600,
                    lineHeight: 1.3,
                    letterSpacing: '0.01em',
                  }}
                >
                  #{tag}
                </Box>
              )
            })}
          </Stack>
        ) : null}

        {/* Metadata: Proyecto, Vencimiento, Repetición */}
        {(task.projectId || task.dueAt || task.recurrence) ? (
          <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 0.75, ml: 3.5 }} alignItems="center">
            <ProjectChip project={projectById(task.projectId)} />
            {task.dueAt ? <DueChip dueAt={task.dueAt} completedAt={task.completedAt} /> : null}
            {task.recurrence ? <RecurrenceChip recurrence={task.recurrence} /> : null}
          </Stack>
        ) : null}

        {/* Badges de Trello (Tiempo, Checklists, Notas, Inactividad) */}
        {(task.spentMin > 0 || task.notes || subtaskSummary?.total || stale) ? (
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mt: 0.75, ml: 3.5, flexWrap: 'wrap', gap: 0.75 }}>
            {task.spentMin > 0 ? (
              <Stack direction="row" spacing={0.25} alignItems="center" sx={{ color: 'text.secondary' }}>
                <TimerOutlinedIcon sx={{ fontSize: 13 }} />
                <MonoText sx={{ fontSize: '0.6875rem' }}>{formatMinutes(task.spentMin)}</MonoText>
              </Stack>
            ) : null}

            {/* Badge de Checklist estilo Trello */}
            {subtaskSummary?.total ? (
              <Tooltip title="Ver subtareas en la tarjeta">
                <Box
                  onClick={(e) => {
                    e.stopPropagation()
                    setExpandedChecklist((v) => !v)
                  }}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.4,
                    px: 0.75,
                    py: 0.2,
                    borderRadius: `${COMPONENT.radiusChip}px`,
                    cursor: 'pointer',
                    bgcolor: (t) => (allSubtasksDone ? t.palette.success.main : t.palette.action.hover),
                    color: (t) => (allSubtasksDone ? t.palette.common.white : t.palette.text.secondary),
                    border: '1px solid',
                    borderColor: allSubtasksDone ? 'transparent' : 'divider',
                    transition: `all ${COMPONENT.transitionFast}`,
                    '&:hover': {
                      bgcolor: (t) => (allSubtasksDone ? t.palette.success.dark : t.palette.action.selected),
                    },
                  }}
                >
                  <CheckBoxOutlinedIcon sx={{ fontSize: 13 }} />
                  <MonoText sx={{ fontSize: '0.6875rem', fontWeight: 600 }}>
                    {subtaskSummary.done}/{subtaskSummary.total}
                  </MonoText>
                </Box>
              </Tooltip>
            ) : null}

            {subtaskSummary?.total && !allSubtasksDone ? (
              <LinearProgress
                variant="determinate"
                value={(subtaskSummary.done / subtaskSummary.total) * 100}
                sx={{ width: 36, height: 4, borderRadius: 999 }}
              />
            ) : null}

            {task.notes ? (
              <Tooltip title={task.notes.length > 80 ? task.notes.slice(0, 80) + '...' : task.notes}>
                <Box sx={{ display: 'inline-flex', alignItems: 'center', color: 'text.secondary' }}>
                  <NotesIcon sx={{ fontSize: 13 }} />
                </Box>
              </Tooltip>
            ) : null}

            {stale ? (
              <Tooltip title={`Sin cambios hace ${staleDays} dias`}>
                <Box sx={{ display: 'inline-flex', alignItems: 'center', color: 'text.secondary' }}>
                  <AccessTimeIcon sx={{ fontSize: 13 }} />
                </Box>
              </Tooltip>
            ) : null}

            <Box sx={{ flex: 1 }} />
          </Stack>
        ) : null}

        {/* Mini Checklist desplegable interactivo estilo Trello */}
        <Collapse in={expandedChecklist}>
          <Box
            onClick={(e) => e.stopPropagation()}
            sx={{
              mt: 1,
              ml: 3.5,
              pt: 1,
              borderTop: '1px dashed',
              borderColor: 'divider',
            }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
              Subtareas ({subtaskSummary?.done}/{subtaskSummary?.total})
            </Typography>
            <Stack spacing={0.25}>
              {subtasks.map((st) => (
                <Stack key={st.id} direction="row" alignItems="center" spacing={0.5}>
                  <Checkbox
                    size="small"
                    checked={Boolean(st.completedAt)}
                    onChange={() => toggleDone(st.id)}
                    sx={{ p: 0.25 }}
                  />
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: '0.75rem',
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
      </Card>

      {/* Modal de edición rápida */}
      <CardQuickEdit task={task} open={quickEditOpen} onClose={() => setQuickEditOpen(false)} />
    </>
  )
}

export const TaskCard = memo(TaskCardBase)
