import { useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import { Stack } from '@/components/ui'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import { Typography } from '@/components/ui'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import DownloadIcon from '@mui/icons-material/Download'
import FolderIcon from '@mui/icons-material/Folder'
import KeyboardIcon from '@mui/icons-material/Keyboard'
import PaletteIcon from '@mui/icons-material/Palette'
import PersonIcon from '@mui/icons-material/Person'
import StorageIcon from '@mui/icons-material/Storage'
import UploadIcon from '@mui/icons-material/Upload'
import ViewKanbanIcon from '@mui/icons-material/ViewKanban'
import { Kbd, SectionTitle } from '@/components/ui/bits'
import { NotificationSettings } from '@/components/modals/NotificationSettings'
import { useAuth, useData, useThemeMode, useToast, type ModePreference } from '@/hooks'
import { downloadCsv, tasksToCsv } from '@/utils/csvExport'
import { useWipLimits } from '@/domain/settings'
import { validateSnapshot } from '@/domain/validation'
import { COMPONENT, mono } from '@/theme'
import { PROJECT_COLORS, STATUS_LABEL, type Snapshot, type TaskStatus } from '@/types'

const WIP_EDITABLE_STATUSES: TaskStatus[] = ['backlog', 'todo', 'doing', 'blocked']

const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], label: 'Paleta de comandos y busqueda' },
  { keys: ['N'], label: 'Captura rapida de tarea' },
  { keys: ['/'], label: 'Buscar' },
  { keys: ['T'], label: 'Cambiar tema' },
  { keys: ['Esc'], label: 'Cerrar dialogos' },
]

export function Settings() {
  const { user, mode, signOut } = useAuth()
  const { preference, setPreference } = useThemeMode()
  const { tasks, projects, resources, addProject, updateProject, deleteProject, importSnapshot, resetAll } =
    useData()
  const { limits: wipLimits, setLimit: setWipLimit } = useWipLimits()
  const notify = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [newProject, setNewProject] = useState('')
  const [confirmReset, setConfirmReset] = useState<null | 'seed' | 'wipe'>(null)

  const exportJson = () => {
    const snapshot: Snapshot = { tasks, projects, resources }
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `dashboard-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportCsv = () => {
    downloadCsv(`tareas-${new Date().toISOString().slice(0, 10)}.csv`, tasksToCsv(tasks, projects))
  }

  const importJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text())
      const validated = validateSnapshot(parsed)
      await importSnapshot(validated)
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Archivo inválido', { severity: 'error' })
    }
  }

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 860 }}>
      <Card sx={{ p: 2.5 }}>
        <SectionTitle icon={<PersonIcon />}>Cuenta</SectionTitle>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {user?.email}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {mode === 'cloud'
                ? 'Sesion en Supabase. Tus datos se sincronizan entre dispositivos.'
                : 'Modo local: los datos viven solo en este navegador.'}
            </Typography>
          </Box>
          <Button variant="outlined" color="inherit" onClick={() => void signOut()}>
            Cerrar sesion
          </Button>
        </Stack>
        {mode === 'local' ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            Para tener login real y datos en la nube, crea un proyecto en Supabase y rellena{' '}
            <Box component="code" sx={{ fontFamily: mono }}>
              VITE_SUPABASE_URL
            </Box>{' '}
            y{' '}
            <Box component="code" sx={{ fontFamily: mono }}>
              VITE_SUPABASE_ANON_KEY
            </Box>
            . El esquema SQL esta en{' '}
            <Box component="code" sx={{ fontFamily: mono }}>
              supabase/schema.sql
            </Box>
            .
          </Alert>
        ) : null}
      </Card>

      <Card sx={{ p: 2.5 }}>
        <SectionTitle icon={<PaletteIcon />}>Apariencia</SectionTitle>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={preference}
          onChange={(_, v) => v && setPreference(v as ModePreference)}
          sx={{ borderRadius: `${COMPONENT.radiusButton}px` }}
        >
          <ToggleButton value="light" sx={{ px: 2.5 }}>
            Claro
          </ToggleButton>
          <ToggleButton value="dark" sx={{ px: 2.5 }}>
            Oscuro
          </ToggleButton>
          <ToggleButton value="system" sx={{ px: 2.5 }}>
            Sistema
          </ToggleButton>
        </ToggleButtonGroup>
      </Card>

      <Card sx={{ p: 2.5 }}>
        <SectionTitle icon={<FolderIcon />}>Proyectos</SectionTitle>
        <Stack spacing={1}>
          {projects.map((p) => (
            <Stack key={p.id} direction="row" spacing={1} alignItems="center">
              <Stack direction="row" spacing={0.5}>
                {PROJECT_COLORS.map((c) => (
                  <Tooltip key={c} title="Cambiar color">
                    <Box
                      role="button"
                      tabIndex={0}
                      aria-label={`Color ${c} para ${p.name}`}
                      onClick={() => updateProject(p.id, { color: c })}
                      onKeyDown={(e) => e.key === 'Enter' && updateProject(p.id, { color: c })}
                      sx={{
                        width: 14,
                        height: 14,
                        borderRadius: `${COMPONENT.radiusChip}px`,
                        bgcolor: c,
                        cursor: 'pointer',
                        outline: p.color === c ? '2px solid' : 'none',
                        outlineColor: 'text.primary',
                        outlineOffset: 1,
                        opacity: p.color === c ? 1 : 0.45,
                        transition: 'opacity 150ms ease',
                        '&:hover': { opacity: 1 },
                      }}
                    />
                  </Tooltip>
                ))}
              </Stack>
              <TextField
                value={p.name}
                onChange={(e) => updateProject(p.id, { name: e.target.value })}
                sx={{ flex: 1 }}
              />
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{
                  fontFamily: mono,
                  fontVariantNumeric: 'tabular-nums',
                  fontFeatureSettings: '"tnum" 1',
                  minWidth: 62,
                }}
              >
                {tasks.filter((t) => t.projectId === p.id).length} tareas
              </Typography>
              <IconButton onClick={() => deleteProject(p.id)} aria-label={`Eliminar ${p.name}`}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Stack>
          ))}
          <Stack direction="row" spacing={1}>
            <TextField
              placeholder="Nuevo proyecto"
              value={newProject}
              onChange={(e) => setNewProject(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newProject.trim()) {
                  addProject({ name: newProject, color: PROJECT_COLORS[projects.length % PROJECT_COLORS.length] })
                  setNewProject('')
                }
              }}
              sx={{ flex: 1 }}
            />
            <Button
              startIcon={<AddIcon />}
              disabled={!newProject.trim()}
              onClick={() => {
                addProject({ name: newProject, color: PROJECT_COLORS[projects.length % PROJECT_COLORS.length] })
                setNewProject('')
              }}
            >
              Añadir
            </Button>
          </Stack>
        </Stack>
      </Card>

      <Card sx={{ p: 2.5 }}>
        <SectionTitle icon={<ViewKanbanIcon />}>Limites de trabajo en curso</SectionTitle>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Define cuantas tareas puede tener cada columna del tablero antes de avisarte. Deja el campo vacio para
          quitar el limite.
        </Typography>
        <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', gap: 1.5 }}>
          {WIP_EDITABLE_STATUSES.map((status) => (
            <TextField
              key={status}
              label={STATUS_LABEL[status]}
              type="number"
              value={wipLimits[status] ?? ''}
              onChange={(e) => {
                const raw = e.target.value
                if (raw === '') {
                  setWipLimit(status, null)
                  return
                }
                const parsed = Number(raw)
                if (Number.isFinite(parsed)) setWipLimit(status, Math.max(0, Math.trunc(parsed)))
              }}
              slotProps={{
                htmlInput: {
                  min: 0,
                  style: { fontFamily: mono, fontVariantNumeric: 'tabular-nums' },
                },
              }}
              sx={{ width: 140 }}
            />
          ))}
        </Stack>
      </Card>

      <NotificationSettings />

      <Card sx={{ p: 2.5 }}>
        <SectionTitle icon={<KeyboardIcon />}>Atajos de teclado</SectionTitle>
        <Stack spacing={1}>
          {SHORTCUTS.map((s) => (
            <Stack key={s.label} direction="row" alignItems="center" spacing={1}>
              <Stack direction="row" spacing={0.5}>
                {s.keys.map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {s.label}
              </Typography>
            </Stack>
          ))}
        </Stack>
        <Divider sx={{ my: 2 }} />
        <Typography variant="body2" color="text.secondary">
          En la captura rapida puedes escribir <Kbd>#etiqueta</Kbd>, <Kbd>@proyecto</Kbd>,{' '}
          <Kbd>!urgente</Kbd> / <Kbd>!alta</Kbd> / <Kbd>!baja</Kbd> y fechas naturales como "mañana 9am",
          "el viernes" o "en 3 dias".
        </Typography>
      </Card>

      <Card sx={{ p: 2.5 }}>
        <SectionTitle icon={<StorageIcon />}>Datos</SectionTitle>
        <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', gap: 1.5 }}>
          <Button variant="outlined" startIcon={<DownloadIcon />} onClick={exportJson}>
            Exportar JSON
          </Button>
          <Button variant="outlined" startIcon={<DownloadIcon />} onClick={exportCsv}>
            Exportar CSV
          </Button>
          <Button variant="outlined" startIcon={<UploadIcon />} onClick={() => fileRef.current?.click()}>
            Importar JSON
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void importJson(file)
              e.target.value = ''
            }}
          />
          <Box sx={{ flex: 1 }} />
          <Button color="inherit" onClick={() => setConfirmReset('seed')}>
            Restaurar ejemplo
          </Button>
          <Button color="error" onClick={() => setConfirmReset('wipe')}>
            Borrar todo
          </Button>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5, display: 'block' }}>
          {tasks.length} tareas · {projects.length} proyectos · {resources.length} accesos guardados.
        </Typography>
      </Card>

      <Dialog open={confirmReset !== null} onClose={() => setConfirmReset(null)}>
        <DialogTitle>{confirmReset === 'wipe' ? 'Borrar todo' : 'Restaurar datos de ejemplo'}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {confirmReset === 'wipe'
              ? 'Se eliminaran todas tus tareas, proyectos y accesos. Esta accion no se puede deshacer. Exporta antes si quieres conservarlos.'
              : 'Se reemplazara todo el contenido actual por el juego de datos de ejemplo.'}
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setConfirmReset(null)}>
            Cancelar
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              void resetAll(confirmReset === 'seed')
              setConfirmReset(null)
            }}
          >
            {confirmReset === 'wipe' ? 'Si, borrar todo' : 'Restaurar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
