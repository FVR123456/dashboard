import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Select, { type SelectChangeEvent } from '@mui/material/Select'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import { alpha } from '@mui/material/styles'
import { Stack, Typography } from '@/components/ui'
import { EmptyState, PriorityChip, SectionTitle, StatusChip } from '@/components/ui/bits'
import CloseIcon from '@mui/icons-material/Close'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted'
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined'
import MergeTypeIcon from '@mui/icons-material/MergeType'
import { useAuth, useData, useUi } from '@/hooks'
import { getTagColors, removeTagColor, renameTagColor, setTagColor } from '@/utils/tagColors'
import { COMPONENT, PRIORITY_COLOR, STATUS_COLOR, mono } from '@/theme'
import {
  PRIORITY_LABEL,
  PROJECT_COLORS,
  STATUS_LABEL,
} from '@/types'

function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase()
}

export function Tags() {
  const { tasks, updateTask, toggleDone } = useData()
  const { openTask } = useUi()
  const { user } = useAuth()
  const uid = user?.id ?? 'local'

  const [colors, setColors] = useState<Record<string, string>>(() => getTagColors(uid))
  const [mergeTarget, setMergeTarget] = useState<Record<string, string>>({})
  const [selectedTag, setSelectedTag] = useState<string | null>(null)

  const tagStats = useMemo(() => {
    const counts = new Map<string, number>()
    for (const task of tasks) {
      for (const tag of task.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
  }, [tasks])

  const selectedTagTasks = useMemo(() => {
    if (!selectedTag) return []
    return tasks.filter((t) => t.tags.includes(selectedTag))
  }, [tasks, selectedTag])

  const renameTag = (oldTag: string, rawNewTag: string) => {
    const newTag = normalizeTag(rawNewTag)
    if (!newTag || newTag === oldTag) return
    for (const task of tasks) {
      if (!task.tags.includes(oldTag)) continue
      const next = [...new Set(task.tags.map((t) => (t === oldTag ? newTag : t)))]
      updateTask(task.id, { tags: next })
    }
    renameTagColor(uid, oldTag, newTag)
    setColors(getTagColors(uid))
    if (selectedTag === oldTag) setSelectedTag(newTag)
  }

  const mergeTag = (from: string, into: string) => {
    if (!into || into === from) return
    for (const task of tasks) {
      if (!task.tags.includes(from)) continue
      const next = [...new Set(task.tags.map((t) => (t === from ? into : t)))]
      updateTask(task.id, { tags: next })
    }
    removeTagColor(uid, from)
    setColors(getTagColors(uid))
    setMergeTarget((prev) => {
      const next = { ...prev }
      delete next[from]
      return next
    })
    if (selectedTag === from) setSelectedTag(into)
  }

  const deleteTag = (tag: string) => {
    for (const task of tasks) {
      if (!task.tags.includes(tag)) continue
      updateTask(task.id, { tags: task.tags.filter((t) => t !== tag) })
    }
    removeTagColor(uid, tag)
    setColors(getTagColors(uid))
    if (selectedTag === tag) setSelectedTag(null)
  }

  const pickColor = (tag: string, color: string) => {
    setTagColor(uid, tag, color)
    setColors((prev) => ({ ...prev, [tag]: color }))
  }

  if (tagStats.length === 0) {
    return (
      <Stack spacing={2}>
        <Card sx={{ p: 2.5 }}>
          <SectionTitle>Etiquetas</SectionTitle>
          <EmptyState
            icon={<LocalOfferOutlinedIcon fontSize="inherit" />}
            title="Sin etiquetas todavía"
            description="Las etiquetas aparecen aquí en cuanto las uses en una tarea con #etiqueta."
          />
        </Card>
      </Stack>
    )
  }

  return (
    <Stack spacing={2}>
      <Card sx={{ p: 2.5 }}>
        <SectionTitle>Etiquetas</SectionTitle>
        <Stack spacing={1}>
          {tagStats.map(({ tag, count }) => {
            const otherTags = tagStats.filter((t) => t.tag !== tag).map((t) => t.tag)
            return (
              <Stack key={tag} direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'wrap' }}>
                <Stack direction="row" spacing={0.5}>
                  {PROJECT_COLORS.map((c) => (
                    <Tooltip key={c} title="Cambiar color">
                      <Box
                        role="button"
                        tabIndex={0}
                        aria-label={`Color ${c} para ${tag}`}
                        onClick={() => pickColor(tag, c)}
                        onKeyDown={(e) => e.key === 'Enter' && pickColor(tag, c)}
                        sx={{
                          width: 14,
                          height: 14,
                          borderRadius: `${COMPONENT.radiusChip}px`,
                          bgcolor: c,
                          cursor: 'pointer',
                          outline: colors[tag] === c ? '2px solid' : 'none',
                          outlineColor: 'text.primary',
                          outlineOffset: 1,
                          opacity: colors[tag] === c ? 1 : 0.45,
                          transition: 'opacity 150ms ease',
                          '&:hover': { opacity: 1 },
                        }}
                      />
                    </Tooltip>
                  ))}
                </Stack>
                <TextField
                  defaultValue={tag}
                  onBlur={(e) => renameTag(tag, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                  sx={{ flex: 1, minWidth: 140 }}
                />

                {/* Contador de tareas interactivo que abre el explorador */}
                <Tooltip title="Ver tareas con esta etiqueta">
                  <Chip
                    size="small"
                    label={count}
                    onClick={() => setSelectedTag(tag)}
                    color={selectedTag === tag ? 'primary' : 'default'}
                    variant={selectedTag === tag ? 'filled' : 'outlined'}
                    sx={{
                      fontFamily: mono,
                      fontVariantNumeric: 'tabular-nums',
                      fontFeatureSettings: '"tnum" 1',
                      borderRadius: `${COMPONENT.radiusChip}px`,
                      minWidth: 40,
                      fontWeight: 600,
                      cursor: 'pointer',
                      '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, 0.15) },
                    }}
                  />
                </Tooltip>

                <Tooltip title="Abrir explorador de tareas">
                  <IconButton
                    size="small"
                    onClick={() => setSelectedTag(tag)}
                    aria-label={`Explorar tareas de #${tag}`}
                    color={selectedTag === tag ? 'primary' : 'default'}
                  >
                    <FormatListBulletedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>

                <Select
                  size="small"
                  displayEmpty
                  value={mergeTarget[tag] ?? ''}
                  onChange={(e: SelectChangeEvent) =>
                    setMergeTarget((prev) => ({ ...prev, [tag]: e.target.value }))
                  }
                  aria-label={`Fusionar ${tag} con otra etiqueta`}
                  sx={{ minWidth: 160 }}
                >
                  <MenuItem value="">
                    <em>Fusionar con...</em>
                  </MenuItem>
                  {otherTags.map((t) => (
                    <MenuItem key={t} value={t}>
                      {t}
                    </MenuItem>
                  ))}
                </Select>
                <Tooltip title="Fusionar etiquetas">
                  <span>
                    <IconButton
                      disabled={!mergeTarget[tag]}
                      aria-label={`Fusionar ${tag}`}
                      onClick={() => mergeTag(tag, mergeTarget[tag])}
                    >
                      <MergeTypeIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="Eliminar etiqueta">
                  <IconButton aria-label={`Eliminar ${tag}`} onClick={() => deleteTag(tag)}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            )
          })}
        </Stack>
      </Card>

      {/* Drawer Explorador de Tareas por Etiqueta */}
      <Drawer
        anchor="right"
        open={Boolean(selectedTag)}
        onClose={() => setSelectedTag(null)}
        slotProps={{
          paper: {
            sx: {
              width: { xs: '100%', sm: 460 },
              p: 2.5,
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
            },
          },
        }}
      >
        {selectedTag ? (
          <Stack spacing={2} sx={{ height: '100%' }}>
            {/* Cabecera del Drawer */}
            <Stack direction="row" alignItems="center" spacing={1.5}>
              <Box
                sx={{
                  width: 14,
                  height: 14,
                  borderRadius: `${COMPONENT.radiusChip}px`,
                  bgcolor: colors[selectedTag] || '#64748B',
                }}
              />
              <Typography variant="h6" sx={{ fontWeight: 700, flex: 1 }}>
                #{selectedTag}
              </Typography>
              <Chip
                size="small"
                label={`${selectedTagTasks.length} ${selectedTagTasks.length === 1 ? 'tarea' : 'tareas'}`}
                sx={{
                  fontFamily: mono,
                  fontVariantNumeric: 'tabular-nums',
                  fontFeatureSettings: '"tnum" 1',
                  borderRadius: `${COMPONENT.radiusChip}px`,
                  fontWeight: 600,
                }}
              />
              <IconButton size="small" onClick={() => setSelectedTag(null)} aria-label="Cerrar panel">
                <CloseIcon fontSize="small" />
              </IconButton>
            </Stack>

            <Divider />

            {/* Lista de tareas vinculadas */}
            <Box sx={{ flex: 1, overflowY: 'auto' }}>
              {selectedTagTasks.length === 0 ? (
                <EmptyState
                  title="No hay tareas con esta etiqueta"
                  description="Añade esta etiqueta a cualquier tarjeta para verla aquí."
                />
              ) : (
                <Stack spacing={1}>
                  {selectedTagTasks.map((t) => (
                    <Card
                      key={t.id}
                      variant="outlined"
                      sx={{
                        p: 1.25,
                        borderRadius: `${COMPONENT.radiusCard}px`,
                        cursor: 'pointer',
                        transition: 'border-color 140ms ease, background-color 140ms ease',
                        '&:hover': {
                          borderColor: 'primary.main',
                          bgcolor: 'action.hover',
                        },
                      }}
                      onClick={() => openTask(t.id)}
                    >
                      <Stack direction="row" spacing={1} alignItems="flex-start">
                        <Checkbox
                          size="small"
                          checked={Boolean(t.completedAt)}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleDone(t.id)}
                          sx={{ p: 0.25, mt: 0.25 }}
                        />
                        <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 600,
                              textDecoration: t.completedAt ? 'line-through' : 'none',
                              color: t.completedAt ? 'text.secondary' : 'text.primary',
                            }}
                          >
                            {t.title}
                          </Typography>
                          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                            <StatusChip status={t.status} />
                            <PriorityChip priority={t.priority} />
                            {t.dueAt ? (
                              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6875rem' }}>
                                Vence: {new Date(t.dueAt).toLocaleDateString('es-ES', { month: 'short', day: 'numeric' })}
                              </Typography>
                            ) : null}
                          </Stack>
                        </Stack>
                      </Stack>
                    </Card>
                  ))}
                </Stack>
              )}
            </Box>
          </Stack>
        ) : null}
      </Drawer>
    </Stack>
  )
}
