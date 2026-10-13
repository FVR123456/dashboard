import { useEffect, useMemo, useState } from 'react'
import { addDays } from 'date-fns'
import { motion, AnimatePresence, LayoutGroup } from 'motion/react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import Collapse from '@mui/material/Collapse'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Popover from '@mui/material/Popover'
import Switch from '@mui/material/Switch'
import { Stack, Typography } from '@/components/ui'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import { alpha, useTheme } from '@mui/material/styles'
import AddIcon from '@mui/icons-material/Add'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined'
import ChecklistIcon from '@mui/icons-material/Checklist'
import ClearIcon from '@mui/icons-material/Clear'
import CloseIcon from '@mui/icons-material/Close'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import EventIcon from '@mui/icons-material/Event'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import FilterListIcon from '@mui/icons-material/FilterList'
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import SearchIcon from '@mui/icons-material/Search'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import TuneIcon from '@mui/icons-material/Tune'
import ViewHeadlineIcon from '@mui/icons-material/ViewHeadline'
import ViewStreamIcon from '@mui/icons-material/ViewStream'
import { EmptyState } from '@/components/ui/bits'
import { QuickAdd } from '@/components/tasks/QuickAdd'
import { TaskRow } from '@/components/tasks/TaskRow'
import { useData, useToast, useUi } from '@/hooks'
import { isDueToday, isDueWithin, isOverdue } from '@/utils/dates'
import { fuzzyFilter } from '@/domain/search'
import { PRIORITY_COLOR, STATUS_COLOR, mono } from '@/theme'
import { COMPONENT } from '@/theme/design-tokens'
import {
  PRIORITIES,
  PRIORITY_LABEL,
  STATUSES,
  STATUS_LABEL,
  type Priority,
  type Task,
  type TaskStatus,
} from '@/types'

type Preset = 'todas' | 'hoy' | 'vencidas' | 'semana' | 'curso' | 'sinfecha'
type GroupBy = 'ninguno' | 'proyecto' | 'estado' | 'prioridad'
type SortBy = 'fecha' | 'prioridad' | 'creacion' | 'alfabetico'

const MAIN_PRESETS: { id: Preset; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'hoy', label: 'Hoy' },
  { id: 'semana', label: 'Próximas' },
  { id: 'vencidas', label: 'Vencidas' },
]

export function Tasks() {
  const theme = useTheme()
  const notify = useToast()
  const {
    tasks,
    projects,
    projectById,
    updateTask,
    deleteTask,
    deleteTasks,
    addTask,
    duplicateTask,
    toggleDone,
  } = useData()
  const { openTask } = useUi()

  const [preset, setPreset] = useState<Preset>('todas')
  const [query, setQuery] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<Priority | ''>('')
  const [groupBy, setGroupBy] = useState<GroupBy>('proyecto')
  const [sortBy, setSortBy] = useState<SortBy>('fecha')
  type SortOrder = 'asc' | 'desc'
  const [sortOrder, setSortOrder] = useState<SortOrder>(() => {
    try {
      return (localStorage.getItem('dashboard:tasks:sort_order') as SortOrder) || 'asc'
    } catch {
      return 'asc'
    }
  })

  const toggleSortOrder = () => {
    setSortOrder((prev) => {
      const next = prev === 'asc' ? 'desc' : 'asc'
      try {
        localStorage.setItem('dashboard:tasks:sort_order', next)
      } catch {
        // ignore
      }
      return next
    })
  }
  const [showDone, setShowDone] = useState(false)
  const [dense, setDense] = useState(false)

  // Selección masiva estilo Linear
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Menús y Popovers
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null)
  const [bulkDateAnchor, setBulkDateAnchor] = useState<HTMLElement | null>(null)
  const [bulkPriorityAnchor, setBulkPriorityAnchor] = useState<HTMLElement | null>(null)
  const [bulkStatusAnchor, setBulkStatusAnchor] = useState<HTMLElement | null>(null)
  const [bulkProjectAnchor, setBulkProjectAnchor] = useState<HTMLElement | null>(null)

  // Secciones colapsadas
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())

  // Añadir rápido preasignado a un grupo
  const [quickAddGroup, setQuickAddGroup] = useState<{
    key: string
    projectId?: string | null
    status?: TaskStatus
    priority?: Priority
  } | null>(null)

  const allTags = useMemo(() => [...new Set(tasks.flatMap((t) => t.tags))].sort(), [tasks])

  // Contadores vivos para cada preset estilo Todoist
  const presetCounts = useMemo(() => {
    const root = tasks.filter((t) => !t.parentId && !t.completedAt)
    return {
      todas: root.length,
      hoy: root.filter((t) => isDueToday(t.dueAt) || isOverdue(t.dueAt, t.completedAt)).length,
      vencidas: root.filter((t) => isOverdue(t.dueAt, t.completedAt)).length,
      semana: root.filter((t) => isDueWithin(t.dueAt, 7)).length,
      curso: root.filter((t) => t.status === 'doing').length,
      sinfecha: root.filter((t) => !t.dueAt).length,
    }
  }, [tasks])

  // Resumen de subtareas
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

  // Filtrado reactivo con búsqueda difusa
  const filtered = useMemo(() => {
    const q = query.trim()
    let list = tasks.filter((t) => !t.parentId)

    if (!showDone) list = list.filter((t) => !t.completedAt)
    if (projectFilter) list = list.filter((t) => t.projectId === projectFilter)
    if (tagFilter) list = list.filter((t) => t.tags.includes(tagFilter))
    if (priorityFilter) list = list.filter((t) => t.priority === priorityFilter)

    switch (preset) {
      case 'hoy':
        list = list.filter((t) => isDueToday(t.dueAt) || isOverdue(t.dueAt, t.completedAt))
        break
      case 'vencidas':
        list = list.filter((t) => isOverdue(t.dueAt, t.completedAt))
        break
      case 'semana':
        list = list.filter((t) => isDueWithin(t.dueAt, 7))
        break
      case 'curso':
        list = list.filter((t) => t.status === 'doing')
        break
      case 'sinfecha':
        list = list.filter((t) => !t.dueAt)
        break
      default:
        break
    }

    if (q) {
      list = fuzzyFilter(list, q, {
        keys: [
          { name: 'title', weight: 0.7 },
          { name: 'tags', weight: 0.2 },
          { name: 'notes', weight: 0.1 },
        ],
      })
    }

    const sorters: Record<SortBy, (a: Task, b: Task) => number> = {
      fecha: (a, b) => {
        if (!a.dueAt && !b.dueAt) return 0
        if (!a.dueAt) return 1
        if (!b.dueAt) return -1
        return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
      },
      prioridad: (a, b) =>
        PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),
      creacion: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      alfabetico: (a, b) => a.title.localeCompare(b.title, 'es'),
    }
    const comparator = sorters[sortBy]
    return [...list].sort((a, b) => (sortOrder === 'desc' ? -comparator(a, b) : comparator(a, b)))
  }, [tasks, query, projectFilter, tagFilter, priorityFilter, preset, sortBy, sortOrder, showDone])

  // Agrupación con datos de proyecto/estado y progreso estilo Things 3
  const groups = useMemo(() => {
    if (groupBy === 'ninguno') return [{ key: 'all', label: '', items: filtered, color: '' }]
    const map = new Map<string, { key: string; label: string; items: Task[]; color: string }>()

    for (const t of filtered) {
      let key = 'otros'
      let label = 'Otros'
      let color = ''

      if (groupBy === 'proyecto') {
        const p = projectById(t.projectId)
        key = p?.id ?? 'none'
        label = p?.name ?? 'Sin proyecto'
        color = p?.color ?? '#64748B'
      } else if (groupBy === 'estado') {
        key = t.status
        label = STATUS_LABEL[t.status]
        color = STATUS_COLOR[t.status]
      } else {
        key = t.priority
        label = PRIORITY_LABEL[t.priority]
        color = PRIORITY_COLOR[t.priority]
      }

      const g = map.get(key) ?? { key, label, items: [], color }
      g.items.push(t)
      map.set(key, g)
    }
    return [...map.values()].sort((a, b) => b.items.length - a.items.length)
  }, [filtered, groupBy, projectById])

  useEffect(() => {
    const visible = new Set(filtered.map((t) => t.id))
    setSelectedIds((prev) => {
      const next = new Set([...prev].filter((id) => visible.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [filtered])

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    setSelectedIds((prev) =>
      prev.size === filtered.length ? new Set() : new Set(filtered.map((t) => t.id)),
    )
  }

  const clearSelection = () => {
    setSelectedIds(new Set())
    setSelectionMode(false)
  }

  const toggleGroupCollapse = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  // Operaciones masivas
  const applyBulkComplete = () => {
    for (const id of selectedIds) {
      const t = tasks.find((task) => task.id === id)
      if (t && (!t.completedAt || t.status !== 'done')) {
        updateTask(id, { status: 'done', completedAt: new Date().toISOString() })
      }
    }
    notify(`${selectedIds.size} tareas completadas`, { severity: 'success' })
    clearSelection()
  }

  const applyBulkSnooze = (days: number | null) => {
    const dueAt =
      days === null
        ? null
        : (() => {
            const d = addDays(new Date(), days)
            d.setHours(9, 0, 0, 0)
            return d.toISOString()
          })()

    for (const id of selectedIds) updateTask(id, { dueAt })
    notify(`Fecha actualizada en ${selectedIds.size} tareas`, { severity: 'success' })
    setBulkDateAnchor(null)
    clearSelection()
  }

  const applyBulkStatus = (status: TaskStatus) => {
    for (const id of selectedIds) {
      updateTask(id, {
        status,
        completedAt: status === 'done' ? new Date().toISOString() : null,
      })
    }
    notify(`Estado cambiado a ${STATUS_LABEL[status]} en ${selectedIds.size} tareas`, {
      severity: 'success',
    })
    setBulkStatusAnchor(null)
    clearSelection()
  }

  const applyBulkPriority = (priority: Priority) => {
    for (const id of selectedIds) updateTask(id, { priority })
    notify(`Prioridad cambiada a ${PRIORITY_LABEL[priority]} en ${selectedIds.size} tareas`, {
      severity: 'success',
    })
    setBulkPriorityAnchor(null)
    clearSelection()
  }

  const applyBulkProject = (projectId: string | null) => {
    for (const id of selectedIds) updateTask(id, { projectId })
    notify(`Proyecto asignado en ${selectedIds.size} tareas`, { severity: 'success' })
    setBulkProjectAnchor(null)
    clearSelection()
  }

  const applyBulkDuplicate = () => {
    for (const id of selectedIds) duplicateTask(id)
    notify(`${selectedIds.size} tareas duplicadas`, { severity: 'success' })
    clearSelection()
  }

  const deleteSelected = () => {
    deleteTasks(Array.from(selectedIds))
    clearSelection()
    setConfirmDelete(false)
  }

  // Número de filtros secundarios activos (distintos del valor por defecto)
  const activeSecondaryFilterCount = useMemo(() => {
    let count = 0
    if (projectFilter) count++
    if (tagFilter) count++
    if (priorityFilter) count++
    if (showDone) count++
    if (groupBy !== 'proyecto') count++
    if (sortBy !== 'fecha' || sortOrder !== 'asc') count++
    if (preset === 'curso' || preset === 'sinfecha') count++
    return count
  }, [projectFilter, tagFilter, priorityFilter, showDone, groupBy, sortBy, sortOrder, preset])

  const resetSecondaryFilters = () => {
    setProjectFilter('')
    setTagFilter('')
    setPriorityFilter('')
    setShowDone(false)
    setGroupBy('proyecto')
    setSortBy('fecha')
    setSortOrder('asc')
    try {
      localStorage.setItem('dashboard:tasks:sort_order', 'asc')
    } catch {
      // ignore
    }
    if (preset === 'curso' || preset === 'sinfecha') {
      setPreset('todas')
    }
  }

  const hasActiveFilters = Boolean(
    query.trim() ||
      projectFilter ||
      tagFilter ||
      priorityFilter ||
      preset !== 'todas' ||
      showDone ||
      groupBy !== 'proyecto' ||
      sortBy !== 'fecha' ||
      sortOrder !== 'asc',
  )

  const clearFilters = () => {
    setQuery('')
    setPreset('todas')
    resetSecondaryFilters()
  }

  // Chips para filtros secundarios activos
  const activeFilterChips = useMemo(() => {
    const chips: { id: string; label: string; onDelete: () => void }[] = []
    if (projectFilter) {
      const p = projectById(projectFilter)
      chips.push({
        id: 'project',
        label: `Proyecto: ${p?.name ?? projectFilter}`,
        onDelete: () => setProjectFilter(''),
      })
    }
    if (tagFilter) {
      chips.push({
        id: 'tag',
        label: `#${tagFilter}`,
        onDelete: () => setTagFilter(''),
      })
    }
    if (priorityFilter) {
      chips.push({
        id: 'priority',
        label: `Prioridad: ${PRIORITY_LABEL[priorityFilter]}`,
        onDelete: () => setPriorityFilter(''),
      })
    }
    if (showDone) {
      chips.push({
        id: 'done',
        label: 'Ver completadas',
        onDelete: () => setShowDone(false),
      })
    }
    if (groupBy !== 'proyecto') {
      const groupLabels: Record<GroupBy, string> = {
        ninguno: 'Sin agrupar',
        proyecto: 'Proyecto',
        estado: 'Estado',
        prioridad: 'Prioridad',
      }
      chips.push({
        id: 'group',
        label: `Agrupar: ${groupLabels[groupBy]}`,
        onDelete: () => setGroupBy('proyecto'),
      })
    }
    if (sortBy !== 'fecha' || sortOrder !== 'asc') {
      const sortLabels: Record<SortBy, string> = {
        fecha: 'Vencimiento',
        prioridad: 'Prioridad',
        creacion: 'Creación',
        alfabetico: 'Nombre',
      }
      chips.push({
        id: 'sort',
        label: `Orden: ${sortLabels[sortBy]} (${sortOrder === 'asc' ? '↑' : '↓'})`,
        onDelete: () => {
          setSortBy('fecha')
          setSortOrder('asc')
          try {
            localStorage.setItem('dashboard:tasks:sort_order', 'asc')
          } catch {
            // ignore
          }
        },
      })
    }
    if (preset === 'curso') {
      chips.push({
        id: 'preset-curso',
        label: 'Vista: En curso',
        onDelete: () => setPreset('todas'),
      })
    }
    if (preset === 'sinfecha') {
      chips.push({
        id: 'preset-sinfecha',
        label: 'Vista: Sin fecha',
        onDelete: () => setPreset('todas'),
      })
    }
    return chips
  }, [
    projectFilter,
    tagFilter,
    priorityFilter,
    showDone,
    groupBy,
    sortBy,
    sortOrder,
    preset,
    projectById,
  ])

  return (
    <Stack spacing={2} sx={{ pb: selectedIds.size > 0 ? 8 : 2 }}>
      {/* Captura Rápida al inicio */}
      <QuickAdd defaultProjectId={projectFilter || null} />

      {/* Tira de Comandos de Tareas */}
      <Card
        sx={{
          p: 1.5,
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Stack spacing={1.5}>
          {/* Fila 1: Buscador + Presets segmentados + Acciones */}
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.5}
            alignItems={{ xs: 'stretch', md: 'center' }}
            justifyContent="space-between"
          >
            {/* Buscador reactivo instantáneo */}
            <TextField
              size="small"
              placeholder="Buscar por título, notas o #etiqueta..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                  endAdornment: query ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        onClick={() => setQuery('')}
                        aria-label="Limpiar búsqueda"
                      >
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                },
              }}
              sx={{
                flex: { md: '1 1 240px' },
                maxWidth: { md: 360 },
                minWidth: { md: 200 },
                '& .MuiOutlinedInput-root': {
                  borderRadius: 1.5,
                  height: 36,
                },
              }}
            />

            {/* Presets Segmentados (Todas, Hoy, Próximas, Vencidas) */}
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                p: 0.375,
                borderRadius: 2,
                bgcolor:
                  theme.palette.mode === 'dark'
                    ? alpha(theme.palette.common.white, 0.05)
                    : alpha(theme.palette.common.black, 0.04),
                border: '1px solid',
                borderColor: 'divider',
                overflowX: 'auto',
                maxWidth: '100%',
                flexShrink: 0,
              }}
            >
              {MAIN_PRESETS.map((p) => {
                const active = preset === p.id
                const count = presetCounts[p.id]
                const isOverdueTab = p.id === 'vencidas' && count > 0
                const isTodayWithOverdue =
                  p.id === 'hoy' && presetCounts.vencidas > 0 && !active

                return (
                  <Button
                    key={p.id}
                    size="small"
                    onClick={() => setPreset(p.id)}
                    sx={{
                      borderRadius: 1.5,
                      px: { xs: 1.25, sm: 1.5 },
                      py: 0.5,
                      height: 30,
                      fontSize: '0.8125rem',
                      fontWeight: active ? 600 : 500,
                      whiteSpace: 'nowrap',
                      minWidth: 'auto',
                      textTransform: 'none',
                      bgcolor: active ? 'background.paper' : 'transparent',
                      color: active ? 'text.primary' : 'text.secondary',
                      boxShadow: active
                        ? theme.palette.mode === 'dark'
                          ? '0 1px 4px rgba(0,0,0,0.4)'
                          : '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)'
                        : 'none',
                      '&:hover': {
                        bgcolor: active
                          ? 'background.paper'
                          : alpha(theme.palette.text.primary, 0.04),
                        color: 'text.primary',
                      },
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span>{p.label}</span>
                    <Box
                      component="span"
                      sx={{
                        ml: 0.75,
                        px: 0.75,
                        py: 0.125,
                        borderRadius: 999,
                        fontSize: '0.6875rem',
                        fontWeight: 700,
                        lineHeight: 1.3,
                        bgcolor: isOverdueTab
                          ? alpha(theme.palette.error.main, active ? 0.9 : 0.15)
                          : isTodayWithOverdue
                            ? alpha(theme.palette.warning.main, 0.15)
                            : active
                              ? alpha(theme.palette.primary.main, 0.12)
                              : alpha(theme.palette.text.primary, 0.06),
                        color: isOverdueTab
                          ? (active ? '#fff' : 'error.main')
                          : isTodayWithOverdue
                            ? 'warning.main'
                            : active
                              ? 'primary.main'
                              : 'text.secondary',
                      }}
                    >
                      {count}
                    </Box>
                  </Button>
                )
              })}
            </Box>

            {/* Acciones Secundarias: Densidad, Selección y Filtros Popover */}
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              justifyContent={{ xs: 'flex-end', md: 'flex-start' }}
              sx={{ flexShrink: 0 }}
            >
              {/* Densidad */}
              <Tooltip title={dense ? 'Cambiar a vista cómoda' : 'Cambiar a vista compacta'}>
                <IconButton
                  size="small"
                  onClick={() => setDense((v) => !v)}
                  sx={{
                    border: '1px solid',
                    borderColor: dense ? 'primary.main' : 'divider',
                    borderRadius: 1.5,
                    p: 0.75,
                    height: 36,
                    width: 36,
                    bgcolor: dense ? alpha(theme.palette.primary.main, 0.08) : 'transparent',
                  }}
                  aria-label="Alternar densidad de vista"
                >
                  {dense ? (
                    <ViewStreamIcon fontSize="small" color="primary" />
                  ) : (
                    <ViewHeadlineIcon fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>

              {/* Modo Selección */}
              <Button
                size="small"
                variant={selectionMode ? 'contained' : 'outlined'}
                color={selectionMode ? 'primary' : 'inherit'}
                startIcon={<ChecklistIcon fontSize="small" />}
                onClick={() => {
                  setSelectionMode((v) => !v)
                  if (selectionMode) clearSelection()
                }}
                sx={{
                  borderRadius: 1.5,
                  height: 36,
                  borderColor: selectionMode ? undefined : 'divider',
                  textTransform: 'none',
                  fontSize: '0.8125rem',
                  fontWeight: selectionMode ? 600 : 500,
                  px: 1.25,
                }}
              >
                {selectionMode ? 'Seleccionando' : 'Seleccionar'}
              </Button>

              {/* Botón Filtros con Badge de activos */}
              <Button
                size="small"
                variant={activeSecondaryFilterCount > 0 ? 'contained' : 'outlined'}
                color={activeSecondaryFilterCount > 0 ? 'primary' : 'inherit'}
                startIcon={<TuneIcon fontSize="small" />}
                onClick={(e) => setFilterAnchor(e.currentTarget)}
                sx={{
                  borderRadius: 1.5,
                  height: 36,
                  borderColor: activeSecondaryFilterCount > 0 ? undefined : 'divider',
                  textTransform: 'none',
                  fontSize: '0.8125rem',
                  fontWeight: activeSecondaryFilterCount > 0 ? 600 : 500,
                  px: 1.5,
                }}
                endIcon={
                  activeSecondaryFilterCount > 0 ? (
                    <Box
                      component="span"
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: 'rgba(255,255,255,0.25)',
                        color: '#fff',
                        borderRadius: 999,
                        px: 0.6,
                        py: 0.1,
                        fontSize: '0.6875rem',
                        fontWeight: 700,
                        minWidth: 18,
                        height: 18,
                      }}
                    >
                      {activeSecondaryFilterCount}
                    </Box>
                  ) : null
                }
              >
                Filtros
              </Button>
            </Stack>
          </Stack>

          {/* Fila Opcional: Chips de filtros secundarios activos */}
          {activeFilterChips.length > 0 && (
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{
                flexWrap: 'wrap',
                gap: 0.75,
                pt: 1,
                borderTop: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                Filtros activos:
              </Typography>
              {activeFilterChips.map((chip) => (
                <Chip
                  key={chip.id}
                  size="small"
                  label={chip.label}
                  onDelete={chip.onDelete}
                  sx={{ height: 24, fontSize: '0.75rem' }}
                />
              ))}
              <Button
                size="small"
                color="inherit"
                onClick={resetSecondaryFilters}
                sx={{
                  fontSize: '0.75rem',
                  py: 0.25,
                  px: 1,
                  minWidth: 'auto',
                  textTransform: 'none',
                  color: 'text.secondary',
                  '&:hover': { color: 'error.main' },
                }}
              >
                Limpiar filtros
              </Button>
              <Box sx={{ flex: 1 }} />
              <Typography variant="caption" color="text.secondary">
                Mostrando <strong>{filtered.length}</strong> tareas
              </Typography>
            </Stack>
          )}
        </Stack>
      </Card>

      {/* Popover de Filtros y Configuración de Vista */}
      <Popover
        open={Boolean(filterAnchor)}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              width: 380,
              maxWidth: '92vw',
              p: 2.5,
              borderRadius: 2.5,
              mt: 1,
              boxShadow:
                theme.palette.mode === 'dark'
                  ? '0 12px 36px rgba(0,0,0,0.65)'
                  : '0 12px 36px rgba(0,0,0,0.12)',
              border: '1px solid',
              borderColor: 'divider',
            },
          },
        }}
      >
        <Stack spacing={2}>
          {/* Cabecera del Popover */}
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Filtros y visualización
            </Typography>
            <Stack direction="row" spacing={0.5} alignItems="center">
              {activeSecondaryFilterCount > 0 && (
                <Button
                  size="small"
                  color="inherit"
                  onClick={resetSecondaryFilters}
                  sx={{ fontSize: '0.75rem', textTransform: 'none', py: 0.25 }}
                >
                  Restablecer
                </Button>
              )}
              <IconButton
                size="small"
                onClick={() => setFilterAnchor(null)}
                aria-label="Cerrar filtros"
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Stack>

          <Divider />

          {/* Agrupar y Ordenar */}
          <Stack spacing={1.5}>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                color: 'text.secondary',
                textTransform: 'uppercase',
                letterSpacing: 0.5,
              }}
            >
              Estructura
            </Typography>

            <TextField
              select
              fullWidth
              size="small"
              label="Agrupar por"
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as GroupBy)}
            >
              <MenuItem value="ninguno">Sin agrupar</MenuItem>
              <MenuItem value="proyecto">Proyecto</MenuItem>
              <MenuItem value="estado">Estado</MenuItem>
              <MenuItem value="prioridad">Prioridad</MenuItem>
            </TextField>

            <Stack direction="row" spacing={1} alignItems="center">
              <TextField
                select
                fullWidth
                size="small"
                label="Ordenar por"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortBy)}
              >
                <MenuItem value="fecha">Vencimiento</MenuItem>
                <MenuItem value="prioridad">Prioridad</MenuItem>
                <MenuItem value="creacion">Creación</MenuItem>
                <MenuItem value="alfabetico">Nombre (A-Z)</MenuItem>
              </TextField>

              <Tooltip
                title={
                  sortOrder === 'asc'
                    ? 'Orden ascendente (clic para descendente)'
                    : 'Orden descendente (clic para ascendente)'
                }
              >
                <IconButton
                  size="small"
                  onClick={toggleSortOrder}
                  sx={{
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1.5,
                    p: 0.75,
                    height: 40,
                    width: 40,
                  }}
                  aria-label="Alternar dirección de orden"
                >
                  <motion.div
                    animate={{ rotate: sortOrder === 'asc' ? 0 : 180 }}
                    transition={{ type: 'spring', stiffness: 350, damping: 22 }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <ArrowUpwardIcon fontSize="small" />
                  </motion.div>
                </IconButton>
              </Tooltip>
            </Stack>
          </Stack>

          <Divider />

          {/* Filtros específicos */}
          <Stack spacing={1.5}>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                color: 'text.secondary',
                textTransform: 'uppercase',
                letterSpacing: 0.5,
              }}
            >
              Criterios de filtrado
            </Typography>

            <TextField
              select
              fullWidth
              size="small"
              label="Proyecto"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              slotProps={{ select: { displayEmpty: true } }}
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

            <TextField
              select
              fullWidth
              size="small"
              label="Prioridad"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as Priority | '')}
              slotProps={{ select: { displayEmpty: true } }}
            >
              <MenuItem value="">Todas las prioridades</MenuItem>
              {PRIORITIES.map((p) => (
                <MenuItem key={p} value={p}>
                  <Box
                    component="span"
                    sx={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      bgcolor: PRIORITY_COLOR[p],
                      display: 'inline-block',
                      mr: 1,
                    }}
                  />
                  {PRIORITY_LABEL[p]}
                </MenuItem>
              ))}
            </TextField>

            {/* Vistas adicionales */}
            <Box>
              <Typography
                variant="caption"
                sx={{ color: 'text.secondary', display: 'block', mb: 0.75 }}
              >
                Vistas adicionales
              </Typography>
              <Stack direction="row" spacing={1}>
                <Chip
                  size="small"
                  label={`En curso (${presetCounts.curso})`}
                  variant={preset === 'curso' ? 'filled' : 'outlined'}
                  color={preset === 'curso' ? 'primary' : 'default'}
                  onClick={() => setPreset((v) => (v === 'curso' ? 'todas' : 'curso'))}
                  sx={{ cursor: 'pointer', height: 26, fontSize: '0.75rem' }}
                />
                <Chip
                  size="small"
                  label={`Sin fecha (${presetCounts.sinfecha})`}
                  variant={preset === 'sinfecha' ? 'filled' : 'outlined'}
                  color={preset === 'sinfecha' ? 'primary' : 'default'}
                  onClick={() => setPreset((v) => (v === 'sinfecha' ? 'todas' : 'sinfecha'))}
                  sx={{ cursor: 'pointer', height: 26, fontSize: '0.75rem' }}
                />
              </Stack>
            </Box>

            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={showDone}
                  onChange={(e) => setShowDone(e.target.checked)}
                />
              }
              label={<Typography variant="body2">Mostrar tareas completadas</Typography>}
              sx={{ ml: -0.5 }}
            />
          </Stack>

          {/* Etiquetas */}
          {allTags.length > 0 && (
            <>
              <Divider />
              <Box>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{ mb: 1 }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      fontWeight: 700,
                      color: 'text.secondary',
                      textTransform: 'uppercase',
                      letterSpacing: 0.5,
                    }}
                  >
                    Etiquetas ({allTags.length})
                  </Typography>
                  {tagFilter && (
                    <Typography
                      variant="caption"
                      onClick={() => setTagFilter('')}
                      sx={{ cursor: 'pointer', color: 'primary.main', fontWeight: 600 }}
                    >
                      Quitar filtro
                    </Typography>
                  )}
                </Stack>
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 0.75,
                    maxHeight: 120,
                    overflowY: 'auto',
                    p: 0.75,
                    borderRadius: 1.5,
                    bgcolor:
                      theme.palette.mode === 'dark'
                        ? alpha(theme.palette.common.white, 0.03)
                        : alpha(theme.palette.common.black, 0.02),
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  {allTags.map((tag) => (
                    <Chip
                      key={tag}
                      size="small"
                      label={'#' + tag}
                      variant={tagFilter === tag ? 'filled' : 'outlined'}
                      color={tagFilter === tag ? 'primary' : 'default'}
                      onClick={() => setTagFilter(tagFilter === tag ? '' : tag)}
                      sx={{ cursor: 'pointer', height: 24, fontSize: '0.75rem' }}
                    />
                  ))}
                </Box>
              </Box>
            </>
          )}

          {/* Pie del Popover */}
          <Box
            sx={{
              pt: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Typography variant="caption" color="text.secondary">
              Mostrando <strong>{filtered.length}</strong> tareas
            </Typography>
            <Button
              size="small"
              variant="contained"
              onClick={() => setFilterAnchor(null)}
              sx={{ borderRadius: 1.5, px: 2, textTransform: 'none' }}
            >
              Listo
            </Button>
          </Box>
        </Stack>
      </Popover>

      {/* Lista Principal de Tareas */}
      <Card sx={{ borderRadius: `${COMPONENT.radiusCard}px` }}>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<ChecklistIcon fontSize="inherit" />}
            title="Sin tareas que mostrar"
            description="No hay tareas que coincidan con estos filtros. Cambia el preset o añade una nueva arriba."
            action={
              activeSecondaryFilterCount > 0 ? (
                <Button size="small" variant="outlined" onClick={resetSecondaryFilters}>
                  Limpiar filtros
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Box sx={{ p: 1.5 }}>
            {/* Header de Selección masiva en la lista */}
            {selectionMode ? (
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ px: 1, pb: 1, mb: 1, borderBottom: '1px solid', borderColor: 'divider' }}
              >
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={selectedIds.size > 0 && selectedIds.size === filtered.length}
                      indeterminate={selectedIds.size > 0 && selectedIds.size < filtered.length}
                      onChange={toggleSelectAll}
                    />
                  }
                  label={
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Seleccionar todas ({selectedIds.size}/{filtered.length})
                    </Typography>
                  }
                />
                <Button size="small" color="inherit" onClick={clearSelection}>
                  Cancelar
                </Button>
              </Stack>
            ) : null}

            {/* Grupos colapsables con progreso estilo Things 3 */}
            {groups.map((g, gi) => {
              const isCollapsed = collapsedGroups.has(g.key)
              const groupDoneCount = g.items.filter((t) => t.completedAt).length

              return (
                <Box key={g.key} sx={{ mb: gi === groups.length - 1 ? 0 : 2 }}>
                  {groupBy !== 'ninguno' ? (
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={1}
                      onClick={() => toggleGroupCollapse(g.key)}
                      sx={{
                        px: 1,
                        py: 0.75,
                        borderRadius: 1.5,
                        cursor: 'pointer',
                        userSelect: 'none',
                        '&:hover': { bgcolor: 'action.hover' },
                      }}
                    >
                      <IconButton size="small" sx={{ p: 0.25 }}>
                        {isCollapsed ? (
                          <ExpandMoreIcon fontSize="small" />
                        ) : (
                          <ExpandLessIcon fontSize="small" />
                        )}
                      </IconButton>

                      {g.color ? (
                        <Box
                          sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: g.color }}
                        />
                      ) : null}

                      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                        {g.label}
                      </Typography>

                      <Typography
                        sx={{
                          fontFamily: mono,
                          fontSize: '0.75rem',
                          color: 'text.secondary',
                        }}
                      >
                        ({groupDoneCount}/{g.items.length})
                      </Typography>

                      <Box sx={{ flex: 1 }} />

                      {/* Botón rápido "+ Añadir en este grupo" */}
                      <Button
                        size="small"
                        startIcon={<AddIcon fontSize="small" />}
                        onClick={(e) => {
                          e.stopPropagation()
                          setQuickAddGroup({
                            key: g.key,
                            projectId:
                              groupBy === 'proyecto' && g.key !== 'none'
                                ? g.key
                                : (projectFilter || null),
                            status: groupBy === 'estado' ? (g.key as TaskStatus) : 'todo',
                            priority:
                              groupBy === 'prioridad'
                                ? (g.key as Priority)
                                : (priorityFilter || 'medium'),
                          })
                        }}
                        sx={{ fontSize: '0.75rem', py: 0.25, px: 1 }}
                      >
                        Añadir aquí
                      </Button>
                    </Stack>
                  ) : null}

                  {/* Formulario rápido para este grupo con clasificación completa */}
                  {quickAddGroup?.key === g.key ? (
                    <Box sx={{ my: 1.5 }}>
                      <QuickAdd
                        autoFocus
                        defaultStatus={quickAddGroup.status}
                        defaultProjectId={quickAddGroup.projectId}
                        defaultPriority={quickAddGroup.priority}
                        placeholder={`Nueva tarea en ${g.label}...`}
                        onCreated={() => setQuickAddGroup(null)}
                        onCancel={() => setQuickAddGroup(null)}
                      />
                    </Box>
                  ) : null}

                  {/* Filas de tareas del grupo */}
                  <Collapse in={!isCollapsed}>
                    <Stack spacing={0.25} sx={{ mt: groupBy !== 'ninguno' ? 0.5 : 0 }}>
                      <AnimatePresence mode="popLayout" initial={false}>
                        {g.items.map((t) => (
                          <motion.div
                            key={t.id}
                            layout="position"
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: 0.18 }}
                          >
                            <TaskRow
                              task={t}
                              dense={dense}
                              onOpen={openTask}
                              selectable={selectionMode}
                              selected={selectedIds.has(t.id)}
                              onToggleSelect={toggleSelect}
                              subtaskSummary={subtaskIndex.get(t.id)}
                            />
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </Stack>
                  </Collapse>
                </Box>
              )
            })}
          </Box>
        )}
      </Card>

      {/* Barra de Acciones Masivas Flotante estilo Linear */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <motion.div
            initial={{ y: 60, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            style={{
              position: 'fixed',
              bottom: 24,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 1300,
              maxWidth: '92vw',
            }}
          >
            <Paper
              elevation={0}
              sx={{
                px: 2,
                py: 1,
                borderRadius: `${COMPONENT.radiusCard}px`,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                bgcolor: (t) =>
                  t.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                backdropFilter: COMPONENT.backdropBlur,
                boxShadow: (t) =>
                  t.palette.mode === 'dark' ? COMPONENT.shadowDark.float : COMPONENT.shadowLight.float,
                border: '1px solid',
                borderColor: 'divider',
                flexWrap: 'wrap',
              }}
            >
              <Chip
                size="small"
                color="primary"
                label={`${selectedIds.size} seleccionadas`}
                sx={{
                  fontFamily: mono,
                  fontVariantNumeric: 'tabular-nums',
                  fontFeatureSettings: '"tnum" 1',
                  fontWeight: 600,
                  borderRadius: `${COMPONENT.radiusChip}px`,
                }}
              />

              <Divider orientation="vertical" flexItem sx={{ my: 0.5 }} />

              {/* Completar */}
              <Tooltip title="Completar seleccionadas">
                <Button
                  size="small"
                  variant="outlined"
                  color="success"
                  startIcon={<CheckCircleOutlineIcon />}
                  onClick={applyBulkComplete}
                  sx={{ borderRadius: `${COMPONENT.radiusButton}px` }}
                >
                  Completar
                </Button>
              </Tooltip>

              {/* Replanificar */}
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<EventIcon />}
                onClick={(e) => setBulkDateAnchor(e.currentTarget)}
                sx={{ borderRadius: `${COMPONENT.radiusButton}px` }}
              >
                Fecha
              </Button>

              {/* Prioridad */}
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<FlagOutlinedIcon />}
                onClick={(e) => setBulkPriorityAnchor(e.currentTarget)}
                sx={{ borderRadius: `${COMPONENT.radiusButton}px` }}
              >
                Prioridad
              </Button>

              {/* Estado */}
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<SwapHorizIcon />}
                onClick={(e) => setBulkStatusAnchor(e.currentTarget)}
                sx={{ borderRadius: `${COMPONENT.radiusButton}px` }}
              >
                Estado
              </Button>

              {/* Proyecto */}
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<FolderOutlinedIcon />}
                onClick={(e) => setBulkProjectAnchor(e.currentTarget)}
                sx={{ borderRadius: `${COMPONENT.radiusButton}px` }}
              >
                Proyecto
              </Button>

              {/* Duplicar */}
              <Tooltip title="Duplicar seleccionadas">
                <IconButton size="small" onClick={applyBulkDuplicate}>
                  <ContentCopyIcon fontSize="small" />
                </IconButton>
              </Tooltip>

              {/* Eliminar */}
              <Tooltip title="Eliminar seleccionadas">
                <IconButton size="small" color="error" onClick={() => setConfirmDelete(true)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>

              <Divider orientation="vertical" flexItem sx={{ my: 0.5 }} />

              {/* Cancelar selección */}
              <IconButton size="small" onClick={clearSelection} aria-label="Cancelar selección">
                <CloseIcon fontSize="small" />
              </IconButton>
            </Paper>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Menú masivo de Fecha */}
      <Menu
        anchorEl={bulkDateAnchor}
        open={Boolean(bulkDateAnchor)}
        onClose={() => setBulkDateAnchor(null)}
      >
        <MenuItem onClick={() => applyBulkSnooze(0)}>Mover a Hoy</MenuItem>
        <MenuItem onClick={() => applyBulkSnooze(1)}>Mover a Mañana</MenuItem>
        <MenuItem onClick={() => applyBulkSnooze(7)}>Mover a Próxima semana</MenuItem>
        <MenuItem onClick={() => applyBulkSnooze(null)}>Quitar fecha</MenuItem>
      </Menu>

      {/* Menú masivo de Prioridad */}
      <Menu
        anchorEl={bulkPriorityAnchor}
        open={Boolean(bulkPriorityAnchor)}
        onClose={() => setBulkPriorityAnchor(null)}
      >
        {PRIORITIES.map((p) => (
          <MenuItem key={p} onClick={() => applyBulkPriority(p)}>
            <Box
              sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: PRIORITY_COLOR[p], mr: 1 }}
            />
            {PRIORITY_LABEL[p]}
          </MenuItem>
        ))}
      </Menu>

      {/* Menú masivo de Estado */}
      <Menu
        anchorEl={bulkStatusAnchor}
        open={Boolean(bulkStatusAnchor)}
        onClose={() => setBulkStatusAnchor(null)}
      >
        {STATUSES.map((s) => (
          <MenuItem key={s} onClick={() => applyBulkStatus(s)}>
            <Box
              sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: STATUS_COLOR[s], mr: 1 }}
            />
            {STATUS_LABEL[s]}
          </MenuItem>
        ))}
      </Menu>

      {/* Menú masivo de Proyecto */}
      <Menu
        anchorEl={bulkProjectAnchor}
        open={Boolean(bulkProjectAnchor)}
        onClose={() => setBulkProjectAnchor(null)}
      >
        <MenuItem onClick={() => applyBulkProject(null)}>Sin proyecto</MenuItem>
        {projects.map((p) => (
          <MenuItem key={p.id} onClick={() => applyBulkProject(p.id)}>
            <Box
              sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: p.color, mr: 1 }}
            />
            {p.name}
          </MenuItem>
        ))}
      </Menu>

      {/* Diálogo de confirmación para eliminar seleccionadas */}
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <DialogTitle>Eliminar tareas seleccionadas</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Se eliminarán las {selectedIds.size} tareas seleccionadas. Esta acción no se puede
            deshacer fácilmente.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setConfirmDelete(false)}>
            Cancelar
          </Button>
          <Button color="error" variant="contained" onClick={deleteSelected}>
            Sí, eliminar {selectedIds.size} tareas
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
