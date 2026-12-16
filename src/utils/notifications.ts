import { useCallback, useEffect, useRef, useState } from 'react'
import { dayKey, isDueToday, isOverdue } from './dates'
import type { Task } from '@/types'

const PREF_KEY = 'dashboard:notifications-enabled'
const NOTIFIED_KEY = 'dashboard:notified-tasks'
const MAX_NOTIFIED_ENTRIES = 500
const SCAN_INTERVAL_MS = 5 * 60 * 1000

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported'
  return Notification.permission
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported'
  return await Notification.requestPermission()
}

function readPreference(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) === '1'
  } catch {
    return false
  }
}

function writePreference(value: boolean) {
  try {
    localStorage.setItem(PREF_KEY, value ? '1' : '0')
  } catch {
    // ignore
  }
}

const NOTIFICATION_LISTENERS = new Set<(val: boolean) => void>()

export function useNotificationPreference(): [boolean, (v: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(() => readPreference())

  useEffect(() => {
    const handler = (val: boolean) => setEnabled(val)
    NOTIFICATION_LISTENERS.add(handler)
    const onStorage = (e: StorageEvent) => {
      if (e.key === PREF_KEY) setEnabled(e.newValue === '1')
    }
    window.addEventListener('storage', onStorage)
    return () => {
      NOTIFICATION_LISTENERS.delete(handler)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const update = useCallback((v: boolean) => {
    writePreference(v)
    for (const listener of NOTIFICATION_LISTENERS) {
      listener(v)
    }
  }, [])

  return [enabled, update]
}

function readNotified(): string[] {
  try {
    const raw = localStorage.getItem(NOTIFIED_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function writeNotified(entries: string[]) {
  try {
    const trimmed =
      entries.length > MAX_NOTIFIED_ENTRIES ? entries.slice(entries.length - MAX_NOTIFIED_ENTRIES) : entries
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(trimmed))
  } catch {
    // ignore
  }
}

export function useDueTaskNotifications(tasks: Task[], enabled: boolean): void {
  const tasksRef = useRef(tasks)
  tasksRef.current = tasks
  const hasTasks = tasks.length > 0

  useEffect(() => {
    if (!enabled || !hasTasks || getNotificationPermission() !== 'granted') return

    const scan = () => {
      const currentTasks = tasksRef.current
      const notified = new Set(readNotified())
      const today = dayKey(new Date())
      let changed = false

      for (const task of currentTasks) {
        if (task.completedAt || task.parentId || !task.dueAt) continue
        const dueToday = isDueToday(task.dueAt)
        const overdue = isOverdue(task.dueAt, task.completedAt)
        if (!dueToday && !overdue) continue

        const key = `${task.id}:${today}`
        if (notified.has(key)) continue

        try {
          new Notification(task.title, {
            body: overdue && !dueToday ? 'Vencida' : 'Vence hoy',
          })
        } catch {
          // ignore: some browsers/contexts disallow constructing Notification directly
        }

        notified.add(key)
        changed = true
      }

      if (changed) writeNotified(Array.from(notified))
    }

    scan()
    const id = setInterval(scan, SCAN_INTERVAL_MS)
    return () => clearInterval(id)
  }, [enabled, hasTasks])
}

