export type TaskStatus = 'backlog' | 'todo' | 'doing' | 'blocked' | 'done'
export type Priority = 'urgent' | 'high' | 'medium' | 'low'
export type RecurrenceFreq = 'daily' | 'weekdays' | 'weekly' | 'monthly'

export interface Recurrence {
  freq: RecurrenceFreq
  interval: number
  nextId?: string | null
}

export interface Task {
  id: string
  title: string
  notes: string
  projectId: string | null
  status: TaskStatus
  priority: Priority
  tags: string[]
  dueAt: string | null
  completedAt: string | null
  position: number
  parentId: string | null
  recurrence: Recurrence | null
  recurrenceNextId?: string | null
  coverColor?: string | null
  links?: { id: string; title: string; url: string }[]
  estimateMin: number | null
  spentMin: number
  createdAt: string
  updatedAt: string
}

export interface Project {
  id: string
  name: string
  color: string
  archived: boolean
  position: number
  createdAt: string
}

export type ResourceKind = 'report' | 'notebook' | 'pipeline' | 'lakehouse' | 'link' | 'note'

export interface Resource {
  id: string
  kind: ResourceKind
  title: string
  url: string
  workspace: string
  notes: string
  pinned: boolean
  position: number
  lastOpenedAt: string | null
  createdAt: string
}

export interface Note {
  id: string
  projectId: string | null
  text: string
  images: string[]
  pinned: boolean
  archived?: boolean
  color?: string | null
  createdAt: string
  updatedAt: string
}

export interface Snapshot {
  tasks: Task[]
  projects: Project[]
  resources: Resource[]
  notes?: Note[]
}

export type EntityKey = 'tasks' | 'projects' | 'resources' | 'notes'
export type EntityRow = Task | Project | Resource | Note

export const STATUSES: TaskStatus[] = ['backlog', 'todo', 'doing', 'blocked', 'done']

export const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'Por hacer',
  doing: 'En curso',
  blocked: 'Bloqueada',
  done: 'Hecha',
}

export const PRIORITIES: Priority[] = ['urgent', 'high', 'medium', 'low']

export const PRIORITY_LABEL: Record<Priority, string> = {
  urgent: 'Urgente',
  high: 'Alta',
  medium: 'Media',
  low: 'Baja',
}

export const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 }

export const RESOURCE_LABEL: Record<ResourceKind, string> = {
  report: 'Reporte / BI',
  notebook: 'Notebook',
  pipeline: 'Pipeline / Proceso',
  lakehouse: 'Lakehouse / Datos',
  link: 'Enlace / Sistema',
  note: 'Documento / Nota',
}

export const PROJECT_COLORS = [
  '#1E40AF',
  '#0F766E',
  '#B45309',
  '#10069F',
  '#BE123C',
  '#0369A1',
  '#4D7C0F',
  '#334155',
]

export function emptySnapshot(): Snapshot {
  return { tasks: [], projects: [], resources: [], notes: [] }
}
