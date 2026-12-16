import { describe, it, expect } from 'vitest'
import { parseNoteLines, toggleChecklistLine } from '../noteFormat'

describe('noteFormat', () => {
  it('parses checklist and plain text lines', () => {
    const parsed = parseNoteLines('Credenciales\n- [ ] revisar logs\n- [x] probar API')
    expect(parsed).toEqual([
      { kind: 'text', index: 0, text: 'Credenciales' },
      { kind: 'check', index: 1, checked: false, text: 'revisar logs' },
      { kind: 'check', index: 2, checked: true, text: 'probar API' },
    ])
  })

  it('toggles a specific checklist line without altering others', () => {
    const src = 'Nota\n- [ ] uno\n- [x] dos'
    expect(toggleChecklistLine(src, 1)).toBe('Nota\n- [x] uno\n- [x] dos')
    expect(toggleChecklistLine(src, 2)).toBe('Nota\n- [ ] uno\n- [ ] dos')
    expect(toggleChecklistLine(src, 0)).toBe(src)
  })
})
