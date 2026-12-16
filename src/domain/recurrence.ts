import { addDays, addMonths, addWeeks, isWeekend, parseISO } from 'date-fns'
import type { Recurrence, RecurrenceFreq } from '@/types'

export const RECURRENCE_LABEL: Record<RecurrenceFreq, string> = {
  daily: 'Cada dia',
  weekdays: 'Entre semana',
  weekly: 'Cada semana',
  monthly: 'Cada mes',
}

export function recurrenceText(r: Recurrence | null): string {
  if (!r) return 'No se repite'
  if (r.interval <= 1) return RECURRENCE_LABEL[r.freq]
  const unit = r.freq === 'monthly' ? 'meses' : r.freq === 'weekly' ? 'semanas' : 'dias'
  return `Cada ${r.interval} ${unit}`
}

/** Calcula la siguiente fecha de una tarea recurrente al completarla. */
export function nextOccurrence(r: Recurrence, from: string | null): string {
  const now = new Date()
  let base = from ? parseISO(from) : now
  if (from) {
    const orig = parseISO(from)
    if (base < now) {
      base = new Date(now)
      base.setHours(orig.getHours(), orig.getMinutes(), orig.getSeconds(), orig.getMilliseconds())
    }
  }
  const step = Math.max(1, r.interval)
  switch (r.freq) {
    case 'daily':
      return addDays(base, step).toISOString()
    case 'weekly':
      return addWeeks(base, step).toISOString()
    case 'monthly':
      return addMonths(base, step).toISOString()
    case 'weekdays': {
      let d = base
      for (let i = 0; i < step; i++) {
        d = addDays(d, 1)
        while (isWeekend(d)) d = addDays(d, 1)
      }
      return d.toISOString()
    }
  }
}
