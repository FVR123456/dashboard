import { useMemo, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { BarChart } from '@mui/x-charts/BarChart'
import { PieChart } from '@mui/x-charts/PieChart'
import {
  Clock,
  Calendar,
  CheckCircle2,
  Download,
  Hourglass,
  Flame,
  Printer,
  Gauge,
  TrendingUp,
} from 'lucide-react'
import { AreaChart } from '@/components/charts/area-chart'
import { Area } from '@/components/charts/area'
import { Grid } from '@/components/charts/grid'
import { XAxis } from '@/components/charts/x-axis'
import { ChartTooltip } from '@/components/charts/tooltip/chart-tooltip'
import { Heatmap } from '@/components/common/Heatmap'
import { KpiCard, SectionTitle } from '@/components/ui/bits'
import { useData } from '@/hooks'
import {
  buildSeries,
  computeEstimationAccuracy,
  computeKpis,
  dayOfWeekStats,
  exportMetricsReport,
  formatMinutes,
  projectStats,
  streaks,
  tagStats,
} from '@/domain/metrics'
import { COMPONENT, STATUS_COLOR, mono } from '@/theme'
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from '@/types'

const RANGES = [
  { days: 30, label: '30 días' },
  { days: 90, label: '90 días' },
  { days: 180, label: '6 meses' },
]

export function Metrics() {
  const { tasks, projects } = useData()
  const [range, setRange] = useState(30)
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all')

  const scopedTasks = useMemo(() => {
    if (selectedProjectId === 'all') return tasks
    return tasks.filter((t) => t.projectId === selectedProjectId)
  }, [tasks, selectedProjectId])

  const selectedProjectObj = useMemo(
    () => (selectedProjectId === 'all' ? null : projects.find((p) => p.id === selectedProjectId) ?? null),
    [projects, selectedProjectId],
  )

  const root = useMemo(() => scopedTasks.filter((t) => !t.parentId), [scopedTasks])
  const kpis = useMemo(() => computeKpis(root), [root])
  const streak = useMemo(() => streaks(scopedTasks), [scopedTasks])
  const series = useMemo(() => buildSeries(root, range), [root, range])
  const stats = useMemo(() => projectStats(root, projects, range), [root, projects, range])
  const tags = useMemo(() => tagStats(root.filter((t) => !t.completedAt)), [root])
  const dowStats = useMemo(() => dayOfWeekStats(scopedTasks, range), [scopedTasks, range])
  const accuracy = useMemo(() => computeEstimationAccuracy(scopedTasks), [scopedTasks])

  const totalDone = series.reduce((a, p) => a + p.completed, 0)
  const totalCreated = series.reduce((a, p) => a + p.created, 0)
  const perDay = Math.round((totalDone / range) * 10) / 10
  const minutes = useMemo(
    () => root.reduce((a, t) => a + (t.spentMin || 0), 0),
    [root],
  )

  const throughputRate = useMemo(() => {
    if (totalCreated === 0) return totalDone > 0 ? 100 : 0
    return Math.round((totalDone / totalCreated) * 100)
  }, [totalDone, totalCreated])

  const statusDistribution = useMemo(
    () =>
      STATUSES.filter((s) => s !== 'done')
        .map((s) => ({
          id: s,
          value: root.filter((t) => !t.completedAt && t.status === s).length,
          label: STATUS_LABEL[s],
          color: STATUS_COLOR[s],
        }))
        .filter((d) => d.value > 0),
    [root],
  )

  const priorityDistribution = useMemo(
    () =>
      PRIORITIES.map((p) => ({
        id: p,
        value: root.filter((t) => !t.completedAt && t.priority === p).length,
        label: PRIORITY_LABEL[p],
        color:
          p === 'urgent'
            ? '#ef4444'
            : p === 'high'
              ? '#f97316'
              : p === 'medium'
                ? '#3b82f6'
                : '#94a3b8',
      })).filter((d) => d.value > 0),
    [root],
  )

  // Datos para el gráfico interactivo AreaChart
  const bklitSeriesData = useMemo(() => {
    if (range <= 30) {
      return series.map((p) => ({
        date: p.date,
        completed: p.completed,
        created: p.created,
      }))
    }
    const buckets: { date: Date; completed: number; created: number }[] = []
    for (let i = 0; i < series.length; i += 7) {
      const chunk = series.slice(i, i + 7)
      buckets.push({
        date: chunk[0].date,
        completed: chunk.reduce((a, p) => a + p.completed, 0),
        created: chunk.reduce((a, p) => a + p.created, 0),
      })
    }
    return buckets
  }, [series, range])

  const topProjects = stats.slice(0, 7)

  const handleExportCsv = () => {
    exportMetricsReport({
      rangeDays: range,
      projectName: selectedProjectObj ? selectedProjectObj.name : 'Todos los proyectos',
      totalDone,
      totalCreated,
      throughputRate,
      streakDays: streak.current,
      avgCycleDays: kpis.avgCycleDays,
      totalMinutes: minutes,
      tasks: scopedTasks,
    })
  }

  return (
    <div className="space-y-6">
      {/* Estilos para impresión */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              header, nav, aside, .no-print, button { display: none !important; }
              body, main, #root { background: #ffffff !important; color: #0f172a !important; margin: 0 !important; padding: 0 !important; }
              .card-print { border: 1px solid #e2e8f0 !important; box-shadow: none !important; break-inside: avoid; }
            }
          `,
        }}
      />

      {/* Toolbar superior */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented range selector */}
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => setRange(r.days)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                  range === r.days
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Project selector */}
          <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
            <SelectTrigger aria-label="Proyecto" className="h-8 w-auto min-w-[160px] rounded-lg text-xs font-medium">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">
                Todos los proyectos
              </SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id} className="text-xs">
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden lg:inline text-xs text-muted-foreground">
            {totalDone} cerradas · {totalCreated} creadas
          </span>
          <Button variant="outline" size="sm" onClick={handleExportCsv} className="gap-1.5 text-xs h-8">
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-1.5 text-xs h-8">
            <Printer className="w-3.5 h-3.5" />
            Imprimir
          </Button>
        </div>
      </div>

      <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <KpiCard
                label="Completadas"
                value={totalDone}
                hint={`${perDay}/día de media`}
                accent="#10b981"
                icon={<CheckCircle2 className="w-4 h-4" />}
              />
              <KpiCard
                label="Tasa de cierre"
                value={`${throughputRate}%`}
                hint={`${totalDone} hechas / ${totalCreated} creadas`}
                accent={
                  throughputRate >= 100
                    ? '#10b981'
                    : throughputRate >= 70
                      ? '#f59e0b'
                      : '#ef4444'
                }
                icon={<Gauge className="w-4 h-4" />}
              />
              <KpiCard
                label="Racha actual"
                value={streak.current}
                unit={streak.current === 1 ? 'día' : 'días'}
                hint={`mejor: ${streak.best}`}
                accent="#f59e0b"
                icon={<Flame className="w-4 h-4" />}
              />
              <KpiCard
                label="Ciclo medio"
                value={kpis.avgCycleDays === null ? '—' : kpis.avgCycleDays}
                unit={kpis.avgCycleDays === null ? '' : 'días'}
                hint="de creada a cerrada"
                icon={<Hourglass className="w-4 h-4" />}
              />
              <KpiCard
                label="Tiempo reg."
                value={formatMinutes(minutes)}
                hint={`${formatMinutes(kpis.minutesWeek)} esta sem.`}
                accent="#0ea5e9"
                icon={<Clock className="w-4 h-4" />}
              />
              <KpiCard
                label="Precisión est."
                value={accuracy.ratioPercent !== null ? `${accuracy.ratioPercent}%` : '—'}
                hint={
                  accuracy.ratioPercent !== null
                    ? `${formatMinutes(accuracy.totalSpentMin)} vs ${formatMinutes(accuracy.totalEstimatedMin)}`
                    : 'Sin estimar'
                }
                accent="#8b5cf6"
                icon={<TrendingUp className="w-4 h-4" />}
              />
          </div>

          {/* Flujo de trabajo interactivo */}
          <Card className="card-print p-4 overflow-hidden">
            <SectionTitle
              action={
                <div className="flex items-center gap-3">
                  <Legend color="#3b82f6" label="Completadas" />
                  <Legend color="#94a3b8" label="Creadas" />
                </div>
              }
            >
              Flujo de trabajo {range > 30 ? '(por semana)' : '(por día)'}
            </SectionTitle>

            <div className="w-full h-72 pt-2">
              <AreaChart
                data={bklitSeriesData}
                xDataKey="date"
                aspectRatio="auto"
                className="w-full h-full"
                style={{ height: '100%', width: '100%' }}
                margin={{ top: 16, right: 16, bottom: 28, left: 16 }}
                animationDuration={0}
              >
                <Grid horizontal stroke="var(--chart-grid, #e2e8f0)" strokeDasharray="3 3" />
                <Area
                  dataKey="completed"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
                <Area
                  dataKey="created"
                  stroke="#94a3b8"
                  fill="#94a3b8"
                  fillOpacity={0.1}
                  strokeWidth={1.5}
                />
                <XAxis numTicks={range <= 30 ? 7 : 10} />
                <ChartTooltip />
              </AreaChart>
            </div>
          </Card>

          {/* Heatmap */}
          <Card className="card-print p-4">
            <SectionTitle icon={<Calendar className="w-4 h-4" />}>
              Actividad diaria (Heatmap)
            </SectionTitle>
            <Heatmap tasks={scopedTasks} weeks={range <= 30 ? 18 : 26} />
          </Card>

          {/* Cuadrícula inferior */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-4">
              <Card className="card-print p-4">
                <SectionTitle>Días más productivos ({range} días)</SectionTitle>
                <div className="w-full overflow-hidden">
                  <BarChart
                    height={220}
                    series={[
                      {
                        data: dowStats.map((d) => d.count),
                        label: 'Tareas cerradas',
                        color: '#10b981',
                        valueFormatter: (v) => `${v ?? 0} tareas`,
                      },
                      {
                        data: dowStats.map((d) => d.hours),
                        label: 'Horas dedicadas',
                        color: '#0ea5e9',
                        valueFormatter: (v) => `${v ?? 0} h`,
                      },
                    ]}
                    xAxis={[
                      {
                        data: dowStats.map((d) => d.short),
                        scaleType: 'band',
                        tickLabelStyle: { fontSize: 11, fontFamily: mono },
                      },
                    ]}
                    yAxis={[{ tickMinStep: 1, tickLabelStyle: { fontSize: 10, fontFamily: mono } }]}
                    margin={{ left: 0, right: 10, top: 10, bottom: 0 }}
                    borderRadius={COMPONENT.radiusChip}
                    grid={{ horizontal: true }}
                  />
                </div>
              </Card>

              <Card className="card-print p-4">
                <SectionTitle>Tiempo y cierre por proyecto</SectionTitle>
                {topProjects.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    Aún no hay actividad por proyecto en este rango.
                  </p>
                ) : (
                  <>
                    <div className="w-full overflow-hidden">
                      <BarChart
                        height={Math.max(180, topProjects.length * 40)}
                        layout="horizontal"
                        series={[
                          {
                            data: topProjects.map((s) => Math.round((s.minutes / 60) * 10) / 10),
                            label: 'Horas',
                            color: '#3b82f6',
                            valueFormatter: (v) => `${v ?? 0} h`,
                          },
                          {
                            data: topProjects.map((s) => s.done),
                            label: 'Cerradas',
                            color: '#f59e0b',
                          },
                        ]}
                        yAxis={[
                          {
                            data: topProjects.map((s) => s.project?.name ?? 'Sin proyecto'),
                            scaleType: 'band',
                            width: 110,
                            tickLabelStyle: { fontSize: 11 },
                          },
                        ]}
                        xAxis={[{ tickLabelStyle: { fontSize: 10, fontFamily: mono } }]}
                        margin={{ left: 0, right: 10, top: 6, bottom: 0 }}
                        borderRadius={COMPONENT.radiusChip}
                        grid={{ vertical: true }}
                      />
                    </div>
                    <Separator className="my-3" />
                    <div className="space-y-1.5">
                      {topProjects.map((s) => (
                        <div key={s.project?.id ?? 'none'} className="flex items-center gap-2 text-xs">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: s.project?.color ?? '#94a3b8' }}
                          />
                          <span className="truncate flex-1 font-medium">{s.project?.name ?? 'Sin proyecto'}</span>
                          <span className="text-muted-foreground font-mono tabular-nums text-[11px]">
                            {s.open} abiertas · {s.done} cerradas · {formatMinutes(s.minutes)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Card>
            </div>

            <div className="space-y-4">
              <Card className="card-print p-4">
                <SectionTitle>Trabajo abierto por estado</SectionTitle>
                {statusDistribution.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    Todo cerrado. Nada abierto ahora mismo.
                  </p>
                ) : (
                  <div className="w-full overflow-hidden">
                    <PieChart
                      height={200}
                      series={[
                        {
                          data: statusDistribution,
                          innerRadius: 46,
                          paddingAngle: 2,
                          cornerRadius: COMPONENT.radiusChip,
                          highlightScope: { highlight: 'item', fade: 'global' },
                        },
                      ]}
                      margin={{ top: 6, bottom: 6 }}
                    />
                  </div>
                )}
              </Card>

              <Card className="card-print p-4">
                <SectionTitle>Abierto por prioridad</SectionTitle>
                {priorityDistribution.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    Sin tareas abiertas.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {priorityDistribution.map((d) => {
                      const total = priorityDistribution.reduce((a, x) => a + x.value, 0)
                      const pct = Math.round((d.value / total) * 100)
                      return (
                        <div key={d.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-foreground">{d.label}</span>
                            <span className="font-mono text-muted-foreground text-[11px] tabular-nums">
                              {d.value} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: d.color }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>

              {tags.length > 0 && (
                <Card className="card-print p-4">
                  <SectionTitle>Etiquetas más activas</SectionTitle>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((t) => (
                      <Badge
                        key={t.tag}
                        variant="outline"
                        className="font-mono text-[11px] tabular-nums font-normal"
                      >
                        #{t.tag} · {t.count}
                      </Badge>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          </div>
      </div>
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-2.5 h-1 rounded-full shrink-0" style={{ backgroundColor: color }} />
      <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
    </div>
  )
}
export default Metrics
