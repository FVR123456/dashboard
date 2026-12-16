import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import {
  BarChart2,
  Calendar,
  Check,
  CheckSquare,
  ExternalLink,
  Kanban,
  Keyboard,
  Link2,
  Moon,
  Search,
  Settings,
  StickyNote,
  Sun,
  Tag,
} from 'lucide-react'
import { useData, useThemeMode } from '@/hooks'
import { STATUS_LABEL, RESOURCE_LABEL } from '@/types'
import { fuzzyFilter } from '@/domain/search'
import { sanitizeHttpUrl } from '@/utils/urls'

interface Command {
  id: string
  label: string
  hint?: string
  group: string
  icon: ReactNode
  run: () => void
}

interface Props {
  open: boolean
  onClose: () => void
  onOpenTask: (id: string) => void
  onOpenShortcuts?: () => void
}

export function CommandPalette({ open, onClose, onOpenTask, onOpenShortcuts }: Props) {
  const navigate = useNavigate()
  const { tasks, resources, notes, toggleDone, projectById } = useData()
  const { resolved, toggle } = useThemeMode()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const activeItemRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
    }
  }, [open])

  const commands = useMemo<Command[]>(() => {
    const nav: Command[] = [
      { id: 'nav-today', label: 'Ir a Hoy', group: 'Navegar', icon: <Calendar className="w-4 h-4" />, run: () => navigate('/') },
      { id: 'nav-board', label: 'Ir al Tablero', group: 'Navegar', icon: <Kanban className="w-4 h-4" />, run: () => navigate('/tablero') },
      { id: 'nav-tasks', label: 'Ir a Tareas', group: 'Navegar', icon: <CheckSquare className="w-4 h-4" />, run: () => navigate('/tareas') },
      { id: 'nav-calendar', label: 'Ir a Calendario', group: 'Navegar', icon: <Calendar className="w-4 h-4" />, run: () => navigate('/calendario') },
      { id: 'nav-notes', label: 'Ir a Notas', group: 'Navegar', icon: <StickyNote className="w-4 h-4" />, run: () => navigate('/notas') },
      { id: 'nav-metrics', label: 'Ir a Metricas', group: 'Navegar', icon: <BarChart2 className="w-4 h-4" />, run: () => navigate('/metricas') },
      { id: 'nav-links', label: 'Ir a Enlaces', group: 'Navegar', icon: <Link2 className="w-4 h-4" />, run: () => navigate('/enlaces') },
      { id: 'nav-tags', label: 'Ir a Etiquetas', group: 'Navegar', icon: <Tag className="w-4 h-4" />, run: () => navigate('/etiquetas') },
      { id: 'nav-settings', label: 'Ir a Ajustes', group: 'Navegar', icon: <Settings className="w-4 h-4" />, run: () => navigate('/ajustes') },
      {
        id: 'theme',
        label: resolved === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro',
        group: 'Acciones',
        icon: resolved === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />,
        run: toggle,
      },
      ...(onOpenShortcuts
        ? [
            {
              id: 'shortcuts',
              label: 'Ver atajos de teclado (?)',
              group: 'Acciones',
              icon: <Keyboard className="w-4 h-4" />,
              run: onOpenShortcuts,
            },
          ]
        : []),
    ]

    const q = query.trim()

    const activeTasks = tasks.filter((t) => !t.completedAt)
    const matchedTasks = q
      ? fuzzyFilter(activeTasks, q, {
          keys: [
            { name: 'title', weight: 0.7 },
            { name: 'tags', weight: 0.2 },
            { name: 'notes', weight: 0.1 },
          ],
        }).slice(0, 6)
      : []

    const taskCommands: Command[] = matchedTasks.map((t) => ({
      id: 'task-' + t.id,
      label: t.title,
      hint: [projectById(t.projectId)?.name, STATUS_LABEL[t.status]].filter(Boolean).join(' · '),
      group: 'Tareas',
      icon: <CheckSquare className="w-4 h-4" />,
      run: () => onOpenTask(t.id),
    }))

    const doneCommands: Command[] = q
      ? matchedTasks.slice(0, 3).map((t) => ({
          id: 'done-' + t.id,
          label: `Completar: ${t.title}`,
          group: 'Acciones',
          icon: <Check className="w-4 h-4" />,
          run: () => toggleDone(t.id),
        }))
      : []

    const matchedResources = q
      ? fuzzyFilter(resources, q, {
          keys: [
            { name: 'title', weight: 0.6 },
            { name: 'workspace', weight: 0.25 },
            { name: 'notes', weight: 0.15 },
          ],
        }).slice(0, 5)
      : resources.filter((r) => r.pinned).slice(0, 5)

    const resourceCommands: Command[] = matchedResources.map((r) => ({
      id: 'res-' + r.id,
      label: r.title,
      hint: [RESOURCE_LABEL[r.kind], r.workspace].filter(Boolean).join(' · '),
      group: 'Enlaces y Accesos',
      icon: <ExternalLink className="w-4 h-4" />,
      run: () => {
        const safeUrl = sanitizeHttpUrl(r.url)
        if (safeUrl) window.open(safeUrl, '_blank', 'noopener,noreferrer')
        else navigate('/enlaces')
      },
    }))

    const activeNotes = notes.filter((n) => !n.archived)
    const matchedNotes = q
      ? fuzzyFilter(activeNotes, q, { keys: [{ name: 'text', weight: 1 }] }).slice(0, 5)
      : activeNotes.filter((n) => n.pinned).slice(0, 3)

    const noteCommands: Command[] = matchedNotes.map((n) => {
      const firstLine = n.text.split('\n').map((l) => l.trim()).find(Boolean) || 'Nota con imagen'
      return {
        id: 'note-' + n.id,
        label: firstLine.slice(0, 70),
        hint: projectById(n.projectId)?.name ?? 'Sin proyecto',
        group: 'Notas',
        icon: <StickyNote className="w-4 h-4" />,
        run: () => navigate(`/notas?note=${encodeURIComponent(n.id)}`),
      }
    })

    const filteredNav = q
      ? fuzzyFilter(nav, q, { keys: ['label'], threshold: 0.4 })
      : nav

    return [...taskCommands, ...noteCommands, ...filteredNav, ...doneCommands, ...resourceCommands]
  }, [query, tasks, resources, notes, navigate, toggle, resolved, onOpenTask, onOpenShortcuts, toggleDone, projectById])

  useEffect(() => {
    setActive((a) => Math.min(a, Math.max(0, commands.length - 1)))
  }, [commands.length])

  useEffect(() => {
    if (activeItemRef.current) {
      activeItemRef.current.scrollIntoView({ block: 'nearest' })
    }
  }, [active])

  const runAt = (index: number) => {
    const cmd = commands[index]
    if (!cmd) return
    onClose()
    // Deja cerrar el dialogo antes de navegar para conservar el foco.
    requestAnimationFrame(() => cmd.run())
  }

  let lastGroup = ''

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent disableAnimation className="max-w-xl p-0 gap-0 overflow-hidden top-[20%] translate-y-0 border border-border bg-card shadow-2xl [&>button:last-child]:hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Paleta de Comandos</DialogTitle>
        </DialogHeader>

        {/* Input de búsqueda */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
          <Search className="w-5 h-5 text-muted-foreground shrink-0" />
          <input
            autoFocus
            className="flex-1 bg-transparent border-0 outline-none text-sm text-foreground placeholder:text-muted-foreground"
            placeholder="Buscar tareas, ir a una sección, ejecutar una acción..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((a) => (a + 1) % Math.max(1, commands.length))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((a) => (a - 1 + commands.length) % Math.max(1, commands.length))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                runAt(active)
              }
            }}
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-xs text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded bg-muted/60"
            >
              Borrar
            </button>
          )}
        </div>

        {/* Lista de resultados */}
        <div ref={listRef} className="max-h-[50vh] overflow-y-auto p-2 space-y-1">
          {commands.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Sin resultados para &ldquo;{query}&rdquo;
            </div>
          ) : null}

          {commands.map((cmd, i) => {
            const header = cmd.group !== lastGroup ? cmd.group : null
            lastGroup = cmd.group
            const isSelected = i === active
            return (
              <div key={cmd.id}>
                {header ? (
                  <div className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80">
                    {header}
                  </div>
                ) : null}
                <button
                  ref={isSelected ? activeItemRef : null}
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => runAt(i)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                    isSelected
                      ? 'bg-primary/10 text-primary'
                      : 'text-foreground hover:bg-muted/50'
                  }`}
                >
                  <div
                    className={`shrink-0 ${
                      isSelected ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    {cmd.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate leading-tight">
                      {cmd.label}
                    </div>
                    {cmd.hint && (
                      <div className="text-xs text-muted-foreground truncate mt-0.5">
                        {cmd.hint}
                      </div>
                    )}
                  </div>
                </button>
              </div>
            )
          })}
        </div>

        <Separator />

        {/* Footer con atajos */}
        <div className="flex items-center gap-4 px-4 py-2.5 bg-muted/30 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <kbd className="font-mono font-bold text-[10px] min-w-4 h-4 px-1 inline-flex items-center justify-center rounded border border-border bg-background shadow-xs text-foreground">
              ↑
            </kbd>
            <kbd className="font-mono font-bold text-[10px] min-w-4 h-4 px-1 inline-flex items-center justify-center rounded border border-border bg-background shadow-xs text-foreground">
              ↓
            </kbd>
            <span>navegar</span>
          </div>

          <div className="flex items-center gap-1.5">
            <kbd className="font-mono font-bold text-[10px] min-w-4 h-4 px-1 inline-flex items-center justify-center rounded border border-border bg-background shadow-xs text-foreground">
              Enter
            </kbd>
            <span>ejecutar</span>
          </div>

          <div className="flex items-center gap-1.5">
            <kbd className="font-mono font-bold text-[10px] min-w-4 h-4 px-1 inline-flex items-center justify-center rounded border border-border bg-background shadow-xs text-foreground">
              Esc
            </kbd>
            <span>cerrar</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
