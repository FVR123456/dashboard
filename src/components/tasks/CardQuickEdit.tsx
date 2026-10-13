import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import { Stack, Typography } from '@/components/ui'
import CheckIcon from '@mui/icons-material/Check'
import CloseIcon from '@mui/icons-material/Close'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined'
import { useAuth, useData } from '@/hooks'
import { TRELLO_COVER_COLORS, useCardMeta } from '@/domain/cardMeta'
import { PRIORITY_COLOR, STATUS_COLOR } from '@/theme'
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, type Priority, type Task, type TaskStatus } from '@/types'

interface Props {
  task: Task
  open: boolean
  onClose: () => void
}

export function CardQuickEdit({ task, open, onClose }: Props) {
  const { user } = useAuth()
  const uid = user?.id ?? 'local'
  const { updateTask, duplicateTask, deleteTask } = useData()
  const { coverColor, setCover } = useCardMeta(uid, task.id)

  const [title, setTitle] = useState(task.title)
  const [showColorPicker, setShowColorPicker] = useState(false)

  useEffect(() => {
    if (open) {
      setTitle(task.title)
      setShowColorPicker(false)
    }
  }, [open, task.title])

  if (!open) return null

  const handleSave = () => {
    if (title.trim() && title.trim() !== task.title) {
      updateTask(task.id, { title: title.trim() })
    }
    onClose()
  }

  const handleStatusChange = (status: TaskStatus) => {
    updateTask(task.id, {
      status,
      completedAt: status === 'done' ? new Date().toISOString() : null,
    })
    onClose()
  }

  const handlePriorityChange = (priority: Priority) => {
    updateTask(task.id, { priority })
  }

  const handleDuplicate = () => {
    duplicateTask(task.id)
    onClose()
  }

  const handleDelete = () => {
    deleteTask(task.id)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: 2.5,
            overflow: 'hidden',
            p: 0,
          },
        },
      }}
    >
      {coverColor ? (
        <Box
          sx={{
            height: 32,
            bgcolor: coverColor,
            width: '100%',
          }}
        />
      ) : null}

      <DialogContent sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              Edición rápida
            </Typography>
            <IconButton size="small" onClick={onClose} aria-label="Cerrar">
              <CloseIcon fontSize="small" />
            </IconButton>
          </Stack>

          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={2}
            maxRows={4}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSave()
              }
              if (e.key === 'Escape') onClose()
            }}
            placeholder="Título de la tarjeta..."
            sx={{
              '& .MuiOutlinedInput-root': {
                fontSize: '0.9375rem',
                lineHeight: 1.4,
              },
            }}
          />

          <Button variant="contained" onClick={handleSave} disabled={!title.trim()} fullWidth>
            Guardar
          </Button>

          <Divider />

          {/* Estado / Columna */}
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
              Mover a lista
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {STATUSES.map((st) => {
                const isCurrent = task.status === st
                return (
                  <Button
                    key={st}
                    size="small"
                    variant={isCurrent ? 'contained' : 'outlined'}
                    onClick={() => handleStatusChange(st)}
                    sx={{
                      fontSize: '0.75rem',
                      py: 0.25,
                      px: 1,
                      minHeight: 28,
                      borderColor: STATUS_COLOR[st],
                      color: isCurrent ? '#fff' : STATUS_COLOR[st],
                      bgcolor: isCurrent ? STATUS_COLOR[st] : 'transparent',
                      '&:hover': {
                        bgcolor: isCurrent ? STATUS_COLOR[st] : undefined,
                      },
                    }}
                  >
                    {STATUS_LABEL[st]}
                  </Button>
                )
              })}
            </Box>
          </Box>

          {/* Prioridad */}
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
              Prioridad
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {PRIORITIES.map((pr) => {
                const isCurrent = task.priority === pr
                return (
                  <Button
                    key={pr}
                    size="small"
                    variant={isCurrent ? 'contained' : 'outlined'}
                    onClick={() => handlePriorityChange(pr)}
                    sx={{
                      fontSize: '0.75rem',
                      py: 0.25,
                      px: 1,
                      minHeight: 28,
                      borderColor: PRIORITY_COLOR[pr],
                      color: isCurrent ? '#fff' : PRIORITY_COLOR[pr],
                      bgcolor: isCurrent ? PRIORITY_COLOR[pr] : 'transparent',
                      '&:hover': {
                        bgcolor: isCurrent ? PRIORITY_COLOR[pr] : undefined,
                      },
                    }}
                  >
                    {PRIORITY_LABEL[pr]}
                  </Button>
                )
              })}
            </Box>
          </Box>

          {/* Portada */}
          <Box>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.75 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                Portada (Color)
              </Typography>
              <Button
                size="small"
                variant="text"
                startIcon={<PaletteOutlinedIcon sx={{ fontSize: 15 }} />}
                onClick={() => setShowColorPicker((v) => !v)}
                sx={{ fontSize: '0.75rem', minHeight: 24, p: 0.5 }}
              >
                {showColorPicker ? 'Ocultar' : 'Elegir'}
              </Button>
            </Stack>

            {showColorPicker ? (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 0.5 }}>
                <Tooltip title="Sin portada">
                  <Box
                    onClick={() => setCover(null)}
                    sx={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      border: '2px dashed',
                      borderColor: 'divider',
                      cursor: 'pointer',
                      display: 'grid',
                      placeItems: 'center',
                      '&:hover': { borderColor: 'primary.main' },
                    }}
                  >
                    {!coverColor ? <CheckIcon sx={{ fontSize: 14 }} /> : null}
                  </Box>
                </Tooltip>
                {TRELLO_COVER_COLORS.map((c) => {
                  const active = coverColor === c.value
                  return (
                    <Tooltip key={c.value} title={c.name}>
                      <Box
                        onClick={() => setCover(c.value)}
                        sx={{
                          width: 24,
                          height: 24,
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
                        {active ? <CheckIcon sx={{ fontSize: 14, color: '#fff' }} /> : null}
                      </Box>
                    </Tooltip>
                  )
                })}
              </Box>
            ) : null}
          </Box>

          <Divider />

          {/* Acciones */}
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<ContentCopyIcon sx={{ fontSize: 15 }} />}
              onClick={handleDuplicate}
              sx={{ flex: 1 }}
            >
              Duplicar
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="error"
              startIcon={<DeleteOutlineIcon sx={{ fontSize: 15 }} />}
              onClick={handleDelete}
              sx={{ flex: 1 }}
            >
              Eliminar
            </Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
