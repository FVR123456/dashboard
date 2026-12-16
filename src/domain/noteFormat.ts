export type NoteLine =
  | { kind: 'check'; index: number; checked: boolean; text: string }
  | { kind: 'text'; index: number; text: string }

const CHECK_RE = /^(\s*[-*]\s*)\[([ xX])\]\s+(.*)$/

export function parseNoteLines(text: string): NoteLine[] {
  return text.split('\n').map((raw, index) => {
    const match = CHECK_RE.exec(raw)
    if (match) {
      return {
        kind: 'check',
        index,
        checked: match[2].toLowerCase() === 'x',
        text: match[3],
      }
    }
    return { kind: 'text', index, text: raw }
  })
}

export function toggleChecklistLine(text: string, lineIndex: number): string {
  const lines = text.split('\n')
  const line = lines[lineIndex]
  if (line === undefined) return text
  const match = CHECK_RE.exec(line)
  if (!match) return text
  const nextMark = match[2].toLowerCase() === 'x' ? ' ' : 'x'
  lines[lineIndex] = `${match[1]}[${nextMark}] ${match[3]}`
  return lines.join('\n')
}
