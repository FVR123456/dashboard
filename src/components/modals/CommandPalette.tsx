import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import Box from '@mui/material/Box'
import Dialog from '@mui/material/Dialog'
import Divider from '@mui/material/Divider'
import InputAdornment from '@mui/material/InputAdornment'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import { Stack } from '@/components/ui'
import TextField from '@mui/material/TextField'
import { Typography } from '@/components/ui'
import SearchIcon from '@mui/icons-material/Search'
import TodayIcon from '@mui/icons-material/Today'
import ViewKanbanIcon from '@mui/icons-material/ViewKanban'
import ChecklistIcon from '@mui/icons-material/Checklist'
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth'
import InsightsIcon from '@mui/icons-material/Insights'
import HubIcon from '@mui/icons-material/Hub'
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined'
import SettingsIcon from '@mui/icons-material/Settings'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import TaskAltIcon from '@mui/icons-material/TaskAlt'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import KeyboardOutlinedIcon from '@mui/icons-material/KeyboardOutlined'
import { Kbd } from '@/components/ui/bits'
import { useData, useThemeMode } from '@/hooks'
import { STATUS_LABEL, RESOURCE_LABEL } from '@/types'
import { fuzzyFilter } from '@/domain/search'
import { COMPONENT } from '@/theme'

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
  const { tasks, resources, toggleDone, projectById } = useData()
  const { toggle } = useThemeMode()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
    }
  }, [open])

  const commands = useMemo<Command[]>(() => {
    const nav: Command[] = [
      { id: 'nav-today', label: 'Ir a Hoy', group: 'Navegar', icon: <TodayIcon />, run: () => navigate('/') },
      { id: 'nav-board', label: 'Ir al Tablero', group: 'Navegar', icon: <ViewKanbanIcon />, run: () => navigate('/tablero') },
      { id: 'nav-tasks', label: 'Ir a Tareas', group: 'Navegar', icon: <ChecklistIcon />, run: () => navigate('/tareas') },
      { id: 'nav-calendar', label: 'Ir a Calendario', group: 'Navegar', icon: <CalendarMonthIcon />, run: () => navigate('/calendario') },
      { id: 'nav-metrics', label: 'Ir a Metricas', group: 'Navegar', icon: <InsightsIcon />, run: () => navigate('/metricas') },
      { id: 'nav-links', label: 'Ir a Enlaces', group: 'Navegar', icon: <HubIcon />, run: () => navigate('/enlaces') },
      { id: 'nav-tags', label: 'Ir a Etiquetas', group: 'Navegar', icon: <LocalOfferOutlinedIcon />, run: () => navigate('/etiquetas') },
      { id: 'nav-settings', label: 'Ir a Ajustes', group: 'Navegar', icon: <SettingsIcon />, run: () => navigate('/ajustes') },
      { id: 'theme', label: 'Cambiar tema claro / oscuro', group: 'Acciones', icon: <DarkModeIcon />, run: toggle },
      ...(onOpenShortcuts
        ? [
            {
              id: 'shortcuts',
              label: 'Ver atajos de teclado (?)',
              group: 'Acciones',
              icon: <KeyboardOutlinedIcon />,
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
      icon: <TaskAltIcon />,
      run: () => onOpenTask(t.id),
    }))

    const doneCommands: Command[] = q
      ? matchedTasks.slice(0, 3).map((t) => ({
          id: 'done-' + t.id,
          label: `Completar: ${t.title}`,
          group: 'Acciones',
          icon: <TaskAltIcon />,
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
      icon: <OpenInNewIcon />,
      run: () => {
        if (r.url) window.open(r.url, '_blank', 'noopener,noreferrer')
        else navigate('/enlaces')
      },
    }))

    const filteredNav = q
      ? fuzzyFilter(nav, q, { keys: ['label'], threshold: 0.4 })
      : nav

    return [...taskCommands, ...filteredNav, ...doneCommands, ...resourceCommands]
  }, [query, tasks, resources, navigate, toggle, onOpenTask, onOpenShortcuts, toggleDone, projectById])

  useEffect(() => {
    setActive((a) => Math.min(a, Math.max(0, commands.length - 1)))
  }, [commands.length])

  const runAt = (index: number) => {
    const cmd = commands[index]
    if (!cmd) return
    onClose()
    // Deja cerrar el dialogo antes de navegar para conservar el foco.
    requestAnimationFrame(() => cmd.run())
  }

  let lastGroup = ''

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slotProps={{
        paper: {
          sx: {
            position: 'fixed',
            top: 80,
            m: 0,
            maxHeight: '70vh',
            borderRadius: `${COMPONENT.radiusCard}px`,
          },
        },
      }}
    >
      <Box sx={{ p: 1.5, pb: 1 }}>
        <TextField
          fullWidth
          autoFocus
          placeholder="Buscar tareas, ir a una seccion, ejecutar una accion..."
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
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
      </Box>
      <Divider />
      <List ref={listRef} dense sx={{ overflowY: 'auto', px: 1, py: 1 }}>
        {commands.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
            Sin resultados para "{query}"
          </Typography>
        ) : null}
        {commands.map((cmd, i) => {
          const header = cmd.group !== lastGroup ? cmd.group : null
          lastGroup = cmd.group
          return (
            <Box key={cmd.id}>
              {header ? (
                <Typography
                  variant="overline"
                  color="text.secondary"
                  sx={{ px: 1.5, pt: i === 0 ? 0 : 1, display: 'block' }}
                >
                  {header}
                </Typography>
              ) : null}
              <ListItemButton
                selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => runAt(i)}
                sx={{ borderRadius: `${COMPONENT.radiusButton}px` }}
              >
                <ListItemIcon sx={{ minWidth: 34, color: 'text.secondary' }}>{cmd.icon}</ListItemIcon>
                <ListItemText
                  primary={cmd.label}
                  secondary={cmd.hint}
                  slotProps={{
                    primary: { noWrap: true, variant: 'body2' },
                    secondary: { noWrap: true, variant: 'caption' },
                  }}
                />
              </ListItemButton>
            </Box>
          )
        })}
      </List>
      <Divider />
      <Stack direction="row" spacing={1.5} sx={{ px: 2, py: 1 }} alignItems="center">
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd>
          <Typography variant="caption" color="text.secondary">
            navegar
          </Typography>
        </Stack>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Kbd>Enter</Kbd>
          <Typography variant="caption" color="text.secondary">
            ejecutar
          </Typography>
        </Stack>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Kbd>Esc</Kbd>
          <Typography variant="caption" color="text.secondary">
            cerrar
          </Typography>
        </Stack>
      </Stack>
    </Dialog>
  )
}
