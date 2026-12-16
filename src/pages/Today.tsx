import { Suspense, lazy, useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import {
  AlertTriangle,
  BarChart2,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  ExternalLink,
  FileText,
  GitFork,
  Link2,
  Play,
  Timer,
  Zap,
} from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { TodayNotesPanel } from '@/components/notes/TodayNotesPanel'
import { QuickAdd } from '@/components/tasks/QuickAdd'
import { TaskRow } from '@/components/tasks/TaskRow'
import { useData, useFocusTimer, useThemeMode, useUi } from '@/hooks'
import { cn } from '@/lib/utils'
import { buildSeries, computeKpis } from '@/domain/metrics'
import { fmt, isDueToday, isDueWithin, isOverdue } from '@/utils/dates'
import { startOfDay } from 'date-fns'
import { PRIORITY_RANK, RESOURCE_LABEL, type ResourceKind } from '@/types'
import { getPlatformBadge, sanitizeHttpUrl } from '@/utils/urls'

// Carga perezosa del gráfico de velocidad
const BarChart = lazy(() => import('@mui/x-charts/BarChart').then((m) => ({ default: m.BarChart })))
const CHART_HEIGHT = 150

const KIND_ICON: Record<ResourceKind, React.ReactNode> = {
  report: <BarChart2 className="h-3.5 w-3.5" />,
  notebook: <BookOpen className="h-3.5 w-3.5" />,
  pipeline: <GitFork className="h-3.5 w-3.5" />,
  lakehouse: <Database className="h-3.5 w-3.5" />,
  link: <Link2 className="h-3.5 w-3.5" />,
  note: <FileText className="h-3.5 w-3.5" />,
}

export function Today() {
  const { resolved } = useThemeMode()
  const isDark = resolved === 'dark'
  const { tasks, projects, resources, updateResource } = useData()
  const { openTask } = useUi()
  const focusTimer = useFocusTimer()
  const [selectedProject, setSelectedProject] = useState<string>('all')

  const scopedTasks = useMemo(() => {
    if (selectedProject === 'all') return tasks
    return tasks.filter((t) => t.projectId === selectedProject)
  }, [tasks, selectedProject])

  const kpis = useMemo(() => computeKpis(scopedTasks.filter((t) => !t.parentId)), [scopedTasks])
  const series = useMemo(() => buildSeries(scopedTasks, 14), [scopedTasks])

  const totalFocusMinutes = useMemo(
    () =>
      scopedTasks.reduce(
        (acc, t) => acc + (t.spentMin || (t as { timeSpent?: number }).timeSpent || 0),
        0,
      ),
    [scopedTasks],
  )

  const focusTimeFormatted = useMemo(() => {
    const hours = Math.floor(totalFocusMinutes / 60)
    const mins = totalFocusMinutes % 60
    if (hours > 0) {
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
    }
    return `${mins} min`
  }, [totalFocusMinutes])

  const doneDelta = useMemo(() => kpis.doneWeek - kpis.doneWeekPrev, [kpis])

  const open = useMemo(() => scopedTasks.filter((t) => !t.completedAt && !t.parentId), [scopedTasks])

  const focus = useMemo(
    () =>
      open
        .filter((t) => isOverdue(t.dueAt, t.completedAt) || isDueToday(t.dueAt) || t.status === 'doing')
        .sort((a, b) => {
          const aLate = isOverdue(a.dueAt, a.completedAt) ? 0 : 1
          const bLate = isOverdue(b.dueAt, b.completedAt) ? 0 : 1
          if (aLate !== bLate) return aLate - bLate
          const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
          if (p !== 0) return p
          const ad = a.dueAt ? new Date(a.dueAt).getTime() : Infinity
          const bd = b.dueAt ? new Date(b.dueAt).getTime() : Infinity
          return ad - bd
        }),
    [open],
  )

  const upcoming = useMemo(
    () =>
      open
        .filter((t) => !isOverdue(t.dueAt, t.completedAt) && !isDueToday(t.dueAt) && isDueWithin(t.dueAt, 7))
        .sort((a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime()),
    [open],
  )

  const doneToday = useMemo(
    () =>
      scopedTasks.filter(
        (t) =>
          t.completedAt &&
          !t.parentId &&
          new Date(t.completedAt).toDateString() === new Date().toDateString(),
      ),
    [scopedTasks],
  )

  const pinned = useMemo(() => {
    const p = resources.filter((r) => r.pinned)
    if (p.length > 0) return p.slice(0, 6)
    return resources.slice(0, 4)
  }, [resources])

  const totalTodayTasks = kpis.dueToday + kpis.doneToday
  const completionRate =
    totalTodayTasks > 0 ? Math.round((kpis.doneToday / totalTodayTasks) * 100) : kpis.doneToday > 0 ? 100 : 0

  const formattedDate = useMemo(() => {
    const raw = fmt(new Date().toISOString(), "EEEE, d 'de' MMMM")
    return raw.charAt(0).toUpperCase() + raw.slice(1)
  }, [])

  return (
    <div className="flex flex-col gap-4 lg:gap-5 w-full min-w-0">
      {/* Encabezado de Mando Diario + Tira de Telemetría Integrada */}
      <Card className="p-4 sm:p-5 border-border bg-card shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground leading-tight">
              {totalTodayTasks === 0
                ? 'Todo al día por hoy'
                : completionRate === 100
                  ? '¡Completaste todo lo de hoy!'
                  : `${kpis.doneToday} de ${totalTodayTasks} tareas listas`}
            </h2>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                {formattedDate}
              </span>

              {totalTodayTasks > 0 ? (
                <div className="flex items-center gap-2">
                  <div className="w-32 sm:w-44 h-2 rounded-full bg-primary/15 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${completionRate}%` }}
                      transition={{ type: 'spring', stiffness: 90, damping: 18 }}
                      className={cn(
                        'h-full rounded-full',
                        completionRate === 100 ? 'bg-emerald-500' : 'bg-primary',
                      )}
                    />
                  </div>
                  <span
                    className={cn(
                      'font-mono font-bold text-xs sm:text-sm tabular-nums',
                      completionRate === 100 ? 'text-emerald-500' : 'text-primary',
                    )}
                  >
                    {completionRate}%
                  </span>
                </div>
              ) : (
                <span className="text-xs sm:text-sm text-muted-foreground">
                  No tienes vencimientos pendientes para hoy. Buen momento para avanzar en el backlog.
                </span>
              )}

              {completionRate === 100 && totalTodayTasks > 0 ? (
                <span className="inline-flex items-center gap-1.5 py-0.5 px-2.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Todas las tareas del día completadas</span>
                </span>
              ) : null}

              {kpis.overdue > 0 ? (
                <span className="inline-flex items-center gap-1.5 py-0.5 px-2.5 font-mono tabular-nums text-xs font-medium rounded-full border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{kpis.overdue} vencida{kpis.overdue > 1 ? 's' : ''}</span>
                </span>
              ) : null}
            </div>
          </div>

          {/* Selector de proyecto y Acción Primaria */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full sm:w-[200px] justify-between h-9 text-xs font-medium rounded-lg"
                  aria-label="Filtrar tareas por proyecto"
                >
                  <span className="flex items-center gap-2 truncate">
                    {selectedProject === 'all' ? (
                      'Todos los proyectos'
                    ) : (
                      <>
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: projects.find((p) => p.id === selectedProject)?.color }}
                        />
                        <span className="truncate">{projects.find((p) => p.id === selectedProject)?.name}</span>
                      </>
                    )}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-50 shrink-0" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-[200px]">
                <DropdownMenuItem onClick={() => setSelectedProject('all')}>
                  Todos los proyectos
                </DropdownMenuItem>
                {projects.map((p) => (
                  <DropdownMenuItem key={p.id} onClick={() => setSelectedProject(p.id)} className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                    <span className="truncate text-xs">{p.name}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {focus.length > 0 && (
              <Button
                onClick={() => focusTimer.startFocus(focus[0].id, focus[0].title)}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs whitespace-nowrap shadow-xs flex items-center gap-2 h-9 px-4 cursor-pointer rounded-lg"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Iniciar Enfoque</span>
              </Button>
            )}
          </div>
        </div>

        {/* Telemetría Operativa Integrada */}
        <div className="mt-4 pt-3.5 border-t border-border/70 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-x-4 gap-y-3 md:gap-x-0 md:divide-x md:divide-border/60 min-w-0">
          {/* 1. Para hoy */}
          <div className="md:px-4 first:md:pl-0 last:md:pr-0 min-w-0">
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground truncate">
                Para hoy
              </span>
              <Clock className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
            </div>
            <div className="font-mono tabular-nums font-bold text-xl leading-tight text-foreground">
              {kpis.dueToday}
            </div>
            <span className="text-[11px] text-muted-foreground truncate block mt-0.5">
              con fecha de hoy
            </span>
          </div>

          {/* 2. Vencidas */}
          <div className="md:px-4 first:md:pl-0 last:md:pr-0 min-w-0">
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span
                className={cn(
                  'text-[11px] font-semibold truncate',
                  kpis.overdue > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-muted-foreground',
                )}
              >
                Vencidas
              </span>
              <AlertTriangle
                className={cn(
                  'h-3.5 w-3.5 shrink-0',
                  kpis.overdue > 0 ? 'text-rose-500' : 'text-muted-foreground/60',
                )}
              />
            </div>
            <div
              className={cn(
                'font-mono tabular-nums font-bold text-xl leading-tight',
                kpis.overdue > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground',
              )}
            >
              {kpis.overdue}
            </div>
            <span
              className={cn(
                'text-[11px] truncate block mt-0.5 font-medium',
                kpis.overdue > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400',
              )}
            >
              {kpis.overdue > 0 ? 'requieren atención' : 'al día'}
            </span>
          </div>

          {/* 3. En curso */}
          <div className="md:px-4 first:md:pl-0 last:md:pr-0 min-w-0">
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground truncate">
                En curso
              </span>
              <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            </div>
            <div className="font-mono tabular-nums font-bold text-xl leading-tight text-foreground">
              {kpis.wip}
            </div>
            <span className="text-[11px] text-muted-foreground truncate block mt-0.5">
              {kpis.wip > 3 ? 'carga alta' : 'en progreso'}
            </span>
          </div>

          {/* 4. Hechas hoy */}
          <div className="md:px-4 first:md:pl-0 last:md:pr-0 min-w-0">
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground truncate">
                Hechas hoy
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            </div>
            <div className="font-mono tabular-nums font-bold text-xl leading-tight text-foreground">
              {kpis.doneToday}
            </div>
            <span
              className={cn(
                'font-mono tabular-nums text-[11px] truncate block mt-0.5',
                doneDelta > 0
                  ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                  : doneDelta < 0
                    ? 'text-rose-600 dark:text-rose-400 font-medium'
                    : 'text-muted-foreground',
              )}
            >
              {doneDelta > 0 ? `+${doneDelta}` : `${doneDelta}`} vs sem. ant.
            </span>
          </div>

          {/* 5. Tiempo en foco */}
          <div className="md:px-4 first:md:pl-0 last:md:pr-0 min-w-0 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground truncate">
                Tiempo en foco
              </span>
              <Timer className="h-3.5 w-3.5 text-primary shrink-0" />
            </div>
            <div className="font-mono tabular-nums font-bold text-xl leading-tight text-foreground">
              {focusTimeFormatted}
            </div>
            <span className="text-[11px] text-muted-foreground truncate block mt-0.5">
              {focusTimer.isRunning ? 'sesión activa' : 'acumulado hoy'}
            </span>
          </div>
        </div>
      </Card>

      {/* Nivel 1: Espacio Principal — Ejecución Prioritaria (~65%) + Notas (~35%) */}
      <div className="grid gap-4 lg:gap-5 grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)] xl:grid-cols-[minmax(0,1.85fr)_minmax(350px,1fr)] 2xl:grid-cols-[minmax(0,2fr)_minmax(380px,1fr)] w-full min-w-0 items-start">
        {/* Columna Izquierda: Ejecución prioritaria */}
        <div className="flex flex-col gap-4 lg:gap-5 w-full min-w-0">
          <QuickAdd
            defaultProjectId={selectedProject !== 'all' ? selectedProject : null}
            defaultDueAt={startOfDay(new Date()).toISOString()}
          />

          {/* Tu Foco de Hoy */}
          <Card className="p-4 sm:p-5 lg:p-6 shadow-none">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold tracking-tight text-foreground">
                Tu foco de hoy
              </h3>
              <span className="font-mono font-semibold text-xs text-muted-foreground tabular-nums">
                {focus.length} {focus.length === 1 ? 'tarea' : 'tareas'}
              </span>
            </div>

            {focus.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 border border-primary/20 text-primary mb-3">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h4 className="font-semibold text-base tracking-tight text-foreground mb-1">
                  Nada urgente para hoy
                </h4>
                <p className="text-sm text-muted-foreground max-w-sm mb-4">
                  No tienes tareas vencidas ni con fecha de hoy. Buen momento para adelantar el backlog.
                </p>
                <Button asChild variant="outline" size="sm">
                  <RouterLink to="/tablero">Ver el tablero</RouterLink>
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 w-full min-w-0">
                <AnimatePresence mode="popLayout" initial={false}>
                  {focus.map((t) => (
                    <motion.div
                      key={t.id}
                      className="w-full min-w-0"
                      layout="position"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] as const }}
                    >
                      <TaskRow task={t} onOpen={openTask} showStatus={false} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </Card>

          {/* Próximos 7 días */}
          <Card className="p-4 sm:p-5 lg:p-6 shadow-none">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold tracking-tight text-foreground">
                Próximos 7 días
              </h3>
              {upcoming.length > 0 && (
                <span className="font-mono font-semibold text-xs text-muted-foreground tabular-nums">
                  {upcoming.length} {upcoming.length === 1 ? 'tarea' : 'tareas'}
                </span>
              )}
            </div>

            {upcoming.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 px-4 text-center">
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 border border-primary/20 text-primary mb-2.5">
                  <Calendar className="h-5 w-5" />
                </div>
                <h4 className="font-semibold text-sm tracking-tight text-foreground mb-1">
                  Sin vencimientos en los próximos 7 días
                </h4>
                <p className="text-xs text-muted-foreground max-w-xs">
                  No tienes entregas programadas para esta semana. Planifica desde el tablero.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2 w-full min-w-0">
                <AnimatePresence mode="popLayout" initial={false}>
                  {upcoming.map((t) => (
                    <motion.div
                      key={t.id}
                      className="w-full min-w-0"
                      layout="position"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] as const }}
                    >
                      <TaskRow task={t} onOpen={openTask} dense showStatus={false} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </Card>
        </div>

        {/* Columna Derecha: Notas y Accesos Fijados */}
        <div className="flex flex-col gap-4 lg:gap-5 w-full min-w-0">
          <TodayNotesPanel selectedProject={selectedProject} />

          {/* Accesos Fijados (Herramientas y Enlaces) */}
          <Card className="p-4 sm:p-5 shadow-none min-w-0">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold tracking-tight text-foreground">
                Accesos fijados
              </h3>
              <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                <RouterLink to="/enlaces">Gestionar</RouterLink>
              </Button>
            </div>

            {pinned.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                Fija tus herramientas y accesos frecuentes en la pestaña Enlaces para tenerlos aquí a mano.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {pinned.map((r) => {
                  const badge = getPlatformBadge(r.url)
                  const rawBadgeColor = badge ? badge.color : (isDark ? '#38BDF8' : '#2563EB')
                  const badgeColor =
                    !isDark && rawBadgeColor.toLowerCase() === '#d97706'
                      ? '#B45309'
                      : rawBadgeColor
                  return (
                    <motion.div
                      key={r.id}
                      whileHover={{ y: -2, transition: { duration: 0.15 } }}
                      whileTap={{ scale: 0.99 }}
                    >
                      <a
                        href={sanitizeHttpUrl(r.url) || undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${r.title} (${badge ? badge.name : RESOURCE_LABEL[r.kind]}) - abre en nueva pestaña`}
                        onClick={() => updateResource(r.id, { lastOpenedAt: new Date().toISOString() })}
                        className="flex items-center gap-3 p-2.5 rounded-lg border border-border/60 bg-muted/25 hover:bg-muted/50 transition-all hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary text-foreground"
                      >
                        <div
                          className="flex items-center justify-center w-8 h-8 rounded-lg shrink-0 text-xs font-bold font-mono"
                          style={{
                            backgroundColor: `${badgeColor}15`,
                            color: badgeColor,
                          }}
                        >
                          {badge ? (
                            <span className="font-mono text-[10px] font-bold tracking-tight">
                              {badge.name.slice(0, 3).toUpperCase()}
                            </span>
                          ) : (
                            KIND_ICON[r.kind]
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate text-foreground">
                            {r.title}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {badge ? badge.name : RESOURCE_LABEL[r.kind]}
                            {r.workspace ? ` · ${r.workspace}` : ''}
                          </div>
                        </div>

                        <ExternalLink className="h-4 w-4 text-muted-foreground shrink-0" />
                      </a>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Nivel 2: Banda Secundaria de Completadas y Velocidad */}
      <div className="grid gap-4 lg:gap-5 grid-cols-1 md:grid-cols-2 w-full min-w-0 items-start">
        {/* Hechas Hoy */}
        <Card className="p-4 sm:p-5 shadow-none min-w-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              Hechas hoy
            </h3>
            {doneToday.length > 0 && (
              <Badge
                variant="outline"
                className="h-5 px-2 font-mono text-[11px] font-semibold tabular-nums border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              >
                {doneToday.length} completada{doneToday.length === 1 ? '' : 's'}
              </Badge>
            )}
          </div>

          {doneToday.length === 0 ? (
            <div className="flex items-center gap-3 py-2 px-1">
              <div className="flex items-center justify-center w-9 h-9 rounded-full bg-emerald-500/10 text-emerald-500 shrink-0">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">
                  Sin tareas completadas aún hoy
                </div>
                <p className="text-xs text-muted-foreground">
                  Las tareas que completes hoy aparecerán aquí para celebrar tu avance.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 w-full min-w-0">
              <AnimatePresence mode="popLayout" initial={false}>
                {doneToday.map((t) => (
                  <motion.div
                    key={t.id}
                    className="w-full min-w-0"
                    layout="position"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20, transition: { duration: 0.18 } }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] as const }}
                  >
                    <TaskRow task={t} onOpen={openTask} dense showStatus={false} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </Card>

        {/* Actividad y Velocidad (Últimas 2 semanas) */}
        <Card className="p-4 sm:p-5 shadow-none min-w-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              Últimas 2 semanas
            </h3>
            <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
              <RouterLink to="/metricas">Ver métricas</RouterLink>
            </Button>
          </div>

          <div className="w-full min-w-0 overflow-hidden">
            <Suspense
              fallback={<div className="h-[150px] w-full rounded-md bg-muted/40 animate-pulse" />}
            >
              <BarChart
                height={CHART_HEIGHT}
                series={[
                  {
                    data: series.map((p) => p.completed),
                    label: 'Completadas',
                    color: isDark ? '#38BDF8' : '#2563EB',
                  },
                ]}
                xAxis={[
                  {
                    data: series.map((p) => fmt(p.date, 'd')),
                    scaleType: 'band',
                    tickLabelStyle: { fontSize: 10, fontFamily: 'monospace' },
                  },
                ]}
                yAxis={[{ tickMinStep: 1, tickLabelStyle: { fontSize: 10, fontFamily: 'monospace' } }]}
                margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
                borderRadius={6}
                hideLegend
                grid={{ horizontal: true }}
              />
            </Suspense>
          </div>

          <Separator className="my-3 opacity-60" />

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-muted-foreground truncate">
                Cerradas 7d
              </span>
              <span className="font-mono font-bold text-xl tabular-nums text-foreground">
                {kpis.doneWeek}
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-muted-foreground truncate">
                Ciclo medio
              </span>
              <span className="font-mono font-bold text-xl tabular-nums text-foreground">
                {kpis.avgCycleDays === null ? '—' : `${kpis.avgCycleDays}d`}
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-muted-foreground truncate">
                Abiertas
              </span>
              <span className="font-mono font-bold text-xl tabular-nums text-foreground">
                {kpis.openTasks}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
