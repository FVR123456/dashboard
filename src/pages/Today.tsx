import { Suspense, lazy, useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import TextField from '@mui/material/TextField'
import { alpha, useTheme } from '@mui/material/styles'
import AccountTreeIcon from '@mui/icons-material/AccountTree'
import BarChartIcon from '@mui/icons-material/BarChart'
import BoltIcon from '@mui/icons-material/Bolt'
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined'
import CheckCircleIcon from '@mui/icons-material/CheckCircleOutlined'
import LinkIcon from '@mui/icons-material/Link'
import MenuBookIcon from '@mui/icons-material/MenuBook'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import PendingActionsIcon from '@mui/icons-material/PendingActions'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import StickyNote2Icon from '@mui/icons-material/StickyNote2'
import StorageIcon from '@mui/icons-material/Storage'
import TaskAltIcon from '@mui/icons-material/TaskAlt'
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { motion, AnimatePresence } from 'motion/react'
import { EmptyState, SectionTitle } from '@/components/ui/bits'
import { Stack, Typography } from '@/components/ui'
import { QuickAdd } from '@/components/tasks/QuickAdd'
import { TaskRow } from '@/components/tasks/TaskRow'
import { useData, useFocusTimer, useUi } from '@/hooks'
import { buildSeries, computeKpis } from '@/domain/metrics'
import { fmt, isDueToday, isDueWithin, isOverdue } from '@/utils/dates'
import { COMPONENT, mono } from '@/theme'
import { PRIORITY_RANK, RESOURCE_LABEL, type ResourceKind } from '@/types'
import { getPlatformBadge } from '@/pages/Links'

// Carga perezosa del gráfico de velocidad
const BarChart = lazy(() => import('@mui/x-charts/BarChart').then((m) => ({ default: m.BarChart })))
const CHART_HEIGHT = 150

const KIND_ICON: Record<ResourceKind, React.ReactNode> = {
  report: <BarChartIcon sx={{ fontSize: 15 }} />,
  notebook: <MenuBookIcon sx={{ fontSize: 15 }} />,
  pipeline: <AccountTreeIcon sx={{ fontSize: 15 }} />,
  lakehouse: <StorageIcon sx={{ fontSize: 15 }} />,
  link: <LinkIcon sx={{ fontSize: 15 }} />,
  note: <StickyNote2Icon sx={{ fontSize: 15 }} />,
}

export function Today() {
  const theme = useTheme()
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
    <Stack spacing={2.5}>
      {/* Hero Bento de Enfoque Diario */}
      <Card
        sx={{
          p: { xs: 2, sm: 3 },
          borderRadius: `${COMPONENT.radiusCard}px`,
          border: '1px solid',
          borderColor: (t) =>
            t.palette.mode === 'dark' ? alpha(t.palette.primary.main, 0.25) : alpha(t.palette.primary.main, 0.16),
          background: (t) =>
            t.palette.mode === 'dark'
              ? `radial-gradient(ellipse 80% 70% at 0% 0%, ${alpha(t.palette.primary.main, 0.18)} 0%, transparent 65%), linear-gradient(135deg, ${alpha(t.palette.background.paper, 0.96)} 0%, ${alpha(t.palette.background.paper, 0.82)} 100%)`
              : `radial-gradient(ellipse 80% 70% at 0% 0%, ${alpha(t.palette.primary.main, 0.08)} 0%, transparent 65%), linear-gradient(135deg, #ffffff 0%, ${alpha(t.palette.background.paper, 0.92)} 100%)`,
          boxShadow: (t) =>
            t.palette.mode === 'dark'
              ? '0 12px 32px -4px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(56, 189, 248, 0.12)'
              : '0 8px 28px -4px rgba(16, 6, 159, 0.08), 0 2px 8px -2px rgba(15, 23, 42, 0.04)',
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2.5}
          alignItems={{ xs: 'flex-start', md: 'center' }}
          justifyContent="space-between"
        >
          <Box sx={{ maxWidth: 580 }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.75 }}>
              <Box
                sx={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  bgcolor: 'primary.main',
                  boxShadow: (t) => `0 0 8px ${t.palette.primary.main}`,
                }}
              />
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ fontWeight: 600, fontSize: '0.8125rem' }}
              >
                {formattedDate}
              </Typography>
            </Stack>

            <Typography
              variant="h2"
              sx={{
                fontWeight: 800,
                letterSpacing: '-0.025em',
                fontSize: { xs: '1.4rem', sm: '1.75rem' },
                lineHeight: 1.25,
                mb: 1,
              }}
            >
              {totalTodayTasks === 0
                ? 'Todo al día por hoy'
                : completionRate === 100
                  ? '¡Completaste todo lo de hoy!'
                  : `${kpis.doneToday} de ${totalTodayTasks} tareas listas`}
            </Typography>

            {totalTodayTasks > 0 ? (
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
                <Box
                  sx={{
                    flex: 1,
                    maxWidth: 260,
                    height: 8,
                    borderRadius: 4,
                    bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
                    p: '1px',
                    overflow: 'hidden',
                  }}
                >
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${completionRate}%` }}
                    transition={{ type: 'spring', stiffness: 90, damping: 18 }}
                    style={{
                      height: '100%',
                      backgroundColor:
                        completionRate === 100 ? theme.palette.success.main : theme.palette.primary.main,
                      borderRadius: COMPONENT.radiusPill,
                    }}
                  />
                </Box>
                <Typography
                  variant="caption"
                  sx={{
                    fontFamily: mono,
                    fontVariantNumeric: 'tabular-nums',
                    fontFeatureSettings: '"tnum" 1',
                    fontWeight: 700,
                    color: completionRate === 100 ? 'success.main' : 'primary.main',
                    fontSize: '0.8125rem',
                  }}
                >
                  {completionRate}%
                </Typography>
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                No tienes vencimientos pendientes para hoy. Buen momento para avanzar en el backlog.
              </Typography>
            )}

            {/* Dignified calm celebration banner */}
            {completionRate === 100 && totalTodayTasks > 0 && (
              <Box
                sx={{
                  mb: 1.5,
                  p: 1.1,
                  px: 1.5,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.25,
                  borderRadius: `${COMPONENT.radiusButton}px`,
                  bgcolor: (t) => alpha(t.palette.success.main, t.palette.mode === 'dark' ? 0.12 : 0.08),
                  border: '1px solid',
                  borderColor: (t) => alpha(t.palette.success.main, 0.32),
                }}
              >
                <CheckCircleIcon sx={{ fontSize: 18, color: 'success.main', flexShrink: 0 }} />
                <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', fontSize: '0.8125rem' }}>
                  Todas las tareas del día completadas
                </Typography>
              </Box>
            )}

            {/* Barra compacta de estado y ritmo diario */}
            <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
              {kpis.overdue > 0 && (
                <Chip
                  size="small"
                  icon={<WarningAmberIcon fontSize="small" />}
                  label={`${kpis.overdue} vencida${kpis.overdue > 1 ? 's' : ''}`}
                  color="error"
                  variant="outlined"
                  sx={{
                    fontFamily: mono,
                    fontVariantNumeric: 'tabular-nums',
                    fontFeatureSettings: '"tnum" 1',
                    fontWeight: 600,
                    fontSize: '0.75rem',
                    borderRadius: `${COMPONENT.radiusChip}px`,
                  }}
                />
              )}
              {kpis.wip > 0 && (
                <Chip
                  size="small"
                  icon={<BoltIcon fontSize="small" />}
                  label={`${kpis.wip} en curso`}
                  color="warning"
                  variant="outlined"
                  sx={{
                    fontFamily: mono,
                    fontVariantNumeric: 'tabular-nums',
                    fontFeatureSettings: '"tnum" 1',
                    fontWeight: 600,
                    fontSize: '0.75rem',
                    borderRadius: `${COMPONENT.radiusChip}px`,
                  }}
                />
              )}
              <Chip
                size="small"
                icon={<TimerOutlinedIcon fontSize="small" />}
                label={`${focusTimeFormatted} en foco`}
                variant="outlined"
                sx={{
                  fontFamily: mono,
                  fontVariantNumeric: 'tabular-nums',
                  fontFeatureSettings: '"tnum" 1',
                  fontWeight: 600,
                  fontSize: '0.75rem',
                  borderRadius: `${COMPONENT.radiusChip}px`,
                  borderColor: (t) => alpha(t.palette.primary.main, 0.35),
                  color: 'primary.main',
                  bgcolor: (t) => alpha(t.palette.primary.main, 0.08),
                }}
              />
            </Stack>
          </Box>

          {/* Selector de proyecto y Acción Primaria */}
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.25}
            alignItems={{ sm: 'center' }}
            sx={{ width: { xs: '100%', md: 'auto' } }}
          >
            <TextField
              select
              size="small"
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 200 } }}
              slotProps={{
                select: { displayEmpty: true },
                htmlInput: {
                  'aria-label': 'Filtrar tareas por proyecto',
                },
              }}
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

            {focus.length > 0 && (
              <Button
                variant="contained"
                color="warning"
                size="medium"
                startIcon={<PlayArrowIcon />}
                onClick={() => focusTimer.startFocus(focus[0].id, focus[0].title)}
                sx={{
                  borderRadius: `${COMPONENT.radiusButton}px`,
                  px: 2.25,
                  py: 0.8,
                  fontWeight: 600,
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                  '&:focus-visible': {
                    outline: (t) => `2px solid ${t.palette.warning.main}`,
                    outlineOffset: 2,
                  },
                }}
              >
                Iniciar Enfoque
              </Button>
            )}
          </Stack>
        </Stack>

        <Divider
          sx={{
            my: { xs: 2, sm: 2.25 },
            borderColor: (t) => alpha(t.palette.divider, 0.5),
          }}
        />

        {/* Telemetría Operativa Compacta (Tira de alta densidad) */}
        <Box
          sx={{
            display: 'grid',
            gap: { xs: 1, sm: 1.25, md: 1.5 },
            gridTemplateColumns: {
              xs: 'repeat(2, 1fr)',
              sm: 'repeat(3, 1fr)',
              md: 'repeat(5, 1fr)',
            },
            p: { xs: 1, sm: 1.25 },
            borderRadius: `${COMPONENT.radiusButton}px`,
            bgcolor: (t) =>
              t.palette.mode === 'dark'
                ? alpha(t.palette.common.white, 0.02)
                : alpha(t.palette.common.black, 0.015),
            border: '1px solid',
            borderColor: (t) =>
              t.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.05)',
          }}
        >
          {/* 1. Para hoy */}
          <Box
            sx={{
              p: { xs: 1, sm: 1.25 },
              borderRadius: `${COMPONENT.radiusChip}px`,
              minWidth: 0,
              transition: 'background-color 150ms ease',
              '&:hover': {
                bgcolor: (t) =>
                  t.palette.mode === 'dark' ? alpha(t.palette.common.white, 0.04) : alpha(t.palette.common.black, 0.025),
              },
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5} sx={{ mb: 0.5 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 650, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}
                noWrap
              >
                Para hoy
              </Typography>
              <PendingActionsIcon sx={{ fontSize: 16, color: 'text.secondary', opacity: 0.8 }} />
            </Stack>
            <Typography
              component="div"
              sx={{
                fontFamily: mono,
                fontVariantNumeric: 'tabular-nums',
                fontFeatureSettings: '"tnum" 1',
                fontWeight: 750,
                fontSize: { xs: '1.25rem', sm: '1.4rem' },
                lineHeight: 1.15,
                mb: 0.25,
              }}
              noWrap
            >
              {kpis.dueToday}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6875rem' }} noWrap>
              con fecha de hoy
            </Typography>
          </Box>

          {/* 2. Vencidas */}
          <Box
            sx={{
              p: { xs: 1, sm: 1.25 },
              borderRadius: `${COMPONENT.radiusChip}px`,
              minWidth: 0,
              bgcolor: (t) =>
                kpis.overdue > 0
                  ? alpha(t.palette.error.main, t.palette.mode === 'dark' ? 0.12 : 0.06)
                  : 'transparent',
              transition: 'background-color 150ms ease',
              '&:hover': {
                bgcolor: (t) =>
                  kpis.overdue > 0
                    ? alpha(t.palette.error.main, t.palette.mode === 'dark' ? 0.18 : 0.1)
                    : t.palette.mode === 'dark'
                      ? alpha(t.palette.common.white, 0.04)
                      : alpha(t.palette.common.black, 0.025),
              },
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5} sx={{ mb: 0.5 }}>
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 650,
                  fontSize: '0.6875rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.03em',
                  color: kpis.overdue > 0 ? 'error.main' : 'text.secondary',
                }}
                noWrap
              >
                Vencidas
              </Typography>
              <WarningAmberIcon
                sx={{
                  fontSize: 16,
                  color: kpis.overdue > 0 ? 'error.main' : 'text.secondary',
                  opacity: kpis.overdue > 0 ? 1 : 0.8,
                }}
              />
            </Stack>
            <Typography
              component="div"
              sx={{
                fontFamily: mono,
                fontVariantNumeric: 'tabular-nums',
                fontFeatureSettings: '"tnum" 1',
                fontWeight: 750,
                fontSize: { xs: '1.25rem', sm: '1.4rem' },
                lineHeight: 1.15,
                mb: 0.25,
                color: kpis.overdue > 0 ? 'error.main' : 'inherit',
              }}
              noWrap
            >
              {kpis.overdue}
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: '0.6875rem',
                color: kpis.overdue > 0 ? 'error.main' : 'success.main',
                fontWeight: kpis.overdue > 0 ? 600 : 500,
              }}
              noWrap
            >
              {kpis.overdue > 0 ? 'requieren atención' : 'al día'}
            </Typography>
          </Box>

          {/* 3. En curso */}
          <Box
            sx={{
              p: { xs: 1, sm: 1.25 },
              borderRadius: `${COMPONENT.radiusChip}px`,
              minWidth: 0,
              transition: 'background-color 150ms ease',
              '&:hover': {
                bgcolor: (t) =>
                  t.palette.mode === 'dark' ? alpha(t.palette.common.white, 0.04) : alpha(t.palette.common.black, 0.025),
              },
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5} sx={{ mb: 0.5 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 650, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}
                noWrap
              >
                En curso
              </Typography>
              <BoltIcon sx={{ fontSize: 16, color: 'warning.main', opacity: 0.9 }} />
            </Stack>
            <Typography
              component="div"
              sx={{
                fontFamily: mono,
                fontVariantNumeric: 'tabular-nums',
                fontFeatureSettings: '"tnum" 1',
                fontWeight: 750,
                fontSize: { xs: '1.25rem', sm: '1.4rem' },
                lineHeight: 1.15,
                mb: 0.25,
              }}
              noWrap
            >
              {kpis.wip}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6875rem' }} noWrap>
              {kpis.wip > 3 ? 'carga alta' : 'en progreso'}
            </Typography>
          </Box>

          {/* 4. Hechas hoy */}
          <Box
            sx={{
              p: { xs: 1, sm: 1.25 },
              borderRadius: `${COMPONENT.radiusChip}px`,
              minWidth: 0,
              transition: 'background-color 150ms ease',
              '&:hover': {
                bgcolor: (t) =>
                  t.palette.mode === 'dark' ? alpha(t.palette.common.white, 0.04) : alpha(t.palette.common.black, 0.025),
              },
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5} sx={{ mb: 0.5 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 650, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}
                noWrap
              >
                Hechas hoy
              </Typography>
              <CheckCircleIcon sx={{ fontSize: 16, color: 'success.main', opacity: 0.9 }} />
            </Stack>
            <Typography
              component="div"
              sx={{
                fontFamily: mono,
                fontVariantNumeric: 'tabular-nums',
                fontFeatureSettings: '"tnum" 1',
                fontWeight: 750,
                fontSize: { xs: '1.25rem', sm: '1.4rem' },
                lineHeight: 1.15,
                mb: 0.25,
              }}
              noWrap
            >
              {kpis.doneToday}
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontFamily: mono,
                fontVariantNumeric: 'tabular-nums',
                fontFeatureSettings: '"tnum" 1',
                fontSize: '0.6875rem',
                color: doneDelta > 0 ? 'success.main' : doneDelta < 0 ? 'error.main' : 'text.secondary',
                fontWeight: doneDelta !== 0 ? 600 : 400,
              }}
              noWrap
            >
              {doneDelta > 0 ? `+${doneDelta}` : `${doneDelta}`} vs sem. ant.
            </Typography>
          </Box>

          {/* 5. Tiempo en foco */}
          <Box
            sx={{
              p: { xs: 1, sm: 1.25 },
              borderRadius: `${COMPONENT.radiusChip}px`,
              minWidth: 0,
              gridColumn: { xs: 'span 2', sm: 'span 1' },
              transition: 'background-color 150ms ease',
              '&:hover': {
                bgcolor: (t) =>
                  t.palette.mode === 'dark' ? alpha(t.palette.common.white, 0.04) : alpha(t.palette.common.black, 0.025),
              },
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5} sx={{ mb: 0.5 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 650, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}
                noWrap
              >
                Tiempo en foco
              </Typography>
              <TimerOutlinedIcon sx={{ fontSize: 16, color: 'primary.main', opacity: 0.9 }} />
            </Stack>
            <Typography
              component="div"
              sx={{
                fontFamily: mono,
                fontVariantNumeric: 'tabular-nums',
                fontFeatureSettings: '"tnum" 1',
                fontWeight: 750,
                fontSize: { xs: '1.25rem', sm: '1.4rem' },
                lineHeight: 1.15,
                mb: 0.25,
              }}
              noWrap
            >
              {focusTimeFormatted}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6875rem' }} noWrap>
              {focusTimer.isRunning ? 'sesión activa' : 'acumulado hoy'}
            </Typography>
          </Box>
        </Box>
      </Card>

      {/* Captura Rápida de Tareas */}
      <QuickAdd
        defaultProjectId={selectedProject !== 'all' ? selectedProject : null}
        defaultDueAt={new Date().toISOString()}
      />

      {/* Área Principal Bento Balanceada */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: '1.5fr 1fr', lg: '1.6fr 1fr' } }}>
        {/* Columna Izquierda: Foco de Hoy y Próximos 7 días */}
        <Stack spacing={2.5}>
          {/* Tu Foco de Hoy */}
          <Card sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: `${COMPONENT.radiusCard}px` }}>
            <SectionTitle
              action={
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    fontFamily: mono,
                    fontVariantNumeric: 'tabular-nums',
                    fontFeatureSettings: '"tnum" 1',
                    fontWeight: 600,
                  }}
                >
                  {focus.length} {focus.length === 1 ? 'tarea' : 'tareas'}
                </Typography>
              }
            >
              Tu foco de hoy
            </SectionTitle>

            {focus.length === 0 ? (
              <EmptyState
                icon={<CheckCircleIcon fontSize="inherit" />}
                title="Nada urgente para hoy"
                description="No tienes tareas vencidas ni con fecha de hoy. Buen momento para adelantar el backlog."
                action={
                  <Button component={RouterLink} to="/tablero" variant="outlined" size="small">
                    Ver el tablero
                  </Button>
                }
              />
            ) : (
              <Stack spacing={0.5}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {focus.map((t) => (
                    <motion.div
                      key={t.id}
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
              </Stack>
            )}
          </Card>

          {/* Próximos 7 días */}
          <Card sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: `${COMPONENT.radiusCard}px` }}>
            <SectionTitle
              action={
                upcoming.length > 0 ? (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{
                      fontFamily: mono,
                      fontVariantNumeric: 'tabular-nums',
                      fontFeatureSettings: '"tnum" 1',
                      fontWeight: 600,
                    }}
                  >
                    {upcoming.length} {upcoming.length === 1 ? 'tarea' : 'tareas'}
                  </Typography>
                ) : null
              }
            >
              Próximos 7 días
            </SectionTitle>

            {upcoming.length === 0 ? (
              <EmptyState
                compact
                icon={<CalendarTodayOutlinedIcon fontSize="inherit" />}
                title="Sin vencimientos en los próximos 7 días"
                description="No tienes entregas programadas para esta semana. Planifica desde el tablero."
              />
            ) : (
              <Stack spacing={0.5}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {upcoming.map((t) => (
                    <motion.div
                      key={t.id}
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
              </Stack>
            )}
          </Card>
        </Stack>

        {/* Columna Derecha: Accesos Fijados (Enlaces), Actividad y Hechas Hoy */}
        <Stack spacing={2.5}>
          {/* Accesos Fijados (Herramientas y Enlaces) */}
          <Card sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: `${COMPONENT.radiusCard}px` }}>
            <SectionTitle
              action={
                <Button component={RouterLink} to="/enlaces" size="small" sx={{ textTransform: 'none' }}>
                  Gestionar
                </Button>
              }
            >
              Accesos fijados
            </SectionTitle>

            {pinned.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 1.5 }}>
                Fija tus herramientas y accesos frecuentes en la pestaña Enlaces para tenerlos aquí a mano.
              </Typography>
            ) : (
              <Stack spacing={1}>
                {pinned.map((r) => {
                  const badge = getPlatformBadge(r.url)
                  const rawBadgeColor = badge ? badge.color : theme.palette.primary.main
                  const badgeColor =
                    theme.palette.mode === 'light' && rawBadgeColor.toLowerCase() === '#d97706'
                      ? '#B45309'
                      : rawBadgeColor
                  return (
                    <motion.div
                      key={r.id}
                      whileHover={{ y: -2, transition: { duration: 0.15 } }}
                      whileTap={{ scale: 0.99 }}
                    >
                      <Box
                        component="a"
                        href={r.url || undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${r.title} (${badge ? badge.name : RESOURCE_LABEL[r.kind]}) - abre en nueva pestaña`}
                        onClick={() => updateResource(r.id, { lastOpenedAt: new Date().toISOString() })}
                        sx={{
                          p: 1.25,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.25,
                          textDecoration: 'none',
                          color: 'inherit',
                          borderRadius: `${COMPONENT.radiusButton}px`,
                          border: '1px solid',
                          borderColor: (t) =>
                            t.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)',
                          bgcolor: (t) =>
                            t.palette.mode === 'dark'
                              ? alpha(t.palette.common.white, 0.02)
                              : alpha(t.palette.common.black, 0.015),
                          transition: 'border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease',
                          '&:hover': {
                            borderColor: badgeColor,
                            bgcolor: (t) =>
                              t.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.04)' : alpha(badgeColor, 0.04),
                            boxShadow: (t) =>
                              t.palette.mode === 'dark'
                                ? '0 4px 12px rgba(0, 0, 0, 0.5)'
                                : '0 4px 12px rgba(15, 23, 42, 0.06)',
                          },
                          '&:focus-visible': {
                            outline: `2px solid ${badgeColor}`,
                            outlineOffset: 2,
                          },
                        }}
                      >
                        {/* Icono de plataforma o tipo */}
                        <Box
                          sx={{
                            width: 32,
                            height: 32,
                            borderRadius: `${COMPONENT.radiusChip}px`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            bgcolor: alpha(badgeColor, 0.12),
                            color: badgeColor,
                            border: '1px solid',
                            borderColor: alpha(badgeColor, 0.25),
                          }}
                        >
                          {badge ? (
                            <Typography
                              sx={{
                                fontSize: '0.6875rem',
                                fontWeight: 700,
                                fontFamily: mono,
                                letterSpacing: '-0.02em',
                              }}
                            >
                              {badge.name.slice(0, 3).toUpperCase()}
                            </Typography>
                          ) : (
                            KIND_ICON[r.kind]
                          )}
                        </Box>

                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                            {r.title}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                            {badge ? badge.name : RESOURCE_LABEL[r.kind]}
                            {r.workspace ? ` · ${r.workspace}` : ''}
                          </Typography>
                        </Box>

                        <OpenInNewIcon fontSize="small" sx={{ color: 'text.secondary', fontSize: 16 }} />
                      </Box>
                    </motion.div>
                  )
                })}
              </Stack>
            )}
          </Card>

          {/* Actividad y Velocidad (Últimas 2 semanas) */}
          <Card sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: `${COMPONENT.radiusCard}px` }}>
            <SectionTitle
              action={
                <Button component={RouterLink} to="/metricas" size="small" sx={{ textTransform: 'none' }}>
                  Ver métricas
                </Button>
              }
            >
              Últimas 2 semanas
            </SectionTitle>

            <Suspense
              fallback={<Skeleton variant="rounded" height={CHART_HEIGHT} sx={{ borderRadius: `${COMPONENT.radiusChip}px` }} />}
            >
              <BarChart
                height={CHART_HEIGHT}
                series={[
                  {
                    data: series.map((p) => p.completed),
                    label: 'Completadas',
                    color: theme.palette.primary.main,
                  },
                ]}
                xAxis={[
                  {
                    data: series.map((p) => fmt(p.date, 'd')),
                    scaleType: 'band',
                    tickLabelStyle: { fontSize: 10, fontFamily: mono },
                  },
                ]}
                yAxis={[{ tickMinStep: 1, tickLabelStyle: { fontSize: 10, fontFamily: mono } }]}
                margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
                borderRadius={COMPONENT.radiusChip}
                hideLegend
                grid={{ horizontal: true }}
              />
            </Suspense>

            <Divider sx={{ my: 1.5 }} />

            <Stack direction="row" spacing={2.5} justifyContent="space-around">
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="overline" color="text.secondary" display="block" sx={{ fontSize: '0.6875rem' }}>
                  Cerradas 7d
                </Typography>
                <Typography
                  variant="h3"
                  sx={{
                    fontFamily: mono,
                    fontVariantNumeric: 'tabular-nums',
                    fontFeatureSettings: '"tnum" 1',
                    fontWeight: 700,
                  }}
                >
                  {kpis.doneWeek}
                </Typography>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="overline" color="text.secondary" display="block" sx={{ fontSize: '0.6875rem' }}>
                  Ciclo medio
                </Typography>
                <Typography
                  variant="h3"
                  sx={{
                    fontFamily: mono,
                    fontVariantNumeric: 'tabular-nums',
                    fontFeatureSettings: '"tnum" 1',
                    fontWeight: 700,
                  }}
                >
                  {kpis.avgCycleDays === null ? '—' : `${kpis.avgCycleDays}d`}
                </Typography>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="overline" color="text.secondary" display="block" sx={{ fontSize: '0.6875rem' }}>
                  Abiertas
                </Typography>
                <Typography
                  variant="h3"
                  sx={{
                    fontFamily: mono,
                    fontVariantNumeric: 'tabular-nums',
                    fontFeatureSettings: '"tnum" 1',
                    fontWeight: 700,
                  }}
                >
                  {kpis.openTasks}
                </Typography>
              </Box>
            </Stack>
          </Card>

          {/* Hechas Hoy */}
          <Card sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: `${COMPONENT.radiusCard}px` }}>
            <SectionTitle
              action={
                doneToday.length > 0 ? (
                  <Chip
                    size="small"
                    label={`${doneToday.length} completada${doneToday.length === 1 ? '' : 's'}`}
                    color="success"
                    variant="outlined"
                    sx={{
                      height: 20,
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      fontFamily: mono,
                      fontVariantNumeric: 'tabular-nums',
                      fontFeatureSettings: '"tnum" 1',
                      borderRadius: `${COMPONENT.radiusChip}px`,
                    }}
                  />
                ) : null
              }
            >
              Hechas hoy
            </SectionTitle>

            {doneToday.length === 0 ? (
              <Stack direction="row" alignItems="center" spacing={1.5} sx={{ py: 1, px: 0.5 }}>
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    bgcolor: (t) => alpha(t.palette.success.main, 0.1),
                    color: 'success.main',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <TaskAltIcon fontSize="small" />
                </Box>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Sin tareas completadas aún hoy
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Las tareas que completes hoy aparecerán aquí para celebrar tu avance.
                  </Typography>
                </Box>
              </Stack>
            ) : (
              <Stack spacing={0.5}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {doneToday.map((t) => (
                    <motion.div
                      key={t.id}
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
              </Stack>
            )}
          </Card>
        </Stack>
      </Box>
    </Stack>
  )
}
