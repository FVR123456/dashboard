import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { alpha, useTheme } from '@mui/material/styles'
import ChecklistOutlinedIcon from '@mui/icons-material/ChecklistOutlined'
import CloseIcon from '@mui/icons-material/Close'
import ExploreOutlinedIcon from '@mui/icons-material/ExploreOutlined'
import KeyboardOutlinedIcon from '@mui/icons-material/KeyboardOutlined'
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined'
import ViewKanbanOutlinedIcon from '@mui/icons-material/ViewKanbanOutlined'
import { Stack, Typography } from '@/components/ui'
import { Kbd } from '@/components/ui/bits'
import { COMPONENT, mono } from '@/theme'

interface ShortcutRow {
  keys: string[]
  label: string
  hint?: string
}

interface ShortcutSection {
  id: string
  title: string
  subtitle?: string
  icon: ReactNode
  accentColor?: string
  items: ShortcutRow[]
}

interface KeyboardShortcutsModalProps {
  open: boolean
  onClose: () => void
}

export function KeyboardShortcutsModal({ open, onClose }: KeyboardShortcutsModalProps) {
  const theme = useTheme()
  const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.userAgent)
  const modKey = isMac ? '⌘' : 'Ctrl'

  const sections: ShortcutSection[] = [
    {
      id: 'general',
      title: 'Navegación general',
      subtitle: 'Acceso global desde cualquier vista',
      icon: <ExploreOutlinedIcon fontSize="small" />,
      accentColor: theme.palette.primary.main,
      items: [
        { keys: [modKey, 'K'], label: 'Paleta de comandos y acciones rápidas' },
        { keys: ['/'], label: 'Búsqueda global' },
        { keys: ['N'], label: 'Nueva tarea (captura rápida)' },
        { keys: ['T'], label: 'Cambiar tema (claro / oscuro)' },
        { keys: ['?'], label: 'Mostrar atajos de teclado' },
        { keys: ['Esc'], label: 'Cerrar diálogo o menú activo' },
      ],
    },
    {
      id: 'kanban',
      title: 'Tablero Kanban',
      subtitle: 'Al pasar el cursor sobre cualquier tarjeta',
      icon: <ViewKanbanOutlinedIcon fontSize="small" />,
      accentColor: theme.palette.info.main,
      items: [
        { keys: ['Espacio'], label: 'Completar o desmarcar tarea' },
        { keys: ['E'], label: 'Edición rápida de título' },
        { keys: ['P'], label: 'Cambiar prioridad cíclicamente' },
        { keys: ['S'], label: 'Mover a la siguiente columna' },
        { keys: ['Shift', '⌫'], label: 'Eliminar tarjeta' },
      ],
    },
    {
      id: 'tasks',
      title: 'Lista de Tareas',
      subtitle: 'Con el foco en una fila o seleccionada',
      icon: <ChecklistOutlinedIcon fontSize="small" />,
      accentColor: theme.palette.success.main,
      items: [
        { keys: ['Enter'], label: 'Ver detalle completo de la tarea' },
        { keys: ['Espacio'], label: 'Completar o desmarcar tarea' },
        { keys: ['E'], label: 'Edición rápida de título' },
        { keys: ['Shift', '⌫'], label: 'Eliminar tarea' },
      ],
    },
  ]

  const keycapSx = {
    fontFamily: mono,
    fontWeight: 700,
    fontSize: '0.75rem',
    minWidth: 24,
    height: 24,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    px: 0.85,
    py: 0,
    borderRadius: `${COMPONENT.radiusChip}px`,
    border: '1px solid',
    borderColor: (t: typeof theme) =>
      t.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.14)',
    bgcolor: (t: typeof theme) =>
      t.palette.mode === 'dark' ? alpha(t.palette.background.paper, 0.9) : alpha(t.palette.common.white, 0.95),
    color: 'text.primary',
    boxShadow: (t: typeof theme) =>
      t.palette.mode === 'dark'
        ? '0 1.5px 0 rgba(255, 255, 255, 0.08), 0 2px 4px rgba(0,0,0,0.4)'
        : '0 1.5px 0 rgba(0, 0, 0, 0.12), 0 2px 4px rgba(0,0,0,0.06)',
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      slotProps={{
        paper: {
          elevation: 0,
          sx: {
            borderRadius: `${COMPONENT.radiusCard}px`,
            bgcolor: (t) =>
              t.palette.mode === 'dark'
                ? alpha(t.palette.background.paper, 0.92)
                : alpha(t.palette.background.paper, 0.96),
            backdropFilter: COMPONENT.backdropBlur,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: (t) =>
              t.palette.mode === 'dark' ? COMPONENT.shadowDark.float : COMPONENT.shadowLight.float,
            overflow: 'hidden',
          },
        },
      }}
    >
      {/* Encabezado del diálogo */}
      <DialogTitle
        sx={{
          p: { xs: 2, sm: 2.5 },
          pb: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: `${COMPONENT.radiusButton}px`,
              bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
              color: 'primary.main',
              display: 'grid',
              placeItems: 'center',
              boxShadow: (t) => `inset 0 0 0 1px ${alpha(t.palette.primary.main, 0.2)}`,
            }}
          >
            <KeyboardOutlinedIcon />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
              Atajos de teclado
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Atajos y combinaciones rápidas para moverte por la app como un profesional
            </Typography>
          </Box>
        </Stack>

        <Tooltip title="Cerrar (Esc)">
          <IconButton size="small" onClick={onClose} aria-label="Cerrar modal de atajos">
            <CloseIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </DialogTitle>

      <Divider />

      <DialogContent sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
            gap: 2.5,
            alignItems: 'start',
          }}
        >
          {/* Columna Izquierda: Navegación general */}
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              p: 2,
              borderRadius: `${COMPONENT.radiusDefault}px`,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: (t) => alpha(t.palette.background.default, 0.4),
            }}
          >
            {renderSectionHeader(sections[0])}
            <Stack spacing={0.5} sx={{ mt: 1.5 }}>
              {sections[0].items.map((item, idx) => (
                <ShortcutItemRow key={idx} item={item} keycapSx={keycapSx} />
              ))}
            </Stack>
          </Box>

          {/* Columna Derecha: Tablero Kanban y Lista de Tareas */}
          <Stack spacing={2.5}>
            {/* Tablero Kanban */}
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                p: 2,
                borderRadius: `${COMPONENT.radiusDefault}px`,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: (t) => alpha(t.palette.background.default, 0.4),
              }}
            >
              {renderSectionHeader(sections[1])}
              <Stack spacing={0.5} sx={{ mt: 1.5 }}>
                {sections[1].items.map((item, idx) => (
                  <ShortcutItemRow key={idx} item={item} keycapSx={keycapSx} />
                ))}
              </Stack>
            </Box>

            {/* Lista de Tareas */}
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                p: 2,
                borderRadius: `${COMPONENT.radiusDefault}px`,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: (t) => alpha(t.palette.background.default, 0.4),
              }}
            >
              {renderSectionHeader(sections[2])}
              <Stack spacing={0.5} sx={{ mt: 1.5 }}>
                {sections[2].items.map((item, idx) => (
                  <ShortcutItemRow key={idx} item={item} keycapSx={keycapSx} />
                ))}
              </Stack>
            </Box>
          </Stack>
        </Box>

        {/* Banner de consejo Pro */}
        <Box
          sx={{
            mt: 2.5,
            p: 1.5,
            borderRadius: `${COMPONENT.radiusDefault}px`,
            bgcolor: (t) => alpha(t.palette.primary.main, 0.06),
            border: '1px dashed',
            borderColor: (t) => alpha(t.palette.primary.main, 0.25),
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              color: 'primary.main',
              flexShrink: 0,
            }}
          >
            <LightbulbOutlinedIcon fontSize="small" />
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
            <strong>Consejo:</strong> En la captura rápida (<Kbd sx={keycapSx}>N</Kbd>) puedes escribir directamente{' '}
            <Kbd sx={keycapSx}>@proyecto</Kbd>, <Kbd sx={keycapSx}>!alta</Kbd> o <Kbd sx={keycapSx}>#etiqueta</Kbd> para clasificar la tarea sin tocar el ratón.
          </Typography>
        </Box>
      </DialogContent>

      <Divider />

      {/* Pie del modal */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 1.25,
          bgcolor: (t) => alpha(t.palette.background.default, 0.6),
        }}
      >
        <Typography variant="caption" color="text.secondary">
          Presiona <Kbd sx={keycapSx}>?</Kbd> en cualquier momento para abrir esta guía
        </Typography>

        <Stack direction="row" spacing={0.75} alignItems="center">
          <Kbd sx={keycapSx}>Esc</Kbd>
          <Typography variant="caption" color="text.secondary">
            Cerrar
          </Typography>
        </Stack>
      </Stack>
    </Dialog>
  )

  function renderSectionHeader(sec: ShortcutSection) {
    const tone = sec.accentColor ?? theme.palette.primary.main
    return (
      <Stack direction="row" alignItems="center" spacing={1.25}>
        <Box
          sx={{
            width: 28,
            height: 28,
            borderRadius: `${COMPONENT.radiusChip}px`,
            bgcolor: alpha(tone, 0.12),
            color: tone,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          {sec.icon}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            {sec.title}
          </Typography>
          {sec.subtitle ? (
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              {sec.subtitle}
            </Typography>
          ) : null}
        </Box>
      </Stack>
    )
  }
}

function ShortcutItemRow({
  item,
  keycapSx,
}: {
  item: ShortcutRow
  keycapSx: object
}) {
  return (
    <Stack
      direction="row"
      justifyContent="space-between"
      alignItems="center"
      spacing={1.5}
      sx={{
        py: 0.65,
        px: 1,
        borderRadius: 1.5,
        transition: `background-color ${COMPONENT.transitionFast}`,
        '&:hover': {
          bgcolor: (t) => alpha(t.palette.action.hover, 0.65),
        },
      }}
    >
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{
          fontSize: '0.8125rem',
          fontWeight: 500,
          flex: 1,
          pr: 1,
        }}
      >
        {item.label}
      </Typography>

      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
        {item.keys.map((k, idx) => (
          <Box key={idx} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
            <Kbd sx={keycapSx}>{k}</Kbd>
            {idx < item.keys.length - 1 ? (
              <Typography variant="caption" sx={{ color: 'text.disabled', fontWeight: 600, fontSize: '0.75rem' }}>
                +
              </Typography>
            ) : null}
          </Box>
        ))}
      </Stack>
    </Stack>
  )
}
