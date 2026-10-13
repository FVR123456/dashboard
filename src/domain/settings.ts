import { useCallback, useState } from 'react'
import type { TaskStatus } from '@/types'

const WIP_LIMITS_KEY = 'dashboard:wip-limits'

const DEFAULT_WIP_LIMITS: Partial<Record<TaskStatus, number>> = { doing: 3, blocked: 3 }

function readWipLimits(): Partial<Record<TaskStatus, number>> {
  try {
    const raw = localStorage.getItem(WIP_LIMITS_KEY)
    if (!raw) return DEFAULT_WIP_LIMITS
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return DEFAULT_WIP_LIMITS
    const result: Partial<Record<TaskStatus, number>> = {}
    for (const [status, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'number' && Number.isFinite(value)) {
        result[status as TaskStatus] = value
      }
    }
    return result
  } catch {
    return DEFAULT_WIP_LIMITS
  }
}

function writeWipLimits(limits: Partial<Record<TaskStatus, number>>) {
  try {
    localStorage.setItem(WIP_LIMITS_KEY, JSON.stringify(limits))
  } catch {
    // ignore
  }
}

export function useWipLimits(): {
  limits: Partial<Record<TaskStatus, number>>
  setLimit: (status: TaskStatus, value: number | null) => void
} {
  const [limits, setLimits] = useState<Partial<Record<TaskStatus, number>>>(() => readWipLimits())

  const setLimit = useCallback((status: TaskStatus, value: number | null) => {
    setLimits((prev) => {
      const next = { ...prev }
      if (value === null || value === undefined) {
        delete next[status]
      } else {
        next[status] = value
      }
      writeWipLimits(next)
      return next
    })
  }, [])

  return { limits, setLimit }
}
