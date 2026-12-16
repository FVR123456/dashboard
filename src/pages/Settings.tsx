import { useRef, useState } from 'react'
import {
  Bell,
  Download,
  Folder,
  HardDrive,
  Kanban,
  Keyboard,
  Palette,
  Plus,
  Trash2,
  Upload,
  User,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { NotificationSettings } from '@/components/modals/NotificationSettings'
import { useAuth, useData, useThemeMode, useToast, type ModePreference } from '@/hooks'
import { downloadCsv, tasksToCsv } from '@/utils/csvExport'
import { useWipLimits } from '@/domain/settings'
import { validateSnapshot } from '@/domain/validation'
import { PROJECT_COLORS, STATUS_LABEL, type Snapshot, type TaskStatus } from '@/types'

const WIP_EDITABLE_STATUSES: TaskStatus[] = ['backlog', 'todo', 'doing', 'blocked']

const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], label: 'Paleta de comandos y búsqueda' },
  { keys: ['N'], label: 'Captura rápida de tarea' },
  { keys: ['/'], label: 'Buscar' },
  { keys: ['T'], label: 'Cambiar tema' },
  { keys: ['Esc'], label: 'Cerrar diálogos' },
]

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 font-mono text-[11px] font-semibold leading-none rounded border border-border border-b-2 bg-muted text-muted-foreground shadow-sm">
      {children}
    </kbd>
  )
}

function SettingsRow({
  title,
  description,
  icon,
  children,
}: {
  title: string
  description?: string
  icon?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-4 md:gap-6 py-5 md:py-6 items-start">
      <div className="md:pr-4">
        <div className="flex items-center gap-2 mb-1">
          {icon && <span className="text-muted-foreground">{icon}</span>}
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            {title}
          </h3>
        </div>
        {description && (
          <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
            {description}
          </p>
        )}
      </div>
      <Card className="p-4 sm:p-5 shadow-none border border-border bg-card">
        {children}
      </Card>
    </div>
  )
}

export function Settings() {
  const { user, mode, signOut } = useAuth()
  const { preference, setPreference } = useThemeMode()
  const { tasks, projects, resources, notes, addProject, updateProject, deleteProject, importSnapshot, resetAll } =
    useData()
  const { limits: wipLimits, setLimit: setWipLimit } = useWipLimits()
  const notify = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [newProject, setNewProject] = useState('')
  const [confirmReset, setConfirmReset] = useState<null | 'seed' | 'wipe'>(null)
  const resetTriggerRef = useRef<HTMLButtonElement | null>(null)
  const closeReset = () => setConfirmReset(null)

  const exportJson = () => {
    const snapshot: Snapshot = { tasks, projects, resources, notes }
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
    <div className="max-w-[1040px] mx-auto w-full pb-10">
      {/* 1. Cuenta */}
      <SettingsRow
        title="Cuenta y sincronización"
        description="Gestiona tu sesión de usuario y el estado de la sincronización en la nube con Supabase."
        icon={<User className="h-4 w-4" />}
      >
        <div className="flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
          <div className="flex-1">
            <p className="text-sm font-semibold text-foreground">
              {user?.email}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {mode === 'cloud'
                ? 'Sesión en Supabase. Tus datos se sincronizan entre dispositivos.'
                : 'Modo local: los datos viven solo en este navegador.'}
            </p>
          </div>
          <Button variant="outline" onClick={() => void signOut()}>
            Cerrar sesión
          </Button>
        </div>
        {mode === 'local' ? (
          <div className="mt-4 rounded-md border border-blue-500/20 bg-blue-500/10 p-3 text-sm text-blue-600 dark:text-blue-400">
            Para tener login real y datos en la nube, crea un proyecto en Supabase y rellena{' '}
            <code className="font-mono bg-blue-500/20 px-1 py-0.5 rounded text-xs">VITE_SUPABASE_URL</code> y{' '}
            <code className="font-mono bg-blue-500/20 px-1 py-0.5 rounded text-xs">VITE_SUPABASE_ANON_KEY</code>. El esquema SQL está en{' '}
            <code className="font-mono bg-blue-500/20 px-1 py-0.5 rounded text-xs">supabase/schema.sql</code>.
          </div>
        ) : null}
      </SettingsRow>

      <Separator />

      {/* 2. Apariencia */}
      <SettingsRow
        title="Apariencia"
        description="Elige entre el tema claro, oscuro o sincronizado con la configuración de tu sistema."
        icon={<Palette className="h-4 w-4" />}
      >
        <Tabs value={preference} onValueChange={(v) => setPreference(v as ModePreference)}>
          <TabsList className="grid grid-cols-3 w-full sm:w-[320px]">
            <TabsTrigger value="light">Claro</TabsTrigger>
            <TabsTrigger value="dark">Oscuro</TabsTrigger>
            <TabsTrigger value="system">Sistema</TabsTrigger>
          </TabsList>
        </Tabs>
      </SettingsRow>

      <Separator />

      {/* 3. Proyectos */}
      <SettingsRow
        title="Proyectos"
        description="Administra los proyectos de trabajo, sus colores distintivos y nombres."
        icon={<Folder className="h-4 w-4" />}
      >
        <div className="flex flex-col gap-3">
          {projects.map((p) => (
            <div key={p.id} className="flex items-center gap-2">
              <div className="flex items-center gap-1 shrink-0">
                {PROJECT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title="Cambiar color"
                    aria-label={`Color ${c} para ${p.name}`}
                    aria-pressed={p.color === c}
                    onClick={() => updateProject(p.id, { color: c })}
                    className={`w-3.5 h-3.5 rounded-full transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      p.color === c ? 'opacity-100 ring-2 ring-foreground ring-offset-1 scale-110' : 'opacity-40 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <Input
                value={p.name}
                onChange={(e) => updateProject(p.id, { name: e.target.value })}
                className="h-8 flex-1 text-sm"
              />
              <span className="font-mono text-xs text-muted-foreground tabular-nums min-w-[62px] text-right shrink-0">
                {tasks.filter((t) => t.projectId === p.id).length} tareas
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => deleteProject(p.id)}
                aria-label={`Eliminar ${p.name}`}
                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <div className="flex items-center gap-2 pt-2 border-t border-border">
            <Input
              placeholder="Nuevo proyecto"
              value={newProject}
              onChange={(e) => setNewProject(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newProject.trim()) {
                  addProject({ name: newProject, color: PROJECT_COLORS[projects.length % PROJECT_COLORS.length] })
                  setNewProject('')
                }
              }}
              className="h-8 flex-1 text-sm"
            />
            <Button
              variant="outline"
              size="sm"
              disabled={!newProject.trim()}
              onClick={() => {
                addProject({ name: newProject, color: PROJECT_COLORS[projects.length % PROJECT_COLORS.length] })
                setNewProject('')
              }}
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Añadir
            </Button>
          </div>
        </div>
      </SettingsRow>

      <Separator />

      {/* 4. Límites WIP */}
      <SettingsRow
        title="Límites de trabajo en curso (WIP)"
        description="Define cuántas tareas simultáneas puede tener cada columna del tablero Kanban antes de mostrar alerta visual."
        icon={<Kanban className="h-4 w-4" />}
      >
        <div className="flex flex-wrap gap-3">
          {WIP_EDITABLE_STATUSES.map((status) => (
            <div key={status} className="w-32 flex flex-col gap-1.5">
              <label htmlFor={`wip-${status}`} className="text-xs font-medium text-muted-foreground">
                {STATUS_LABEL[status]}
              </label>
              <Input
                id={`wip-${status}`}
                type="number"
                min={0}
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
                className="h-8 font-mono tabular-nums text-sm"
              />
            </div>
          ))}
        </div>
      </SettingsRow>

      <Separator />

      {/* 5. Notificaciones */}
      <SettingsRow
        title="Notificaciones"
        description="Alertas del sistema en tiempo real para vencimientos y recordatorios importantes."
        icon={<Bell className="h-4 w-4" />}
      >
        <NotificationSettings embedded />
      </SettingsRow>

      <Separator />

      {/* 6. Atajos de teclado */}
      <SettingsRow
        title="Atajos de teclado y sintaxis"
        description="Navega a la velocidad del pensamiento con combinaciones de teclas directas."
        icon={<Keyboard className="h-4 w-4" />}
      >
        <div className="flex flex-col gap-2.5">
          {SHORTCUTS.map((s) => (
            <div key={s.label} className="flex items-center gap-3">
              <div className="flex items-center gap-1 min-w-[90px]">
                {s.keys.map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
              </div>
              <span className="text-sm text-muted-foreground">{s.label}</span>
            </div>
          ))}
        </div>
        <Separator className="my-4" />
        <p className="text-sm text-muted-foreground leading-relaxed">
          En la captura rápida puedes escribir <Kbd>#etiqueta</Kbd>, <Kbd>@proyecto</Kbd>,{' '}
          <Kbd>!urgente</Kbd> / <Kbd>!alta</Kbd> / <Kbd>!baja</Kbd> y fechas naturales como &quot;mañana 9am&quot;,
          &quot;el viernes&quot; o &quot;en 3 días&quot;.
        </p>
      </SettingsRow>

      <Separator />

      {/* 7. Datos */}
      <SettingsRow
        title="Gestión de datos y copias"
        description="Exporta tus datos en formatos estándar o restaura una copia de seguridad."
        icon={<HardDrive className="h-4 w-4" />}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportJson}>
            <Download className="h-4 w-4 mr-1.5" />
            Exportar JSON
          </Button>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4 mr-1.5" />
            Exportar CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4 mr-1.5" />
            Importar JSON
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void importJson(file)
              e.target.value = ''
            }}
          />
          <div className="flex-1" />
          <Button variant="ghost" size="sm" onClick={(event) => {
            resetTriggerRef.current = event.currentTarget
            setConfirmReset('seed')
          }}>
            Restaurar ejemplo
          </Button>
          <Button variant="destructive" size="sm" onClick={(event) => {
            resetTriggerRef.current = event.currentTarget
            setConfirmReset('wipe')
          }}>
            Borrar todo
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          {tasks.length} tareas · {projects.length} proyectos · {resources.length} accesos guardados.
        </p>
      </SettingsRow>

      <Dialog open={confirmReset !== null} onOpenChange={(open) => !open && closeReset()}>
        <DialogContent onCloseAutoFocus={(event) => {
          event.preventDefault()
          resetTriggerRef.current?.focus()
        }}>
          <DialogHeader>
            <DialogTitle>
              {confirmReset === 'wipe' ? 'Borrar todo' : 'Restaurar datos de ejemplo'}
            </DialogTitle>
            <DialogDescription>
              {confirmReset === 'wipe'
                ? 'Se eliminarán todas tus tareas, proyectos y accesos. Esta acción no se puede deshacer. Exporta antes si quieres conservarlos.'
                : 'Se reemplazará todo el contenido actual por el juego de datos de ejemplo.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={closeReset}>
              Cancelar
            </Button>
            <Button
              variant={confirmReset === 'wipe' ? 'destructive' : 'default'}
              onClick={() => {
                void resetAll(confirmReset === 'seed')
                closeReset()
              }}
            >
              {confirmReset === 'wipe' ? 'Sí, borrar todo' : 'Restaurar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
