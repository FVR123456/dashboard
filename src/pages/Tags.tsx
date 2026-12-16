import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  GitMerge,
  List,
  Tag as TagIcon,
  Trash2,
  X,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  SimpleTooltip,
} from '@/components/ui'
import { useAuth, useData, useUi } from '@/hooks'
import { getTagColors, removeTagColor, renameTagColor, setTagColor } from '@/utils/tagColors'
import { mono } from '@/theme'
import {
  PRIORITY_LABEL,
  PROJECT_COLORS,
  STATUS_LABEL,
} from '@/types'

function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase()
}

export function Tags() {
  const { tasks, updateTask, toggleDone } = useData()
  const { openTask } = useUi()
  const { user } = useAuth()
  const uid = user?.id ?? 'local'

  const [colors, setColors] = useState<Record<string, string>>(() => getTagColors(uid))
  const [mergeTarget, setMergeTarget] = useState<Record<string, string>>({})
  const [selectedTag, setSelectedTag] = useState<string | null>(null)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedTag(null)
    }
    if (selectedTag) window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedTag])

  const tagStats = useMemo(() => {
    const counts = new Map<string, number>()
    for (const task of tasks) {
      for (const tag of task.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
  }, [tasks])

  const selectedTagTasks = useMemo(() => {
    if (!selectedTag) return []
    return tasks.filter((t) => t.tags.includes(selectedTag))
  }, [tasks, selectedTag])

  const renameTag = (oldTag: string, rawNewTag: string) => {
    const newTag = normalizeTag(rawNewTag)
    if (!newTag || newTag === oldTag) return
    for (const task of tasks) {
      if (!task.tags.includes(oldTag)) continue
      const next = [...new Set(task.tags.map((t) => (t === oldTag ? newTag : t)))]
      updateTask(task.id, { tags: next })
    }
    renameTagColor(uid, oldTag, newTag)
    setColors(getTagColors(uid))
    if (selectedTag === oldTag) setSelectedTag(newTag)
  }

  const mergeTag = (from: string, into: string) => {
    if (!into || into === from) return
    for (const task of tasks) {
      if (!task.tags.includes(from)) continue
      const next = [...new Set(task.tags.map((t) => (t === from ? into : t)))]
      updateTask(task.id, { tags: next })
    }
    removeTagColor(uid, from)
    setColors(getTagColors(uid))
    setMergeTarget((prev) => {
      const next = { ...prev }
      delete next[from]
      return next
    })
    if (selectedTag === from) setSelectedTag(into)
  }

  const deleteTag = (tag: string) => {
    for (const task of tasks) {
      if (!task.tags.includes(tag)) continue
      updateTask(task.id, { tags: task.tags.filter((t) => t !== tag) })
    }
    removeTagColor(uid, tag)
    setColors(getTagColors(uid))
    if (selectedTag === tag) setSelectedTag(null)
  }

  const pickColor = (tag: string, color: string) => {
    setTagColor(uid, tag, color)
    setColors((prev) => ({ ...prev, [tag]: color }))
  }

  if (tagStats.length === 0) {
    return (
      <div className="space-y-4">
        <Card className="p-8 text-center flex flex-col items-center justify-center">
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-3">
            <TagIcon className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-foreground">Sin etiquetas todavía</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            Las etiquetas aparecen aquí en cuanto las uses en una tarea con #etiqueta.
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-border">
          <div className="flex items-center gap-2">
            <TagIcon className="h-4 w-4 text-muted-foreground" />
            <h1 className="text-base font-semibold tracking-tight text-foreground">Etiquetas</h1>
          </div>
          <span className="text-xs text-muted-foreground">
            {tagStats.length} {tagStats.length === 1 ? 'etiqueta' : 'etiquetas'} registradas
          </span>
        </div>

        <div className="space-y-2">
          {tagStats.map(({ tag, count }) => {
            const otherTags = tagStats.filter((t) => t.tag !== tag).map((t) => t.tag)
            const activeColor = colors[tag] || '#64748B'

            return (
              <div
                key={tag}
                className="flex flex-wrap items-center gap-2 p-2 rounded-lg hover:bg-muted/40 transition-colors border border-transparent hover:border-border/60"
              >
                {/* Selector de color */}
                <div className="flex items-center gap-1">
                  {PROJECT_COLORS.map((c) => (
                    <SimpleTooltip key={c} content="Cambiar color">
                      <button
                        type="button"
                        aria-label={`Color ${c} para ${tag}`}
                        aria-pressed={colors[tag] === c}
                        onClick={() => pickColor(tag, c)}
                        style={{ backgroundColor: c }}
                        className={`w-3.5 h-3.5 rounded-full transition-all cursor-pointer ${
                          colors[tag] === c
                            ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-110 opacity-100'
                            : 'opacity-40 hover:opacity-90 hover:scale-105'
                        }`}
                      />
                    </SimpleTooltip>
                  ))}
                </div>

                {/* Input nombre de etiqueta */}
                <div className="flex-1 min-w-[140px]">
                  <Input
                    defaultValue={tag}
                    onBlur={(e) => renameTag(tag, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur()
                    }}
                    className="h-8 text-xs font-medium"
                  />
                </div>

                {/* Contador de tareas interactivo */}
                <SimpleTooltip content="Ver tareas con esta etiqueta">
                  <Badge
                    variant={selectedTag === tag ? 'default' : 'outline'}
                    onClick={() => setSelectedTag(tag)}
                    style={{ fontFamily: mono }}
                    className="cursor-pointer h-7 px-2.5 font-semibold text-xs tabular-nums select-none hover:bg-primary/15 transition-colors"
                  >
                    {count}
                  </Badge>
                </SimpleTooltip>

                {/* Botón explorador */}
                <SimpleTooltip content="Abrir explorador de tareas">
                  <Button
                    variant={selectedTag === tag ? 'secondary' : 'ghost'}
                    size="icon"
                    onClick={() => setSelectedTag(tag)}
                    aria-label={`Explorar tareas de #${tag}`}
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  >
                    <List className="h-4 w-4" />
                  </Button>
                </SimpleTooltip>

                {/* Selector de fusión */}
                <Select
                  value={mergeTarget[tag] || ''}
                  onValueChange={(v) => setMergeTarget((prev) => ({ ...prev, [tag]: v }))}
                >
                  <SelectTrigger
                    aria-label={`Fusionar ${tag} con otra etiqueta`}
                    className="h-8 w-auto min-w-[150px] text-xs"
                  >
                    <SelectValue placeholder="Fusionar con..." />
                  </SelectTrigger>
                  <SelectContent>
                    {otherTags.map((t) => (
                      <SelectItem key={t} value={t} className="text-xs">
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Botón de fusionar */}
                <SimpleTooltip content="Fusionar etiquetas">
                  <span>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={!mergeTarget[tag]}
                      onClick={() => mergeTag(tag, mergeTarget[tag])}
                      aria-label={`Fusionar ${tag}`}
                      className="h-8 w-8 text-muted-foreground hover:text-foreground disabled:opacity-40"
                    >
                      <GitMerge className="h-4 w-4" />
                    </Button>
                  </span>
                </SimpleTooltip>

                {/* Botón de eliminar */}
                <SimpleTooltip content="Eliminar etiqueta">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteTag(tag)}
                    aria-label={`Eliminar ${tag}`}
                    className="h-8 w-8 text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </SimpleTooltip>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Slide-over Drawer / Panel Explorador de Tareas */}
      <AnimatePresence>
        {selectedTag && (
          <div className="fixed inset-0 z-50 overflow-hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setSelectedTag(null)}
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="fixed inset-y-0 right-0 w-full sm:w-[460px] bg-background border-l border-border p-6 shadow-2xl flex flex-col z-50"
            >
              {/* Cabecera del Panel */}
              <div className="flex items-center gap-2 pb-3">
                <span
                  style={{ backgroundColor: colors[selectedTag] || '#64748B' }}
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                />
                <h2 className="text-base font-bold flex-1 truncate text-foreground">
                  #{selectedTag}
                </h2>
                <Badge variant="secondary" className="font-mono text-xs tabular-nums">
                  {selectedTagTasks.length}{' '}
                  {selectedTagTasks.length === 1 ? 'tarea' : 'tareas'}
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedTag(null)}
                  aria-label="Cerrar panel"
                  className="h-8 w-8 rounded-md"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <Separator className="my-2" />

              {/* Lista de tareas */}
              <div className="flex-1 overflow-y-auto pt-2 space-y-2 pr-0.5">
                {selectedTagTasks.length === 0 ? (
                  <div className="text-center py-10 text-muted-foreground">
                    <p className="font-medium text-sm text-foreground">No hay tareas con esta etiqueta</p>
                    <p className="text-xs mt-1">Añade esta etiqueta a cualquier tarjeta para verla aquí.</p>
                  </div>
                ) : (
                  selectedTagTasks.map((t) => (
                    <Card
                      key={t.id}
                      onClick={() => openTask(t.id)}
                      className="p-3 cursor-pointer hover:border-primary/50 hover:bg-muted/40 transition-colors"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={Boolean(t.completedAt)}
                            onCheckedChange={() => toggleDone(t.id)}
                            aria-label={`Marcar ${t.title} como completada`}
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <p
                            className={`text-sm font-medium leading-snug break-words ${
                              t.completedAt
                                ? 'line-through text-muted-foreground'
                                : 'text-foreground'
                            }`}
                          >
                            {t.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4.5 font-medium">
                              {STATUS_LABEL[t.status]}
                            </Badge>
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4.5 font-medium">
                              {PRIORITY_LABEL[t.priority]}
                            </Badge>
                            {t.dueAt ? (
                              <span className="text-[11px] text-muted-foreground">
                                Vence:{' '}
                                {new Date(t.dueAt).toLocaleDateString('es-ES', {
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
