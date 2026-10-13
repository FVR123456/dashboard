import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import { Stack, Typography } from '@/components/ui'
import { useTheme } from '@mui/material/styles'
import { BarChart } from '@mui/x-charts/BarChart'
import { PieChart } from '@mui/x-charts/PieChart'
import AccessTimeIcon from '@mui/icons-material/AccessTime'
import CalendarMonthIcon from '@mui/icons-material/CalendarMonthOutlined'
import CheckCircleIcon from '@mui/icons-material/CheckCircleOutlined'
import FileDownloadIcon from '@mui/icons-material/FileDownloadOutlined'
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmptyOutlined'
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment'
import PrintIcon from '@mui/icons-material/PrintOutlined'
import SpeedIcon from '@mui/icons-material/Speed'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import { motion, AnimatePresence, type Variants } from 'motion/react'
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
import { COMPONENT, PRIMITIVE, PRIORITY_COLOR, STATUS_COLOR, mono } from '@/theme'
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from '@/types'

const RANGES = [
  { days: 30, label: '30 días' },
  { days: 90, label: '90 días' },
  { days: 180, label: '6 meses' },
]

const kpiContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
    },
  },
}

const kpiItemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as const },
  },
}

export function Metrics() {
  const theme = useTheme()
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
        color: PRIORITY_COLOR[p],
      })).filter((d) => d.value > 0),
    [root],
  )

  // Datos para el gráfico de área interactivo Bklit UI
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
    <Stack spacing={2.5}>
      {/* Estilos para impresión limpia (PDF) */}
      <Box
        component="style"
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              header, nav, aside, .no-print, button, .MuiToggleButtonGroup-root { display: none !important; }
              body, main, #root { background: ${PRIMITIVE.white} !important; color: ${PRIMITIVE.slate[900]} !important; margin: 0 !important; padding: 0 !important; }
              .MuiCard-root { border: 1px solid ${PRIMITIVE.slate[200]} !important; box-shadow: none !important; break-inside: avoid; }
            }
          `,
        }}
      />

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent="space-between"
        spacing={1.5}
        className="no-print"
      >
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ flexWrap: 'wrap', gap: 1 }}>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={range}
            onChange={(_, v) => v && setRange(v as number)}
          >
            {RANGES.map((r) => (
              <ToggleButton key={r.days} value={r.days} sx={{ px: 2 }}>
                {r.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>

          <TextField
            select
            size="small"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            slotProps={{ select: { displayEmpty: true } }}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="all">Todos los proyectos</MenuItem>
            {projects.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: p.color, flexShrink: 0 }} />
                  <Typography variant="body2" noWrap>
                    {p.name}
                  </Typography>
                </Stack>
              </MenuItem>
            ))}
          </TextField>
        </Stack>

        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', lg: 'block' } }}>
            {totalDone} cerradas · {totalCreated} creadas en el periodo
          </Typography>
          <Button
            variant="outlined"
            size="small"
            startIcon={<FileDownloadIcon />}
            onClick={handleExportCsv}
            sx={{ textTransform: 'none' }}
          >
            Exportar CSV
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={<PrintIcon />}
            onClick={() => window.print()}
            sx={{ textTransform: 'none' }}
          >
            Imprimir / PDF
          </Button>
        </Stack>
      </Stack>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${range}-${selectedProjectId}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          <Stack spacing={2.5}>
            {/* Grid de KPIs animados con Motion */}
            <Box
              component={motion.div}
              variants={kpiContainerVariants}
              initial="hidden"
              animate="visible"
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: {
                  xs: 'repeat(2, 1fr)',
                  sm: 'repeat(3, 1fr)',
                  lg: 'repeat(6, 1fr)',
                },
              }}
            >
              <motion.div variants={kpiItemVariants} whileHover={{ y: -3, transition: { duration: 0.15 } }}>
                <KpiCard
                  label="Completadas"
                  value={totalDone}
                  hint={`${perDay}/dia de media`}
                  accent={theme.palette.success.main}
                  icon={<CheckCircleIcon fontSize="small" />}
                />
              </motion.div>

              <motion.div variants={kpiItemVariants} whileHover={{ y: -3, transition: { duration: 0.15 } }}>
                <KpiCard
                  label="Tasa de cierre"
                  value={`${throughputRate}%`}
                  hint={`${totalDone} hechas / ${totalCreated} creadas`}
                  accent={
                    throughputRate >= 100
                      ? theme.palette.success.main
                      : throughputRate >= 70
                        ? theme.palette.warning.main
                        : theme.palette.error.main
                  }
                  icon={<SpeedIcon fontSize="small" />}
                />
              </motion.div>

              <motion.div variants={kpiItemVariants} whileHover={{ y: -3, transition: { duration: 0.15 } }}>
                <KpiCard
                  label="Racha actual"
                  value={streak.current}
                  unit={streak.current === 1 ? 'dia' : 'dias'}
                  hint={`mejor racha: ${streak.best}`}
                  accent={theme.palette.warning.main}
                  icon={<LocalFireDepartmentIcon fontSize="small" />}
                />
              </motion.div>

              <motion.div variants={kpiItemVariants} whileHover={{ y: -3, transition: { duration: 0.15 } }}>
                <KpiCard
                  label="Ciclo medio"
                  value={kpis.avgCycleDays === null ? '—' : kpis.avgCycleDays}
                  unit={kpis.avgCycleDays === null ? '' : 'dias'}
                  hint="de creada a cerrada"
                  icon={<HourglassEmptyIcon fontSize="small" />}
                />
              </motion.div>

              <motion.div variants={kpiItemVariants} whileHover={{ y: -3, transition: { duration: 0.15 } }}>
                <KpiCard
                  label="Tiempo registrado"
                  value={formatMinutes(minutes)}
                  hint={`${formatMinutes(kpis.minutesWeek)} esta semana`}
                  accent={theme.palette.info.main}
                  icon={<AccessTimeIcon fontSize="small" />}
                />
              </motion.div>

              <motion.div variants={kpiItemVariants} whileHover={{ y: -3, transition: { duration: 0.15 } }}>
                <KpiCard
                  label="Precision estimado"
                  value={accuracy.ratioPercent !== null ? `${accuracy.ratioPercent}%` : '—'}
                  hint={
                    accuracy.ratioPercent !== null
                      ? `${formatMinutes(accuracy.totalSpentMin)} vs ${formatMinutes(accuracy.totalEstimatedMin)} est.`
                      : 'Sin tareas estimadas'
                  }
                  accent={theme.palette.secondary.main}
                  icon={<TrendingUpIcon fontSize="small" />}
                />
              </motion.div>
            </Box>

            {/* Gráfico interactivo Bklit UI AreaChart con Motion */}
            <Card sx={{ p: 2.5, position: 'relative', overflow: 'hidden' }}>
              <SectionTitle
                action={
                  <Stack direction="row" spacing={2} alignItems="center">
                    <Legend color="var(--chart-1)" label="Completadas" />
                    <Legend color="var(--chart-2)" label="Creadas" />
                  </Stack>
                }
              >
                Flujo de trabajo {range > 30 ? '(por semana)' : '(por día)'}
              </SectionTitle>

              <Box sx={{ width: '100%', height: 280, pt: 1 }}>
                <AreaChart
                  data={bklitSeriesData}
                  xDataKey="date"
                  aspectRatio="auto"
                  className="w-full h-full"
                  style={{ height: '100%', width: '100%' }}
                  margin={{ top: 16, right: 16, bottom: 28, left: 16 }}
                  animationDuration={850}
                >
                  <Grid horizontal stroke="var(--chart-grid)" strokeDasharray="3 3" />
                  <Area
                    dataKey="completed"
                    stroke="var(--chart-1)"
                    fill="var(--chart-1)"
                    fillOpacity={0.25}
                    strokeWidth={2}
                  />
                  <Area
                    dataKey="created"
                    stroke="var(--chart-2)"
                    fill="var(--chart-2)"
                    fillOpacity={0.12}
                    strokeWidth={1.5}
                  />
                  <XAxis numTicks={range <= 30 ? 7 : 10} />
                  <ChartTooltip />
                </AreaChart>
              </Box>
            </Card>

            {/* Heatmap de actividad */}
            <Card sx={{ p: 2 }}>
              <SectionTitle icon={<CalendarMonthIcon fontSize="inherit" />}>Actividad diaria (Heatmap)</SectionTitle>
              <Heatmap tasks={scopedTasks} weeks={range <= 30 ? 18 : 26} />
            </Card>

            {/* Cuadrícula inferior: Días más productivos, Proyectos, Estado y Prioridad */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1.2fr 1fr', lg: '1.4fr 1fr' } }}>
              <Stack spacing={2}>
                <Card sx={{ p: 2 }}>
                  <SectionTitle>Días más productivos de la semana ({range} días)</SectionTitle>
                  <BarChart
                    height={220}
                    series={[
                      {
                        data: dowStats.map((d) => d.count),
                        label: 'Tareas cerradas',
                        color: theme.palette.success.main,
                        valueFormatter: (v) => `${v ?? 0} tareas`,
                      },
                      {
                        data: dowStats.map((d) => d.hours),
                        label: 'Horas dedicadas',
                        color: theme.palette.info.main,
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
                </Card>

                <Card sx={{ p: 2 }}>
                  <SectionTitle>Tiempo y cierre por proyecto</SectionTitle>
                  {topProjects.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                      Aún no hay actividad por proyecto en este rango.
                    </Typography>
                  ) : (
                    <>
                      <BarChart
                        height={Math.max(180, topProjects.length * 42)}
                        layout="horizontal"
                        series={[
                          {
                            data: topProjects.map((s) => Math.round((s.minutes / 60) * 10) / 10),
                            label: 'Horas',
                            color: theme.palette.primary.main,
                            valueFormatter: (v) => `${v ?? 0} h`,
                          },
                          {
                            data: topProjects.map((s) => s.done),
                            label: 'Cerradas',
                            color: theme.palette.warning.main,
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
                      <Divider sx={{ my: 1.5 }} />
                      <Stack spacing={0.75}>
                        {topProjects.map((s) => (
                          <Stack key={s.project?.id ?? 'none'} direction="row" alignItems="center" spacing={1}>
                            <Box
                              sx={{
                                width: 8,
                                height: 8,
                                borderRadius: '2px',
                                bgcolor: s.project?.color ?? 'text.disabled',
                              }}
                            />
                            <Typography variant="body2" sx={{ flex: 1 }} noWrap>
                              {s.project?.name ?? 'Sin proyecto'}
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{
                                fontFamily: mono,
                                fontVariantNumeric: 'tabular-nums',
                                fontFeatureSettings: '"tnum" 1',
                              }}
                            >
                              {s.open} abiertas · {s.done} cerradas · {formatMinutes(s.minutes)}
                            </Typography>
                          </Stack>
                        ))}
                      </Stack>
                    </>
                  )}
                </Card>
              </Stack>

              <Stack spacing={2}>
                <Card sx={{ p: 2 }}>
                  <SectionTitle>Trabajo abierto por estado</SectionTitle>
                  {statusDistribution.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                      Todo cerrado. Nada abierto ahora mismo.
                    </Typography>
                  ) : (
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
                  )}
                </Card>

                <Card sx={{ p: 2 }}>
                  <SectionTitle>Abierto por prioridad</SectionTitle>
                  {priorityDistribution.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                      Sin tareas abiertas.
                    </Typography>
                  ) : (
                    <Stack spacing={1.2}>
                      {priorityDistribution.map((d) => {
                        const total = priorityDistribution.reduce((a, x) => a + x.value, 0)
                        const pct = Math.round((d.value / total) * 100)
                        return (
                          <Box key={d.id}>
                            <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.35 }}>
                              <Typography variant="body2" fontWeight={500}>{d.label}</Typography>
                              <Typography
                                variant="body2"
                                sx={{
                                  fontFamily: mono,
                                  fontVariantNumeric: 'tabular-nums',
                                  fontFeatureSettings: '"tnum" 1',
                                  color: 'text.secondary',
                                }}
                              >
                                {d.value} ({pct}%)
                              </Typography>
                            </Stack>
                            <Box sx={{ height: 6, borderRadius: COMPONENT.radiusPill, bgcolor: 'action.hover', overflow: 'hidden' }}>
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] as const }}
                                style={{
                                  height: '100%',
                                  backgroundColor: d.color,
                                  borderRadius: COMPONENT.radiusPill,
                                }}
                              />
                            </Box>
                          </Box>
                        )
                      })}
                    </Stack>
                  )}
                </Card>

                {tags.length > 0 ? (
                  <Card sx={{ p: 2 }}>
                    <SectionTitle>Etiquetas más activas</SectionTitle>
                    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                      {tags.map((t) => (
                        <Chip
                          key={t.tag}
                          size="small"
                          variant="outlined"
                          label={`#${t.tag} · ${t.count}`}
                          sx={{
                            borderRadius: `${COMPONENT.radiusChip}px`,
                            fontFamily: mono,
                            fontVariantNumeric: 'tabular-nums',
                            fontFeatureSettings: '"tnum" 1',
                          }}
                        />
                      ))}
                    </Stack>
                  </Card>
                ) : null}
              </Stack>
            </Box>
          </Stack>
        </motion.div>
      </AnimatePresence>
    </Stack>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <Stack direction="row" spacing={0.75} alignItems="center">
      <Box sx={{ width: 12, height: 4, borderRadius: 999, bgcolor: color }} />
      <Typography variant="caption" color="text.secondary" fontWeight={500}>
        {label}
      </Typography>
    </Stack>
  )
}
