import Fuse, { type IFuseOptions } from 'fuse.js'

/**
 * Búsqueda difusa tolerante a errores ortográficos, acentos y concordancia parcial.
 * Utiliza fuse.js para ordenar los resultados por relevancia y proximidad fonética/lexical.
 */
export function fuzzyFilter<T>(
  items: T[],
  query: string,
  options: IFuseOptions<T>,
): T[] {
  const trimmed = query.trim()
  if (!trimmed) return items

  const fuse = new Fuse(items, {
    threshold: 0.35, // 0 = coincidencia exacta, 1 = todo coincide. 0.35 tolera erratas sin ruido.
    ignoreLocation: true,
    minMatchCharLength: 1,
    shouldSort: true,
    ...options,
  })

  return fuse.search(trimmed).map((result) => result.item)
}
