const key = (userId: string) => `dashboard:tagcolors:${userId}`

function readColors(userId: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(key(userId))
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, string>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeColors(userId: string, colors: Record<string, string>) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(colors))
  } catch {
    // almacenamiento no disponible, se ignora
  }
}

export function getTagColors(userId: string): Record<string, string> {
  return readColors(userId)
}

export function setTagColor(userId: string, tag: string, color: string): void {
  const colors = readColors(userId)
  colors[tag] = color
  writeColors(userId, colors)
}

export function removeTagColor(userId: string, tag: string): void {
  const colors = readColors(userId)
  if (tag in colors) {
    delete colors[tag]
    writeColors(userId, colors)
  }
}

export function renameTagColor(userId: string, oldTag: string, newTag: string): void {
  const colors = readColors(userId)
  if (oldTag in colors) {
    const color = colors[oldTag]
    delete colors[oldTag]
    colors[newTag] = color
    writeColors(userId, colors)
  }
}
