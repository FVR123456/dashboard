import { Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import {
  BarChart2,
  Calendar,
  CheckSquare,
  ChevronLeft,
  Cloud,
  CloudOff,
  Kanban,
  Keyboard,
  Link2,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Square,
  StickyNote,
  Sun,
  Tag,
  X,
} from 'lucide-react'
import {
  Avatar,
  AvatarFallback,
} from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { QuickAdd } from '@/components/tasks/QuickAdd'
import { useAuth, useData, useFocusTimer, useThemeMode, useUi } from '@/hooks'
import { isOverdue } from '@/utils/dates'
import { useDueTaskNotifications, useNotificationPreference } from '@/utils/notifications'
import { cn } from '@/lib/utils'

const CommandPalette = lazy(() =>
  import('@/components/modals/CommandPalette').then((m) => ({ default: m.CommandPalette })),
)
const KeyboardShortcutsModal = lazy(() =>
  import('@/components/modals/KeyboardShortcutsModal').then((m) => ({ default: m.KeyboardShortcutsModal })),
)
const TaskDialog = lazy(() => import('@/components/tasks/TaskDialog').then((m) => ({ default: m.TaskDialog })))

const SIDEBAR_COLLAPSED_KEY = 'dashboard:sidebar-collapsed'
const WHATS_NEW_KEY = 'dashboard:seen-release'
const CURRENT_RELEASE = '2026-12-hoy-notas'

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

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true,
  )

  useEffect(() => {
    const mql = window.matchMedia('(min-width: 768px)')
    const onChange = () => setIsDesktop(mql.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  return isDesktop
}

const NAV_GROUPS = [
  {
    label: 'Trabajo',
    items: [
      { to: '/', label: 'Hoy', icon: <Calendar className="w-4 h-4" />, badge: 'today' as const },
      { to: '/tablero', label: 'Tablero', icon: <Kanban className="w-4 h-4" /> },
      { to: '/tareas', label: 'Tareas', icon: <CheckSquare className="w-4 h-4" />, badge: 'open' as const },
      { to: '/calendario', label: 'Calendario', icon: <Calendar className="w-4 h-4" /> },
      { to: '/notas', label: 'Notas', icon: <StickyNote className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Analisis',
    items: [
      { to: '/metricas', label: 'Metricas', icon: <BarChart2 className="w-4 h-4" /> },
      { to: '/enlaces', label: 'Enlaces', icon: <Link2 className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Gestionar',
    items: [
      { to: '/etiquetas', label: 'Etiquetas', icon: <Tag className="w-4 h-4" /> },
      { to: '/ajustes', label: 'Ajustes', icon: <Settings className="w-4 h-4" /> },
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
  '/notas': 'Notas',
  '/etiquetas': 'Etiquetas',
  '/ajustes': 'Ajustes',
}

function ActionTooltip({ title, children }: { title: ReactNode; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent sideOffset={6}>{title}</TooltipContent>
    </Tooltip>
  )
}

export function AppShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const isBoard = location.pathname.startsWith('/tablero')
  const isToday = location.pathname === '/'
  const isDesktop = useIsDesktop()
  const { user, signOut, mode } = useAuth()
  const { tasks, loading, error, syncing, reload } = useData()
  const { resolved, toggle } = useThemeMode()
  const ui = useUi()
  const focusTimer = useFocusTimer()
  const reduceMotion = useReducedMotion()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => readSidebarCollapsed())
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [whatsNewOpen, setWhatsNewOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(WHATS_NEW_KEY) !== CURRENT_RELEASE
    } catch {
      return false
    }
  })

  const dismissWhatsNew = () => {
    setWhatsNewOpen(false)
    try {
      localStorage.setItem(WHATS_NEW_KEY, CURRENT_RELEASE)
    } catch {
      // ignore
    }
  }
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
      if (typing || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault()
        setShortcutsOpen((prev) => !prev)
      } else if (e.key === 'n') {
        e.preventDefault()
        ui.setQuickAddOpen(true)
      } else if (e.key === '/' && location.pathname !== '/tablero') {
        e.preventDefault()
        ui.setPaletteOpen(true)
      } else if (e.key === 't' && location.pathname !== '/calendario') {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ui, toggle, location.pathname])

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
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-4 py-3.5 min-h-[64px]">
        <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-mono font-extrabold text-base shadow-xs shrink-0">
          D
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-bold text-sm leading-tight text-foreground tracking-tight truncate">
            Dashboard
          </div>
          <div className="text-[11px] text-muted-foreground truncate">
            {mode === 'cloud' ? 'en la nube' : 'modo local'}
          </div>
        </div>
        {isDesktop ? (
          <ActionTooltip title="Ocultar menú">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Ocultar menú"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </ActionTooltip>
        ) : null}
      </div>

      {/* Nueva tarea Button */}
      <div className="px-3 pb-2">
        <Button
          variant="default"
          className="w-full justify-start gap-2 h-9 px-3 text-xs font-semibold rounded-lg shadow-xs"
          onClick={() => ui.setQuickAddOpen(true)}
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left">Nueva tarea</span>
          <kbd className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border border-primary-foreground/20 bg-primary-foreground/10 text-primary-foreground shrink-0">
            N
          </kbd>
        </Button>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2 space-y-3">
        {NAV_GROUPS.map((group, gi) => (
          <div key={group.label} className="space-y-0.5">
            <div className={cn("px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80", gi === 0 ? "pt-1 pb-1" : "pt-2.5 pb-1")}>
              {group.label}
            </div>
            {group.items.map((item) => {
              const badge = item.badge === 'today' ? counts.today : item.badge === 'open' ? counts.open : 0
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-primary" />
                      )}
                      <span className={cn('shrink-0', isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground')}>
                        {item.icon}
                      </span>
                      <span className="flex-1 truncate">{item.label}</span>
                      {badge > 0 && (
                        <span
                          className={cn(
                            'font-mono text-[10px] font-bold tabular-nums px-2 py-0.5 rounded-full leading-none shrink-0',
                            isActive
                              ? 'bg-primary text-primary-foreground'
                              : item.badge === 'today' && counts.today > 0
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                                : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Sync Status Footer */}
      <Separator />
      <div className="flex items-center gap-2 p-3 text-xs text-muted-foreground">
        <ActionTooltip title={mode === 'cloud' ? 'Datos sincronizados en Supabase' : 'Datos guardados en este navegador'}>
          <div className="shrink-0 flex items-center justify-center">
            {syncing ? (
              <RefreshCw className="w-4 h-4 animate-spin text-primary" />
            ) : mode === 'cloud' ? (
              <Cloud className="w-4 h-4 text-emerald-500" />
            ) : (
              <CloudOff className="w-4 h-4 text-muted-foreground" />
            )}
          </div>
        </ActionTooltip>
        <span className="truncate flex-1">
          {syncing ? 'Guardando...' : mode === 'cloud' ? 'Sincronizado' : 'Solo en este equipo'}
        </span>
      </div>
    </div>
  )

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-h-screen bg-background text-foreground">
        {/* Desktop Sidebar */}
        {isDesktop && !sidebarCollapsed && (
          <aside className="w-[232px] shrink-0 border-r border-border bg-card/60 backdrop-blur-xs flex flex-col h-screen sticky top-0 z-20">
            {nav}
          </aside>
        )}

        {/* Mobile Drawer */}
        {!isDesktop && (
          <AnimatePresence>
            {drawerOpen && (
              <motion.div
                key="mobile-navigation"
                className="fixed inset-0 z-50 flex"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0.12 : 0.2, ease: [0.23, 1, 0.32, 1] }}
              >
                <div
                  className="fixed inset-0 bg-black/60"
                  onClick={() => setDrawerOpen(false)}
                />
                <motion.aside
                  initial={{ transform: reduceMotion ? 'translateX(0px)' : 'translateX(-100%)' }}
                  animate={{ transform: 'translateX(0px)' }}
                  exit={{ transform: reduceMotion ? 'translateX(0px)' : 'translateX(-100%)' }}
                  transition={{ duration: reduceMotion ? 0.12 : 0.2, ease: [0.32, 0.72, 0, 1] }}
                  className="relative z-10 w-[240px] bg-card border-r border-border h-full flex flex-col shadow-2xl"
                >
                  {nav}
                </motion.aside>
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* Main column */}
        <div
          className={cn(
            'flex-1 min-w-0 flex flex-col',
            isBoard ? 'h-auto md:h-screen overflow-visible md:overflow-hidden' : 'min-h-screen',
          )}
        >
          {/* Top AppBar / Header */}
          <header className="sticky top-0 z-30 flex flex-col border-b border-border bg-background/80 backdrop-blur-md">
            <div className="flex items-center gap-3 px-4 h-14 md:h-16">
              {(!isDesktop || sidebarCollapsed) && (
                <ActionTooltip title={isDesktop ? 'Mostrar menú' : 'Abrir menú'}>
                  <button
                    type="button"
                    onClick={() => (isDesktop ? toggleSidebar() : setDrawerOpen(true))}
                    aria-label={isDesktop ? 'Mostrar menú' : 'Abrir menú'}
                    className="p-2 -ml-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                </ActionTooltip>
              )}

              <h1 className="text-lg md:text-xl font-bold tracking-tight text-foreground truncate">
                {TITLES[location.pathname] ?? 'Dashboard'}
              </h1>

              <div className="flex-1" />

              {/* Search button (Ctrl K) */}
              <button
                type="button"
                onClick={() => ui.setPaletteOpen(true)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-muted/30 text-muted-foreground hover:border-primary/50 hover:bg-muted/50 hover:text-foreground transition-all sm:w-60 justify-start"
              >
                <Search className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline text-xs">Buscar...</span>
                <div className="flex-1 hidden sm:block" />
                <kbd className="hidden sm:inline-flex font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border border-border bg-background shadow-xs text-foreground">
                  Ctrl K
                </kbd>
              </button>

              {/* Shortcuts button (?) */}
              <ActionTooltip title="Atajos de teclado (?)">
                <button
                  type="button"
                  onClick={() => setShortcutsOpen(true)}
                  aria-label="Atajos de teclado (?)"
                  className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <Keyboard className="w-5 h-5" />
                </button>
              </ActionTooltip>

              {/* Theme toggle (T) */}
              <ActionTooltip title={resolved === 'dark' ? 'Tema claro (T)' : 'Tema oscuro (T)'}>
                <button
                  type="button"
                  onClick={toggle}
                  aria-label="Cambiar tema"
                  className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  {resolved === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </button>
              </ActionTooltip>

              {/* User Avatar + Dropdown */}
              <DropdownMenu>
                <ActionTooltip title={user?.email ?? 'Cuenta'}>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="relative p-0.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Cuenta"
                    >
                      <Avatar className="h-8 w-8 text-xs font-bold bg-primary text-primary-foreground flex items-center justify-center">
                        <AvatarFallback className="bg-primary text-primary-foreground font-semibold">
                          {(user?.email ?? 'L').slice(0, 1).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span
                        className={cn(
                          'absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-background',
                          syncing ? 'bg-amber-500' : 'bg-emerald-500',
                        )}
                      />
                    </button>
                  </DropdownMenuTrigger>
                </ActionTooltip>
                <DropdownMenuContent align="end" className="w-56 p-1">
                  <div className="px-3 py-2">
                    <p className="text-sm font-semibold truncate text-foreground">{user?.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {mode === 'cloud' ? 'Sesión en la nube' : 'Sesión local'}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => void signOut()}
                    className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    <span>Cerrar sesión</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Loading or syncing indicator line */}
            {(loading || syncing) && (
              <div className="h-0.5 w-full bg-primary/20 overflow-hidden">
                <div className="h-full w-1/3 bg-primary animate-pulse" />
              </div>
            )}
          </header>

          {/* Framed Sheet Content */}
          <main
            className={cn(
              'flex-1 flex flex-col min-w-0 min-h-0',
              isBoard
                ? 'p-3 md:p-4 pb-2 md:pb-3 max-w-none w-full mx-0 overflow-hidden bg-card border-border'
                : isToday
                  ? 'p-4 md:px-6 md:py-5 max-w-none w-full mx-0 bg-background overflow-visible'
                  : 'p-4 md:p-6 pb-4 md:pb-6 max-w-[1400px] w-full mx-auto md:my-3 md:rounded-2xl md:border shadow-sm overflow-visible bg-card border-border',
            )}
          >
            {loading ? (
              <div className="flex-1 flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : error ? (
              <div className="py-12 px-4 max-w-lg mx-auto text-center space-y-4">
                <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-sm flex items-center justify-between gap-3 text-left">
                  <span>{error}</span>
                  <button
                    onClick={reload}
                    className="px-3 py-1 rounded-md bg-destructive text-destructive-foreground text-xs font-semibold hover:bg-destructive/90"
                  >
                    Reintentar
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">
                  No se pudieron cargar los datos del dashboard. Verifica tu conexión de red o configuración de Supabase.
                </p>
              </div>
            ) : (
              <div className="flex flex-col flex-1 min-h-0 h-full w-full">
                <Outlet />
              </div>
            )}
          </main>
        </div>

        {/* Modals and Dialogs */}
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

        {/* QuickAdd Dialog */}
        <Dialog
          open={ui.quickAddOpen}
          onOpenChange={(isOpen) => {
            if (!isOpen) ui.setQuickAddOpen(false)
          }}
        >
          <DialogContent disableAnimation className="max-w-lg top-[15%] translate-y-0 p-5 gap-3 border border-border bg-card shadow-2xl">
            <DialogHeader className="pb-1">
              <DialogTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Captura rápida
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <QuickAdd autoFocus onCreated={() => ui.setQuickAddOpen(false)} />
              <p className="text-xs text-muted-foreground leading-relaxed">
                Clasifica directamente con los selectores de proyecto, criticidad y fecha, o escribe atajos como{' '}
                <kbd className="font-mono text-[11px] px-1 py-0.5 rounded border border-border bg-muted/60 text-foreground font-semibold">@proyecto</kbd>{' '}
                <kbd className="font-mono text-[11px] px-1 py-0.5 rounded border border-border bg-muted/60 text-foreground font-semibold">!alta</kbd>{' '}
                <kbd className="font-mono text-[11px] px-1 py-0.5 rounded border border-border bg-muted/60 text-foreground font-semibold">#etiqueta</kbd> y fechas naturales.
              </p>
            </div>
          </DialogContent>
        </Dialog>

        {/* Novedades de la versión (1 sola vez por CURRENT_RELEASE) */}
        <Dialog
          open={whatsNewOpen}
          onOpenChange={(isOpen) => {
            if (!isOpen) dismissWhatsNew()
          }}
        >
          <DialogContent className="sm:max-w-md border border-border bg-card">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-semibold tracking-tight">
                <Sparkles className="h-4 w-4 text-primary shrink-0" />
                Novedades en tu Dashboard
              </DialogTitle>
            </DialogHeader>
            <ul className="space-y-2.5 text-sm text-muted-foreground py-1">
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <span>
                  <strong className="text-foreground font-medium">Vista Hoy a pantalla completa:</strong> aprovecha todo el espacio con más amplitud para Tu foco de hoy y Próximos 7 días.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <span>
                  <strong className="text-foreground font-medium">Notas integradas en Hoy:</strong> escribe, edita, fija y marca checklists desde tu vista principal, con tus Accesos fijados justo debajo.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <span>
                  <strong className="text-foreground font-medium">Notas rápidas por proyecto y fotos:</strong> guarda acuerdos, fragmentos copiables o capturas con Ctrl+V y ábrelas en grande desde Notas.
                </span>
              </li>
            </ul>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  dismissWhatsNew()
                  navigate('/notas')
                }}
              >
                Ir a Notas
              </Button>
              <Button type="button" size="sm" onClick={dismissWhatsNew}>
                Entendido
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Floating Focus Timer Widget */}
        <AnimatePresence>
          {focusTimer.activeTaskId ? (
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              className={cn(
                'fixed bottom-6 right-6 z-50 rounded-full border px-4 py-2 flex items-center gap-3 backdrop-blur-md shadow-xl bg-card/90',
                focusTimer.isRunning ? 'border-primary/40' : 'border-amber-500/40',
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'w-2.5 h-2.5 rounded-full',
                    focusTimer.isRunning
                      ? 'bg-emerald-500 animate-pulse'
                      : 'bg-amber-500',
                  )}
                />
                <button
                  type="button"
                  className="text-xs font-semibold max-w-[120px] sm:max-w-[200px] truncate text-left hover:underline text-foreground"
                  title={focusTimer.activeTaskTitle}
                  onClick={() => ui.openTask(focusTimer.activeTaskId!)}
                >
                  {focusTimer.activeTaskTitle}
                </button>
              </div>

              <Badge
                variant={
                  focusTimer.mode === 'pomodoro' && focusTimer.secondsLeft <= 60
                    ? 'destructive'
                    : 'secondary'
                }
                className="font-mono font-bold text-xs tabular-nums"
              >
                {`${String(
                  Math.floor(
                    (focusTimer.mode === 'pomodoro' ? focusTimer.secondsLeft : focusTimer.secondsElapsed) / 60,
                  ),
                ).padStart(2, '0')}:${String(
                  (focusTimer.mode === 'pomodoro' ? focusTimer.secondsLeft : focusTimer.secondsElapsed) % 60,
                ).padStart(2, '0')}`}
              </Badge>

              <div className="flex items-center gap-1">
                {focusTimer.isRunning ? (
                  <ActionTooltip title="Pausar">
                    <button
                      type="button"
                      onClick={focusTimer.pause}
                      aria-label="Pausar enfoque"
                      className="p-1 rounded-full text-amber-500 hover:bg-amber-500/10 transition-colors"
                    >
                      <Pause className="w-4 h-4" />
                    </button>
                  </ActionTooltip>
                ) : (
                  <ActionTooltip title="Reanudar">
                    <button
                      type="button"
                      onClick={focusTimer.resume}
                      aria-label="Reanudar enfoque"
                      className="p-1 rounded-full text-primary hover:bg-primary/10 transition-colors"
                    >
                      <Play className="w-4 h-4" />
                    </button>
                  </ActionTooltip>
                )}

                <ActionTooltip title="Finalizar y guardar tiempo">
                  <button
                    type="button"
                    onClick={focusTimer.stopAndSave}
                    aria-label="Finalizar y guardar tiempo"
                    className="p-1 rounded-full text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                </ActionTooltip>

                <ActionTooltip title="Cancelar sesión">
                  <button
                    type="button"
                    onClick={focusTimer.cancel}
                    aria-label="Cancelar sesión de enfoque"
                    className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </ActionTooltip>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </TooltipProvider>
  )
}
