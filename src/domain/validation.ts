import type { Note, Project, Resource, Snapshot, Task, TaskStatus, Priority, ResourceKind, RecurrenceFreq } from '@/types'
import { PRIORITIES, STATUSES } from '@/types'
import { sanitizeHttpUrl } from '@/utils/urls'

const RESOURCE_KINDS: ResourceKind[] = ['report', 'notebook', 'pipeline', 'lakehouse', 'link', 'note']
const RECURRENCE_FREQS: RecurrenceFreq[] = ['daily', 'weekdays', 'weekly', 'monthly']

const MAX_PROJECTS = 100
const MAX_RESOURCES = 300
const MAX_TASKS = 5000
const MAX_NOTES = 1000

function safeDateIso(value: unknown, fallback: string | null): string | null {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 64) return fallback
  const ts = Date.parse(trimmed)
  return Number.isNaN(ts) ? fallback : trimmed
}

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback
  return value.slice(0, maxLen)
}

export function validateSnapshot(raw: unknown): Snapshot {
  if (!raw || typeof raw !== 'object') {
    throw new Error('El archivo no contiene un objeto JSON válido.')
  }

  const obj = raw as Record<string, unknown>

  if (!Array.isArray(obj.tasks)) {
    throw new Error('El archivo no tiene una lista de tareas (tasks).')
  }

  const rawProjects = Array.isArray(obj.projects) ? obj.projects : []
  const rawResources = Array.isArray(obj.resources) ? obj.resources : []
  const rawNotes = Array.isArray(obj.notes) ? obj.notes : []

  if (rawProjects.length > MAX_PROJECTS) {
    throw new Error(`El archivo excede el límite de ${MAX_PROJECTS} proyectos.`)
  }
  if (rawResources.length > MAX_RESOURCES) {
    throw new Error(`El archivo excede el límite de ${MAX_RESOURCES} recursos.`)
  }
  if (obj.tasks.length > MAX_TASKS) {
    throw new Error(`El archivo excede el límite de ${MAX_TASKS} tareas.`)
  }
  if (rawNotes.length > MAX_NOTES) {
    throw new Error(`El archivo excede el límite de ${MAX_NOTES} notas.`)
  }

  const nowIso = new Date().toISOString()
  const projectIds = new Set<string>()
  const projects: Project[] = []

  for (let i = 0; i < rawProjects.length; i++) {
    const p = rawProjects[i]
    if (!p || typeof p !== 'object') {
      throw new Error(`El proyecto en el índice ${i} es inválido.`)
    }
    const pObj = p as Record<string, unknown>
    const id = typeof pObj.id === 'string' && pObj.id.trim() ? pObj.id.trim().slice(0, 64) : null
    if (!id) {
      throw new Error(`El proyecto en el índice ${i} no tiene un ID válido.`)
    }
    if (projectIds.has(id)) {
      throw new Error(`ID de proyecto duplicado: "${id}".`)
    }
    projectIds.add(id)

    const name = typeof pObj.name === 'string' ? pObj.name.trim().slice(0, 80) : ''
    if (!name) {
      throw new Error(`El proyecto "${id}" debe tener un nombre.`)
    }

    projects.push({
      id,
      name,
      color: clampStr(pObj.color, 32, '#1E40AF') || '#1E40AF',
      archived: Boolean(pObj.archived),
      position: typeof pObj.position === 'number' && Number.isFinite(pObj.position) ? pObj.position : i,
      createdAt: safeDateIso(pObj.createdAt, nowIso) ?? nowIso,
    })
  }

  const resourceIds = new Set<string>()
  const resources: Resource[] = []

  for (let i = 0; i < rawResources.length; i++) {
    const r = rawResources[i]
    if (!r || typeof r !== 'object') {
      throw new Error(`El recurso en el índice ${i} es inválido.`)
    }
    const rObj = r as Record<string, unknown>
    const id = typeof rObj.id === 'string' && rObj.id.trim() ? rObj.id.trim().slice(0, 64) : null
    if (!id) {
      throw new Error(`El recurso en el índice ${i} no tiene un ID válido.`)
    }
    if (resourceIds.has(id)) {
      throw new Error(`ID de recurso duplicado: "${id}".`)
    }
    resourceIds.add(id)

    const kind = (RESOURCE_KINDS.includes(rObj.kind as ResourceKind)
      ? rObj.kind
      : 'link') as ResourceKind

    const rawUrl = typeof rObj.url === 'string' ? rObj.url.slice(0, 2000) : ''
    const safeUrl = rawUrl.trim() ? sanitizeHttpUrl(rawUrl) : ''

    resources.push({
      id,
      kind,
      title: (typeof rObj.title === 'string' ? rObj.title.trim().slice(0, 200) : '') || 'Recurso sin título',
      url: safeUrl,
      workspace: clampStr(rObj.workspace, 120),
      notes: clampStr(rObj.notes, 10000),
      pinned: Boolean(rObj.pinned),
      position: typeof rObj.position === 'number' && Number.isFinite(rObj.position) ? rObj.position : i,
      lastOpenedAt: safeDateIso(rObj.lastOpenedAt, null),
      createdAt: safeDateIso(rObj.createdAt, nowIso) ?? nowIso,
    })
  }

  const taskIds = new Set<string>()
  const tasks: Task[] = []

  for (let i = 0; i < obj.tasks.length; i++) {
    const t = obj.tasks[i]
    if (!t || typeof t !== 'object') {
      throw new Error(`La tarea en el índice ${i} es inválida.`)
    }
    const tObj = t as Record<string, unknown>
    const id = typeof tObj.id === 'string' && tObj.id.trim() ? tObj.id.trim().slice(0, 64) : null
    if (!id) {
      throw new Error(`La tarea en el índice ${i} no tiene un ID válido.`)
    }
    if (taskIds.has(id)) {
      throw new Error(`ID de tarea duplicado: "${id}".`)
    }
    taskIds.add(id)

    const title = typeof tObj.title === 'string' ? tObj.title.trim().slice(0, 300) : ''
    if (!title) {
      throw new Error(`La tarea "${id}" debe tener un título.`)
    }

    const status = (STATUSES.includes(tObj.status as TaskStatus)
      ? tObj.status
      : 'todo') as TaskStatus

    const priority = (PRIORITIES.includes(tObj.priority as Priority)
      ? tObj.priority
      : 'medium') as Priority

    let projectId: string | null = null
    if (typeof tObj.projectId === 'string' && projectIds.has(tObj.projectId)) {
      projectId = tObj.projectId
    }

    let recurrence: Task['recurrence'] = null
    if (tObj.recurrence && typeof tObj.recurrence === 'object') {
      const rec = tObj.recurrence as Record<string, unknown>
      if (RECURRENCE_FREQS.includes(rec.freq as RecurrenceFreq)) {
        recurrence = {
          freq: rec.freq as RecurrenceFreq,
          interval: typeof rec.interval === 'number' && rec.interval > 0 ? Math.min(365, Math.floor(rec.interval)) : 1,
          nextId: typeof rec.nextId === 'string' ? rec.nextId.slice(0, 64) : null,
        }
      }
    }

    const completedAt =
      status === 'done'
        ? safeDateIso(tObj.completedAt, nowIso) ?? nowIso
        : null

    const rawTags = Array.isArray(tObj.tags)
      ? tObj.tags
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= 40)
          .slice(0, 20)
      : []

    const coverColor =
      typeof tObj.coverColor === 'string' && tObj.coverColor.length <= 32
        ? tObj.coverColor
        : null

    const rawLinks = Array.isArray(tObj.links)
      ? tObj.links
          .filter(
            (l): l is { id: string; title: string; url: string } =>
              Boolean(l) &&
              typeof l === 'object' &&
              typeof (l as { id?: unknown }).id === 'string' &&
              typeof (l as { url?: unknown }).url === 'string',
          )
          .slice(0, 50)
          .map((l) => ({
            id: String(l.id).slice(0, 64),
            title: String(l.title ?? '').slice(0, 200),
            url: sanitizeHttpUrl(l.url),
          }))
      : undefined

    tasks.push({
      id,
      title,
      notes: clampStr(tObj.notes, 10000),
      projectId,
      status,
      priority,
      tags: rawTags,
      dueAt: safeDateIso(tObj.dueAt, null),
      completedAt,
      position: typeof tObj.position === 'number' && Number.isFinite(tObj.position) ? tObj.position : i,
      parentId: typeof tObj.parentId === 'string' ? tObj.parentId.slice(0, 64) : null,
      recurrence,
      recurrenceNextId: typeof tObj.recurrenceNextId === 'string' ? tObj.recurrenceNextId.slice(0, 64) : null,
      coverColor,
      links: rawLinks,
      estimateMin: typeof tObj.estimateMin === 'number' && tObj.estimateMin >= 0 && tObj.estimateMin <= 100000 ? tObj.estimateMin : null,
      spentMin: typeof tObj.spentMin === 'number' && tObj.spentMin >= 0 && tObj.spentMin <= 1000000 ? tObj.spentMin : 0,
      createdAt: safeDateIso(tObj.createdAt, nowIso) ?? nowIso,
      updatedAt: safeDateIso(tObj.updatedAt, nowIso) ?? nowIso,
    })
  }

  const noteIds = new Set<string>()
  const notes: Note[] = []

  for (let i = 0; i < rawNotes.length; i++) {
    const n = rawNotes[i]
    if (!n || typeof n !== 'object') continue
    const nObj = n as Record<string, unknown>
    const id = typeof nObj.id === 'string' && nObj.id.trim() ? nObj.id.trim().slice(0, 64) : null
    if (!id || noteIds.has(id)) continue
    noteIds.add(id)

    const projectId = typeof nObj.projectId === 'string' && projectIds.has(nObj.projectId) ? nObj.projectId : null
    const images = Array.isArray(nObj.images)
      ? nObj.images.filter((x): x is string => typeof x === 'string' && x.length <= 300).slice(0, 6)
      : []

    notes.push({
      id,
      projectId,
      text: clampStr(nObj.text, 5000),
      images,
      pinned: Boolean(nObj.pinned),
      archived: Boolean(nObj.archived),
      color: typeof nObj.color === 'string' && nObj.color.length <= 32 ? nObj.color : null,
      createdAt: safeDateIso(nObj.createdAt, nowIso) ?? nowIso,
      updatedAt: safeDateIso(nObj.updatedAt, nowIso) ?? nowIso,
    })
  }

  return { tasks, projects, resources, notes }
}

