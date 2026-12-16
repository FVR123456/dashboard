import type { ReactNode } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import {
  CheckSquare,
  Compass,
  Kanban,
  Keyboard,
  Lightbulb,
} from 'lucide-react'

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
  accentClass: string
  items: ShortcutRow[]
}

interface KeyboardShortcutsModalProps {
  open: boolean
  onClose: () => void
}

export function KeyboardShortcutsModal({ open, onClose }: KeyboardShortcutsModalProps) {
  const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.userAgent)
  const modKey = isMac ? '⌘' : 'Ctrl'

  const sections: ShortcutSection[] = [
    {
      id: 'general',
      title: 'Navegación general',
      subtitle: 'Acceso global desde cualquier vista',
      icon: <Compass className="w-4 h-4" />,
      accentClass: 'text-primary bg-primary/10 border-primary/20',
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
      icon: <Kanban className="w-4 h-4" />,
      accentClass: 'text-sky-500 bg-sky-500/10 border-sky-500/20',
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
      icon: <CheckSquare className="w-4 h-4" />,
      accentClass: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
      items: [
        { keys: ['Enter'], label: 'Ver detalle completo de la tarea' },
        { keys: ['Espacio'], label: 'Completar o desmarcar tarea' },
        { keys: ['E'], label: 'Edición rápida de título' },
        { keys: ['Shift', '⌫'], label: 'Eliminar tarea' },
      ],
    },
  ]

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden sm:max-w-3xl gap-0 border border-border bg-card shadow-2xl">
        {/* Encabezado del diálogo */}
        <DialogHeader className="p-4 sm:p-6 pb-4 flex flex-row items-center justify-between text-left">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                Atajos de teclado
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Atajos y combinaciones rápidas para moverte por la app como un profesional
              </p>
            </div>
          </div>
        </DialogHeader>

        <Separator />

        <div className="p-4 sm:p-6 max-h-[70vh] overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {/* Columna Izquierda: Navegación general */}
            <div className="flex flex-col p-4 rounded-xl border border-border bg-muted/20">
              {renderSectionHeader(sections[0])}
              <div className="mt-3 space-y-1">
                {sections[0].items.map((item, idx) => (
                  <ShortcutItemRow key={idx} item={item} />
                ))}
              </div>
            </div>

            {/* Columna Derecha: Tablero Kanban y Lista de Tareas */}
            <div className="flex flex-col space-y-4">
              {/* Tablero Kanban */}
              <div className="flex flex-col p-4 rounded-xl border border-border bg-muted/20">
                {renderSectionHeader(sections[1])}
                <div className="mt-3 space-y-1">
                  {sections[1].items.map((item, idx) => (
                    <ShortcutItemRow key={idx} item={item} />
                  ))}
                </div>
              </div>

              {/* Lista de Tareas */}
              <div className="flex flex-col p-4 rounded-xl border border-border bg-muted/20">
                {renderSectionHeader(sections[2])}
                <div className="mt-3 space-y-1">
                  {sections[2].items.map((item, idx) => (
                    <ShortcutItemRow key={idx} item={item} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Banner de consejo Pro */}
          <div className="p-3 rounded-lg bg-primary/5 border border-dashed border-primary/30 flex items-center gap-3">
            <div className="text-primary shrink-0">
              <Lightbulb className="w-4 h-4" />
            </div>
            <p className="text-xs text-muted-foreground flex-1 leading-relaxed">
              <strong className="font-semibold text-foreground">Consejo:</strong> En la captura rápida (<KeyCap>N</KeyCap>) puedes escribir directamente{' '}
              <KeyCap>@proyecto</KeyCap>, <KeyCap>!alta</KeyCap> o <KeyCap>#etiqueta</KeyCap> para clasificar la tarea sin tocar el ratón.
            </p>
          </div>
        </div>

        <Separator />

        {/* Pie del modal */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-muted/40 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <span>Presiona</span>
            <KeyCap>?</KeyCap>
            <span>en cualquier momento para abrir esta guía</span>
          </div>

          <div className="flex items-center gap-1.5">
            <KeyCap>Esc</KeyCap>
            <span>Cerrar</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )

  function renderSectionHeader(sec: ShortcutSection) {
    return (
      <div className="flex items-center gap-2.5">
        <div className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 ${sec.accentClass}`}>
          {sec.icon}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-foreground leading-tight">
            {sec.title}
          </div>
          {sec.subtitle && (
            <div className="text-[11px] text-muted-foreground truncate">
              {sec.subtitle}
            </div>
          )}
        </div>
      </div>
    )
  }
}

function KeyCap({ children }: { children: ReactNode }) {
  return (
    <kbd className="font-mono font-bold text-[11px] min-w-5 h-5 px-1.5 inline-flex items-center justify-center rounded border border-border bg-background shadow-xs text-foreground">
      {children}
    </kbd>
  )
}

function ShortcutItemRow({ item }: { item: ShortcutRow }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 px-2 rounded-md transition-colors hover:bg-muted/50">
      <span className="text-xs font-medium text-muted-foreground flex-1">
        {item.label}
      </span>

      <div className="flex items-center gap-1 shrink-0">
        {item.keys.map((k, idx) => (
          <div key={idx} className="inline-flex items-center gap-1">
            <KeyCap>{k}</KeyCap>
            {idx < item.keys.length - 1 && (
              <span className="text-muted-foreground/60 font-semibold text-[11px]">+</span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
