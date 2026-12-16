import { describe, it, expect } from 'vitest'
import { validateSnapshot } from '../validation'

describe('validateSnapshot', () => {
  it('throws on non-object or missing tasks', () => {
    expect(() => validateSnapshot(null)).toThrow()
    expect(() => validateSnapshot({})).toThrow()
    expect(() => validateSnapshot({ tasks: 'not an array' })).toThrow()
  })

  it('clamps project name to 80 chars and validates fields', () => {
    const longName = 'A'.repeat(120)
    const snap = validateSnapshot({
      tasks: [],
      projects: [{ id: 'p1', name: longName }],
      resources: [],
    })
    expect(snap.projects[0].name.length).toBe(80)
    expect(snap.projects[0].name).toBe('A'.repeat(80))
  })

  it('clamps task title to 300 chars and notes to 10000 chars', () => {
    const longTitle = 'T'.repeat(400)
    const longNotes = 'N'.repeat(25000)
    const snap = validateSnapshot({
      tasks: [{ id: 't1', title: longTitle, notes: longNotes }],
      projects: [],
      resources: [],
    })
    expect(snap.tasks[0].title.length).toBe(300)
    expect(snap.tasks[0].notes.length).toBe(10000)
  })

  it('clamps tags to max 20 items of max 40 chars each', () => {
    const tags = Array.from({ length: 30 }, (_, i) => 'tag_' + i + '_' + 'x'.repeat(50))
    const snap = validateSnapshot({
      tasks: [{ id: 't1', title: 'Task with tags', tags }],
      projects: [],
      resources: [],
    })
    expect(snap.tasks[0].tags.length).toBeLessThanOrEqual(20)
    for (const tag of snap.tasks[0].tags) {
      expect(tag.length).toBeLessThanOrEqual(40)
    }
  })

  it('clamps resource title to 200 chars and workspace to 120 chars', () => {
    const snap = validateSnapshot({
      tasks: [],
      projects: [],
      resources: [
        {
          id: 'r1',
          title: 'R'.repeat(250),
          workspace: 'W'.repeat(150),
          notes: 'X'.repeat(15000),
          url: 'https://idom.com/docs',
        },
      ],
    })
    expect(snap.resources[0].title.length).toBe(200)
    expect(snap.resources[0].workspace.length).toBe(120)
    expect(snap.resources[0].notes.length).toBe(10000)
  })

  it('validates notes and clamps text and invalid projectId', () => {
    const snap = validateSnapshot({
      tasks: [],
      projects: [{ id: 'p1', name: 'Proyecto 1' }],
      resources: [],
      notes: [
        { id: 'n1', projectId: 'p1', text: 'A'.repeat(6000), pinned: true, archived: true, color: '#0284C7' },
        { id: 'n2', projectId: 'missing', text: 'hola' },
      ],
    })
    expect(snap.notes).toHaveLength(2)
    expect(snap.notes![0].text.length).toBe(5000)
    expect(snap.notes![0].projectId).toBe('p1')
    expect(snap.notes![0].archived).toBe(true)
    expect(snap.notes![1].projectId).toBeNull()
  })
})
