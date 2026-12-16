import { useMemo } from 'react'
import { eachDayOfInterval, format, startOfDay, startOfWeek, subWeeks } from 'date-fns'
import { es } from 'date-fns/locale'
import { dayKey } from '@/utils/dates'
import { SimpleTooltip } from '@/components/ui/tooltip'
import type { Task } from '@/types'

const WEEKDAYS = ['L', '', 'X', '', 'V', '', 'D']

export function Heatmap({ tasks, weeks = 26 }: { tasks: Task[]; weeks?: number }) {
  const { columns, max, total } = useMemo(() => {
    const counts = new Map<string, number>()
    for (const t of tasks) {
      if (!t.completedAt) continue
      const k = dayKey(t.completedAt)
      counts.set(k, (counts.get(k) ?? 0) + 1)
    }
    const end = startOfDay(new Date())
    const start = startOfWeek(subWeeks(end, weeks - 1), { weekStartsOn: 1 })
    const days = eachDayOfInterval({ start, end })
    const cols: { date: Date; count: number }[][] = []
    let current: { date: Date; count: number }[] = []
    for (const date of days) {
      if (current.length === 7) {
        cols.push(current)
        current = []
      }
      current.push({ date, count: counts.get(dayKey(date)) ?? 0 })
    }
    if (current.length) cols.push(current)
    const visibleCounts = cols.flatMap((c) => c.map((d) => d.count))
    return {
      columns: cols,
      max: visibleCounts.length ? Math.max(...visibleCounts) : 0,
      total: visibleCounts.reduce((a, b) => a + b, 0),
    }
  }, [tasks, weeks])

  const colorFor = (count: number) => {
    if (count === 0) return 'bg-muted/70'
    const ratio = max === 0 ? 0 : count / max
    if (ratio > 0.75) return 'bg-primary'
    if (ratio > 0.5) return 'bg-primary/75'
    if (ratio > 0.25) return 'bg-primary/50'
    return 'bg-primary/30'
  }

  let lastMonth = ''

  return (
    <div className="w-full">
      <div className="overflow-x-auto pb-2">
        <div className="inline-flex gap-1 items-start min-w-min">
          <div className="grid grid-rows-7 gap-[3px] mt-[18px] mr-1">
            {WEEKDAYS.map((d, i) => (
              <span
                key={i}
                className="text-[10px] text-muted-foreground leading-[12px] h-[12px] w-[10px] select-none"
              >
                {d}
              </span>
            ))}
          </div>
          {columns.map((week, wi) => {
            const monthLabel = format(week[0].date, 'MMM', { locale: es })
            const showMonth = monthLabel !== lastMonth
            lastMonth = monthLabel
            return (
              <div key={wi} className="flex flex-col gap-[3px]">
                <span className="text-[10px] h-[15px] leading-[15px] text-muted-foreground select-none">
                  {showMonth ? monthLabel : ''}
                </span>
                {week.map((cell) => (
                  <SimpleTooltip
                    key={cell.date.toISOString()}
                    content={`${cell.count} ${cell.count === 1 ? 'tarea' : 'tareas'} · ${format(cell.date, "d 'de' MMMM", { locale: es })}`}
                  >
                    <div
                      className={`w-3 h-3 rounded-[2px] transition-transform duration-100 hover:scale-125 cursor-pointer ring-1 ring-border/20 ${colorFor(cell.count)}`}
                    />
                  </SimpleTooltip>
                ))}
              </div>
            )
          })}
        </div>
      </div>
      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
        <span>
          {total} tareas en {weeks} semanas
        </span>
        <div className="flex-1" />
        <span>Menos</span>
        <div className="w-2.5 h-2.5 rounded-[2px] bg-muted/70 ring-1 ring-border/20" />
        <div className="w-2.5 h-2.5 rounded-[2px] bg-primary/30" />
        <div className="w-2.5 h-2.5 rounded-[2px] bg-primary/50" />
        <div className="w-2.5 h-2.5 rounded-[2px] bg-primary/75" />
        <div className="w-2.5 h-2.5 rounded-[2px] bg-primary" />
        <span>Más</span>
      </div>
    </div>
  )
}
export default Heatmap
