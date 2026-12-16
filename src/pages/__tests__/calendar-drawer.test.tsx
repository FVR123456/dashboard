import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const draggable = vi.hoisted(() => vi.fn())
vi.mock('@dnd-kit/core', async (importOriginal) => {
  const original = await importOriginal<typeof import('@dnd-kit/core')>()
  return { ...original, useDraggable: draggable }
})
vi.mock('@/hooks', () => ({
  useData: () => ({
    tasks: [{ id: 'unscheduled', title: 'Unscheduled test task', dueAt: null, completedAt: null, parentId: null }],
    projects: [],
    updateTask: vi.fn(),
  }),
  useUi: () => ({ openTask: vi.fn() }),
}))
vi.mock('@/components/tasks/QuickAdd', () => ({ QuickAdd: () => null }))

import { Calendar } from '../Calendar'

describe('calendar unscheduled drawer', () => {
  it('does not render or register unscheduled draggables initially', () => {
    draggable.mockClear()
    const html = renderToStaticMarkup(<Calendar />)
    expect(html).not.toContain('unscheduled-drawer-panel')
    expect(html).not.toContain('Unscheduled test task')
    expect(draggable).not.toHaveBeenCalled()
  })
})
