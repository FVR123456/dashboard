import type { Task, Project } from '@/types'
import { STATUS_LABEL, PRIORITY_LABEL } from '@/types'

const CSV_HEADER =
  'id,titulo,estado,prioridad,proyecto,etiquetas,vence,completada,estimado_min,tiempo_min,creada,actualizada'

const UTF8_BOM = '\uFEFF'

export function csvEscape(value: string | number | null | undefined): string {
  if (value == null) return ''
  let str = String(value)
  // Neutralizar inyección de fórmulas de hojas de cálculo (=, +, -, @, |, tab, cr, lf, incluso con espacios iniciales)
  if (/^[\s]*[=+\-@|\t\r\n]/.test(str)) {
    str = `'${str}`
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function tasksToCsv(tasks: Task[], projects: Project[]): string {
  const projectById = new Map<string, Project>()
  for (const project of projects) {
    projectById.set(project.id, project)
  }

  const lines = [CSV_HEADER]

  for (const task of tasks) {
    const proyecto = task.projectId ? (projectById.get(task.projectId)?.name ?? '') : ''
    const fields = [
      task.id,
      task.title,
      STATUS_LABEL[task.status],
      PRIORITY_LABEL[task.priority],
      proyecto,
      task.tags.join('; '),
      task.dueAt ?? '',
      task.completedAt ?? '',
      task.estimateMin != null ? String(task.estimateMin) : '',
      String(task.spentMin),
      task.createdAt,
      task.updatedAt,
    ]
    lines.push(fields.map(csvEscape).join(','))
  }

  return lines.join('\r\n')
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([UTF8_BOM, csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
