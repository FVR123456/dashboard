import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  BarChart2,
  BookOpen,
  Check,
  Copy,
  Database,
  ExternalLink,
  FileText,
  Folder,
  GitBranch,
  Layers,
  LayoutGrid,
  Link as LinkIcon,
  List,
  Pencil,
  Pin,
  Plus,
  Search,
  Share2,
  Trash2,
  Zap,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SimpleTooltip,
  Textarea,
} from '@/components/ui'
import { useData } from '@/hooks'
import { fmt } from '@/utils/dates'
import {
  detectKindFromUrl,
  extractDomain,
  getPlatformBadge,
  sanitizeHttpUrl,
  type PlatformBadge,
} from '@/utils/urls'
import { RESOURCE_LABEL, type Resource, type ResourceKind } from '@/types'
import { mono } from '@/theme'

export { detectKindFromUrl, extractDomain, getPlatformBadge, sanitizeHttpUrl, type PlatformBadge }

const KIND_ICON: Record<ResourceKind, React.ComponentType<{ className?: string }>> = {
  report: BarChart2,
  notebook: BookOpen,
  pipeline: GitBranch,
  lakehouse: Database,
  link: LinkIcon,
  note: FileText,
}

const KIND_COLOR: Record<ResourceKind, string> = {
  report: '#d97706', // amber-600
  notebook: '#2563eb', // blue-600
  pipeline: '#0d9488', // teal-600
  lakehouse: '#4f46e5', // indigo-600
  link: '#64748b', // slate-500
  note: '#0284c7', // sky-600
}

const emptyDraft = (): Partial<Resource> => ({
  kind: 'link',
  title: '',
  url: '',
  workspace: '',
  notes: '',
  pinned: false,
})

export function Links() {
  const { resources, addResource, updateResource, deleteResource } = useData()
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<ResourceKind | 'all'>('all')
  const [editing, setEditing] = useState<Resource | null>(null)
  const [draft, setDraft] = useState<Partial<Resource>>(emptyDraft)
  const [open, setOpen] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    return (localStorage.getItem('links_view_mode') as 'grid' | 'list') || 'grid'
  })
  const [groupByWorkspace, setGroupByWorkspace] = useState<boolean>(() => {
    return localStorage.getItem('links_group_ws') === 'true'
  })
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleCopy = (e: React.MouseEvent, id: string, url: string) => {
    e.stopPropagation()
    if (!url) return
    navigator.clipboard.writeText(url)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return resources
      .filter((r) => (kindFilter === 'all' ? true : r.kind === kindFilter))
      .filter((r) =>
        q
          ? r.title.toLowerCase().includes(q) ||
            r.workspace.toLowerCase().includes(q) ||
            r.notes.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.title.localeCompare(b.title, 'es'))
  }, [resources, query, kindFilter])

  const quickAccess = useMemo(() => {
    return [...resources]
      .filter((r) => Boolean(r.url))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
        if (a.lastOpenedAt && b.lastOpenedAt) return b.lastOpenedAt.localeCompare(a.lastOpenedAt)
        if (a.lastOpenedAt) return -1
        if (b.lastOpenedAt) return 1
        return 0
      })
      .slice(0, 6)
  }, [resources])

  const grouped = useMemo(() => {
    if (!groupByWorkspace) return null
    const map = new Map<string, Resource[]>()
    for (const r of filtered) {
      const ws = r.workspace?.trim() || 'General'
      if (!map.has(ws)) map.set(ws, [])
      map.get(ws)!.push(r)
    }
    return [...map.entries()]
  }, [filtered, groupByWorkspace])

  const startNew = () => {
    setEditing(null)
    setDraft(emptyDraft())
    setOpen(true)
  }

  const startEdit = (r: Resource) => {
    setEditing(r)
    setDraft({ ...r })
    setOpen(true)
  }

  const save = () => {
    if (!draft.title?.trim()) return
    const rawUrl = draft.url?.trim() || ''
    const safeUrl = rawUrl ? sanitizeHttpUrl(rawUrl) : ''
    const payload = { ...draft, title: draft.title.trim(), url: safeUrl }
    if (editing) updateResource(editing.id, payload)
    else addResource(payload)
    setOpen(false)
  }

  const renderCard = (r: Resource) => {
    const color = KIND_COLOR[r.kind]
    const safeUrl = sanitizeHttpUrl(r.url)
    const domain = extractDomain(safeUrl)
    const platform = getPlatformBadge(safeUrl)
    const accentColor = platform?.color ?? color
    const IconComp = KIND_ICON[r.kind]

    return (
      <motion.div
        key={r.id}
        whileHover={{ y: -3, scale: 1.008 }}
        whileTap={{ scale: 0.99 }}
        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        className="flex flex-col h-full"
      >
        <Card className="group relative flex flex-col h-full p-4 gap-3 bg-card border-border hover:border-border/80 hover:shadow-lg transition-all duration-200">
          <div className="flex items-start gap-3">
            {/* Ícono de tipo de recurso */}
            <div
              style={{
                color,
                backgroundColor: `${color}18`,
                borderColor: `${color}35`,
              }}
              className="flex items-center justify-center w-9 h-9 rounded-lg border shrink-0 shadow-xs"
            >
              <IconComp className="h-4 w-4" />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-sm leading-snug text-foreground truncate" title={r.title}>
                {r.title}
              </h3>

              {/* Insignias de categoría y plataforma */}
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span
                  style={{
                    color,
                    backgroundColor: `${color}14`,
                    borderColor: `${color}30`,
                  }}
                  className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded border"
                >
                  {RESOURCE_LABEL[r.kind]}
                </span>

                {platform ? (
                  <span
                    style={{
                      color: platform.color,
                      backgroundColor: `${platform.color}14`,
                      borderColor: `${platform.color}35`,
                    }}
                    className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded border"
                  >
                    {platform.name}
                  </span>
                ) : null}

                {r.workspace ? (
                  <Badge variant="outline" className="text-[10px] font-medium px-1.5 py-0 text-muted-foreground">
                    {r.workspace}
                  </Badge>
                ) : null}

                {domain ? (
                  <span className="text-[11px] text-muted-foreground truncate">
                    · {domain}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Acción de fijar */}
            <SimpleTooltip content={r.pinned ? 'Quitar de fijados' : 'Fijar en Hoy'}>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => updateResource(r.id, { pinned: !r.pinned })}
                aria-label={r.pinned ? 'Quitar de fijados' : 'Fijar'}
                className={`h-7 w-7 rounded-md transition-colors ${
                  r.pinned
                    ? 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/20'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Pin className={`h-3.5 w-3.5 ${r.pinned ? 'fill-amber-500' : ''}`} />
              </Button>
            </SimpleTooltip>
          </div>

          {r.notes ? (
            <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
              {r.notes}
            </p>
          ) : null}

          <div className="flex-1" />

          {/* Acciones inferiores: Abrir, Copiar, Editar, Eliminar */}
          <div className="flex items-center gap-1.5 pt-1 border-t border-border/40">
            {safeUrl ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  className="h-7 text-xs font-semibold px-2.5 gap-1 text-foreground hover:border-primary/50 hover:bg-primary/5 transition-colors"
                >
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => updateResource(r.id, { lastOpenedAt: new Date().toISOString() })}
                  >
                    Abrir
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                </Button>

                <SimpleTooltip content={copiedId === r.id ? '¡Copiado!' : 'Copiar enlace'}>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => handleCopy(e, r.id, safeUrl)}
                    aria-label="Copiar enlace"
                    className={`h-7 w-7 rounded-md transition-colors ${
                      copiedId === r.id
                        ? 'text-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/20'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {copiedId === r.id ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </SimpleTooltip>
              </>
            ) : (
              <span className="text-xs text-muted-foreground">Sin enlace</span>
            )}

            <div className="flex-1" />

            {r.lastOpenedAt ? (
              <span className="text-[11px] text-muted-foreground pr-1" style={{ fontFamily: mono }}>
                {fmt(r.lastOpenedAt, 'd MMM')}
              </span>
            ) : null}

            <div className="flex items-center gap-0.5 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
              <SimpleTooltip content="Editar">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => startEdit(r)}
                  aria-label={`Editar ${r.title}`}
                  className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              </SimpleTooltip>

              <SimpleTooltip content="Eliminar">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteResource(r.id)}
                  aria-label={`Eliminar ${r.title}`}
                  className="h-7 w-7 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </SimpleTooltip>
            </div>
          </div>
        </Card>
      </motion.div>
    )
  }

  const renderRow = (r: Resource) => {
    const color = KIND_COLOR[r.kind]
    const safeUrl = sanitizeHttpUrl(r.url)
    const domain = extractDomain(safeUrl)
    const platform = getPlatformBadge(safeUrl)
    const IconComp = KIND_ICON[r.kind]

    return (
      <Card
        key={r.id}
        className="group flex items-center gap-3 p-2.5 bg-card border-border hover:border-border/80 hover:shadow-sm transition-all"
      >
        <div
          style={{
            color,
            backgroundColor: `${color}18`,
            borderColor: `${color}35`,
          }}
          className="flex items-center justify-center w-8 h-8 rounded-md border shrink-0"
        >
          <IconComp className="h-3.5 w-3.5" />
        </div>

        <div className="min-w-0 flex-1 sm:max-w-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-xs text-foreground truncate" title={r.title}>
              {r.title}
            </span>
            {platform ? (
              <span
                style={{
                  color: platform.color,
                  backgroundColor: `${platform.color}14`,
                  borderColor: `${platform.color}35`,
                }}
                className="inline-flex items-center text-[9px] font-bold px-1 rounded border shrink-0"
              >
                {platform.name}
              </span>
            ) : null}
          </div>
          {domain ? (
            <span className="text-[11px] text-muted-foreground truncate block">
              {domain}
            </span>
          ) : null}
        </div>

        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          <span
            style={{
              color,
              backgroundColor: `${color}14`,
              borderColor: `${color}30`,
            }}
            className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded border"
          >
            {RESOURCE_LABEL[r.kind]}
          </span>
          {r.workspace ? (
            <Badge variant="outline" className="text-[10px] font-medium text-muted-foreground">
              {r.workspace}
            </Badge>
          ) : null}
        </div>

        {r.notes ? (
          <span className="hidden lg:block flex-1 text-xs text-muted-foreground truncate max-w-md">
            {r.notes}
          </span>
        ) : (
          <div className="hidden lg:block flex-1" />
        )}

        {r.lastOpenedAt ? (
          <span className="hidden sm:inline-block text-[11px] text-muted-foreground shrink-0" style={{ fontFamily: mono }}>
            {fmt(r.lastOpenedAt, 'd MMM')}
          </span>
        ) : null}

        <div className="flex items-center gap-1 ml-auto shrink-0">
          {safeUrl ? (
            <>
              <SimpleTooltip content={copiedId === r.id ? '¡Copiado!' : 'Copiar enlace'}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => handleCopy(e, r.id, safeUrl)}
                  aria-label="Copiar enlace"
                  className={`h-7 w-7 rounded-md transition-colors ${
                    copiedId === r.id
                      ? 'text-emerald-500 bg-emerald-500/10'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {copiedId === r.id ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </SimpleTooltip>

              <Button
                variant="outline"
                size="sm"
                asChild
                className="h-7 text-xs font-semibold px-2.5 gap-1 text-foreground hover:border-primary/50"
              >
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => updateResource(r.id, { lastOpenedAt: new Date().toISOString() })}
                >
                  Abrir
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </a>
              </Button>
            </>
          ) : null}

          <SimpleTooltip content={r.pinned ? 'Quitar de fijados' : 'Fijar en Hoy'}>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => updateResource(r.id, { pinned: !r.pinned })}
              aria-label={r.pinned ? 'Quitar de fijados' : 'Fijar'}
              className={`h-7 w-7 rounded-md transition-colors ${
                r.pinned
                  ? 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/20'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Pin className={`h-3.5 w-3.5 ${r.pinned ? 'fill-amber-500' : ''}`} />
            </Button>
          </SimpleTooltip>

          <div className="flex items-center gap-0.5 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
            <SimpleTooltip content="Editar">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => startEdit(r)}
                aria-label={`Editar ${r.title}`}
                className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            </SimpleTooltip>

            <SimpleTooltip content="Eliminar">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => deleteResource(r.id)}
                aria-label={`Eliminar ${r.title}`}
                className="h-7 w-7 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </SimpleTooltip>
          </div>
        </div>
      </Card>
    )
  }

  const renderItems = (items: Resource[]) => {
    return (
      <AnimatePresence mode="wait">
        {viewMode === 'list' ? (
          <motion.div
            key="list"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-1.5"
          >
            {items.map((r) => renderRow(r))}
          </motion.div>
        ) : (
          <motion.div
            key="grid"
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.16 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5"
          >
            {items.map((r) => renderCard(r))}
          </motion.div>
        )}
      </AnimatePresence>
    )
  }

  return (
    <div className="space-y-4">
      {/* Barra de Filtros y Vistas */}
      <Card className="p-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Búsqueda */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar enlace, herramienta, proyecto o nota..."
              className="pl-9 h-9 text-xs"
            />
          </div>

          {/* Filtro por tipo */}
          <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-muted/40">
            <button
              type="button"
              onClick={() => setKindFilter('all')}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors font-medium ${
                kindFilter === 'all'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Todo
            </button>
            {(Object.keys(RESOURCE_LABEL) as ResourceKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`px-2 py-1 text-xs rounded-md transition-colors font-medium ${
                  kindFilter === k
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {RESOURCE_LABEL[k]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Toggle de Cuadrícula / Lista */}
            <div className="flex items-center rounded-lg border border-border p-0.5 bg-muted/40">
              <SimpleTooltip content="Vista Cuadrícula">
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('grid')
                    localStorage.setItem('links_view_mode', 'grid')
                  }}
                  aria-label="Vista Cuadrícula"
                  className={`p-1.5 rounded-md transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip content="Vista Lista Compacta">
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('list')
                    localStorage.setItem('links_view_mode', 'list')
                  }}
                  aria-label="Vista Lista"
                  className={`p-1.5 rounded-md transition-colors ${
                    viewMode === 'list'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </SimpleTooltip>
            </div>

            {/* Agrupar por Categoría */}
            <SimpleTooltip content={groupByWorkspace ? 'Ver sin agrupar' : 'Agrupar por categoría o espacio'}>
              <Button
                variant={groupByWorkspace ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => {
                  const next = !groupByWorkspace
                  setGroupByWorkspace(next)
                  localStorage.setItem('links_group_ws', String(next))
                }}
                className="h-8 gap-1.5 text-xs px-2.5"
              >
                <Layers className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Categoría</span>
              </Button>
            </SimpleTooltip>

            {/* Añadir */}
            <Button onClick={startNew} size="sm" className="h-8 gap-1 text-xs shrink-0 font-medium">
              <Plus className="h-4 w-4" />
              Añadir
            </Button>
          </div>
        </div>
      </Card>

      {/* Cinta de Accesos Rápidos */}
      {quickAccess.length > 0 ? (
        <Card className="p-2.5 bg-card/60 backdrop-blur-xs">
          <div className="flex items-center gap-2 overflow-x-auto py-0.5 scrollbar-none">
            <div className="flex items-center gap-1 text-amber-500 shrink-0 mr-1">
              <Zap className="h-3.5 w-3.5 fill-amber-500" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Rápidos
              </span>
            </div>
            {quickAccess.map((r) => {
              const color = KIND_COLOR[r.kind]
              const IconComp = KIND_ICON[r.kind]
              const safeUrl = sanitizeHttpUrl(r.url)

              return (
                <a
                  key={r.id}
                  href={safeUrl || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => updateResource(r.id, { lastOpenedAt: new Date().toISOString() })}
                  style={{
                    backgroundColor: `${color}12`,
                    borderColor: `${color}35`,
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium text-foreground hover:bg-muted/80 transition-colors shrink-0"
                >
                  <span style={{ color }}>
                    <IconComp className="h-3.5 w-3.5" />
                  </span>
                  <span>{r.title}</span>
                </a>
              )
            })}
          </div>
        </Card>
      ) : null}

      {/* Estados Vacíos o Listado */}
      {resources.length === 0 ? (
        <Card className="p-10 text-center flex flex-col items-center justify-center">
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-3">
            <Share2 className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-foreground">Tu hub de accesos y recursos</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md">
            Guarda aquí los accesos, herramientas y recursos que abres a diario: dashboards, portales corporativos, documentación, notebooks o sistemas clave.
          </p>
          <Button onClick={startNew} className="mt-4 gap-1.5 font-medium" size="sm">
            <Plus className="h-4 w-4" />
            Añadir el primero
          </Button>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center flex flex-col items-center justify-center">
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-muted text-muted-foreground mb-3">
            <Search className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-foreground">Sin resultados con estos filtros</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md">
            {query
              ? `No se encontraron recursos que coincidan con "${query}". Intenta ajustar la búsqueda o los filtros.`
              : 'No se encontraron recursos para la categoría seleccionada.'}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setQuery('')
              setKindFilter('all')
            }}
            className="mt-4 gap-1.5 text-xs"
            size="sm"
          >
            <Search className="h-3.5 w-3.5" />
            Limpiar filtros
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {filtered.length} {filtered.length === 1 ? 'acceso' : 'accesos'}
            </span>
          </div>

          {groupByWorkspace && grouped ? (
            <div className="space-y-6">
              {grouped.map(([workspaceName, wsItems]) => (
                <div key={workspaceName} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Folder className="h-4 w-4 text-muted-foreground" />
                    <h2 className="text-sm font-bold text-foreground">{workspaceName}</h2>
                    <Badge variant="secondary" className="font-mono text-xs tabular-nums h-5 px-1.5">
                      {wsItems.length}
                    </Badge>
                  </div>
                  {renderItems(wsItems)}
                </div>
              ))}
            </div>
          ) : (
            renderItems(filtered)
          )}
        </div>
      )}

      {/* Modal / Dialog de Añadir / Editar Acceso */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              {editing ? 'Editar acceso' : 'Nuevo acceso'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Título <span className="text-destructive">*</span>
              </label>
              <Input
                placeholder="ej. Portal Corporativo, Looker Studio, Figma..."
                value={draft.title ?? ''}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Tipo</label>
                <Select
                  value={draft.kind ?? 'link'}
                  onValueChange={(v) => setDraft({ ...draft, kind: v as ResourceKind })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(RESOURCE_LABEL) as ResourceKind[]).map((k) => (
                      <SelectItem key={k} value={k}>
                        {RESOURCE_LABEL[k]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Espacio / Proyecto / Entorno
                </label>
                <Input
                  value={draft.workspace ?? ''}
                  onChange={(e) => setDraft({ ...draft, workspace: e.target.value })}
                  placeholder="ej. General, Operaciones..."
                />
              </div>
            </div>

            {/* Sugerencias rápidas de categorías */}
            <div className="space-y-1.5">
              <span className="text-[11px] text-muted-foreground block">
                Categorías sugeridas:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'General',
                  'Proyectos',
                  'Operaciones',
                  'Herramientas',
                  'Finanzas',
                  'Documentación',
                  'Clientes',
                  'Sistemas',
                ].map((sug) => (
                  <Badge
                    key={sug}
                    variant={draft.workspace === sug ? 'default' : 'outline'}
                    onClick={() => setDraft({ ...draft, workspace: sug })}
                    className="cursor-pointer text-xs h-6 px-2 hover:bg-primary/20 transition-colors"
                  >
                    {sug}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">URL</label>
              <Input
                type="url"
                placeholder="https://..."
                value={draft.url ?? ''}
                onChange={(e) => {
                  const val = e.target.value
                  const suggestedKind = detectKindFromUrl(val)
                  if (suggestedKind && (!editing || draft.kind === 'link')) {
                    setDraft({ ...draft, url: val, kind: suggestedKind })
                  } else {
                    setDraft({ ...draft, url: val })
                  }
                }}
              />
              {draft.url && detectKindFromUrl(draft.url) ? (
                <span className="text-[11px] text-muted-foreground block">
                  Sugerencia: detectado como {RESOURCE_LABEL[detectKindFromUrl(draft.url)!]}
                </span>
              ) : null}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Notas y descripción</label>
              <Textarea
                rows={3}
                value={draft.notes ?? ''}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                placeholder="ej. Atajos, notas de acceso, horario de refresco, credenciales o instrucciones de uso..."
                className="text-xs min-h-[70px] resize-y"
              />
            </div>

            <Button
              type="button"
              variant={draft.pinned ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setDraft({ ...draft, pinned: !draft.pinned })}
              className={`gap-1.5 text-xs ${draft.pinned ? 'text-amber-500 font-semibold' : ''}`}
            >
              <Pin className={`h-3.5 w-3.5 ${draft.pinned ? 'fill-amber-500' : ''}`} />
              {draft.pinned ? 'Fijado en Hoy' : 'Fijar en Hoy'}
            </Button>
          </div>

          <DialogFooter className="flex sm:justify-between items-center gap-2 pt-2 border-t border-border/50">
            {editing ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  deleteResource(editing.id)
                  setOpen(false)
                }}
                className="text-destructive hover:bg-destructive/10 gap-1 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar
              </Button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)} className="text-xs">
                Cancelar
              </Button>
              <Button
                size="sm"
                onClick={save}
                disabled={!draft.title?.trim()}
                className="text-xs font-medium"
              >
                Guardar
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <p className="text-xs text-muted-foreground">
        Consejo: fija tus 3 o 4 accesos o herramientas principales para tenerlos a mano directamente en tu pantalla{' '}
        <span className="font-semibold text-primary">Hoy</span> y en la paleta de comandos (Ctrl+K).
      </p>
    </div>
  )
}
