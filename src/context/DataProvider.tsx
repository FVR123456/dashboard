import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { nanoid } from 'nanoid'
import { cloudBackend, localBackend, type Backend } from '@/services/storage'
import { isCloud, supabase } from '@/services/supabase'
import { nextOccurrence } from '@/domain/recurrence'
import { seedSnapshot } from '@/domain/seed'
import { validateSnapshot } from '@/domain/validation'
import { getCardCover, setCardCover } from '@/domain/cardMeta'
import { celebrateTaskDone } from '@/utils/celebrate'
import {
  emptySnapshot,
  PRIORITY_RANK,
  STATUS_LABEL,
  type EntityRow,
  type Note,
  type Project,
  type Resource,
  type Snapshot,
  type Task,
  type TaskStatus,
} from '@/types'
import { useAuth } from './AuthProvider'
import { useToast } from './ToastProvider'

type NewTask = Partial<Task> & { title: string }

interface DataContextValue extends Omit<Snapshot, 'notes'> {
  notes: Note[]
  noteUrls: Record<string, string>
  loading: boolean
  error: string | null
  syncing: boolean
  reload: () => void
  addTask: (input: NewTask) => Task
  updateTask: (id: string, patch: Partial<Task>) => void
  toggleDone: (id: string) => void
  deleteTask: (id: string) => void
  deleteTasks: (ids: string[]) => void
  moveTask: (id: string, status: TaskStatus, targetIndex: number) => void
  reorderInStatus: (status: TaskStatus, orderedIds: string[]) => void
  logTime: (id: string, minutes: number) => void
  duplicateTask: (id: string) => Task | null
  moveAllInColumn: (fromStatus: TaskStatus, toStatus: TaskStatus, taskIds?: string[]) => void
  sortColumn: (status: TaskStatus, criteria: 'due' | 'priority' | 'alpha' | 'created') => void
  addProject: (input: Partial<Project> & { name: string }) => Project
  updateProject: (id: string, patch: Partial<Project>) => void
  deleteProject: (id: string) => void
  addResource: (input: Partial<Resource> & { title: string }) => Resource
  updateResource: (id: string, patch: Partial<Resource>) => void
  deleteResource: (id: string) => void
  saveNote: (note: Note) => void
  updateNote: (id: string, patch: Partial<Note>) => void
  deleteNote: (id: string, opts?: { withUndo?: boolean }) => void
  uploadNotePhotos: (noteId: string, files: File[]) => Promise<string[]>
  discardNoteImages: (paths: string[]) => void
  importSnapshot: (snapshot: Snapshot) => Promise<void>
  resetAll: (withSeed: boolean) => Promise<void>
  projectById: (id: string | null) => Project | null
}

const Ctx = createContext<DataContextValue | null>(null)

export function useData(): DataContextValue {
  const value = useContext(Ctx)
  if (!value) throw new Error('useData debe usarse dentro de DataProvider')
  return value
}

const now = () => new Date().toISOString()
const NOTE_BUCKET = 'note-images'

async function compressNoteImage(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen'))), 'image/jpeg', 0.82),
  )
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const notify = useToast()
  const backend: Backend = isCloud && user?.id !== 'local' ? cloudBackend : localBackend

  const [snapshot, setSnapshot] = useState<Snapshot>(emptySnapshot)
  const [noteUrls, setNoteUrls] = useState<Record<string, string>>({})
  const snapshotRef = useRef<Snapshot>(snapshot)
  snapshotRef.current = snapshot

  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pending = useRef(0)
  const [loadEpoch, setLoadEpoch] = useState(0)

  // Cola de operaciones de escritura para evitar que peticiones concurrentes
  // o desordenadas en red sobreescriban datos más recientes.
  const writeQueueRef = useRef<Promise<unknown>>(Promise.resolve())

  const enqueueWrite = useCallback((op: () => Promise<unknown>) => {
    const next = writeQueueRef.current.then(op, op)
    writeQueueRef.current = next
    return next
  }, [])

  const track = useCallback(
    (promise: Promise<unknown>) => {
      pending.current += 1
      setSyncing(true)
      promise
        .catch((e: unknown) => {
          const message = e instanceof Error ? e.message : 'Error al guardar'
          setError(message)
          notify('No se pudo guardar: ' + message, { severity: 'error', duration: 6000 })
        })
        .finally(() => {
          pending.current -= 1
          if (pending.current <= 0) setSyncing(false)
        })
    },
    [notify],
  )

  const reload = useCallback(() => {
    setLoadEpoch((prev) => prev + 1)
  }, [])

  const signNoteUrls = useCallback(
    async (paths: string[]) => {
      if (backend.kind !== 'cloud' || !supabase || paths.length === 0) return
      const { data } = await supabase.storage.from(NOTE_BUCKET).createSignedUrls(paths, 60 * 60 * 12)
      const entries = (data ?? []).filter((d) => d.path && d.signedUrl).map((d) => [d.path!, d.signedUrl])
      if (entries.length) setNoteUrls((u) => ({ ...u, ...Object.fromEntries(entries) }))
    },
    [backend.kind],
  )

  useEffect(() => {
    let active = true
    if (!user) {
      setSnapshot(emptySnapshot())
      setNoteUrls({})
      setLoading(false)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)

    backend
      .load(user.id)
      .then(async (data) => {
        if (!active) return
        const isEmpty =
          data.tasks.length === 0 &&
          data.projects.length === 0 &&
          data.resources.length === 0 &&
          (data.notes?.length ?? 0) === 0
        if (isEmpty) {
          const seeded = seedSnapshot()
          await backend.replaceAll(seeded, user.id)
          if (!active) return
          setSnapshot(seeded)
        } else {
          // No deduplicar heurísticamente por título para evitar eliminar recurrentes legítimas.
          setSnapshot(data)
          void signNoteUrls((data.notes ?? []).flatMap((n) => n.images))
        }
        setError(null)
      })
      .catch((e: unknown) => {
        if (!active) return
        const msg = e instanceof Error ? e.message : 'Error al cargar los datos'
        setError(msg)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user, loadEpoch])

  const uid = user?.id ?? 'local'

  const persist = useCallback(
    (entity: keyof Snapshot, rows: EntityRow[]) => {
      if (rows.length === 0) return
      track(enqueueWrite(() => backend.put(entity, rows, uid)))
    },
    [enqueueWrite, track, uid],
  )

  const drop = useCallback(
    (entity: keyof Snapshot, ids: string[]) => {
      if (ids.length === 0) return
      track(enqueueWrite(() => backend.remove(entity, ids, uid)))
    },
    [enqueueWrite, track, uid],
  )

  /* -------------------------------------------------------------- tareas */

  const addTask = useCallback(
    (input: NewTask): Task => {
      const initialStatus: TaskStatus = input.status ?? 'todo'
      const initialCompletedAt =
        initialStatus === 'done' ? (input.completedAt ?? now()) : null

      const task: Task = {
        id: nanoid(10),
        notes: '',
        projectId: null,
        priority: 'medium',
        tags: [],
        dueAt: null,
        position: -Date.now(),
        parentId: null,
        recurrence: null,
        recurrenceNextId: null,
        estimateMin: null,
        spentMin: 0,
        createdAt: now(),
        updatedAt: now(),
        ...input,
        status: initialStatus,
        completedAt: initialCompletedAt,
        title: input.title.trim(),
      }

      setSnapshot((s) => ({ ...s, tasks: [task, ...s.tasks] }))
      persist('tasks', [task])
      return task
    },
    [persist],
  )

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      const currentTasks = snapshotRef.current.tasks
      const target = currentTasks.find((t) => t.id === id)
      if (!target) return

      const wasDone = Boolean(target.completedAt) || target.status === 'done'
      const willBeDone =
        patch.status !== undefined
          ? patch.status === 'done'
          : patch.completedAt !== undefined
            ? Boolean(patch.completedAt)
            : wasDone

      const completing = !wasDone && willBeDone
      const uncompleting = wasDone && !willBeDone

      // Manejo de recurrencia: diferenciar null explícito de omitido (undefined)
      let nextRecurrence = target.recurrence
      if (patch.recurrence === null) {
        nextRecurrence = null
      } else if (patch.recurrence !== undefined) {
        nextRecurrence = target.recurrence
          ? { ...target.recurrence, ...patch.recurrence }
          : patch.recurrence
      }

      let nextSpawnedId: string | null = null
      let spawnedNextTask: Task | null = null
      let spawnedSubtasks: Task[] = []

      // Si se está completando una tarea recurrente, crear la siguiente ocurrencia
      if (completing && nextRecurrence) {
        nextSpawnedId = nanoid(10)
        spawnedNextTask = {
          ...target,
          ...patch,
          id: nextSpawnedId,
          status: 'todo' as TaskStatus,
          completedAt: null,
          spentMin: 0,
          dueAt: nextOccurrence(nextRecurrence, patch.dueAt !== undefined ? patch.dueAt : target.dueAt),
          recurrence: { ...nextRecurrence, nextId: null },
          recurrenceNextId: null,
          createdAt: now(),
          updatedAt: now(),
        }

        const childSubtasks = currentTasks.filter((t) => t.parentId === id)
        spawnedSubtasks = childSubtasks.map((st) => ({
          ...st,
          id: nanoid(10),
          parentId: nextSpawnedId,
          status: 'todo' as TaskStatus,
          completedAt: null,
          spentMin: 0,
          createdAt: now(),
          updatedAt: now(),
        }))
      }

      // Si se está desmarcando (regresando a pendiente), limpiar la ocurrencia siguiente generada
      let droppedIds: string[] = []
      if (uncompleting) {
        const toRemoveId = target.recurrenceNextId || target.recurrence?.nextId
        if (toRemoveId && currentTasks.some((t) => t.id === toRemoveId)) {
          const childSubtasks = currentTasks.filter((t) => t.parentId === toRemoveId).map((t) => t.id)
          droppedIds = [toRemoveId, ...childSubtasks]
        }
      }

      const updatedRecurrence = nextRecurrence
        ? {
            ...nextRecurrence,
            nextId: uncompleting
              ? null
              : completing
                ? nextSpawnedId
                : (patch.recurrence?.nextId ?? target.recurrence?.nextId ?? null),
          }
        : null

      const updated: Task = {
        ...target,
        ...patch,
        status: patch.status ?? (completing ? 'done' : target.status),
        completedAt:
          completing
            ? (patch.completedAt ?? now())
            : uncompleting
              ? null
              : (patch.completedAt !== undefined ? patch.completedAt : target.completedAt),
        recurrence: updatedRecurrence,
        recurrenceNextId: uncompleting
          ? null
          : completing
            ? nextSpawnedId
            : (patch.recurrenceNextId !== undefined ? patch.recurrenceNextId : target.recurrenceNextId),
        updatedAt: now(),
      }

      const writes: Task[] = [updated]
      if (spawnedNextTask) {
        writes.push(spawnedNextTask, ...spawnedSubtasks)
      }

      // Actualizador puro de estado en React (sin efectos secundarios dentro)
      setSnapshot((s) => {
        let tasks = s.tasks.map((t) => (t.id === id ? updated : t))
        if (droppedIds.length > 0) {
          const dropSet = new Set(droppedIds)
          tasks = tasks.filter((t) => !dropSet.has(t.id))
        }
        if (spawnedNextTask) {
          tasks = [spawnedNextTask, ...spawnedSubtasks, ...tasks]
        }
        return { ...s, tasks }
      })

      // Efectos secundarios ejecutados fuera del actualizador
      if (droppedIds.length > 0) {
        drop('tasks', droppedIds)
      }
      persist('tasks', writes)

      if (completing) {
        celebrateTaskDone()
        if (spawnedNextTask) {
          notify('Hecha. Se creó la siguiente repetición.', {
            severity: 'success',
            actionLabel: 'Deshacer',
            onAction: () => updateTask(id, { status: target.status === 'done' ? 'todo' : target.status, completedAt: null }),
          })
        } else {
          notify('Tarea completada', {
            actionLabel: 'Deshacer',
            onAction: () => updateTask(id, { status: target.status === 'done' ? 'todo' : target.status, completedAt: null }),
          })
        }
      } else if (uncompleting) {
        notify('Tarea marcada como pendiente', {
          actionLabel: 'Deshacer',
          onAction: () => updateTask(id, { status: 'done', completedAt: now() }),
        })
      }
    },
    [drop, notify, persist],
  )

  const toggleDone = useCallback(
    (id: string) => {
      const task = snapshotRef.current.tasks.find((t) => t.id === id)
      if (!task) return
      const isDone = Boolean(task.completedAt) || task.status === 'done'

      if (isDone) {
        updateTask(id, {
          status: task.status === 'done' ? 'todo' : task.status,
          completedAt: null,
        })
      } else {
        updateTask(id, {
          status: 'done',
          completedAt: now(),
        })
      }
    },
    [updateTask],
  )

  const deleteTasks = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return
      const curTasks = snapshotRef.current.tasks
      const targetIds = new Set(ids)
      const removed = curTasks.filter(
        (t) => targetIds.has(t.id) || (t.parentId && targetIds.has(t.parentId)),
      )
      if (removed.length === 0) return

      const removedIds = removed.map((t) => t.id)
      const removedSet = new Set(removedIds)

      setSnapshot((s) => ({
        ...s,
        tasks: s.tasks.filter((t) => !removedSet.has(t.id)),
      }))
      drop('tasks', removedIds)

      const rootCount = curTasks.filter((t) => targetIds.has(t.id) && !t.parentId).length || removed.length
      notify(rootCount === 1 ? 'Tarea eliminada' : `${rootCount} tareas eliminadas`, {
        actionLabel: 'Deshacer',
        onAction: () => {
          // Reinsertar exclusivamente los registros eliminados sobre el estado actual
          setSnapshot((cur) => ({
            ...cur,
            tasks: [...removed, ...cur.tasks.filter((t) => !removedSet.has(t.id))],
          }))
          persist('tasks', removed)
        },
      })
    },
    [drop, notify, persist],
  )

  const deleteTask = useCallback(
    (id: string) => {
      deleteTasks([id])
    },
    [deleteTasks],
  )

  const moveTask = useCallback(
    (id: string, status: TaskStatus, targetIndex: number) => {
      const curTasks = snapshotRef.current.tasks
      const task = curTasks.find((t) => t.id === id)
      if (!task) return

      const wasDone = Boolean(task.completedAt) || task.status === 'done'
      const willBeDone = status === 'done'
      const completing = !wasDone && willBeDone
      const uncompleting = wasDone && !willBeDone

      let nextRecurrence = task.recurrence
      let nextSpawnedId: string | null = null
      let spawnedNextTask: Task | null = null
      let spawnedSubtasks: Task[] = []

      if (completing && nextRecurrence) {
        nextSpawnedId = nanoid(10)
        spawnedNextTask = {
          ...task,
          id: nextSpawnedId,
          status: 'todo' as TaskStatus,
          completedAt: null,
          spentMin: 0,
          dueAt: nextOccurrence(nextRecurrence, task.dueAt),
          recurrence: { ...nextRecurrence, nextId: null },
          recurrenceNextId: null,
          createdAt: now(),
          updatedAt: now(),
        }
        const childSubtasks = curTasks.filter((t) => t.parentId === id)
        spawnedSubtasks = childSubtasks.map((st) => ({
          ...st,
          id: nanoid(10),
          parentId: nextSpawnedId,
          status: 'todo' as TaskStatus,
          completedAt: null,
          spentMin: 0,
          createdAt: now(),
          updatedAt: now(),
        }))
      }

      let droppedIds: string[] = []
      if (uncompleting) {
        const toRemoveId = task.recurrenceNextId || task.recurrence?.nextId
        if (toRemoveId && curTasks.some((t) => t.id === toRemoveId)) {
          const childSubtasks = curTasks.filter((t) => t.parentId === toRemoveId).map((t) => t.id)
          droppedIds = [toRemoveId, ...childSubtasks]
        }
      }

      const column = curTasks
        .filter((t) => t.status === status && t.id !== id && !t.parentId)
        .sort((a, b) => a.position - b.position)

      const moved: Task = {
        ...task,
        status,
        completedAt: willBeDone ? (task.completedAt ?? now()) : null,
        recurrence: nextRecurrence
          ? {
              ...nextRecurrence,
              nextId: uncompleting ? null : completing ? nextSpawnedId : (task.recurrence?.nextId ?? null),
            }
          : null,
        recurrenceNextId: uncompleting ? null : completing ? nextSpawnedId : task.recurrenceNextId,
        updatedAt: now(),
      }

      column.splice(Math.max(0, Math.min(targetIndex, column.length)), 0, moved)
      const repositioned = column.map((t, i) => ({ ...t, position: i }))
      const byId = new Map(repositioned.map((t) => [t.id, t]))

      const writes: Task[] = [...repositioned]
      if (spawnedNextTask) {
        writes.push(spawnedNextTask, ...spawnedSubtasks)
      }

      setSnapshot((s) => {
        let tasks = s.tasks.map((t) => byId.get(t.id) ?? (t.id === id ? moved : t))
        if (droppedIds.length > 0) {
          const dropSet = new Set(droppedIds)
          tasks = tasks.filter((t) => !dropSet.has(t.id))
        }
        if (spawnedNextTask) {
          tasks = [spawnedNextTask, ...spawnedSubtasks, ...tasks]
        }
        return { ...s, tasks }
      })

      if (droppedIds.length > 0) {
        drop('tasks', droppedIds)
      }
      persist('tasks', writes)

      if (completing) {
        celebrateTaskDone()
      }
    },
    [drop, persist],
  )

  const reorderInStatus = useCallback(
    (status: TaskStatus, orderedIds: string[]) => {
      const index = new Map(orderedIds.map((id, i) => [id, i]))
      const touched: Task[] = []
      const currentTasks = snapshotRef.current.tasks

      const tasks = currentTasks.map((t) => {
        if (t.status !== status || !index.has(t.id)) return t
        const updated = { ...t, position: index.get(t.id) as number, updatedAt: now() }
        touched.push(updated)
        return updated
      })

      setSnapshot((s) => ({
        ...s,
        tasks: s.tasks.map((t) => {
          if (t.status !== status || !index.has(t.id)) return t
          return { ...t, position: index.get(t.id) as number, updatedAt: now() }
        }),
      }))
      persist('tasks', touched)
    },
    [persist],
  )

  const logTime = useCallback(
    (id: string, minutes: number) => {
      const target = snapshotRef.current.tasks.find((t) => t.id === id)
      if (!target) return
      const updated: Task = {
        ...target,
        spentMin: Math.max(0, target.spentMin + minutes),
        updatedAt: now(),
      }
      setSnapshot((s) => ({
        ...s,
        tasks: s.tasks.map((t) => (t.id === id ? updated : t)),
      }))
      persist('tasks', [updated])
    },
    [persist],
  )

  const duplicateTask = useCallback(
    (id: string): Task | null => {
      const original = snapshotRef.current.tasks.find((t) => t.id === id)
      if (!original) return null

      const clonedId = nanoid(10)
      const isDone = original.status === 'done'

      // Al duplicar, la nueva tarjeta no hereda estado 'done' inconsistente
      const cloned: Task = {
        ...original,
        id: clonedId,
        title: original.title + ' (copia)',
        status: isDone ? 'todo' : original.status,
        completedAt: null,
        spentMin: 0,
        recurrence: original.recurrence ? { ...original.recurrence, nextId: null } : null,
        recurrenceNextId: null,
        position: original.position + 0.1,
        createdAt: now(),
        updatedAt: now(),
      }

      const originalCover = getCardCover(uid, original.id)
      if (originalCover) {
        setCardCover(uid, clonedId, originalCover)
      }

      const subtasks = snapshotRef.current.tasks.filter((t) => t.parentId === id)
      const clonedSubtasks: Task[] = subtasks.map((st) => ({
        ...st,
        id: nanoid(10),
        parentId: clonedId,
        status: st.status === 'done' ? 'todo' : st.status,
        completedAt: null,
        recurrenceNextId: null,
        spentMin: 0,
        createdAt: now(),
        updatedAt: now(),
      }))

      const writes = [cloned, ...clonedSubtasks]
      setSnapshot((s) => ({ ...s, tasks: [...writes, ...s.tasks] }))
      persist('tasks', writes)
      notify('Tarjeta duplicada', { severity: 'success' })
      return cloned
    },
    [notify, persist, uid],
  )

  const moveAllInColumn = useCallback(
    (fromStatus: TaskStatus, toStatus: TaskStatus, taskIds?: string[]) => {
      if (fromStatus === toStatus) return
      const curTasks = snapshotRef.current.tasks
      const idSet = taskIds ? new Set(taskIds) : null

      const toMove = curTasks.filter(
        (t) =>
          t.status === fromStatus &&
          !t.parentId &&
          (idSet ? idSet.has(t.id) : true),
      )
      if (toMove.length === 0) return

      const targetColumn = curTasks.filter((t) => t.status === toStatus && !t.parentId)
      let maxPos = targetColumn.reduce((m, t) => Math.max(m, t.position), 0)

      const touched: Task[] = []
      const spawnedTasks: Task[] = []
      const movedMap = new Map<string, Task>()
      for (const task of toMove) {
        maxPos += 1
        const completing = toStatus === 'done' && task.status !== 'done'
        let nextSpawnedId: string | null = null
        if (completing && task.recurrence) {
          nextSpawnedId = nanoid(10)
          const spawnedNextTask: Task = {
            ...task,
            id: nextSpawnedId,
            status: 'todo' as TaskStatus,
            completedAt: null,
            spentMin: 0,
            dueAt: nextOccurrence(task.recurrence, task.dueAt),
            recurrence: { ...task.recurrence, nextId: null },
            recurrenceNextId: null,
            createdAt: now(),
            updatedAt: now(),
          }
          const childSubtasks = curTasks.filter((t) => t.parentId === task.id)
          const spawnedSubtasks = childSubtasks.map((st) => ({
            ...st,
            id: nanoid(10),
            parentId: nextSpawnedId,
            status: 'todo' as TaskStatus,
            completedAt: null,
            spentMin: 0,
            createdAt: now(),
            updatedAt: now(),
          }))
          spawnedTasks.push(spawnedNextTask, ...spawnedSubtasks)
        }

        const updated: Task = {
          ...task,
          status: toStatus,
          position: maxPos,
          completedAt: toStatus === 'done' ? (task.completedAt ?? now()) : null,
          recurrence: task.recurrence
            ? { ...task.recurrence, nextId: completing ? nextSpawnedId : (task.recurrence.nextId ?? null) }
            : null,
          recurrenceNextId: completing ? nextSpawnedId : task.recurrenceNextId,
          updatedAt: now(),
        }
        touched.push(updated)
        movedMap.set(task.id, updated)
      }

      const allWrites = [...touched, ...spawnedTasks]
      setSnapshot((s) => ({
        ...s,
        tasks: [...spawnedTasks, ...s.tasks.map((t) => movedMap.get(t.id) ?? t)],
      }))
      persist('tasks', allWrites)
      notify(`Se movieron ${touched.length} tarjetas a ${STATUS_LABEL[toStatus]}`, {
        severity: 'success',
        actionLabel: 'Deshacer',
        onAction: () => {
          const revertMap = new Map(toMove.map((t) => [t.id, t]))
          setSnapshot((s) => ({
            ...s,
            tasks: s.tasks.map((t) => revertMap.get(t.id) ?? t),
          }))
          persist('tasks', toMove)
        },
      })
    },
    [notify, persist],
  )

  const sortColumn = useCallback(
    (status: TaskStatus, criteria: 'due' | 'priority' | 'alpha' | 'created') => {
      const curTasks = snapshotRef.current.tasks
      const column = curTasks.filter((t) => t.status === status && !t.parentId)
      if (column.length <= 1) return

      const sorted = [...column].sort((a, b) => {
        if (criteria === 'priority') {
          const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
          if (rankDiff !== 0) return rankDiff
          return a.position - b.position
        }
        if (criteria === 'due') {
          if (!a.dueAt && !b.dueAt) return a.position - b.position
          if (!a.dueAt) return 1
          if (!b.dueAt) return -1
          return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
        }
        if (criteria === 'alpha') {
          return a.title.localeCompare(b.title)
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      })

      const repositioned = sorted.map((t, index) => ({
        ...t,
        position: index,
        updatedAt: now(),
      }))
      const byId = new Map(repositioned.map((t) => [t.id, t]))

      setSnapshot((s) => ({
        ...s,
        tasks: s.tasks.map((t) => byId.get(t.id) ?? t),
      }))
      persist('tasks', repositioned)
      notify(
        `Columna ordenada por ${
          criteria === 'priority'
            ? 'prioridad'
            : criteria === 'due'
              ? 'fecha de vencimiento'
              : criteria === 'alpha'
                ? 'nombre'
                : 'fecha de creación'
        }`,
        {
          severity: 'success',
          actionLabel: 'Deshacer',
          onAction: () => {
            const revertMap = new Map(column.map((t) => [t.id, t]))
            setSnapshot((s) => ({
              ...s,
              tasks: s.tasks.map((t) => revertMap.get(t.id) ?? t),
            }))
            persist('tasks', column)
          },
        },
      )
    },
    [notify, persist],
  )

  /* ------------------------------------------------------------ proyectos */

  const addProject = useCallback(
    (input: Partial<Project> & { name: string }): Project => {
      const project: Project = {
        id: nanoid(10),
        color: '#1E40AF',
        archived: false,
        position: Date.now(),
        createdAt: now(),
        ...input,
        name: input.name.trim(),
      }
      setSnapshot((s) => ({ ...s, projects: [...s.projects, project] }))
      persist('projects', [project])
      return project
    },
    [persist],
  )

  const updateProject = useCallback(
    (id: string, patch: Partial<Project>) => {
      const target = snapshotRef.current.projects.find((p) => p.id === id)
      if (!target) return
      const updated = { ...target, ...patch }
      setSnapshot((s) => ({
        ...s,
        projects: s.projects.map((p) => (p.id === id ? updated : p)),
      }))
      persist('projects', [updated])
    },
    [persist],
  )

  const deleteProject = useCallback(
    (id: string) => {
      const curTasks = snapshotRef.current.tasks
      const orphaned = curTasks
        .filter((t) => t.projectId === id)
        .map((t) => ({ ...t, projectId: null, updatedAt: now() }))

      setSnapshot((s) => ({
        ...s,
        projects: s.projects.filter((p) => p.id !== id),
        tasks: s.tasks.map((t) => (t.projectId === id ? { ...t, projectId: null, updatedAt: now() } : t)),
        notes: (s.notes ?? []).map((n) => (n.projectId === id ? { ...n, projectId: null } : n)),
      }))
      drop('projects', [id])
      if (orphaned.length > 0) {
        persist('tasks', orphaned)
      }
      notify('Proyecto eliminado. Sus tareas quedaron sin proyecto.', { severity: 'info' })
    },
    [drop, notify, persist],
  )

  /* ------------------------------------------------------------- recursos */

  const addResource = useCallback(
    (input: Partial<Resource> & { title: string }): Resource => {
      const resource: Resource = {
        id: nanoid(10),
        kind: 'link',
        url: '',
        workspace: '',
        notes: '',
        pinned: false,
        position: Date.now(),
        lastOpenedAt: null,
        createdAt: now(),
        ...input,
        title: input.title.trim(),
      }
      setSnapshot((s) => ({ ...s, resources: [...s.resources, resource] }))
      persist('resources', [resource])
      return resource
    },
    [persist],
  )

  const updateResource = useCallback(
    (id: string, patch: Partial<Resource>) => {
      const target = snapshotRef.current.resources.find((r) => r.id === id)
      if (!target) return
      const updated = { ...target, ...patch }
      setSnapshot((s) => ({
        ...s,
        resources: s.resources.map((r) => (r.id === id ? updated : r)),
      }))
      persist('resources', [updated])
    },
    [persist],
  )

  const deleteResource = useCallback(
    (id: string) => {
      setSnapshot((s) => ({ ...s, resources: s.resources.filter((r) => r.id !== id) }))
      drop('resources', [id])
    },
    [drop],
  )

  /* ---------------------------------------------------------------- notas */

  const discardNoteImages = useCallback(
    (paths: string[]) => {
      if (backend.kind === 'cloud' && supabase && paths.length > 0) {
        void supabase.storage.from(NOTE_BUCKET).remove(paths)
      }
    },
    [backend.kind],
  )

  const saveNote = useCallback(
    (note: Note) => {
      setSnapshot((s) => ({
        ...s,
        notes: [note, ...(s.notes ?? []).filter((x) => x.id !== note.id)],
      }))
      persist('notes', [note])
    },
    [persist],
  )

  const updateNote = useCallback(
    (id: string, patch: Partial<Note>) => {
      const target = (snapshotRef.current.notes ?? []).find((n) => n.id === id)
      if (!target) return
      const updated: Note = { ...target, ...patch, updatedAt: patch.updatedAt ?? now() }
      setSnapshot((s) => ({
        ...s,
        notes: (s.notes ?? []).map((n) => (n.id === id ? updated : n)),
      }))
      persist('notes', [updated])
    },
    [persist],
  )

  const deleteNote = useCallback(
    (id: string, opts?: { withUndo?: boolean }) => {
      const target = (snapshotRef.current.notes ?? []).find((n) => n.id === id)
      if (!target) return
      setSnapshot((s) => ({
        ...s,
        notes: (s.notes ?? []).filter((n) => n.id !== id),
      }))
      drop('notes', [id])

      if (!opts?.withUndo) {
        discardNoteImages(target.images)
        return
      }

      const purgeTimer = setTimeout(() => discardNoteImages(target.images), 6000)
      notify('Nota eliminada', {
        duration: 5500,
        actionLabel: 'Deshacer',
        onAction: () => {
          clearTimeout(purgeTimer)
          setSnapshot((s) => ({
            ...s,
            notes: [target, ...(s.notes ?? []).filter((n) => n.id !== target.id)],
          }))
          persist('notes', [target])
        },
      })
    },
    [discardNoteImages, drop, notify, persist],
  )

  const uploadNotePhotos = useCallback(
    async (noteId: string, files: File[]): Promise<string[]> => {
      if (backend.kind !== 'cloud' || !supabase) return []
      const paths: string[] = []
      try {
        for (const file of files.filter((f) => f.type.startsWith('image/'))) {
          const blob = await compressNoteImage(file)
          const path = `${uid}/${noteId}/${nanoid(8)}.jpg`
          const { error: upErr } = await supabase.storage
            .from(NOTE_BUCKET)
            .upload(path, blob, { contentType: 'image/jpeg' })
          if (upErr) throw upErr
          paths.push(path)
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Error desconocido'
        notify('No se pudo subir la foto: ' + msg, { severity: 'error', duration: 6000 })
      }
      await signNoteUrls(paths)
      return paths
    },
    [backend.kind, notify, signNoteUrls, uid],
  )

  /* ------------------------------------------------------------- masivos */

  const importSnapshot = useCallback(
    async (incoming: Snapshot) => {
      const validated = validateSnapshot(incoming)
      // Guardar primero en backend para no reemplazar estado si falla la persistencia
      await backend.replaceAll(validated, uid)
      setSnapshot(validated)
      void signNoteUrls((validated.notes ?? []).flatMap((n) => n.images))
      notify('Datos importados con éxito', { severity: 'success' })
    },
    [backend, notify, signNoteUrls, uid],
  )

  const resetAll = useCallback(
    async (withSeed: boolean) => {
      const next = withSeed ? seedSnapshot() : emptySnapshot()
      await backend.replaceAll(next, uid)
      setSnapshot(next)
      notify(withSeed ? 'Datos de ejemplo restaurados' : 'Todo borrado', { severity: 'info' })
    },
    [backend, notify, uid],
  )

  const projectById = useCallback(
    (id: string | null) => (id ? snapshot.projects.find((p) => p.id === id) ?? null : null),
    [snapshot.projects],
  )

  const value = useMemo<DataContextValue>(
    () => ({
      ...snapshot,
      notes: snapshot.notes ?? [],
      noteUrls,
      loading,
      error,
      syncing,
      reload,
      addTask,
      updateTask,
      toggleDone,
      deleteTask,
      deleteTasks,
      moveTask,
      reorderInStatus,
      logTime,
      duplicateTask,
      moveAllInColumn,
      sortColumn,
      addProject,
      updateProject,
      deleteProject,
      addResource,
      updateResource,
      deleteResource,
      saveNote,
      updateNote,
      deleteNote,
      uploadNotePhotos,
      discardNoteImages,
      importSnapshot,
      resetAll,
      projectById,
    }),
    [
      snapshot,
      noteUrls,
      loading,
      error,
      syncing,
      reload,
      addTask,
      updateTask,
      toggleDone,
      deleteTask,
      deleteTasks,
      moveTask,
      reorderInStatus,
      logTime,
      duplicateTask,
      moveAllInColumn,
      sortColumn,
      addProject,
      updateProject,
      deleteProject,
      addResource,
      updateResource,
      deleteResource,
      saveNote,
      updateNote,
      deleteNote,
      uploadNotePhotos,
      discardNoteImages,
      importSnapshot,
      resetAll,
      projectById,
    ],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
