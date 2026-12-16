import type { ReactNode } from 'react'
import {
  Calendar,
  CalendarX,
  Repeat,
  TrendingDown,
  TrendingUp,
  Minus,
} from 'lucide-react'
import {
  PRIORITY_COLOR,
  STATUS_COLOR,
  mono,
} from '@/theme'
import { dueLabel, isOverdue } from '@/utils/dates'
import { recurrenceText } from '@/domain/recurrence'
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  type Priority,
  type Project,
  type Recurrence,
  type TaskStatus,
} from '@/types'
import { SimpleTooltip } from './tooltip'

export function MonoText({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={`font-mono tabular-nums ${className ?? ''}`}
      style={{ fontFamily: mono }}
    >
      {children}
    </span>
  )
}

export function PriorityChip({
  priority,
  size = 'small',
}: {
  priority: Priority
  size?: 'small' | 'medium'
}) {
  const dotColor = PRIORITY_COLOR[priority]

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium transition-all ${
        size === 'small' ? 'text-[11px]' : 'text-xs'
      }`}
      style={{
        backgroundColor: `${dotColor}15`,
        color: dotColor,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: dotColor }}
      />
      {PRIORITY_LABEL[priority]}
    </span>
  )
}

export function PriorityDot({ priority }: { priority: Priority }) {
  return (
    <SimpleTooltip content={`Prioridad ${PRIORITY_LABEL[priority].toLowerCase()}`}>
      <span
        aria-label={`Prioridad ${PRIORITY_LABEL[priority]}`}
        className="w-2 h-2 rounded-full shrink-0 inline-block transition-transform hover:scale-125 cursor-pointer shadow-xs"
        style={{ backgroundColor: PRIORITY_COLOR[priority] }}
      />
    </SimpleTooltip>
  )
}

export function StatusChip({ status }: { status: TaskStatus }) {
  const dotColor = STATUS_COLOR[status]

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-all"
      style={{
        backgroundColor: `${dotColor}15`,
        color: dotColor,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: dotColor }}
      />
      {STATUS_LABEL[status]}
    </span>
  )
}

export function ProjectChip({
  project,
  onClick,
}: {
  project: Project | null
  onClick?: () => void
}) {
  if (!project) return null
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium border border-border/40 transition-colors ${
        onClick ? 'hover:bg-muted cursor-pointer' : 'cursor-default'
      }`}
      style={{ backgroundColor: `${project.color}12` }}
    >
      <span
        className="w-2 h-2 rounded-xs shrink-0"
        style={{ backgroundColor: project.color }}
      />
      <span className="truncate max-w-[130px] text-foreground">{project.name}</span>
    </button>
  )
}

export function DueChip({
  dueAt,
  completedAt,
}: {
  dueAt: string
  completedAt: string | null
}) {
  const late = isOverdue(dueAt, completedAt)

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
        late
          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
          : 'bg-muted/70 text-muted-foreground border border-border/40'
      }`}
    >
      {late ? (
        <CalendarX className="w-3 h-3 shrink-0 text-rose-500" />
      ) : (
        <Calendar className="w-3 h-3 shrink-0 text-muted-foreground/70" />
      )}
      <span className="font-sans leading-none">{dueLabel(dueAt)}</span>
    </span>
  )
}

export function RecurrenceChip({ recurrence }: { recurrence: Recurrence }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-border/40 px-2 py-0.5 text-[11px] text-muted-foreground bg-muted/50">
      <Repeat className="w-3 h-3 shrink-0" />
      <span>{recurrenceText(recurrence)}</span>
    </span>
  )
}

export function SectionTitle({
  children,
  action,
  icon,
}: {
  children: ReactNode
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-3">
      <div className="flex items-center gap-1.5">
        {icon && <span className="text-muted-foreground [&_svg]:w-4 [&_svg]:h-4">{icon}</span>}
        <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {children}
        </h4>
      </div>
      {action}
    </div>
  )
}

interface KpiCardProps {
  label: string
  value: ReactNode
  unit?: string
  delta?: number | null
  hint?: string
  accent?: string
  icon?: ReactNode
}

export function KpiCard({
  label,
  value,
  unit,
  delta,
  hint,
  accent = 'var(--primary)',
  icon,
}: KpiCardProps) {
  const trend =
    delta === null || delta === undefined || delta === 0
      ? { icon: <Minus className="w-3.5 h-3.5" />, color: 'text-muted-foreground' }
      : delta > 0
        ? { icon: <TrendingUp className="w-3.5 h-3.5" />, color: 'text-emerald-500' }
        : { icon: <TrendingDown className="w-3.5 h-3.5" />, color: 'text-rose-500' }

  return (
    <div className="group relative overflow-hidden rounded-xl border border-border/80 bg-card p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
          {label}
        </span>
        {icon && (
          <div
            className="flex items-center justify-center w-6 h-6 rounded-md text-xs shrink-0"
            style={{
              backgroundColor: `${accent}15`,
              color: accent,
            }}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-1.5">
        <span
          className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums"
          style={{ fontFamily: mono }}
        >
          {value}
        </span>
        {unit && (
          <span className="text-xs font-medium text-muted-foreground font-mono">
            {unit}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground min-h-[18px]">
        {delta !== undefined && delta !== null && (
          <span className={`inline-flex items-center gap-0.5 font-semibold ${trend.color}`}>
            {trend.icon}
            <span className="font-mono">{delta > 0 ? `+${delta}` : delta}</span>
          </span>
        )}
        {hint && <span className="text-[11px] truncate">{hint}</span>}
      </div>
    </div>
  )
}

export interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  compact?: boolean
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center text-muted-foreground ${
        compact ? 'py-6 px-3' : 'py-10 px-4'
      } ${className ?? ''}`}
    >
      {icon && (
        <div
          className={`flex items-center justify-center rounded-full bg-primary/10 border border-primary/20 text-primary mb-3 shadow-inner ${
            compact ? 'w-10 h-10 [&_svg]:w-5 [&_svg]:h-5' : 'w-14 h-14 [&_svg]:w-7 [&_svg]:h-7'
          }`}
        >
          {icon}
        </div>
      )}
      <h3 className={`font-semibold tracking-tight text-foreground ${compact ? 'text-sm' : 'text-base'}`}>
        {title}
      </h3>
      {description && (
        <p className={`mt-1 text-muted-foreground leading-relaxed max-w-sm ${compact ? 'text-xs' : 'text-sm'}`}>
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Kbd({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <kbd
      className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 font-mono text-[10px] font-semibold rounded border border-border/60 bg-muted/50 text-muted-foreground shadow-2xs select-none ${className ?? ''}`}
      style={{ fontFamily: mono }}
    >
      {children}
    </kbd>
  )
}
