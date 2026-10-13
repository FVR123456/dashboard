import type { Project, Resource, Snapshot, Task, TaskStatus, Priority, ResourceKind, RecurrenceFreq } from '@/types'
import { PRIORITIES, STATUSES } from '@/types'

const RESOURCE_KINDS: ResourceKind[] = ['report', 'notebook', 'pipeline', 'lakehouse', 'link', 'note']
const RECURRENCE_FREQS: RecurrenceFreq[] = ['daily', 'weekdays', 'weekly', 'monthly']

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

  const projectIds = new Set<string>()
  const projects: Project[] = []

  for (let i = 0; i < rawProjects.length; i++) {
    const p = rawProjects[i]
    if (!p || typeof p !== 'object') {
      throw new Error(`El proyecto en el índice ${i} es inválido.`)
    }
    const pObj = p as Record<string, unknown>
    const id = typeof pObj.id === 'string' && pObj.id.trim() ? pObj.id.trim() : null
    if (!id) {
      throw new Error(`El proyecto en el índice ${i} no tiene un ID válido.`)
    }
    if (projectIds.has(id)) {
      throw new Error(`ID de proyecto duplicado: "${id}".`)
    }
    projectIds.add(id)

    const name = typeof pObj.name === 'string' ? pObj.name.trim() : ''
    if (!name) {
      throw new Error(`El proyecto "${id}" debe tener un nombre.`)
    }

    projects.push({
      id,
      name,
      color: typeof pObj.color === 'string' ? pObj.color : '#1E40AF',
      archived: Boolean(pObj.archived),
      position: typeof pObj.position === 'number' ? pObj.position : i,
      createdAt: typeof pObj.createdAt === 'string' ? pObj.createdAt : new Date().toISOString(),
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
    const id = typeof rObj.id === 'string' && rObj.id.trim() ? rObj.id.trim() : null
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

    resources.push({
      id,
      kind,
      title: typeof rObj.title === 'string' ? rObj.title.trim() : 'Recurso sin título',
      url: typeof rObj.url === 'string' ? rObj.url : '',
      workspace: typeof rObj.workspace === 'string' ? rObj.workspace : '',
      notes: typeof rObj.notes === 'string' ? rObj.notes : '',
      pinned: Boolean(rObj.pinned),
      position: typeof rObj.position === 'number' ? rObj.position : i,
      lastOpenedAt: typeof rObj.lastOpenedAt === 'string' ? rObj.lastOpenedAt : null,
      createdAt: typeof rObj.createdAt === 'string' ? rObj.createdAt : new Date().toISOString(),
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
    const id = typeof tObj.id === 'string' && tObj.id.trim() ? tObj.id.trim() : null
    if (!id) {
      throw new Error(`La tarea en el índice ${i} no tiene un ID válido.`)
    }
    if (taskIds.has(id)) {
      throw new Error(`ID de tarea duplicado: "${id}".`)
    }
    taskIds.add(id)

    const title = typeof tObj.title === 'string' ? tObj.title.trim() : ''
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
          interval: typeof rec.interval === 'number' && rec.interval > 0 ? rec.interval : 1,
          nextId: typeof rec.nextId === 'string' ? rec.nextId : null,
        }
      }
    }

    const completedAt =
      status === 'done'
        ? typeof tObj.completedAt === 'string'
          ? tObj.completedAt
          : new Date().toISOString()
        : null

    tasks.push({
      id,
      title,
      notes: typeof tObj.notes === 'string' ? tObj.notes : '',
      projectId,
      status,
      priority,
      tags: Array.isArray(tObj.tags) ? tObj.tags.filter((x): x is string => typeof x === 'string') : [],
      dueAt: typeof tObj.dueAt === 'string' ? tObj.dueAt : null,
      completedAt,
      position: typeof tObj.position === 'number' ? tObj.position : i,
      parentId: typeof tObj.parentId === 'string' ? tObj.parentId : null,
      recurrence,
      recurrenceNextId: typeof tObj.recurrenceNextId === 'string' ? tObj.recurrenceNextId : null,
      estimateMin: typeof tObj.estimateMin === 'number' ? tObj.estimateMin : null,
      spentMin: typeof tObj.spentMin === 'number' ? tObj.spentMin : 0,
      createdAt: typeof tObj.createdAt === 'string' ? tObj.createdAt : new Date().toISOString(),
      updatedAt: typeof tObj.updatedAt === 'string' ? tObj.updatedAt : new Date().toISOString(),
    })
  }

  return { tasks, projects, resources }
}
