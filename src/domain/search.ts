import Fuse, { type IFuseOptions } from 'fuse.js'

const fuseCache = new WeakMap<readonly unknown[], Map<string, Fuse<unknown>>>()

/**
 * Búsqueda difusa tolerante a errores ortográficos, acentos y concordancia parcial.
 * Utiliza fuse.js con caché por referencia de colección para evitar reconstruir el índice en cada pulsación.
 */
export function fuzzyFilter<T>(
  items: T[],
  query: string,
  options: IFuseOptions<T>,
): T[] {
  const trimmed = query.trim()
  if (!trimmed) return items

  const optionsKey = JSON.stringify(options.keys ?? [])
  let byKey = fuseCache.get(items)
  if (!byKey) {
    byKey = new Map()
    fuseCache.set(items, byKey)
  }

  let fuse = byKey.get(optionsKey) as Fuse<T> | undefined
  if (!fuse) {
    fuse = new Fuse(items, {
      threshold: 0.35, // 0 = coincidencia exacta, 1 = todo coincide. 0.35 tolera erratas sin ruido.
      ignoreLocation: true,
      minMatchCharLength: 1,
      shouldSort: true,
      ...options,
    })
    byKey.set(optionsKey, fuse as Fuse<unknown>)
  }

  return fuse.search(trimmed).map((result) => result.item)
}

