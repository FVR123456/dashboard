import { supabase } from './supabase'
import { emptySnapshot, type EntityKey, type EntityRow, type Note, type Project, type Resource, type Snapshot, type Task } from '@/types'
import { validateSnapshot } from '@/domain/validation'

export interface Backend {
  kind: 'local' | 'cloud'
  load(userId: string): Promise<Snapshot>
  put(entity: EntityKey, rows: EntityRow[], userId: string): Promise<void>
  remove(entity: EntityKey, ids: string[], userId: string): Promise<void>
  replaceAll(snapshot: Snapshot, userId: string): Promise<void>
}

/* ------------------------------------------------------------------ local */

const key = (userId: string) => `dashboard:data:${userId}`

function readLocal(userId: string): Snapshot {
  try {
    const raw = localStorage.getItem(key(userId))
    const legacyNotesRaw = localStorage.getItem(`dashboard:notes:${userId}`)
    const legacyNotes = legacyNotesRaw ? (JSON.parse(legacyNotesRaw) as Note[]) : []
    if (!raw) return { ...emptySnapshot(), notes: legacyNotes }
    const parsed = JSON.parse(raw) as Partial<Snapshot>
    return {
      tasks: parsed.tasks ?? [],
      projects: parsed.projects ?? [],
      resources: parsed.resources ?? [],
      notes: parsed.notes ?? legacyNotes,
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
    const list = (snap[entity] ?? []) as { id: string }[]
    for (const row of rows as { id: string }[]) {
      const i = list.findIndex((x) => x.id === row.id)
      if (i >= 0) list[i] = row
      else list.push(row)
    }
    ;(snap as unknown as Record<string, unknown>)[entity] = list
    writeLocal(userId, snap)
  },
  async remove(entity, ids, userId) {
    const snap = readLocal(userId)
    const set = new Set(ids)
    ;(snap as unknown as Record<string, unknown>)[entity] = ((snap[entity] ?? []) as { id: string }[]).filter(
      (x) => !set.has(x.id),
    )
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
  notes: 'notes',
}

export function toRow(entity: EntityKey, row: EntityRow, userId: string): Row {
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
      cover_color: t.coverColor ?? null,
      links: t.links ?? [],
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
  if (entity === 'notes') {
    const n = row as Note
    return {
      id: n.id,
      user_id: userId,
      project_id: n.projectId,
      text: n.text,
      images: n.images,
      pinned: n.pinned,
      archived: Boolean(n.archived),
      color: n.color ?? null,
      created_at: n.createdAt,
      updated_at: n.updatedAt,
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

export function fromRow(entity: EntityKey, r: Row): EntityRow {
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
      coverColor: (r.cover_color as string) ?? null,
      links: (r.links as Task['links']) ?? [],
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
  if (entity === 'notes') {
    return {
      id: r.id as string,
      projectId: (r.project_id as string) ?? null,
      text: (r.text as string) ?? '',
      images: (r.images as string[]) ?? [],
      pinned: Boolean(r.pinned),
      archived: Boolean(r.archived),
      color: (r.color as string) ?? null,
      createdAt: (r.created_at as string) ?? new Date().toISOString(),
      updatedAt: (r.updated_at as string) ?? new Date().toISOString(),
    } satisfies Note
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

    const [tasksData, projects, resources, notesRes] = await Promise.all([
      fetchAllTasks(),
      supabase.from('projects').select('*').eq('user_id', userId),
      supabase.from('resources').select('*').eq('user_id', userId),
      supabase.from('notes').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
    ])
    const err = projects.error ?? resources.error ?? notesRes.error
    if (err) throw new Error(err.message)
    return {
      tasks: tasksData.map((r) => fromRow('tasks', r) as Task),
      projects: (projects.data ?? []).map((r) => fromRow('projects', r) as Project),
      resources: (resources.data ?? []).map((r) => fromRow('resources', r) as Resource),
      notes: (notesRes.data ?? []).map((r) => fromRow('notes', r) as Note),
    }
  },
  async put(entity, rows, userId) {
    if (!supabase || rows.length === 0) return
    const payload = rows.map((r) => toRow(entity, r, userId))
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

    // Transacción atómica mediante función RPC en Postgres
    const { error: rpcErr } = await supabase.rpc('import_snapshot', {
      p_projects: valid.projects.map((p) => toRow('projects', p, userId)),
      p_tasks: valid.tasks.map((t) => toRow('tasks', t, userId)),
      p_resources: valid.resources.map((r) => toRow('resources', r, userId)),
    })
    if (rpcErr) {
      throw new Error(`Error al importar datos en la nube: ${rpcErr.message}`)
    }
    if (snapshot.notes !== undefined) {
      const { error: delErr } = await supabase.from('notes').delete().eq('user_id', userId)
      if (delErr) throw new Error(`Error al limpiar notas en la nube: ${delErr.message}`)
      if (valid.notes && valid.notes.length > 0) {
        const { error: notesErr } = await supabase
          .from('notes')
          .upsert(valid.notes.map((n) => toRow('notes', n, userId)))
        if (notesErr) throw new Error(`Error al importar notas: ${notesErr.message}`)
      }
    }
  },
}
