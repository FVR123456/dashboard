import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays } from 'date-fns'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import LinearProgress from '@mui/material/LinearProgress'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import { Stack, Typography } from '@/components/ui'
import { alpha } from '@mui/material/styles'
import AddIcon from '@mui/icons-material/Add'
import CheckBoxOutlinedIcon from '@mui/icons-material/CheckBoxOutlined'
import CheckIcon from '@mui/icons-material/Check'
import CloseIcon from '@mui/icons-material/Close'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import EventRepeatIcon from '@mui/icons-material/EventRepeat'
import HistoryIcon from '@mui/icons-material/History'
import LinkIcon from '@mui/icons-material/Link'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import StopIcon from '@mui/icons-material/Stop'
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined'
import { useAuth, useData, useFocusTimer, useToast } from '@/hooks'
import { taskBranchSlug, taskCommitMessage } from '@/utils/gitSlug'
import { formatMinutes } from '@/domain/metrics'
import { RECURRENCE_LABEL } from '@/domain/recurrence'
import { TRELLO_COVER_COLORS, useCardMeta } from '@/domain/cardMeta'
import { COMPONENT, STATUS_COLOR, TYPOGRAPHY, mono } from '@/theme'
import {
  PRIORITIES,
  PRIORITY_LABEL,
  STATUSES,
  STATUS_LABEL,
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
  const [snoozeAnchor, setSnoozeAnchor] = useState<HTMLElement | null>(null)
  const [slugAnchor, setSlugAnchor] = useState<HTMLElement | null>(null)
  const [coverAnchor, setCoverAnchor] = useState<HTMLElement | null>(null)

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
      setNewLinkTitle('')
      setNewLinkUrl('')
      setSelectedResourceId('')
    } else if (task) {
      // Si la tarea se actualizó externamente o por acción rápida (+15m, snooze),
      // no sobreescribir los campos que el usuario está editando activamente.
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
    addLink({ title: res.title, url: res.url })
    setSelectedResourceId('')
    notify(`Recurso "${res.title}" vinculado`, { severity: 'success' })
  }

  const handleAddCustomLink = () => {
    if (!newLinkUrl.trim()) return
    let url = newLinkUrl.trim()
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url
    }
    const title = newLinkTitle.trim() || url
    addLink({ title, url })
    setNewLinkTitle('')
    setNewLinkUrl('')
    notify('Enlace vinculado a la tarjeta', { severity: 'success' })
  }

  const snooze = (newDueAt: string | null) => {
    updateTask(task.id, { dueAt: newDueAt })
    set({ dueAt: newDueAt })
    setSnoozeAnchor(null)
  }

  const snoozeTo = (daysFromNow: number) => {
    const d = addDays(new Date(), daysFromNow)
    d.setHours(9, 0, 0, 0)
    snooze(d.toISOString())
  }

  const copySlug = (slug: string) => {
    navigator.clipboard.writeText(slug)
    notify('Copiado: ' + slug, { severity: 'success' })
    setSlugAnchor(null)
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
    <Dialog
      open={Boolean(taskId)}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      scroll="paper"
      slotProps={{
        paper: {
          sx: {
            borderRadius: `${COMPONENT.radiusCard}px`,
            overflow: 'hidden',
          },
        },
      }}
    >
      {/* Banner de Portada Trello */}
      {coverColor ? (
        <Box
          sx={{
            height: 60,
            bgcolor: coverColor,
            width: '100%',
            position: 'relative',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'flex-end',
            p: 1.5,
          }}
        >
          <Button
            size="small"
            variant="contained"
            startIcon={<PaletteOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={(e) => setCoverAnchor(e.currentTarget)}
            sx={{
              bgcolor: 'rgba(0,0,0,0.45)',
              backdropFilter: 'blur(4px)',
              color: '#fff',
              fontSize: '0.75rem',
              '&:hover': { bgcolor: 'rgba(0,0,0,0.65)' },
            }}
          >
            Cambiar portada
          </Button>
        </Box>
      ) : null}

      <Box sx={{ p: 2.5, pb: 1, position: 'relative' }}>
        <IconButton
          onClick={onClose}
          aria-label="Cerrar"
          sx={{ position: 'absolute', right: 14, top: 14 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>

        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
          <Typography variant="overline" color="text.secondary">
            En la lista
          </Typography>
          <Chip
            size="small"
            label={STATUS_LABEL[draft.status]}
            sx={{
              height: 20,
              fontSize: '0.6875rem',
              fontWeight: 600,
              bgcolor: alpha(STATUS_COLOR[draft.status], 0.15),
              color: STATUS_COLOR[draft.status],
            }}
          />
        </Stack>

        <TextField
          value={draft.title}
          onChange={(e) => set({ title: e.target.value })}
          fullWidth
          variant="standard"
          placeholder="Título de la tarjeta"
          slotProps={{
            input: {
              disableUnderline: false,
              sx: {
                fontSize: TYPOGRAPHY.title.fontSize,
                fontWeight: 600,
                lineHeight: 1.3,
                pb: 0.5,
              },
            },
          }}
        />
      </Box>

      <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 220px' },
            gap: 3,
            alignItems: 'start',
          }}
        >
          {/* Columna Principal Izquierda (Contenido) */}
          <Stack spacing={2.5}>
            {/* Campos principales: Estado, Prioridad, Proyecto */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <TextField
                select
                label="Estado"
                value={draft.status}
                onChange={(e) => set({ status: e.target.value as TaskStatus })}
                slotProps={{ select: { displayEmpty: true } }}
              >
                {STATUSES.map((s) => (
                  <MenuItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                label="Prioridad"
                value={draft.priority}
                onChange={(e) => set({ priority: e.target.value as Priority })}
                slotProps={{ select: { displayEmpty: true } }}
              >
                {PRIORITIES.map((p) => (
                  <MenuItem key={p} value={p}>
                    {PRIORITY_LABEL[p]}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                label="Proyecto"
                value={draft.projectId ?? ''}
                onChange={(e) => set({ projectId: e.target.value || null })}
                slotProps={{ select: { displayEmpty: true } }}
              >
                <MenuItem value="">Sin proyecto</MenuItem>
                {projects
                  .filter((p) => !p.archived)
                  .map((p) => (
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

              <Stack direction="row" spacing={1} alignItems="center">
                <TextField
                  label="Vence"
                  type="datetime-local"
                  value={toLocalInput(draft.dueAt)}
                  onChange={(e) =>
                    set({ dueAt: e.target.value ? new Date(e.target.value).toISOString() : null })
                  }
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ flex: 1 }}
                />
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<EventRepeatIcon fontSize="small" />}
                  onClick={(e) => setSnoozeAnchor(e.currentTarget)}
                >
                  Posponer
                </Button>
              </Stack>
              <Menu
                anchorEl={snoozeAnchor}
                open={Boolean(snoozeAnchor)}
                onClose={() => setSnoozeAnchor(null)}
              >
                <MenuItem onClick={() => snoozeTo(1)}>Mañana 9:00</MenuItem>
                <MenuItem onClick={() => snoozeTo(3)}>En 3 dias</MenuItem>
                <MenuItem onClick={() => snoozeTo(7)}>La proxima semana</MenuItem>
                <MenuItem onClick={() => snooze(null)}>Quitar fecha</MenuItem>
              </Menu>

              <TextField
                select
                label="Repeticion"
                value={draft.recurrence?.freq ?? ''}
                onChange={(e) =>
                  set({
                    recurrence: e.target.value
                      ? { freq: e.target.value as RecurrenceFreq, interval: draft.recurrence?.interval ?? 1 }
                      : null,
                  })
                }
                helperText="Al completarla se crea la siguiente"
              >
                <MenuItem value="">No se repite</MenuItem>
                {(Object.keys(RECURRENCE_LABEL) as RecurrenceFreq[]).map((f) => (
                  <MenuItem key={f} value={f}>
                    {RECURRENCE_LABEL[f]}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                label="Estimacion"
                type="number"
                value={draft.estimateMin ?? ''}
                onChange={(e) => set({ estimateMin: e.target.value ? Number(e.target.value) : null })}
                slotProps={{
                  input: { endAdornment: <InputAdornment position="end">min</InputAdornment> },
                  htmlInput: { min: 0, step: 15 },
                }}
              />
            </Box>

            {/* Etiquetas */}
            <Autocomplete
              multiple
              freeSolo
              size="small"
              options={allTags}
              value={draft.tags}
              onChange={(_, value) =>
                set({ tags: value.map((v) => v.toString().trim().toLowerCase()).filter(Boolean) })
              }
              renderValue={(value, getItemProps) =>
                value.map((option, index) => (
                  <Chip size="small" label={'#' + option} {...getItemProps({ index })} key={option} />
                ))
              }
              renderInput={(params) => (
                <TextField {...params} label="Etiquetas" placeholder="Añadir etiquetas (#dev, #bug...)" />
              )}
            />

            {/* Descripción / Notas */}
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                Descripción / Notas
              </Typography>
              <TextField
                placeholder="Añade una descripción más detallada o notas técnicas..."
                value={draft.notes}
                onChange={(e) => set({ notes: e.target.value })}
                multiline
                minRows={3}
                maxRows={10}
                fullWidth
              />
            </Box>

            {/* Checklists / Lista de verificación estilo Trello */}
            <Box>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                <CheckBoxOutlinedIcon fontSize="small" color="primary" />
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  Lista de tareas
                </Typography>
                <Box sx={{ flex: 1 }} />
                <Typography
                  variant="caption"
                  sx={{
                    fontFamily: mono,
                    fontVariantNumeric: 'tabular-nums',
                    fontFeatureSettings: '"tnum" 1',
                    fontWeight: 600,
                  }}
                >
                  {checklistPercent}%
                </Typography>
              </Stack>

              <LinearProgress
                variant="determinate"
                value={checklistPercent}
                sx={{
                  height: 6,
                  borderRadius: 999,
                  mb: 1.5,
                  '& .MuiLinearProgress-bar': {
                    bgcolor: checklistPercent === 100 ? 'success.main' : 'primary.main',
                  },
                }}
              />

              <Stack spacing={0.5}>
                {subtasks.map((s) => (
                  <Stack
                    key={s.id}
                    direction="row"
                    alignItems="center"
                    spacing={0.75}
                    sx={{
                      p: 0.5,
                      borderRadius: `${COMPONENT.radiusButton}px`,
                      '&:hover': { bgcolor: 'action.hover' },
                      '&:hover .subtask-del': { opacity: 1 },
                    }}
                  >
                    <Checkbox
                      size="small"
                      checked={Boolean(s.completedAt)}
                      onChange={() => toggleDone(s.id)}
                      slotProps={{ input: { 'aria-label': `Completar ${s.title}` } }}
                      sx={{ p: 0.25 }}
                    />
                    <Typography
                      variant="body2"
                      sx={{
                        flex: 1,
                        textDecoration: s.completedAt ? 'line-through' : 'none',
                        color: s.completedAt ? 'text.secondary' : 'text.primary',
                      }}
                    >
                      {s.title}
                    </Typography>
                    <IconButton
                      size="small"
                      className="subtask-del"
                      aria-label="Eliminar subtarea"
                      onClick={() => deleteTask(s.id)}
                      sx={{ opacity: 0, transition: 'opacity 120ms ease' }}
                    >
                      <DeleteIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Stack>
                ))}
              </Stack>

              <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                <TextField
                  fullWidth
                  size="small"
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
                />
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AddIcon />}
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
                >
                  Añadir
                </Button>
              </Stack>
            </Box>

            {/* Recursos y Enlaces vinculados estilo Hub */}
            <Box sx={{ pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
                <LinkIcon fontSize="small" color="primary" />
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  Recursos y Enlaces vinculados
                </Typography>
                <Chip
                  size="small"
                  label={links.length}
                  sx={{
                    fontFamily: mono,
                    fontVariantNumeric: 'tabular-nums',
                    fontFeatureSettings: '"tnum" 1',
                    borderRadius: `${COMPONENT.radiusChip}px`,
                    height: 20,
                    fontSize: '0.6875rem',
                  }}
                />
              </Stack>

              {/* Lista de enlaces actuales */}
              {links.length > 0 ? (
                <Stack spacing={0.75} sx={{ mb: 1.5 }}>
                  {links.map((link) => (
                    <Paper
                      key={link.id}
                      variant="outlined"
                      sx={{
                        p: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                        bgcolor: 'background.paper',
                        borderRadius: `${COMPONENT.radiusButton}px`,
                        '&:hover': { borderColor: 'primary.main' },
                      }}
                    >
                      <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0, flex: 1 }}>
                        <OpenInNewIcon fontSize="small" sx={{ color: 'text.secondary', flexShrink: 0 }} />
                        <Box
                          component="a"
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          sx={{
                            textDecoration: 'none',
                            color: 'inherit',
                            maxWidth: { xs: '60%', sm: '70%' },
                          }}
                        >
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 600,
                              color: 'primary.main',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              '&:hover': { textDecoration: 'underline' },
                            }}
                          >
                            {link.title}
                          </Typography>
                        </Box>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            display: { xs: 'none', sm: 'inline' },
                          }}
                        >
                          {link.url}
                        </Typography>
                      </Stack>
                      <IconButton
                        size="small"
                        onClick={() => removeLink(link.id)}
                        aria-label={`Desvincular ${link.title}`}
                      >
                        <CloseIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Paper>
                  ))}
                </Stack>
              ) : null}

              {/* Formulario para vincular recurso del Hub o enlace personalizado */}
              <Stack spacing={1}>
                {resources.length > 0 ? (
                  <TextField
                    select
                    size="small"
                    fullWidth
                    label="Vincular desde el Hub de Enlaces"
                    value={selectedResourceId}
                    onChange={(e) => {
                      if (e.target.value) handleAttachResource(e.target.value)
                    }}
                  >
                    <MenuItem value="">
                      <em>Selecciona un recurso guardado...</em>
                    </MenuItem>
                    {resources.map((res) => (
                      <MenuItem key={res.id} value={res.id}>
                        {res.title} ({res.url})
                      </MenuItem>
                    ))}
                  </TextField>
                ) : null}

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                  <TextField
                    size="small"
                    placeholder="Título del enlace (ej. Figma, PR...)"
                    value={newLinkTitle}
                    onChange={(e) => setNewLinkTitle(e.target.value)}
                    sx={{ flex: 1 }}
                  />
                  <TextField
                    size="small"
                    placeholder="URL (https://...)"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleAddCustomLink()
                      }
                    }}
                    sx={{ flex: 1.5 }}
                  />
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AddIcon fontSize="small" />}
                    disabled={!newLinkUrl.trim()}
                    onClick={handleAddCustomLink}
                  >
                    Vincular
                  </Button>
                </Stack>
              </Stack>
            </Box>

            {/* Registro de tiempo */}
            <Box sx={{ pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <TimerOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                <Typography variant="body2" color="text.secondary">
                  Tiempo registrado
                </Typography>
                <Typography sx={{ fontFamily: mono, fontWeight: 600 }}>
                  {formatMinutes(task.spentMin)}
                </Typography>
                <Box sx={{ flex: 1 }} />
                {[15, 30, 60].map((m) => (
                  <Button key={m} size="small" variant="outlined" onClick={() => logTime(task.id, m)}>
                    +{m}m
                  </Button>
                ))}
                <Tooltip title="Quitar 15 min">
                  <span>
                    <Button
                      size="small"
                      variant="text"
                      disabled={task.spentMin === 0}
                      onClick={() => logTime(task.id, -15)}
                    >
                      -15m
                    </Button>
                  </span>
                </Tooltip>
              </Stack>
            </Box>
          </Stack>

          {/* Columna Lateral Derecha (Acciones estilo Trello) */}
          <Stack spacing={2} sx={{ width: '100%' }}>
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mb: 1, fontWeight: 600, textTransform: 'uppercase' }}
              >
                Añadir a la tarjeta
              </Typography>
              <Stack spacing={1}>
                <Button
                  fullWidth
                  variant="outlined"
                  size="small"
                  color="inherit"
                  startIcon={<PaletteOutlinedIcon fontSize="small" />}
                  onClick={(e) => setCoverAnchor(e.currentTarget)}
                  sx={{ justifyContent: 'flex-start', textAlign: 'left' }}
                >
                  {coverColor ? 'Cambiar Portada' : 'Portada'}
                </Button>

                <Button
                  fullWidth
                  variant="outlined"
                  size="small"
                  color="inherit"
                  startIcon={<ContentCopyIcon fontSize="small" />}
                  onClick={(e) => setSlugAnchor(e.currentTarget)}
                  sx={{ justifyContent: 'flex-start', textAlign: 'left' }}
                >
                  Git Slug / Rama
                </Button>
              </Stack>
            </Box>

            <Divider />

            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mb: 1, fontWeight: 600, textTransform: 'uppercase' }}
              >
                Acciones
              </Typography>
              <Stack spacing={1}>
                {/* Iniciar / Detener Enfoque Pomodoro */}
                <Button
                  fullWidth
                  variant={isFocusActive ? 'contained' : 'outlined'}
                  color={isFocusActive ? 'primary' : 'inherit'}
                  size="small"
                  startIcon={isFocusActive ? <StopIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
                  onClick={() => {
                    if (isFocusActive) {
                      focusTimer.stopAndSave()
                      notify('Enfoque finalizado y minutos registrados', { severity: 'success' })
                    } else {
                      focusTimer.startFocus(task.id, task.title, 'pomodoro')
                      notify('Modo Enfoque iniciado (25m)', { severity: 'info' })
                    }
                  }}
                  sx={{ justifyContent: 'flex-start', textAlign: 'left' }}
                >
                  {isFocusActive ? 'Detener Enfoque' : 'Iniciar Enfoque (25m)'}
                </Button>

                <Button
                  fullWidth
                  variant="outlined"
                  size="small"
                  color="inherit"
                  startIcon={<ContentCopyIcon fontSize="small" />}
                  onClick={handleDuplicate}
                  sx={{ justifyContent: 'flex-start', textAlign: 'left' }}
                >
                  Duplicar tarjeta
                </Button>

                <Button
                  fullWidth
                  variant="outlined"
                  size="small"
                  color="error"
                  startIcon={<DeleteIcon fontSize="small" />}
                  onClick={() => {
                    deleteTask(task.id)
                    onClose()
                  }}
                  sx={{ justifyContent: 'flex-start', textAlign: 'left' }}
                >
                  Eliminar tarjeta
                </Button>
              </Stack>
            </Box>
          </Stack>
        </Box>

        {/* Historial de Auditoría */}
        <Box sx={{ pt: 2, mt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
          <Stack
            direction="row"
            spacing={2}
            alignItems="center"
            sx={{ flexWrap: 'wrap', gap: 1 }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center">
              <HistoryIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
              <Typography variant="caption" color="text.secondary">
                Creada:{' '}
                {new Date(task.createdAt).toLocaleString('es-ES', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </Typography>
            </Stack>

            <Typography variant="caption" color="text.secondary">
              •
            </Typography>

            <Typography variant="caption" color="text.secondary">
              Actualizada:{' '}
              {new Date(task.updatedAt).toLocaleString('es-ES', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </Typography>

            {task.completedAt ? (
              <>
                <Typography variant="caption" color="text.secondary">
                  •
                </Typography>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <CheckIcon sx={{ fontSize: 14, color: 'success.main' }} />
                  <Typography variant="caption" color="success.main" sx={{ fontWeight: 600 }}>
                    Completada:{' '}
                    {new Date(task.completedAt).toLocaleString('es-ES', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </Typography>
                </Stack>
              </>
            ) : null}
          </Stack>
        </Box>

        {/* Menú de Portada de Colores */}
        <Menu anchorEl={coverAnchor} open={Boolean(coverAnchor)} onClose={() => setCoverAnchor(null)}>
          <Box sx={{ p: 1.5, width: 220 }}>
            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
              Color de Portada
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Tooltip title="Sin portada">
                <Box
                  onClick={() => {
                    setCover(null)
                    setCoverAnchor(null)
                  }}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    border: '2px dashed',
                    borderColor: 'divider',
                    cursor: 'pointer',
                    display: 'grid',
                    placeItems: 'center',
                    '&:hover': { borderColor: 'primary.main' },
                  }}
                >
                  {!coverColor ? <CheckIcon sx={{ fontSize: 16 }} /> : null}
                </Box>
              </Tooltip>
              {TRELLO_COVER_COLORS.map((c) => {
                const active = coverColor === c.value
                return (
                  <Tooltip key={c.value} title={c.name}>
                    <Box
                      onClick={() => {
                        setCover(c.value)
                        setCoverAnchor(null)
                      }}
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        bgcolor: c.value,
                        cursor: 'pointer',
                        display: 'grid',
                        placeItems: 'center',
                        boxShadow: active ? '0 0 0 2px #fff, 0 0 0 4px ' + c.value : 'none',
                        transition: 'transform 120ms ease',
                        '&:hover': { transform: 'scale(1.15)' },
                      }}
                    >
                      {active ? <CheckIcon sx={{ fontSize: 16, color: '#fff' }} /> : null}
                    </Box>
                  </Tooltip>
                )
              })}
            </Box>
          </Box>
        </Menu>

        {/* Menú de Git */}
        <Menu anchorEl={slugAnchor} open={Boolean(slugAnchor)} onClose={() => setSlugAnchor(null)}>
          <MenuItem onClick={() => copySlug(taskBranchSlug(task, projectById(task.projectId)))}>
            Copiar nombre de rama
          </MenuItem>
          <MenuItem onClick={() => copySlug(taskCommitMessage(task))}>
            Copiar mensaje de commit
          </MenuItem>
        </Menu>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} color="inherit">
          Cancelar
        </Button>
        <Button variant="contained" onClick={commit} disabled={!draft.title.trim()}>
          Guardar cambios
        </Button>
      </DialogActions>
    </Dialog>
  )
}
