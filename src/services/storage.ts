import { supabase } from './supabase'
import { emptySnapshot, type EntityKey, type Project, type Resource, type Snapshot, type Task } from '@/types'
import { validateSnapshot } from '@/domain/validation'

export interface Backend {
  kind: 'local' | 'cloud'
  load(userId: string): Promise<Snapshot>
  put(entity: EntityKey, rows: Snapshot[EntityKey], userId: string): Promise<void>
  remove(entity: EntityKey, ids: string[], userId: string): Promise<void>
  replaceAll(snapshot: Snapshot, userId: string): Promise<void>
}

/* ------------------------------------------------------------------ local */

const key = (userId: string) => `dashboard:data:${userId}`

function readLocal(userId: string): Snapshot {
  try {
    const raw = localStorage.getItem(key(userId))
    if (!raw) return emptySnapshot()
    const parsed = JSON.parse(raw) as Partial<Snapshot>
    return {
      tasks: parsed.tasks ?? [],
      projects: parsed.projects ?? [],
      resources: parsed.resources ?? [],
    }
  } catch {
    return emptySnapshot()
  }
}

function writeLocal(userId: string, snap: Snapshot) {
  localStorage.setItem(key(userId), JSON.stringify(snap))
}

export const localBackend: Backend = {
  kind: 'local',
  async load(userId) {
    return readLocal(userId)
  },
  async put(entity, rows, userId) {
    const snap = readLocal(userId)
    const list = snap[entity] as { id: string }[]
    for (const row of rows as { id: string }[]) {
      const i = list.findIndex((x) => x.id === row.id)
      if (i >= 0) list[i] = row
      else list.push(row)
    }
    writeLocal(userId, snap)
  },
  async remove(entity, ids, userId) {
    const snap = readLocal(userId)
    const set = new Set(ids)
    ;(snap[entity] as { id: string }[]) = (snap[entity] as { id: string }[]).filter((x) => !set.has(x.id))
    writeLocal(userId, snap)
  },
  async replaceAll(snapshot, userId) {
    const valid = validateSnapshot(snapshot)
    writeLocal(userId, valid)
  },
}

/* ------------------------------------------------------------------ cloud */

type Row = Record<string, unknown>

const TABLE: Record<EntityKey, string> = {
  tasks: 'tasks',
  projects: 'projects',
  resources: 'resources',
}

export function toRow(entity: EntityKey, row: Task | Project | Resource, userId: string): Row {
  if (entity === 'tasks') {
    const t = row as Task
    return {
      id: t.id,
      user_id: userId,
      title: t.title,
      notes: t.notes,
      project_id: t.projectId,
      status: t.status,
      priority: t.priority,
      tags: t.tags,
      due_at: t.dueAt,
      completed_at: t.completedAt,
      position: t.position,
      parent_id: t.parentId,
      recurrence: t.recurrence
        ? { ...t.recurrence, nextId: t.recurrenceNextId ?? t.recurrence.nextId ?? null }
        : null,
      estimate_min: t.estimateMin,
      spent_min: t.spentMin,
      created_at: t.createdAt,
      updated_at: t.updatedAt,
    }
  }
  if (entity === 'projects') {
    const p = row as Project
    return {
      id: p.id,
      user_id: userId,
      name: p.name,
      color: p.color,
      archived: p.archived,
      position: p.position,
      created_at: p.createdAt,
    }
  }
  const r = row as Resource
  return {
    id: r.id,
    user_id: userId,
    kind: r.kind,
    title: r.title,
    url: r.url,
    workspace: r.workspace,
    notes: r.notes,
    pinned: r.pinned,
    position: r.position,
    last_opened_at: r.lastOpenedAt,
    created_at: r.createdAt,
  }
}

export function fromRow(entity: EntityKey, r: Row): Task | Project | Resource {
  if (entity === 'tasks') {
    return {
      id: r.id as string,
      title: (r.title as string) ?? '',
      notes: (r.notes as string) ?? '',
      projectId: (r.project_id as string) ?? null,
      status: (r.status as Task['status']) ?? 'todo',
      priority: (r.priority as Task['priority']) ?? 'medium',
      tags: (r.tags as string[]) ?? [],
      dueAt: (r.due_at as string) ?? null,
      completedAt: (r.completed_at as string) ?? null,
      position: (r.position as number) ?? 0,
      parentId: (r.parent_id as string) ?? null,
      recurrence: (r.recurrence as Task['recurrence']) ?? null,
      recurrenceNextId: ((r.recurrence as { nextId?: string | null } | null)?.nextId as string | undefined) ?? null,
      estimateMin: (r.estimate_min as number) ?? null,
      spentMin: (r.spent_min as number) ?? 0,
      createdAt: (r.created_at as string) ?? new Date().toISOString(),
      updatedAt: (r.updated_at as string) ?? new Date().toISOString(),
    } satisfies Task
  }
  if (entity === 'projects') {
    return {
      id: r.id as string,
      name: (r.name as string) ?? '',
      color: (r.color as string) ?? '#1E40AF',
      archived: Boolean(r.archived),
      position: (r.position as number) ?? 0,
      createdAt: (r.created_at as string) ?? new Date().toISOString(),
    } satisfies Project
  }
  return {
    id: r.id as string,
    kind: (r.kind as Resource['kind']) ?? 'link',
    title: (r.title as string) ?? '',
    url: (r.url as string) ?? '',
    workspace: (r.workspace as string) ?? '',
    notes: (r.notes as string) ?? '',
    pinned: Boolean(r.pinned),
    position: (r.position as number) ?? 0,
    lastOpenedAt: (r.last_opened_at as string) ?? null,
    createdAt: (r.created_at as string) ?? new Date().toISOString(),
  } satisfies Resource
}

/**
 * La app carga todo de una vez al entrar. Para que eso no crezca sin control
 * (y no se coma el trafico del plan gratis), el historial cerrado se limita a
 * un año: cubre de sobra el rango mas largo de la pantalla de metricas.
 * Lo abierto siempre se trae entero.
 */
const HISTORY_DAYS = 365
const MAX_TASKS = 5000

export const cloudBackend: Backend = {
  kind: 'cloud',
  async load(userId) {
    if (!supabase) return emptySnapshot()
    const since = new Date(Date.now() - HISTORY_DAYS * 864e5).toISOString()

    const fetchAllTasks = async () => {
      const pageSize = 1000
      let from = 0
      const all: Record<string, unknown>[] = []
      while (all.length < MAX_TASKS) {
        const { data, error } = await supabase!
          .from('tasks')
          .select('*')
          .eq('user_id', userId)
          .or(`completed_at.is.null,completed_at.gte.${since}`)
          .order('updated_at', { ascending: false })
          .range(from, from + pageSize - 1)
        if (error) throw new Error(error.message)
        if (!data || data.length === 0) break
        all.push(...data)
        if (data.length < pageSize) break
        from += pageSize
      }
      return all
    }

    const [tasksData, projects, resources] = await Promise.all([
      fetchAllTasks(),
      supabase.from('projects').select('*').eq('user_id', userId),
      supabase.from('resources').select('*').eq('user_id', userId),
    ])
    const err = projects.error ?? resources.error
    if (err) throw new Error(err.message)
    return {
      tasks: tasksData.map((r) => fromRow('tasks', r) as Task),
      projects: (projects.data ?? []).map((r) => fromRow('projects', r) as Project),
      resources: (resources.data ?? []).map((r) => fromRow('resources', r) as Resource),
    }
  },
  async put(entity, rows, userId) {
    if (!supabase || rows.length === 0) return
    const payload = (rows as (Task | Project | Resource)[]).map((r) => toRow(entity, r, userId))
    const { error } = await supabase.from(TABLE[entity]).upsert(payload)
    if (error) throw new Error(error.message)
  },
  async remove(entity, ids, userId) {
    if (!supabase || ids.length === 0) return
    const { error } = await supabase.from(TABLE[entity]).delete().eq('user_id', userId).in('id', ids)
    if (error) throw new Error(error.message)
  },
  async replaceAll(snapshot, userId) {
    if (!supabase) return
    const valid = validateSnapshot(snapshot)

    // Intento 1: Transacción atómica mediante función RPC si está desplegada en Postgres
    try {
      const { error: rpcErr } = await supabase.rpc('import_snapshot', {
        p_projects: valid.projects.map((p) => toRow('projects', p, userId)),
        p_tasks: valid.tasks.map((t) => toRow('tasks', t, userId)),
        p_resources: valid.resources.map((r) => toRow('resources', r, userId)),
      })
      if (!rpcErr) return
    } catch {
      // Si la función RPC no existe en la BD remota, proceder con reemplazo seguro verificado
    }

    // Intento 2: Reemplazo verificado. Preparar filas antes de cualquier borrado.
    const projectRows = valid.projects.map((p) => toRow('projects', p, userId))
    const taskRows = valid.tasks.map((t) => toRow('tasks', t, userId))
    const resourceRows = valid.resources.map((r) => toRow('resources', r, userId))

    for (const entity of ['tasks', 'projects', 'resources'] as EntityKey[]) {
      const { error } = await supabase.from(TABLE[entity]).delete().eq('user_id', userId)
      if (error) throw new Error(`Error al limpiar ${TABLE[entity]}: ${error.message}`)
    }

    if (projectRows.length > 0) {
      const { error } = await supabase.from('projects').insert(projectRows)
      if (error) throw new Error(`Error al insertar proyectos: ${error.message}`)
    }
    if (taskRows.length > 0) {
      const { error } = await supabase.from('tasks').insert(taskRows)
      if (error) throw new Error(`Error al insertar tareas: ${error.message}`)
    }
    if (resourceRows.length > 0) {
      const { error } = await supabase.from('resources').insert(resourceRows)
      if (error) throw new Error(`Error al insertar recursos: ${error.message}`)
    }
  },
}
