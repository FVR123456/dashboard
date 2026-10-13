import { useCallback, useEffect, useState } from 'react'

export interface CardLink {
  id: string
  title: string
  url: string
}

export interface CardMetadata {
  coverColor?: string | null
  links?: CardLink[]
}

export const TRELLO_COVER_COLORS = [
  { name: 'Teal', value: '#0F766E' },
  { name: 'Verde', value: '#16A34A' },
  { name: 'Azul', value: '#2563EB' },
  { name: 'Indigo', value: '#4F46E5' },
  { name: 'Púrpura', value: '#9333EA' },
  { name: 'Rosa', value: '#E11D48' },
  { name: 'Naranja', value: '#EA580C' },
  { name: 'Ámbar', value: '#D97706' },
  { name: 'Pizarra', value: '#475569' },
] as const

const META_EVENT = 'dashboard:cardmeta:updated'
const LABELS_MODE_EVENT = 'dashboard:labelsmode:updated'

const metaStorageKey = (userId: string) => `dashboard:cardmeta:${userId}`
const labelsModeStorageKey = () => 'dashboard:board:labels_mode'

function readAllMeta(userId: string): Record<string, CardMetadata> {
  try {
    const raw = localStorage.getItem(metaStorageKey(userId))
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, CardMetadata>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeAllMeta(userId: string, data: Record<string, CardMetadata>) {
  try {
    localStorage.setItem(metaStorageKey(userId), JSON.stringify(data))
    window.dispatchEvent(new CustomEvent(META_EVENT))
  } catch {
    // ignorar error de cuota o inaccesibilidad
  }
}

export function getCardCover(userId: string, cardId: string): string | null {
  const all = readAllMeta(userId)
  return all[cardId]?.coverColor ?? null
}

export function setCardCover(userId: string, cardId: string, color: string | null): void {
  const all = readAllMeta(userId)
  if (!all[cardId]) {
    all[cardId] = {}
  }
  if (color) {
    all[cardId].coverColor = color
  } else {
    delete all[cardId].coverColor
    if (Object.keys(all[cardId]).length === 0) {
      delete all[cardId]
    }
  }
  writeAllMeta(userId, all)
}

export function getCardLinks(userId: string, cardId: string): CardLink[] {
  const all = readAllMeta(userId)
  return all[cardId]?.links ?? []
}

export function addCardLink(userId: string, cardId: string, link: CardLink): void {
  const all = readAllMeta(userId)
  if (!all[cardId]) all[cardId] = {}
  const current = all[cardId].links ?? []
  all[cardId].links = [...current, link]
  writeAllMeta(userId, all)
}

export function removeCardLink(userId: string, cardId: string, linkId: string): void {
  const all = readAllMeta(userId)
  if (!all[cardId]?.links) return
  all[cardId].links = all[cardId].links.filter((l) => l.id !== linkId)
  if (all[cardId].links.length === 0) delete all[cardId].links
  if (Object.keys(all[cardId]).length === 0) delete all[cardId]
  writeAllMeta(userId, all)
}

/** Hook reactivo para obtener y actualizar los metadatos de una tarjeta */
export function useCardMeta(userId: string, cardId: string) {
  const [meta, setMeta] = useState<CardMetadata>(() => {
    const all = readAllMeta(userId)
    return all[cardId] ?? {}
  })

  useEffect(() => {
    const reload = () => {
      const all = readAllMeta(userId)
      setMeta(all[cardId] ?? {})
    }
    reload()
    window.addEventListener(META_EVENT, reload)
    window.addEventListener('storage', reload)
    return () => {
      window.removeEventListener(META_EVENT, reload)
      window.removeEventListener('storage', reload)
    }
  }, [userId, cardId])

  const setCover = useCallback(
    (color: string | null) => {
      setCardCover(userId, cardId, color)
    },
    [userId, cardId],
  )

  const addLink = useCallback(
    (link: Omit<CardLink, 'id'>) => {
      const id = 'link_' + Math.random().toString(36).substring(2, 9)
      addCardLink(userId, cardId, { ...link, id })
    },
    [userId, cardId],
  )

  const removeLink = useCallback(
    (linkId: string) => {
      removeCardLink(userId, cardId, linkId)
    },
    [userId, cardId],
  )

  return {
    coverColor: meta.coverColor ?? null,
    links: meta.links ?? [],
    setCover,
    addLink,
    removeLink,
  }
}

/** Modo de visualización de etiquetas: 'expanded' muestra nombre, 'compact' solo barra de color */
export type LabelsMode = 'expanded' | 'compact'

export function getLabelsMode(): LabelsMode {
  try {
    return (localStorage.getItem(labelsModeStorageKey()) as LabelsMode) || 'expanded'
  } catch {
    return 'expanded'
  }
}

export function setLabelsMode(mode: LabelsMode): void {
  try {
    localStorage.setItem(labelsModeStorageKey(), mode)
    window.dispatchEvent(new CustomEvent(LABELS_MODE_EVENT))
  } catch {
    // ignorar
  }
}

export function useLabelsMode(): [LabelsMode, (mode: LabelsMode) => void] {
  const [mode, setModeState] = useState<LabelsMode>(() => getLabelsMode())

  useEffect(() => {
    const handler = () => {
      setModeState(getLabelsMode())
    }
    window.addEventListener(LABELS_MODE_EVENT, handler)
    return () => window.removeEventListener(LABELS_MODE_EVENT, handler)
  }, [])

  const setMode = useCallback((newMode: LabelsMode) => {
    setLabelsMode(newMode)
  }, [])

  return [mode, setMode]
}
