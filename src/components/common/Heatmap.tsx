import { useMemo } from 'react'
import Box from '@mui/material/Box'
import { Stack } from '@/components/ui'
import Tooltip from '@mui/material/Tooltip'
import { Typography } from '@/components/ui'
import { alpha, useTheme } from '@mui/material/styles'
import { eachDayOfInterval, format, startOfDay, startOfWeek, subWeeks } from 'date-fns'
import { es } from 'date-fns/locale'
import { dayKey } from '@/utils/dates'
import { TYPOGRAPHY } from '@/theme/design-tokens'
import type { Task } from '@/types'

const WEEKDAYS = ['L', '', 'X', '', 'V', '', 'D']

export function Heatmap({ tasks, weeks = 26 }: { tasks: Task[]; weeks?: number }) {
  const theme = useTheme()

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
    if (count === 0) return alpha(theme.palette.text.primary, theme.palette.mode === 'dark' ? 0.08 : 0.06)
    const ratio = max === 0 ? 0 : count / max
    const step = ratio > 0.75 ? 1 : ratio > 0.5 ? 0.75 : ratio > 0.25 ? 0.5 : 0.3
    return alpha(theme.palette.primary.main, step)
  }

  let lastMonth = ''

  return (
    <Box>
      <Box sx={{ overflowX: 'auto', pb: 0.5 }}>
        <Box sx={{ display: 'inline-flex', gap: 0.5, alignItems: 'flex-start', minWidth: 'min-content' }}>
          <Box sx={{ display: 'grid', gridTemplateRows: 'repeat(7, 12px)', gap: '3px', mt: '18px', mr: 0.25 }}>
            {WEEKDAYS.map((d, i) => (
              <Typography
                key={i}
                variant="caption"
                sx={{ fontSize: TYPOGRAPHY.micro.fontSize, color: 'text.secondary', lineHeight: '12px', width: 10 }}
              >
                {d}
              </Typography>
            ))}
          </Box>
          {columns.map((week, wi) => {
            const monthLabel = format(week[0].date, 'MMM', { locale: es })
            const showMonth = monthLabel !== lastMonth
            lastMonth = monthLabel
            return (
              <Box key={wi} sx={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <Typography
                  variant="caption"
                  sx={{ fontSize: TYPOGRAPHY.micro.fontSize, height: 15, color: 'text.secondary', lineHeight: '15px' }}
                >
                  {showMonth ? monthLabel : ''}
                </Typography>
                {week.map((cell) => (
                  <Tooltip
                    key={cell.date.toISOString()}
                    title={`${cell.count} ${cell.count === 1 ? 'tarea' : 'tareas'} · ${format(cell.date, "d 'de' MMMM", { locale: es })}`}
                  >
                    <Box
                      sx={{
                        width: 12,
                        height: 12,
                        borderRadius: '2px',
                        bgcolor: colorFor(cell.count),
                        outline: '1px solid',
                        outlineColor: alpha(theme.palette.text.primary, 0.04),
                        transition: 'transform 120ms ease',
                        '&:hover': { transform: 'scale(1.25)' },
                      }}
                    />
                  </Tooltip>
                ))}
              </Box>
            )
          })}
        </Box>
      </Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {total} tareas en {weeks} semanas
        </Typography>
        <Box sx={{ flex: 1 }} />
        <Typography variant="caption" color="text.secondary">
          menos
        </Typography>
        {[0, 0.3, 0.5, 0.75, 1].map((s, i) => (
          <Box
            key={i}
            sx={{
              width: 11,
              height: 11,
              borderRadius: '2px',
              bgcolor:
                s === 0
                  ? alpha(theme.palette.text.primary, theme.palette.mode === 'dark' ? 0.08 : 0.06)
                  : alpha(theme.palette.primary.main, s),
            }}
          />
        ))}
        <Typography variant="caption" color="text.secondary">
          mas
        </Typography>
      </Stack>
    </Box>
  )
}
