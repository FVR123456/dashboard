import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'motion/react'
import Alert from '@mui/material/Alert'
import AppBar from '@mui/material/AppBar'
import Avatar from '@mui/material/Avatar'
import Badge from '@mui/material/Badge'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { Stack } from '@/components/ui'
import Toolbar from '@mui/material/Toolbar'
import Paper from '@mui/material/Paper'
import Tooltip from '@mui/material/Tooltip'
import { Typography } from '@/components/ui'
import useMediaQuery from '@mui/material/useMediaQuery'
import { alpha, useTheme } from '@mui/material/styles'
import CloudDoneIcon from '@mui/icons-material/CloudDone'
import CloudOffIcon from '@mui/icons-material/CloudOff'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import CloseIcon from '@mui/icons-material/Close'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import LightModeIcon from '@mui/icons-material/LightMode'
import LogoutIcon from '@mui/icons-material/Logout'
import MenuIcon from '@mui/icons-material/Menu'
import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import SearchIcon from '@mui/icons-material/Search'
import StopIcon from '@mui/icons-material/Stop'
import SyncIcon from '@mui/icons-material/Sync'
import TodayIcon from '@mui/icons-material/Today'
import ViewKanbanIcon from '@mui/icons-material/ViewKanban'
import ChecklistIcon from '@mui/icons-material/Checklist'
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth'
import InsightsIcon from '@mui/icons-material/Insights'
import HubIcon from '@mui/icons-material/Hub'
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined'
import SettingsIcon from '@mui/icons-material/Settings'
import AddIcon from '@mui/icons-material/Add'
import KeyboardOutlinedIcon from '@mui/icons-material/KeyboardOutlined'
const CommandPalette = lazy(() =>
  import('@/components/modals/CommandPalette').then((m) => ({ default: m.CommandPalette })),
)
const KeyboardShortcutsModal = lazy(() =>
  import('@/components/modals/KeyboardShortcutsModal').then((m) => ({ default: m.KeyboardShortcutsModal })),
)
const TaskDialog = lazy(() => import('@/components/tasks/TaskDialog').then((m) => ({ default: m.TaskDialog })))
import { QuickAdd } from '@/components/tasks/QuickAdd'
import { Kbd } from '@/components/ui/bits'
import { useAuth, useData, useFocusTimer, useThemeMode, useUi } from '@/hooks'
import { isOverdue } from '@/utils/dates'
import { useDueTaskNotifications, useNotificationPreference } from '@/utils/notifications'
import { COMPONENT, mono } from '@/theme'

const DRAWER_WIDTH = 232
const SIDEBAR_COLLAPSED_KEY = 'dashboard:sidebar-collapsed'

function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

function writeSidebarCollapsed(value: boolean) {
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, value ? '1' : '0')
  } catch {
    // ignore
  }
}

const NAV_GROUPS = [
  {
    label: 'Trabajo',
    items: [
      { to: '/', label: 'Hoy', icon: <TodayIcon />, badge: 'today' as const },
      { to: '/tablero', label: 'Tablero', icon: <ViewKanbanIcon /> },
      { to: '/tareas', label: 'Tareas', icon: <ChecklistIcon />, badge: 'open' as const },
      { to: '/calendario', label: 'Calendario', icon: <CalendarMonthIcon /> },
    ],
  },
  {
    label: 'Analisis',
    items: [
      { to: '/metricas', label: 'Metricas', icon: <InsightsIcon /> },
      { to: '/enlaces', label: 'Enlaces', icon: <HubIcon /> },
    ],
  },
  {
    label: 'Gestionar',
    items: [
      { to: '/etiquetas', label: 'Etiquetas', icon: <LocalOfferOutlinedIcon /> },
      { to: '/ajustes', label: 'Ajustes', icon: <SettingsIcon /> },
    ],
  },
]

const TITLES: Record<string, string> = {
  '/': 'Hoy',
  '/tablero': 'Tablero',
  '/tareas': 'Tareas',
  '/calendario': 'Calendario',
  '/metricas': 'Metricas',
  '/enlaces': 'Enlaces',
  '/etiquetas': 'Etiquetas',
  '/ajustes': 'Ajustes',
}

export function AppShell() {
  const theme = useTheme()
  const location = useLocation()
  const isBoard = location.pathname.startsWith('/tablero')
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'))
  const { user, signOut, mode } = useAuth()
  const { tasks, loading, error, syncing, reload } = useData()
  const { resolved, toggle } = useThemeMode()
  const ui = useUi()
  const focusTimer = useFocusTimer()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => readSidebarCollapsed())
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null)
  const [notificationsEnabled] = useNotificationPreference()
  useDueTaskNotifications(tasks, notificationsEnabled)

  const counts = useMemo(() => {
    let open = 0
    let today = 0
    for (const t of tasks) {
      if (t.completedAt || t.parentId) continue
      open += 1
      const due = t.dueAt
      if (isOverdue(due, t.completedAt) || (due && new Date(due).toDateString() === new Date().toDateString())) {
        today += 1
      }
    }
    return { open, today }
  }, [tasks])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ui.setPaletteOpen(true)
        return
      }
      if (typing) return
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault()
        setShortcutsOpen((prev) => !prev)
      } else if (e.key === 'n') {
        e.preventDefault()
        ui.setQuickAddOpen(true)
      } else if (e.key === '/') {
        e.preventDefault()
        ui.setPaletteOpen(true)
      } else if (e.key === 't') {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ui, toggle])

  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      writeSidebarCollapsed(next)
      return next
    })
  }

  const nav = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: 2, py: 2, minHeight: 64 }}>
        <Box
          sx={{
            width: 32,
            height: 32,
            borderRadius: 2,
            background: (t) =>
              t.palette.mode === 'dark'
                ? 'linear-gradient(135deg, #38BDF8 0%, #0284C7 100%)'
                : 'linear-gradient(135deg, #10069F 0%, #2563EB 100%)',
            display: 'grid',
            placeItems: 'center',
            color: '#FFFFFF',
            fontFamily: mono,
            fontWeight: 800,
            fontSize: 16,
            boxShadow: (t) =>
              t.palette.mode === 'dark'
                ? '0 0 18px -2px rgba(56, 189, 248, 0.45)'
                : '0 2px 10px -1px rgba(16, 6, 159, 0.35)',
          }}
        >
          D
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.01em' }} noWrap>
            Dashboard
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: '0.6875rem' }}>
            {mode === 'cloud' ? 'en la nube' : 'modo local'}
          </Typography>
        </Box>
        {isDesktop ? (
          <>
            <Box sx={{ flex: 1 }} />
            <Tooltip title="Ocultar menu">
              <IconButton size="small" onClick={toggleSidebar} aria-label="Ocultar menu">
                <ChevronLeftIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </>
        ) : null}
      </Stack>

      <Box sx={{ px: 1.5, pb: 1 }}>
        <Button
          fullWidth
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => ui.setQuickAddOpen(true)}
          sx={{
            justifyContent: 'flex-start',
            pl: 1.5,
            py: 0.9,
            fontWeight: 600,
            borderRadius: `${COMPONENT.radiusButton}px`,
          }}
        >
          Nueva tarea
          <Box sx={{ flex: 1 }} />
          <Kbd>N</Kbd>
        </Button>
      </Box>

      <List sx={{ px: 1.5, flex: 1 }}>
        {NAV_GROUPS.map((group, gi) => (
          <Box key={group.label} sx={{ mb: 0.5 }}>
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{ display: 'block', px: 1.25, pt: gi === 0 ? 0 : 1.5, pb: 0.5, opacity: 0.75, fontWeight: 700 }}
            >
              {group.label}
            </Typography>
            {group.items.map((item) => {
              const badge = item.badge === 'today' ? counts.today : item.badge === 'open' ? counts.open : 0
              return (
                <ListItemButton
                  key={item.to}
                  component={NavLink}
                  to={item.to}
                  end={item.to === '/'}
                  sx={{
                    mb: 0.25,
                    position: 'relative',
                    color: 'text.secondary',
                    borderRadius: `${COMPONENT.radiusButton}px`,
                    transition: `all ${COMPONENT.transitionFast}`,
                    '&::before': {
                      content: '""',
                      position: 'absolute',
                      insetInlineStart: 0,
                      top: '20%',
                      bottom: '20%',
                      width: 3.5,
                      borderRadius: 999,
                      bgcolor: 'primary.main',
                      opacity: 0,
                      transition: `opacity ${COMPONENT.transitionFast}`,
                    },
                    '&.active': {
                      bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.16 : 0.10),
                      color: 'primary.main',
                      fontWeight: 600,
                      '&::before': {
                        opacity: 1,
                      },
                      '& .MuiListItemIcon-root': { color: 'primary.main' },
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 36, color: 'inherit' }}>{item.icon}</ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    slotProps={{ primary: { variant: 'body2', sx: { fontWeight: 'inherit' } } }}
                  />
                  {badge > 0 ? (
                    <Chip
                      size="small"
                      label={badge}
                      sx={{
                        height: 20,
                        fontFamily: mono,
                        fontVariantNumeric: 'tabular-nums',
                        fontFeatureSettings: '"tnum" 1',
                        borderRadius: `${COMPONENT.radiusChip}px`,
                        fontSize: '0.6875rem',
                        bgcolor: item.badge === 'today' && counts.today > 0 ? 'warning.main' : 'action.selected',
                        color: item.badge === 'today' && counts.today > 0 ? 'common.white' : 'text.secondary',
                      }}
                    />
                  ) : null}
                </ListItemButton>
              )
            })}
          </Box>
        ))}
      </List>

      <Divider />
      <Stack direction="row" alignItems="center" spacing={1} sx={{ p: 1.5 }}>
        <Tooltip title={mode === 'cloud' ? 'Datos sincronizados en Supabase' : 'Datos guardados en este navegador'}>
          <Box sx={{ display: 'flex', color: 'text.secondary' }}>
            {syncing ? (
              <SyncIcon fontSize="small" sx={{ animation: 'spin 1s linear infinite', '@keyframes spin': { to: { transform: 'rotate(360deg)' } } }} />
            ) : mode === 'cloud' ? (
              <CloudDoneIcon fontSize="small" />
            ) : (
              <CloudOffIcon fontSize="small" />
            )}
          </Box>
        </Tooltip>
        <Typography variant="caption" color="text.secondary" noWrap sx={{ flex: 1 }}>
          {syncing ? 'Guardando...' : mode === 'cloud' ? 'Sincronizado' : 'Solo en este equipo'}
        </Typography>
      </Stack>
    </Box>
  )

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh', bgcolor: 'background.default' }}>
      {!isDesktop || !sidebarCollapsed ? (
        <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
          <Drawer
            variant={isDesktop ? 'permanent' : 'temporary'}
            open={isDesktop ? true : drawerOpen}
            onClose={() => setDrawerOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              '& .MuiDrawer-paper': {
                width: DRAWER_WIDTH,
                boxSizing: 'border-box',
                borderRight: '1px solid',
                borderColor: 'divider',
                backgroundImage: 'none',
              },
            }}
          >
            {nav}
          </Drawer>
        </Box>
      ) : null}

      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          height: isBoard ? { xs: 'auto', md: '100dvh' } : 'auto',
          overflow: isBoard ? { xs: 'visible', md: 'hidden' } : 'visible',
        }}
      >
        <AppBar
          position="sticky"
          color="transparent"
          elevation={0}
          sx={{
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: (t) => alpha(t.palette.background.paper, t.palette.mode === 'dark' ? 0.78 : 0.84),
            backdropFilter: COMPONENT.backdropBlur,
          }}
        >
          <Toolbar sx={{ gap: 1.25, minHeight: { xs: 56, md: 64 } }}>
            {!isDesktop || sidebarCollapsed ? (
              <IconButton
                edge="start"
                onClick={() => (isDesktop ? toggleSidebar() : setDrawerOpen(true))}
                aria-label={isDesktop ? 'Mostrar menu' : 'Abrir menu'}
              >
                <MenuIcon />
              </IconButton>
            ) : null}
            <Typography variant="h3" sx={{ flexShrink: 0, fontWeight: 700, letterSpacing: '-0.02em' }}>
              {TITLES[location.pathname] ?? 'Dashboard'}
            </Typography>
            <Box sx={{ flex: 1 }} />

            <Button
              onClick={() => ui.setPaletteOpen(true)}
              startIcon={<SearchIcon sx={{ fontSize: 18, color: 'text.secondary' }} />}
              color="inherit"
              sx={{
                color: 'text.secondary',
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: (t) => alpha(t.palette.background.default, 0.6),
                borderRadius: `${COMPONENT.radiusButton}px`,
                minWidth: { xs: 40, sm: 220 },
                justifyContent: 'flex-start',
                px: 1.5,
                py: 0.6,
                transition: `all ${COMPONENT.transitionNormal}`,
                '&:hover': {
                  borderColor: 'primary.main',
                  bgcolor: (t) => alpha(t.palette.primary.main, 0.04),
                },
              }}
            >
              <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', width: '100%' }}>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8125rem' }}>
                  Buscar...
                </Typography>
                <Box sx={{ flex: 1 }} />
                <Kbd>Ctrl K</Kbd>
              </Box>
            </Button>

            <Tooltip title="Atajos de teclado (?)">
              <IconButton onClick={() => setShortcutsOpen(true)} aria-label="Atajos de teclado (?)">
                <KeyboardOutlinedIcon />
              </IconButton>
            </Tooltip>

            <Tooltip title={resolved === 'dark' ? 'Tema claro (T)' : 'Tema oscuro (T)'}>
              <IconButton onClick={toggle} aria-label="Cambiar tema">
                {resolved === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
              </IconButton>
            </Tooltip>

            <Tooltip title={user?.email ?? 'Cuenta'}>
              <IconButton onClick={(e) => setMenuAnchor(e.currentTarget)} aria-label="Cuenta" sx={{ p: 0.5 }}>
                <Badge
                  variant="dot"
                  color={syncing ? 'warning' : 'success'}
                  overlap="circular"
                  anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                >
                  <Avatar sx={{ width: 30, height: 30, bgcolor: 'primary.main', fontSize: 13 }}>
                    {(user?.email ?? 'L').slice(0, 1).toUpperCase()}
                  </Avatar>
                </Badge>
              </IconButton>
            </Tooltip>
            <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
              <Box sx={{ px: 2, py: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {user?.email}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {mode === 'cloud' ? 'Sesion en la nube' : 'Sesion local'}
                </Typography>
              </Box>
              <Divider />
              <MenuItem
                onClick={() => {
                  setMenuAnchor(null)
                  void signOut()
                }}
              >
                <ListItemIcon>
                  <LogoutIcon fontSize="small" />
                </ListItemIcon>
                Cerrar sesion
              </MenuItem>
            </Menu>
          </Toolbar>
          {loading || syncing ? <LinearProgress sx={{ height: 2 }} /> : null}
        </AppBar>

        <Box
          component="main"
          sx={{
            flex: 1,
            p: isBoard ? { xs: 1.25, md: 2 } : { xs: 2, md: 3 },
            pb: isBoard ? { xs: 1, md: 1.5 } : { xs: 2, md: 3 },
            maxWidth: isBoard ? 'none' : 1400,
            width: '100%',
            mx: isBoard ? 0 : 'auto',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            overflow: isBoard ? 'hidden' : 'visible',
          }}
        >
          {loading ? (
            <Stack alignItems="center" sx={{ py: 10 }}>
              <CircularProgress />
            </Stack>
          ) : error ? (
            <Box sx={{ py: 6, px: 2, maxWidth: 640, mx: 'auto' }}>
              <Alert
                severity="error"
                action={
                  <Button color="inherit" size="small" onClick={reload}>
                    Reintentar
                  </Button>
                }
                sx={{ mb: 2 }}
              >
                {error}
              </Alert>
              <Typography variant="body2" color="text.secondary">
                No se pudieron cargar los datos del dashboard. Verifica tu conexión de red o configuración de Supabase.
              </Typography>
            </Box>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  flex: 1,
                  minHeight: 0,
                  height: '100%',
                  width: '100%',
                }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          )}
        </Box>
      </Box>

      <Suspense fallback={null}>
        {ui.paletteOpen && (
          <CommandPalette
            open={ui.paletteOpen}
            onClose={() => ui.setPaletteOpen(false)}
            onOpenTask={ui.openTask}
            onOpenShortcuts={() => {
              ui.setPaletteOpen(false)
              setShortcutsOpen(true)
            }}
          />
        )}
        {ui.taskId && <TaskDialog taskId={ui.taskId} onClose={ui.closeTask} />}
        {shortcutsOpen && (
          <KeyboardShortcutsModal
            open={shortcutsOpen}
            onClose={() => setShortcutsOpen(false)}
          />
        )}
      </Suspense>

      <Dialog
        open={ui.quickAddOpen}
        onClose={() => ui.setQuickAddOpen(false)}
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: { sx: { position: 'fixed', top: 90, m: 0 } } }}
      >
        <DialogTitle sx={{ pb: 1 }}>
          <Typography variant="overline" color="text.secondary">
            Captura rapida
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ pb: 3 }}>
          <QuickAdd autoFocus onCreated={() => ui.setQuickAddOpen(false)} />
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5, display: 'block' }}>
            Clasifica directamente con los selectores de proyecto, criticidad y fecha, o escribe atajos como{' '}
            <Kbd>@proyecto</Kbd> <Kbd>!alta</Kbd> <Kbd>#etiqueta</Kbd> y fechas naturales.
          </Typography>
        </DialogContent>
      </Dialog>

      {/* Widget flotante del Temporizador de Enfoque */}
      <AnimatePresence>
        {focusTimer.activeTaskId ? (
          <Paper
            component={motion.div}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            elevation={0}
            sx={{
              position: 'fixed',
              bottom: 24,
              right: 24,
              zIndex: 1300,
              bgcolor: (t) => alpha(t.palette.background.paper, t.palette.mode === 'dark' ? 0.82 : 0.88),
              backdropFilter: COMPONENT.backdropBlur,
              border: '1px solid',
              borderColor: (t) =>
                focusTimer.isRunning
                  ? alpha(t.palette.primary.main, 0.4)
                  : alpha(t.palette.warning.main, 0.4),
              borderRadius: 999,
              px: 2,
              py: 0.85,
              boxShadow: (t) => (t.palette.mode === 'dark' ? COMPONENT.shadowDark.float : COMPONENT.shadowLight.float),
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              transition: `all ${COMPONENT.transitionNormal}`,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box
                sx={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  bgcolor: focusTimer.isRunning ? 'success.main' : 'warning.main',
                  animation: focusTimer.isRunning ? 'pulseRadarGreen 1.8s infinite' : 'none',
                }}
              />
              <Typography
                variant="body2"
                sx={{ fontWeight: 600, maxWidth: { xs: 120, sm: 200 }, cursor: 'pointer' }}
                noWrap
                title={focusTimer.activeTaskTitle}
                onClick={() => ui.openTask(focusTimer.activeTaskId!)}
              >
                {focusTimer.activeTaskTitle}
              </Typography>
            </Box>

            <Chip
              size="small"
              label={`${String(
                Math.floor(
                  (focusTimer.mode === 'pomodoro' ? focusTimer.secondsLeft : focusTimer.secondsElapsed) / 60,
                ),
              ).padStart(2, '0')}:${String(
                (focusTimer.mode === 'pomodoro' ? focusTimer.secondsLeft : focusTimer.secondsElapsed) % 60,
              ).padStart(2, '0')}`}
              color={focusTimer.mode === 'pomodoro' && focusTimer.secondsLeft <= 60 ? 'error' : 'primary'}
              sx={{ fontFamily: mono, fontWeight: 700, fontSize: '0.8125rem' }}
            />

            <Stack direction="row" spacing={0.5} alignItems="center">
              {focusTimer.isRunning ? (
                <Tooltip title="Pausar">
                  <IconButton size="small" onClick={focusTimer.pause} color="warning">
                    <PauseIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              ) : (
                <Tooltip title="Reanudar">
                  <IconButton size="small" onClick={focusTimer.resume} color="primary">
                    <PlayArrowIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}

              <Tooltip title="Finalizar y guardar tiempo">
                <IconButton size="small" onClick={focusTimer.stopAndSave} color="success">
                  <StopIcon fontSize="small" />
                </IconButton>
              </Tooltip>

              <Tooltip title="Cancelar sesión">
                <IconButton size="small" onClick={focusTimer.cancel} color="inherit">
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          </Paper>
        ) : null}
      </AnimatePresence>
    </Box>
  )
}
