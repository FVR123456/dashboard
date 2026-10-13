import { addDays, subDays } from 'date-fns'
import { nanoid } from 'nanoid'
import type { Project, Resource, Snapshot, Task } from '@/types'

const iso = (d: Date) => d.toISOString()
const at = (days: number, hour = 0) => {
  const d = days >= 0 ? addDays(new Date(), days) : subDays(new Date(), -days)
  d.setHours(hour, 0, 0, 0)
  return d
}

/** Datos de arranque para que el dashboard no aparezca vacio la primera vez. */
export function seedSnapshot(): Snapshot {
  const fabric: Project = {
    id: nanoid(10),
    name: 'Fabric',
    color: '#0284C7',
    archived: false,
    position: 0,
    createdAt: iso(at(-30)),
  }
  const powerbi: Project = {
    id: nanoid(10),
    name: 'Power BI',
    color: '#F59E0B',
    archived: false,
    position: 1,
    createdAt: iso(at(-30)),
  }
  const web: Project = {
    id: nanoid(10),
    name: 'Web',
    color: '#3EB7DE',
    archived: false,
    position: 2,
    createdAt: iso(at(-30)),
  }
  const personal: Project = {
    id: nanoid(10),
    name: 'Personal',
    color: '#0070F2',
    archived: false,
    position: 3,
    createdAt: iso(at(-30)),
  }

  const projects = [fabric, powerbi, web, personal]

  const make = (
    title: string,
    p: Partial<Task> & { projectId: string | null },
    index: number,
  ): Task => ({
    id: nanoid(10),
    title,
    notes: '',
    status: 'todo',
    priority: 'medium',
    tags: [],
    dueAt: null,
    completedAt: null,
    position: index,
    parentId: null,
    recurrence: null,
    recurrenceNextId: null,
    estimateMin: null,
    spentMin: 0,
    createdAt: iso(at(-7)),
    updatedAt: iso(new Date()),
    ...p,
  })

  const tasks: Task[] = [
    make('Optimizar el notebook de carga incremental a la lakehouse', {
      projectId: fabric.id,
      status: 'doing',
      priority: 'high',
      tags: ['python', 'spark'],
      dueAt: iso(at(0, 18)),
      estimateMin: 120,
      spentMin: 45,
    }, 0),
    make('Revisar el pipeline nocturno que falla los lunes', {
      projectId: fabric.id,
      status: 'todo',
      priority: 'urgent',
      tags: ['pipeline'],
      dueAt: iso(at(-1, 9)),
    }, 1),
    make('Documentar el modelo semantico de ventas', {
      projectId: powerbi.id,
      status: 'todo',
      priority: 'medium',
      tags: ['dax', 'docs'],
      dueAt: iso(at(2, 12)),
      estimateMin: 60,
    }, 2),
    make('Medidas DAX de margen por region', {
      projectId: powerbi.id,
      status: 'doing',
      priority: 'high',
      tags: ['dax'],
      spentMin: 90,
    }, 3),
    make('Refactorizar el script de validacion de esquemas', {
      projectId: fabric.id,
      status: 'backlog',
      priority: 'low',
      tags: ['python'],
    }, 4),
    make('Actualizar el portafolio con el ultimo proyecto', {
      projectId: web.id,
      status: 'backlog',
      priority: 'low',
      tags: ['react'],
    }, 5),
    make('Revision semanal: cerrar tareas y planear la semana', {
      projectId: personal.id,
      status: 'todo',
      priority: 'medium',
      recurrence: { freq: 'weekly', interval: 1 },
      dueAt: iso(at(1, 9)),
      tags: ['rutina'],
    }, 6),
    make('Cerrar accesos del workspace de pruebas', {
      projectId: fabric.id,
      status: 'blocked',
      priority: 'medium',
      notes: 'Esperando respuesta de administracion del tenant.',
    }, 7),
  ]

  const resources: Resource[] = [
    {
      id: nanoid(10),
      kind: 'report',
      title: 'Ventas - ejecutivo',
      url: 'https://app.powerbi.com/',
      workspace: 'Ventas PRD',
      notes: 'Refresca 6:00 y 14:00.',
      pinned: true,
      position: 0,
      lastOpenedAt: null,
      createdAt: iso(new Date()),
    },
    {
      id: nanoid(10),
      kind: 'notebook',
      title: 'Carga incremental lakehouse',
      url: 'https://app.fabric.microsoft.com/',
      workspace: 'Data PRD',
      notes: 'PySpark. Ojo con el merge por clave compuesta.',
      pinned: true,
      position: 1,
      lastOpenedAt: null,
      createdAt: iso(new Date()),
    },
    {
      id: nanoid(10),
      kind: 'pipeline',
      title: 'Orquestacion nocturna',
      url: 'https://app.fabric.microsoft.com/',
      workspace: 'Data PRD',
      notes: 'Corre 02:00. Alertas al correo.',
      pinned: false,
      position: 2,
      lastOpenedAt: null,
      createdAt: iso(new Date()),
    },
    {
      id: nanoid(10),
      kind: 'link',
      title: 'Documentacion de Microsoft Fabric',
      url: 'https://learn.microsoft.com/fabric/',
      workspace: '',
      notes: '',
      pinned: false,
      position: 3,
      lastOpenedAt: null,
      createdAt: iso(new Date()),
    },
  ]

  return { tasks, projects, resources }
}
