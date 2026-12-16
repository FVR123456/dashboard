const key = (userId: string) => `dashboard:tagcolors:${userId}`

const colorCache = new Map<string, { raw: string | null; parsed: Record<string, string> }>()

function readColors(userId: string): Record<string, string> {
  try {
    const storageKey = key(userId)
    const raw = localStorage.getItem(storageKey)
    const cached = colorCache.get(storageKey)
    if (cached && cached.raw === raw) {
      return cached.parsed
    }
    if (!raw) {
      const empty: Record<string, string> = {}
      colorCache.set(storageKey, { raw: null, parsed: empty })
      return empty
    }
    const parsed = JSON.parse(raw) as Record<string, string>
    const valid = parsed && typeof parsed === 'object' ? parsed : {}
    colorCache.set(storageKey, { raw, parsed: valid })
    return valid
  } catch {
    return {}
  }
}

function writeColors(userId: string, colors: Record<string, string>) {
  try {
    const storageKey = key(userId)
    const raw = JSON.stringify(colors)
    localStorage.setItem(storageKey, raw)
    colorCache.set(storageKey, { raw, parsed: colors })
  } catch {
    // almacenamiento no disponible, se ignora
  }
}

export function getTagColors(userId: string): Record<string, string> {
  return readColors(userId)
}

export function setTagColor(userId: string, tag: string, color: string): void {
  const colors = { ...readColors(userId), [tag]: color }
  writeColors(userId, colors)
}

export function removeTagColor(userId: string, tag: string): void {
  const current = readColors(userId)
  if (tag in current) {
    const colors = { ...current }
    delete colors[tag]
    writeColors(userId, colors)
  }
}

export function renameTagColor(userId: string, oldTag: string, newTag: string): void {
  const current = readColors(userId)
  if (oldTag in current) {
    const colors = { ...current }
    const color = colors[oldTag]
    delete colors[oldTag]
    colors[newTag] = color
    writeColors(userId, colors)
  }
}

