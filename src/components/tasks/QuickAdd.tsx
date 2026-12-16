import { useMemo, useRef, useState } from 'react'
import {
  Calendar,
  Check,
  CheckSquare,
  FileText,
  Flag,
  Folder,
  FolderMinus,
  X,
} from 'lucide-react'
import { addDays, format, startOfDay } from 'date-fns'
import { es } from 'date-fns/locale'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { SimpleTooltip } from '@/components/ui/tooltip'
import { useData } from '@/hooks'
import { cn } from '@/lib/utils'
import { dueLabel, parseCapture } from '@/utils/dates'
import { PRIORITY_COLOR } from '@/theme'
import { PRIORITIES, PRIORITY_LABEL, type Priority, type TaskStatus } from '@/types'

interface Props {
  defaultStatus?: TaskStatus
  defaultProjectId?: string | null
  defaultPriority?: Priority
  defaultDueAt?: string | null
  placeholder?: string
  autoFocus?: boolean
  onCreated?: (id: string) => void
  onCancel?: () => void
}

export function QuickAdd({
  defaultStatus = 'todo',
  defaultProjectId = null,
  defaultPriority = 'medium',
  defaultDueAt = null,
  placeholder = 'Añadir tarea: "¿Qué hay que hacer?"',
  autoFocus = false,
  onCreated,
  onCancel,
}: Props) {
  const { addTask, projects } = useData()
  const [value, setValue] = useState('')
  const [notes, setNotes] = useState('')
  const [showNotes, setShowNotes] = useState(false)

  // Modificadores manuales seleccionados mediante chips
  const [manualProjectId, setManualProjectId] = useState<string | null | undefined>(undefined)
  const [manualPriority, setManualPriority] = useState<Priority | undefined>(undefined)
  const [manualDueAt, setManualDueAt] = useState<string | null | undefined>(undefined)

  const inputRef = useRef<HTMLInputElement>(null)

  // Parseo inteligente en tiempo real
  const parsed = useMemo(() => (value.trim() ? parseCapture(value) : null), [value])

  const matchedProject = useMemo(() => {
    if (!parsed?.projectHint) return null
    const hint = parsed.projectHint.toLowerCase()
    return projects.find((p) => p.name.toLowerCase().startsWith(hint)) ?? null
  }, [parsed, projects])

  // Valores efectivos calculados (el override manual tiene prioridad sobre el texto parseado)
  const effectiveProjectId: string | null =
    manualProjectId !== undefined
      ? manualProjectId
      : matchedProject
        ? matchedProject.id
        : defaultProjectId

  const effectiveProject = useMemo(() => {
    if (!effectiveProjectId) return null
    return projects.find((p) => p.id === effectiveProjectId) ?? null
  }, [effectiveProjectId, projects])

  const effectivePriority: Priority =
    manualPriority !== undefined
      ? manualPriority
      : (parsed?.priority ?? defaultPriority)

  const effectiveDueAt: string | null =
    manualDueAt !== undefined
      ? manualDueAt
      : (parsed?.dueAt ?? defaultDueAt)

  const cleanTitle = useMemo(() => {
    if (!parsed) return value.trim()
    // Si escribió @proyecto pero no coincide con ningún proyecto existente y no se seleccionó manualmente,
    // retenemos la mención en el título para preservar el texto del usuario sin crear proyectos accidentales.
    if (parsed.projectHint && !matchedProject && manualProjectId === undefined) {
      return parsed.title ? `${parsed.title} @${parsed.projectHint}` : `@${parsed.projectHint}`
    }
    return (parsed.title || value).trim()
  }, [parsed, value, matchedProject, manualProjectId])

  const submit = () => {
    if (!cleanTitle) return

    const task = addTask({
      title: cleanTitle,
      notes: notes.trim(),
      status: defaultStatus,
      projectId: effectiveProjectId,
      tags: parsed?.tags ?? [],
      priority: effectivePriority,
      dueAt: effectiveDueAt,
    })

    // Resetear formulario
    setValue('')
    setNotes('')
    setShowNotes(false)
    setManualProjectId(undefined)
    setManualPriority(undefined)
    setManualDueAt(undefined)
    onCreated?.(task.id)
    inputRef.current?.focus()
  }

  return (
    <Card className="p-3 sm:p-3.5 rounded-xl border border-border bg-card shadow-sm transition-all focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20">
      {/* Input principal de título */}
      <div className="flex items-center gap-2 px-1">
        <CheckSquare className="h-4 w-4 text-primary shrink-0" />
        <input
          ref={inputRef}
          type="text"
          autoFocus={autoFocus}
          value={value}
          placeholder={placeholder}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
            if (e.key === 'Escape') {
              setValue('')
              setNotes('')
              setShowNotes(false)
              onCancel?.()
            }
          }}
          className="flex-1 bg-transparent text-sm font-medium placeholder:text-muted-foreground focus:outline-none py-1"
        />
        {!value && (
          <kbd className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 font-mono text-[11px] font-semibold leading-none rounded border border-border border-b-2 bg-muted text-muted-foreground shadow-sm">
            N
          </kbd>
        )}
      </div>

      {/* Campo opcional de notas / descripción */}
      {(showNotes || Boolean(notes)) && (
        <div className="mt-2 px-1">
          <Textarea
            rows={2}
            value={notes}
            placeholder="Añadir notas o descripción adicional (opcional)..."
            onChange={(e) => setNotes(e.target.value)}
            className="min-h-0 resize-none border-border/50 bg-muted/30 p-2 text-xs focus-visible:ring-primary/30"
          />
        </div>
      )}

      <Separator className="my-2.5 opacity-60" />

      {/* Barra de herramientas para clasificar con 1 clic */}
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        {/* Selector de Proyecto */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer',
                effectiveProject
                  ? 'border-primary/30 bg-primary/10 text-primary font-semibold'
                  : 'border-border text-muted-foreground',
              )}
            >
              {effectiveProject ? (
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: effectiveProject.color }}
                />
              ) : (
                <Folder className="h-3.5 w-3.5" />
              )}
              <span>{effectiveProject ? effectiveProject.name : 'Sin proyecto'}</span>
              {effectiveProject && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Quitar proyecto"
                  onClick={(e) => {
                    e.stopPropagation()
                    setManualProjectId(null)
                  }}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-foreground/10 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </span>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[200px] max-h-80 overflow-y-auto">
            <DropdownMenuItem
              onClick={() => setManualProjectId(null)}
              className="flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <FolderMinus className="h-4 w-4 text-muted-foreground" />
                <span>Sin proyecto</span>
              </div>
              {effectiveProjectId === null && <Check className="h-4 w-4" />}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {projects
              .filter((p) => !p.archived)
              .map((p) => (
                <DropdownMenuItem
                  key={p.id}
                  onClick={() => setManualProjectId(p.id)}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="truncate">{p.name}</span>
                  </div>
                  {effectiveProjectId === p.id && <Check className="h-4 w-4 shrink-0" />}
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Indicador sutil de proyecto no encontrado si se usó @hint sin coincidencia */}
        {parsed?.projectHint && !matchedProject && manualProjectId === undefined && (
          <SimpleTooltip
            content={`No existe el proyecto "@${parsed.projectHint}". Se mantiene en el texto y no se creará un proyecto nuevo.`}
          >
            <Badge
              variant="outline"
              className="cursor-pointer border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 text-[11px] font-medium"
              onClick={() => setManualProjectId(null)}
            >
              @{parsed.projectHint} (no encontrado)
            </Badge>
          </SimpleTooltip>
        )}

        {/* Selector de Criticidad / Prioridad */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-accent focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer"
              style={{
                borderColor: `${PRIORITY_COLOR[effectivePriority]}50`,
                backgroundColor: `${PRIORITY_COLOR[effectivePriority]}15`,
                color: PRIORITY_COLOR[effectivePriority],
              }}
            >
              <Flag className="h-3.5 w-3.5" style={{ color: PRIORITY_COLOR[effectivePriority] }} />
              <span>{PRIORITY_LABEL[effectivePriority]}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[170px]">
            {PRIORITIES.map((p) => (
              <DropdownMenuItem
                key={p}
                onClick={() => setManualPriority(p)}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <Flag className="h-4 w-4" style={{ color: PRIORITY_COLOR[p] }} />
                  <span
                    className={cn(
                      'text-sm',
                      effectivePriority === p ? 'font-bold' : 'font-medium',
                    )}
                    style={{ color: PRIORITY_COLOR[p] }}
                  >
                    {PRIORITY_LABEL[p]}
                  </span>
                </div>
                {effectivePriority === p && <Check className="h-4 w-4" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Selector de Fecha */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer',
                effectiveDueAt
                  ? 'border-primary/40 bg-primary/10 text-primary font-semibold'
                  : 'border-border text-muted-foreground',
              )}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>{effectiveDueAt ? dueLabel(effectiveDueAt) : 'Sin fecha'}</span>
              {effectiveDueAt && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Quitar fecha"
                  onClick={(e) => {
                    e.stopPropagation()
                    setManualDueAt(null)
                  }}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-foreground/10 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </span>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[220px] p-1">
            <DropdownMenuItem
              onClick={() => setManualDueAt(startOfDay(new Date()).toISOString())}
              className="flex flex-col items-start py-1.5"
            >
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">Hoy</span>
              </div>
              <span className="text-[11px] text-muted-foreground pl-6 capitalize">
                {format(new Date(), 'EEEE d MMM', { locale: es })}
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setManualDueAt(startOfDay(addDays(new Date(), 1)).toISOString())}
              className="flex flex-col items-start py-1.5"
            >
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">Mañana</span>
              </div>
              <span className="text-[11px] text-muted-foreground pl-6 capitalize">
                {format(addDays(new Date(), 1), 'EEEE d MMM', { locale: es })}
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setManualDueAt(startOfDay(addDays(new Date(), 3)).toISOString())}
              className="flex flex-col items-start py-1.5"
            >
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">En 3 días</span>
              </div>
              <span className="text-[11px] text-muted-foreground pl-6 capitalize">
                {format(addDays(new Date(), 3), 'EEEE d MMM', { locale: es })}
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setManualDueAt(startOfDay(addDays(new Date(), 7)).toISOString())}
              className="flex flex-col items-start py-1.5"
            >
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">Próxima semana</span>
              </div>
              <span className="text-[11px] text-muted-foreground pl-6 capitalize">
                {format(addDays(new Date(), 7), 'EEEE d MMM', { locale: es })}
              </span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5" onClick={(e) => e.stopPropagation()}>
              <label className="block text-[11px] text-muted-foreground mb-1">Elegir otra fecha:</label>
              <Input
                type="date"
                className="h-8 text-xs"
                onChange={(e) => {
                  if (e.target.value) {
                    const picked = startOfDay(new Date(e.target.value + 'T00:00:00'))
                    setManualDueAt(picked.toISOString())
                  }
                }}
              />
            </div>
            {effectiveDueAt && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setManualDueAt(null)}
                  className="text-destructive focus:text-destructive"
                >
                  Quitar fecha
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Botón de notas */}
        <SimpleTooltip content={showNotes ? 'Ocultar notas' : 'Añadir notas'}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setShowNotes((v) => !v)}
            aria-label={showNotes ? 'Ocultar notas' : 'Añadir notas'}
            className={cn(
              'h-7 w-7 rounded-md border',
              notes || showNotes
                ? 'border-primary text-primary bg-primary/10'
                : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            <FileText className="h-3.5 w-3.5" />
          </Button>
        </SimpleTooltip>

        {/* Tags detectados automáticamente */}
        {parsed?.tags.map((t) => (
          <Badge
            key={t}
            variant="outline"
            className="h-6 text-[11px] font-normal border-border text-muted-foreground"
          >
            #{t}
          </Badge>
        ))}

        {/* Botones de acción derecha */}
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            onClick={submit}
            disabled={!cleanTitle}
            className="h-8 px-3.5 text-xs font-semibold rounded-lg shadow-xs"
          >
            Añadir tarea
          </Button>
          {onCancel && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setValue('')
                setNotes('')
                setShowNotes(false)
                onCancel()
              }}
              aria-label="Cancelar"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
