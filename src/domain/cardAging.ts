import { differenceInCalendarDays } from 'date-fns'
import type { Task } from '@/types'

export function daysSinceUpdate(task: Task): number {
  return differenceInCalendarDays(new Date(), new Date(task.updatedAt))
}

export function isStale(task: Task, thresholdDays = 14): boolean {
  return !task.completedAt && daysSinceUpdate(task) >= thresholdDays
}
