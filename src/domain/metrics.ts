import { differenceInCalendarDays, eachDayOfInterval, getDay, parseISO, startOfDay, subDays } from 'date-fns'
import { dayKey, isOverdue } from '@/utils/dates'
import { csvEscape, downloadCsv } from '@/utils/csvExport'
import type { Project, Task } from '@/types'
import { PRIORITY_LABEL, STATUS_LABEL } from '@/types'

export interface DayPoint {
  date: Date
  key: string
  completed: number
  created: number
}

export function buildSeries(tasks: Task[], days: number): DayPoint[] {
  const end = startOfDay(new Date())
  const start = subDays(end, days - 1)
  const byDay = new Map<string, DayPoint>()
  for (const date of eachDayOfInterval({ start, end })) {
    byDay.set(dayKey(date), { date, key: dayKey(date), completed: 0, created: 0 })
  }
  for (const t of tasks) {
    if (t.completedAt) {
      const p = byDay.get(dayKey(t.completedAt))
      if (p) p.completed += 1
    }
    const c = byDay.get(dayKey(t.createdAt))
    if (c) c.created += 1
  }
  return [...byDay.values()]
}

/** Racha actual y mejor racha de dias consecutivos con al menos una tarea hecha. */
export function streaks(tasks: Task[]): { current: number; best: number } {
  const done = new Set(tasks.filter((t) => t.completedAt).map((t) => dayKey(t.completedAt as string)))
  if (done.size === 0) return { current: 0, best: 0 }

  const today = startOfDay(new Date())
  let current = 0
  // La racha sigue viva si hoy o ayer hubo actividad.
  let cursor = done.has(dayKey(today)) ? today : subDays(today, 1)
  if (done.has(dayKey(cursor))) {
    while (done.has(dayKey(cursor))) {
      current += 1
      cursor = subDays(cursor, 1)
    }
  }

  const sorted = [...done].sort()
  let best = 1
  let run = 1
  for (let i = 1; i < sorted.length; i += 1) {
    const gap = differenceInCalendarDays(parseISO(sorted[i]), parseISO(sorted[i - 1]))
    run = gap === 1 ? run + 1 : 1
    if (run > best) best = run
  }
  return { current, best }
}

export interface ProjectStat {
  project: Project | null
  open: number
  done: number
  minutes: number
}

export function projectStats(tasks: Task[], projects: Project[], sinceDays = 30): ProjectStat[] {
  const since = subDays(startOfDay(new Date()), sinceDays - 1)
  const rows = new Map<string, ProjectStat>()
  const keyOf = (id: string | null) => id ?? '__none__'

  for (const p of projects) rows.set(p.id, { project: p, open: 0, done: 0, minutes: 0 })
  rows.set('__none__', { project: null, open: 0, done: 0, minutes: 0 })

  for (const t of tasks) {
    const row = rows.get(keyOf(t.projectId))
    if (!row) continue
    if (t.completedAt) {
      if (parseISO(t.completedAt) >= since) {
        row.done += 1
        row.minutes += t.spentMin || 0
      }
    } else {
      row.open += 1
      row.minutes += t.spentMin || 0
    }
  }
  return [...rows.values()]
    .filter((r) => r.open + r.done + r.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes || b.done - a.done)
}

export interface Kpis {
  openTasks: number
  dueToday: number
  overdue: number
  wip: number
  doneToday: number
  doneWeek: number
  doneWeekPrev: number
  completionRate: number
  avgCycleDays: number | null
  minutesWeek: number
}

export function computeKpis(tasks: Task[]): Kpis {
  const today = dayKey(new Date())
  const weekStart = subDays(startOfDay(new Date()), 6)
  const prevStart = subDays(startOfDay(new Date()), 13)

  let openTasks = 0
  let dueToday = 0
  let overdue = 0
  let wip = 0
  let doneToday = 0
  let doneWeek = 0
  let doneWeekPrev = 0
  let createdWeek = 0
  let minutesWeek = 0
  let cycleSum = 0
  let cycleCount = 0

  for (const t of tasks) {
    const isDone = Boolean(t.completedAt)
    if (!isDone) {
      openTasks += 1
      if (t.status === 'doing') wip += 1
      if (t.dueAt && dayKey(t.dueAt) === today) dueToday += 1
      if (isOverdue(t.dueAt, t.completedAt)) overdue += 1
    } else {
      const at = parseISO(t.completedAt as string)
      if (dayKey(at) === today) doneToday += 1
      if (at >= weekStart) {
        doneWeek += 1
        minutesWeek += t.spentMin || 0
        const days = differenceInCalendarDays(at, parseISO(t.createdAt))
        cycleSum += Math.max(0, days)
        cycleCount += 1
      } else if (at >= prevStart) {
        doneWeekPrev += 1
      }
    }
    if (parseISO(t.createdAt) >= weekStart) createdWeek += 1
  }

  return {
    openTasks,
    dueToday,
    overdue,
    wip,
    doneToday,
    doneWeek,
    doneWeekPrev,
    completionRate: createdWeek === 0 ? 0 : Math.min(100, Math.round((doneWeek / createdWeek) * 100)),
    avgCycleDays: cycleCount === 0 ? null : Math.round((cycleSum / cycleCount) * 10) / 10,
    minutesWeek,
  }
}

export function tagStats(tasks: Task[], limit = 8): { tag: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const t of tasks) for (const tag of t.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}

export function formatMinutes(min: number): string {
  if (!min) return '0h'
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

export interface DayOfWeekStat {
  day: string
  short: string
  count: number
  hours: number
}

const DOW_LABELS = [
  { day: 'Lunes', short: 'Lun' },
  { day: 'Martes', short: 'Mar' },
  { day: 'Miércoles', short: 'Mié' },
  { day: 'Jueves', short: 'Jue' },
  { day: 'Viernes', short: 'Vie' },
  { day: 'Sábado', short: 'Sáb' },
  { day: 'Domingo', short: 'Dom' },
]

export function dayOfWeekStats(tasks: Task[], rangeDays = 30): DayOfWeekStat[] {
  const since = subDays(startOfDay(new Date()), rangeDays - 1)
  const stats: DayOfWeekStat[] = DOW_LABELS.map((d) => ({ ...d, count: 0, hours: 0 }))

  for (const t of tasks) {
    if (!t.completedAt) continue
    const date = parseISO(t.completedAt)
    if (date < since) continue
    // getDay(date): 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    const dow = (getDay(date) + 6) % 7 // 0 = Lunes, 6 = Domingo
    stats[dow].count += 1
    stats[dow].hours += Math.round(((t.spentMin || 0) / 60) * 10) / 10
  }

  return stats
}

export interface EstimationAccuracy {
  totalEstimatedMin: number
  totalSpentMin: number
  ratioPercent: number | null // e.g. 105% (spent / estimated)
  tasksCount: number
}

export function computeEstimationAccuracy(tasks: Task[]): EstimationAccuracy {
  let totalEstimated = 0
  let totalSpent = 0
  let count = 0

  for (const t of tasks) {
    if (t.completedAt && t.estimateMin && t.estimateMin > 0 && t.spentMin > 0) {
      totalEstimated += t.estimateMin
      totalSpent += t.spentMin
      count += 1
    }
  }

  return {
    totalEstimatedMin: totalEstimated,
    totalSpentMin: totalSpent,
    ratioPercent: totalEstimated > 0 ? Math.round((totalSpent / totalEstimated) * 100) : null,
    tasksCount: count,
  }
}

export function exportMetricsReport(params: {
  rangeDays: number
  projectName: string
  totalDone: number
  totalCreated: number
  throughputRate: number
  streakDays: number
  avgCycleDays: number | null
  totalMinutes: number
  tasks: Task[]
}): void {
  const {
    rangeDays,
    projectName,
    totalDone,
    totalCreated,
    throughputRate,
    streakDays,
    avgCycleDays,
    totalMinutes,
    tasks,
  } = params

  const dateStr = new Date().toISOString().slice(0, 10)
  const lines: string[] = []

  lines.push(`REPORTE DE METRICAS Y RENDIMIENTO`)
  lines.push(`Fecha de exportacion,${dateStr}`)
  lines.push(`Periodo analizado,${rangeDays} dias`)
  lines.push(`Proyecto,${csvEscape(projectName)}`)
  lines.push(``)
  lines.push(`RESUMEN EJECUTIVO (KPIs)`)
  lines.push(`Tareas completadas,${totalDone}`)
  lines.push(`Tareas creadas,${totalCreated}`)
  lines.push(`Tasa de finalizacion (Throughput),${throughputRate}%`)
  lines.push(`Racha actual,${streakDays} dias`)
  lines.push(`Ciclo medio de cierre,${avgCycleDays ?? 'N/A'} dias`)
  lines.push(`Tiempo total registrado,${formatMinutes(totalMinutes)} (${totalMinutes} min)`)
  lines.push(``)
  lines.push(`DETALLE DE TAREAS EN EL PERIODO`)
  lines.push(`ID,Titulo,Estado,Prioridad,Fecha Vencimiento,Fecha Cierre,Estimado (min),Invertido (min)`)

  for (const t of tasks) {
    lines.push(
      [
        csvEscape(t.id),
        csvEscape(t.title),
        csvEscape(STATUS_LABEL[t.status] || t.status),
        csvEscape(PRIORITY_LABEL[t.priority] || t.priority),
        csvEscape(t.dueAt ?? ''),
        csvEscape(t.completedAt ?? ''),
        csvEscape(t.estimateMin != null ? String(t.estimateMin) : ''),
        csvEscape(String(t.spentMin || 0)),
      ].join(','),
    )
  }

  const csv = lines.join('\r\n')
  downloadCsv(`metricas-${projectName.toLowerCase().replace(/\s+/g, '-')}-${dateStr}.csv`, csv)
}

