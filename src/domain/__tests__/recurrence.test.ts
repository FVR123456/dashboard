import { describe, it, expect } from 'vitest'
import { nextOccurrence, recurrenceText } from '../recurrence'
import { isWeekend, parseISO } from 'date-fns'

describe('recurrenceText', () => {
  it('formats labels correctly', () => {
    expect(recurrenceText(null)).toBe('No se repite')
    expect(recurrenceText({ freq: 'daily', interval: 1 })).toBe('Cada dia')
    expect(recurrenceText({ freq: 'weekly', interval: 2 })).toBe('Cada 2 semanas')
    expect(recurrenceText({ freq: 'monthly', interval: 3 })).toBe('Cada 3 meses')
  })
})

describe('nextOccurrence', () => {
  it('calculates next daily occurrence', () => {
    const future = new Date(Date.now() + 864e5 * 5).toISOString()
    const next = nextOccurrence({ freq: 'daily', interval: 1 }, future)
    expect(new Date(next).getTime()).toBeGreaterThan(new Date(future).getTime())
  })

  it('skips weekends for weekdays frequency', () => {
    const friday = '2026-10-23T10:00:00.000Z' // Friday
    const next = nextOccurrence({ freq: 'weekdays', interval: 1 }, friday)
    const nextDate = parseISO(next)
    expect(isWeekend(nextDate)).toBe(false)
  })
})
