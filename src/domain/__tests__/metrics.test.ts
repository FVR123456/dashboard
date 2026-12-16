import { describe, it, expect } from 'vitest'
import { computeKpis, streaks, formatMinutes } from '../metrics'
import type { Task } from '@/types'

describe('formatMinutes', () => {
  it('formats zero and combinations of hours and minutes', () => {
    expect(formatMinutes(0)).toBe('0h')
    expect(formatMinutes(45)).toBe('45m')
    expect(formatMinutes(120)).toBe('2h')
    expect(formatMinutes(150)).toBe('2h 30m')
  })
})

describe('streaks', () => {
  it('returns 0 for empty tasks', () => {
    expect(streaks([])).toEqual({ current: 0, best: 0 })
  })

  it('calculates current and best streaks for completed tasks', () => {
    const today = new Date().toISOString()
    const yesterday = new Date(Date.now() - 864e5).toISOString()
    const tasks: Partial<Task>[] = [
      { id: '1', completedAt: today },
      { id: '2', completedAt: yesterday },
    ]
    const result = streaks(tasks as Task[])
    expect(result.current).toBeGreaterThanOrEqual(1)
    expect(result.best).toBeGreaterThanOrEqual(1)
  })
})

describe('computeKpis', () => {
  it('counts open and completed tasks accurately', () => {
    const tasks: Partial<Task>[] = [
      { id: '1', status: 'todo', completedAt: null, priority: 'high', createdAt: new Date().toISOString() },
      { id: '2', status: 'doing', completedAt: null, priority: 'urgent', createdAt: new Date().toISOString() },
      { id: '3', status: 'done', completedAt: new Date().toISOString(), priority: 'low', createdAt: new Date().toISOString() },
    ]
    const kpis = computeKpis(tasks as Task[])
    expect(kpis.openTasks).toBe(2)
    expect(kpis.wip).toBe(1)
    expect(kpis.doneToday).toBe(1)
  })
})
