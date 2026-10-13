import type { Project, Task } from '@/types'

const MAX_SLUG_LENGTH = 50

export function slugify(text: string): string {
  const normalized = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')

  if (normalized.length <= MAX_SLUG_LENGTH) return normalized

  const truncated = normalized.slice(0, MAX_SLUG_LENGTH)
  const lastDash = truncated.lastIndexOf('-')
  const trimmed = lastDash > 0 ? truncated.slice(0, lastDash) : truncated
  return trimmed.replace(/-+$/, '')
}

export function taskBranchSlug(task: Task, project: Project | null): string {
  const prefix = project ? slugify(project.name) : 'tarea'
  const titleSlug = slugify(task.title)
  const idSlug = task.id.replace(/[-_]+$/, '')
  return `${prefix}/${idSlug}-${titleSlug}`
}

export function taskCommitMessage(task: Task): string {
  return `${task.title} (#${task.id})`
}
