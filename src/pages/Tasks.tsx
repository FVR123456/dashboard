import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addDays, startOfDay } from 'date-fns'
import { motion, AnimatePresence } from 'motion/react'
import {
  AlignJustify,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Copy,
  Flag,
  Folder,
  LayoutList,
  ListChecks,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { SimpleTooltip } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/bits'
import { QuickAdd } from '@/components/tasks/QuickAdd'
import { TaskRow } from '@/components/tasks/TaskRow'
import { useData, useToast, useUi } from '@/hooks'
import { isDueToday, isDueWithin, isOverdue } from '@/utils/dates'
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
  const notify = useToast()
  const {
    tasks,
    projects,
    projectById,
    updateTask,
    deleteTasks,
    duplicateTask,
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

  // Popover de filtros
  const [filterOpen, setFilterOpen] = useState(false)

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
            const d = startOfDay(addDays(new Date(), days))
            return d.toISOString()
          })()

    for (const id of selectedIds) updateTask(id, { dueAt })
    notify(`Fecha actualizada en ${selectedIds.size} tareas`, { severity: 'success' })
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
    clearSelection()
  }

  const applyBulkPriority = (priority: Priority) => {
    for (const id of selectedIds) updateTask(id, { priority })
    notify(`Prioridad cambiada a ${PRIORITY_LABEL[priority]} en ${selectedIds.size} tareas`, {
      severity: 'success',
    })
    clearSelection()
  }

  const applyBulkProject = (projectId: string | null) => {
    for (const id of selectedIds) updateTask(id, { projectId })
    notify(`Proyecto asignado en ${selectedIds.size} tareas`, { severity: 'success' })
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
    <div className={cn("flex flex-col gap-4", selectedIds.size > 0 ? "pb-24" : "pb-6")}>
      {/* Captura Rápida al inicio */}
      <QuickAdd defaultProjectId={projectFilter || null} />

      {/* Tira de Comandos de Tareas */}
      <Card className="p-4 border-border bg-card">
        <div className="flex flex-col gap-3">
          {/* Fila 1: Buscador + Presets segmentados + Acciones */}
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            {/* Buscador reactivo instantáneo */}
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por título, notas o #etiqueta..."
                className="pl-9 pr-8 h-9 text-sm"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            {/* Presets Segmentados (Todas, Hoy, Próximas, Vencidas) */}
            <div className="inline-flex items-center p-1 rounded-lg bg-muted/60 border border-border overflow-x-auto max-w-full shrink-0">
              {MAIN_PRESETS.map((p) => {
                const active = preset === p.id
                const count = presetCounts[p.id]
                const isOverdueTab = p.id === 'vencidas' && count > 0
                const isTodayWithOverdue =
                  p.id === 'hoy' && presetCounts.vencidas > 0 && !active

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all whitespace-nowrap",
                      active
                        ? "bg-background text-foreground shadow-sm font-semibold"
                        : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                    )}
                  >
                    <span>{p.label}</span>
                    <span
                      className={cn(
                        "ml-1 px-1.5 py-0.5 rounded-full text-[11px] font-bold leading-none",
                        isOverdueTab
                          ? active
                            ? "bg-destructive text-destructive-foreground"
                            : "bg-destructive/15 text-destructive"
                          : isTodayWithOverdue
                            ? "bg-amber-500/15 text-amber-500"
                            : active
                              ? "bg-primary/10 text-primary"
                              : "bg-muted text-muted-foreground"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Acciones Secundarias: Densidad, Selección y Filtros Popover */}
            <div className="flex items-center gap-2 justify-end md:justify-start shrink-0">
              {/* Densidad */}
              <SimpleTooltip content={dense ? 'Cambiar a vista cómoda' : 'Cambiar a vista compacta'}>
                <Button
                  variant={dense ? 'secondary' : 'outline'}
                  size="icon"
                  onClick={() => setDense((v) => !v)}
                  className="h-9 w-9 shrink-0"
                  aria-label="Alternar densidad de vista"
                >
                  {dense ? (
                    <AlignJustify className="h-4 w-4 text-primary" />
                  ) : (
                    <LayoutList className="h-4 w-4" />
                  )}
                </Button>
              </SimpleTooltip>

              {/* Modo Selección */}
              <Button
                variant={selectionMode ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setSelectionMode((v) => !v)
                  if (selectionMode) clearSelection()
                }}
                className="h-9 text-xs gap-1.5 font-medium"
              >
                <CheckSquare className="h-4 w-4" />
                {selectionMode ? 'Seleccionando' : 'Seleccionar'}
              </Button>

              {/* Botón Filtros con Badge de activos */}
              <Popover open={filterOpen} onOpenChange={setFilterOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant={activeSecondaryFilterCount > 0 ? 'default' : 'outline'}
                    size="sm"
                    className="h-9 text-xs gap-1.5 font-medium"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    <span>Filtros</span>
                    {activeSecondaryFilterCount > 0 ? (
                      <span className="ml-1 inline-flex items-center justify-center bg-white/20 text-white rounded-full px-1.5 py-0.5 text-[10px] font-bold min-w-4 h-4 leading-none">
                        {activeSecondaryFilterCount}
                      </span>
                    ) : null}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 sm:w-96 p-4 border-border bg-card origin-[var(--radix-popover-content-transform-origin)]">
                  <div className="flex flex-col gap-4">
                    {/* Cabecera del Popover */}
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold">Filtros y visualización</h4>
                      <div className="flex items-center gap-1">
                        {activeSecondaryFilterCount > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={resetSecondaryFilters}
                            className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
                          >
                            Restablecer
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setFilterOpen(false)}
                          aria-label="Cerrar filtros"
                          className="h-7 w-7"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <Separator />

                    {/* Agrupar y Ordenar */}
                    <div className="flex flex-col gap-3">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Estructura
                      </span>

                      <div>
                        <label htmlFor="tasks-group-by" className="text-xs font-medium text-muted-foreground block mb-1">
                          Agrupar por
                        </label>
                        <Select value={groupBy} onValueChange={(v) => setGroupBy(v as GroupBy)}>
                          <SelectTrigger id="tasks-group-by">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ninguno">Sin agrupar</SelectItem>
                            <SelectItem value="proyecto">Proyecto</SelectItem>
                            <SelectItem value="estado">Estado</SelectItem>
                            <SelectItem value="prioridad">Prioridad</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex items-end gap-2">
                        <div className="flex-1">
                          <label htmlFor="tasks-sort-by" className="text-xs font-medium text-muted-foreground block mb-1">
                            Ordenar por
                          </label>
                          <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortBy)}>
                            <SelectTrigger id="tasks-sort-by">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="fecha">Vencimiento</SelectItem>
                              <SelectItem value="prioridad">Prioridad</SelectItem>
                              <SelectItem value="creacion">Creación</SelectItem>
                              <SelectItem value="alfabetico">Nombre (A-Z)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <SimpleTooltip
                          content={
                            sortOrder === 'asc'
                              ? 'Orden ascendente (clic para descendente)'
                              : 'Orden descendente (clic para ascendente)'
                          }
                        >
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={toggleSortOrder}
                            className="h-9 w-9 shrink-0"
                            aria-label="Alternar dirección de orden"
                          >
                            <motion.div
                              animate={{ rotate: sortOrder === 'asc' ? 0 : 180 }}
                              transition={{ type: 'spring', stiffness: 350, damping: 22 }}
                            >
                              <ArrowUp className="h-4 w-4" />
                            </motion.div>
                          </Button>
                        </SimpleTooltip>
                      </div>
                    </div>

                    <Separator />

                    {/* Filtros específicos */}
                    <div className="flex flex-col gap-3">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Criterios de filtrado
                      </span>

                      <div>
                        <label htmlFor="tasks-project-filter" className="text-xs font-medium text-muted-foreground block mb-1">
                          Proyecto
                        </label>
                        <Select
                          value={projectFilter || '__all__'}
                          onValueChange={(v) => setProjectFilter(v === '__all__' ? '' : v)}
                        >
                          <SelectTrigger id="tasks-project-filter">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__all__">Todos los proyectos</SelectItem>
                            {projects.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <label htmlFor="tasks-priority-filter" className="text-xs font-medium text-muted-foreground block mb-1">
                          Prioridad
                        </label>
                        <Select
                          value={priorityFilter || '__all__'}
                          onValueChange={(v) => setPriorityFilter(v === '__all__' ? '' : (v as Priority))}
                        >
                          <SelectTrigger id="tasks-priority-filter">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__all__">Todas las prioridades</SelectItem>
                            {PRIORITIES.map((p) => (
                              <SelectItem key={p} value={p}>
                                {PRIORITY_LABEL[p]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Vistas adicionales */}
                      <div>
                        <span className="text-xs font-medium text-muted-foreground block mb-1.5">
                          Vistas adicionales
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setPreset((v) => (v === 'curso' ? 'todas' : 'curso'))}
                            className={cn(
                              "text-xs px-2.5 py-1 rounded-full border transition-colors",
                              preset === 'curso'
                                ? "bg-primary text-primary-foreground border-transparent font-medium"
                                : "bg-transparent text-muted-foreground border-border hover:bg-muted"
                            )}
                          >
                            En curso ({presetCounts.curso})
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreset((v) => (v === 'sinfecha' ? 'todas' : 'sinfecha'))}
                            className={cn(
                              "text-xs px-2.5 py-1 rounded-full border transition-colors",
                              preset === 'sinfecha'
                                ? "bg-primary text-primary-foreground border-transparent font-medium"
                                : "bg-transparent text-muted-foreground border-border hover:bg-muted"
                            )}
                          >
                            Sin fecha ({presetCounts.sinfecha})
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <Switch
                          id="show-completed-tasks"
                          checked={showDone}
                          onCheckedChange={setShowDone}
                        />
                        <label
                          htmlFor="show-completed-tasks"
                          className="text-sm font-medium cursor-pointer"
                        >
                          Mostrar tareas completadas
                        </label>
                      </div>
                    </div>

                    {/* Etiquetas */}
                    {allTags.length > 0 && (
                      <>
                        <Separator />
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                              Etiquetas ({allTags.length})
                            </span>
                            {tagFilter && (
                              <button
                                type="button"
                                onClick={() => setTagFilter('')}
                                className="text-xs font-semibold text-primary hover:underline"
                              >
                                Quitar filtro
                              </button>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1.5 rounded-md border border-border bg-muted/20">
                            {allTags.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => setTagFilter(tagFilter === tag ? '' : tag)}
                                className={cn(
                                  "text-xs px-2 py-0.5 rounded-full border font-mono transition-colors",
                                  tagFilter === tag
                                    ? "bg-primary text-primary-foreground border-transparent font-medium"
                                    : "bg-transparent text-muted-foreground border-border hover:bg-muted"
                                )}
                              >
                                #{tag}
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    )}

                    {/* Pie del Popover */}
                    <div className="pt-2 flex items-center justify-between border-t border-border">
                      <span className="text-xs text-muted-foreground">
                        Mostrando <strong className="text-foreground">{filtered.length}</strong> tareas
                      </span>
                      <Button
                        size="sm"
                        onClick={() => setFilterOpen(false)}
                        className="text-xs h-8 px-3"
                      >
                        Listo
                      </Button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Fila Opcional: Chips de filtros secundarios activos */}
          {activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border">
              <span className="text-xs font-semibold text-muted-foreground mr-1">
                Filtros activos:
              </span>
              {activeFilterChips.map((chip) => (
                <Badge
                  key={chip.id}
                  variant="secondary"
                  className="gap-1 text-xs py-0.5 px-2 font-normal"
                >
                  <span>{chip.label}</span>
                  <button
                    type="button"
                    onClick={chip.onDelete}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label={`Quitar filtro ${chip.label}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
              <Button
                variant="ghost"
                size="sm"
                onClick={resetSecondaryFilters}
                className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
              >
                Limpiar filtros
              </Button>
              <div className="flex-1" />
              <span className="text-xs text-muted-foreground">
                Mostrando <strong className="text-foreground">{filtered.length}</strong> tareas
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* Lista Principal de Tareas */}
      <Card className="rounded-xl border border-border bg-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-10 w-10 text-muted-foreground" />}
            title="Sin tareas que mostrar"
            description="No hay tareas que coincidan con estos filtros. Cambia el preset o añade una nueva arriba."
            action={
              activeSecondaryFilterCount > 0 ? (
                <Button size="sm" variant="outline" onClick={resetSecondaryFilters}>
                  Limpiar filtros
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="p-3">
            {/* Header de Selección masiva en la lista */}
            {selectionMode ? (
              <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b border-border">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="select-all-tasks"
                    checked={
                      selectedIds.size > 0 && selectedIds.size === filtered.length
                        ? true
                        : selectedIds.size > 0
                          ? 'indeterminate'
                          : false
                    }
                    onCheckedChange={toggleSelectAll}
                    className="rounded-[4px]"
                  />
                  <label
                    htmlFor="select-all-tasks"
                    className="text-sm font-semibold cursor-pointer select-none"
                  >
                    Seleccionar todas ({selectedIds.size}/{filtered.length})
                  </label>
                </div>
                <Button variant="ghost" size="sm" onClick={clearSelection} className="h-7 text-xs">
                  Cancelar
                </Button>
              </div>
            ) : null}

            {/* Grupos colapsables con progreso estilo Things 3 */}
            {groups.map((g, gi) => {
              const isCollapsed = collapsedGroups.has(g.key)
              const groupDoneCount = g.items.filter((t) => t.completedAt).length

              return (
                <div key={g.key} className={gi === groups.length - 1 ? 'mb-0' : 'mb-4'}>
                  {groupBy !== 'ninguno' ? (
                    <div
                      onClick={() => toggleGroupCollapse(g.key)}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer select-none hover:bg-muted/50 transition-colors"
                    >
                      <button
                        type="button"
                        aria-label={`${isCollapsed ? 'Expandir' : 'Colapsar'} grupo ${g.label}`}
                        className="p-0.5 rounded text-muted-foreground hover:text-foreground"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>

                      {g.color ? (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: g.color }}
                        />
                      ) : null}

                      <span className="font-semibold text-sm">{g.label}</span>

                      <span className="font-mono text-xs text-muted-foreground">
                        ({groupDoneCount}/{g.items.length})
                      </span>

                      <div className="flex-1" />

                      {/* Botón rápido "+ Añadir en este grupo" */}
                      <Button
                        variant="ghost"
                        size="sm"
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
                        className="h-7 text-xs gap-1 px-2 text-muted-foreground hover:text-foreground"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Añadir aquí
                      </Button>
                    </div>
                  ) : null}

                  {/* Formulario rápido para este grupo con clasificación completa */}
                  {quickAddGroup?.key === g.key ? (
                    <div className="my-2">
                      <QuickAdd
                        autoFocus
                        defaultStatus={quickAddGroup.status}
                        defaultProjectId={quickAddGroup.projectId}
                        defaultPriority={quickAddGroup.priority}
                        placeholder={`Nueva tarea en ${g.label}...`}
                        onCreated={() => setQuickAddGroup(null)}
                        onCancel={() => setQuickAddGroup(null)}
                      />
                    </div>
                  ) : null}

                  {/* Filas de tareas del grupo */}
                  {!isCollapsed && (
                    <div className={cn("flex flex-col gap-0.5 w-full min-w-0", groupBy !== 'ninguno' ? "mt-1" : "mt-0")}>
                      <AnimatePresence mode="popLayout" initial={false}>
                        {g.items.map((t) => (
                          <motion.div
                            key={t.id}
                            className="w-full min-w-0"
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
                    </div>
                  )}
                </div>
              )
            })}
          </div>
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
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[92vw]"
          >
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border bg-card/95 backdrop-blur-md shadow-2xl flex-wrap">
              <Badge variant="default" className="font-mono text-xs">
                {selectedIds.size} seleccionadas
              </Badge>

              <Separator orientation="vertical" className="h-6" />

              {/* Completar */}
              <SimpleTooltip content="Completar seleccionadas">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={applyBulkComplete}
                  className="h-8 gap-1.5 text-xs text-emerald-600 border-emerald-600/30 hover:bg-emerald-600/10 hover:text-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Completar
                </Button>
              </SimpleTooltip>

              {/* Replanificar */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                    <Calendar className="h-3.5 w-3.5" />
                    Fecha
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onClick={() => applyBulkSnooze(0)}>Mover a Hoy</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => applyBulkSnooze(1)}>Mover a Mañana</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => applyBulkSnooze(7)}>Mover a Próxima semana</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => applyBulkSnooze(null)}>Quitar fecha</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Prioridad */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                    <Flag className="h-3.5 w-3.5" />
                    Prioridad
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {PRIORITIES.map((p) => (
                    <DropdownMenuItem key={p} onClick={() => applyBulkPriority(p)}>
                      <span
                        className="w-2 h-2 rounded-full mr-2 shrink-0"
                        style={{ backgroundColor: PRIORITY_COLOR[p] }}
                      />
                      {PRIORITY_LABEL[p]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Estado */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    Estado
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {STATUSES.map((s) => (
                    <DropdownMenuItem key={s} onClick={() => applyBulkStatus(s)}>
                      <span
                        className="w-2 h-2 rounded-full mr-2 shrink-0"
                        style={{ backgroundColor: STATUS_COLOR[s] }}
                      />
                      {STATUS_LABEL[s]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Proyecto */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                    <Folder className="h-3.5 w-3.5" />
                    Proyecto
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onClick={() => applyBulkProject(null)}>Sin proyecto</DropdownMenuItem>
                  {projects.map((p) => (
                    <DropdownMenuItem key={p.id} onClick={() => applyBulkProject(p.id)}>
                      <span
                        className="w-2 h-2 rounded-sm mr-2 shrink-0"
                        style={{ backgroundColor: p.color }}
                      />
                      {p.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Duplicar */}
              <SimpleTooltip content="Duplicar seleccionadas">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  aria-label="Duplicar seleccionadas"
                  onClick={applyBulkDuplicate}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </SimpleTooltip>

              {/* Eliminar */}
              <SimpleTooltip content="Eliminar seleccionadas">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  aria-label="Eliminar seleccionadas"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </SimpleTooltip>

              <Separator orientation="vertical" className="h-6" />

              {/* Cancelar selección */}
              <Button
                variant="ghost"
                size="icon"
                onClick={clearSelection}
                aria-label="Cancelar selección"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Diálogo de confirmación para eliminar seleccionadas */}
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Eliminar tareas seleccionadas</DialogTitle>
            <DialogDescription>
              Se eliminarán las {selectedIds.size} tareas seleccionadas. Esta acción no se puede
              deshacer fácilmente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={deleteSelected}>
              Sí, eliminar {selectedIds.size} tareas
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
