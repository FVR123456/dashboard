import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { SimpleTooltip } from '@/components/ui/tooltip'
import { Check, Copy, Trash2, Palette } from 'lucide-react'
import { useAuth, useData } from '@/hooks'
import { TRELLO_COVER_COLORS, useCardMeta } from '@/domain/cardMeta'
import { PRIORITY_COLOR, STATUS_COLOR } from '@/theme'
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, type Priority, type Task, type TaskStatus } from '@/types'

interface Props {
  task: Task
  open: boolean
  onClose: () => void
}

export function CardQuickEdit({ task, open, onClose }: Props) {
  const { user } = useAuth()
  const uid = user?.id ?? 'local'
  const { updateTask, duplicateTask, deleteTask } = useData()
  const { coverColor, setCover } = useCardMeta(uid, task.id)

  const [title, setTitle] = useState(task.title)
  const [showColorPicker, setShowColorPicker] = useState(false)

  useEffect(() => {
    if (open) {
      setTitle(task.title)
      setShowColorPicker(false)
    }
  }, [open, task.title])

  if (!open) return null

  const handleSave = () => {
    if (title.trim() && title.trim() !== task.title) {
      updateTask(task.id, { title: title.trim() })
    }
    onClose()
  }

  const handleStatusChange = (status: TaskStatus) => {
    updateTask(task.id, {
      status,
      completedAt: status === 'done' ? new Date().toISOString() : null,
    })
    onClose()
  }

  const handlePriorityChange = (priority: Priority) => {
    updateTask(task.id, { priority })
  }

  const handleDuplicate = () => {
    duplicateTask(task.id)
    onClose()
  }

  const handleDelete = () => {
    deleteTask(task.id)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="max-w-md p-0 overflow-hidden gap-0 border-border bg-card">
        {coverColor ? (
          <div
            className="h-8 w-full"
            style={{ backgroundColor: coverColor }}
          />
        ) : null}

        <div className="p-4 flex flex-col gap-4">
          <DialogHeader className="flex flex-row items-center justify-between space-y-0 text-left">
            <DialogTitle className="text-sm font-semibold">
              Edición rápida
            </DialogTitle>
          </DialogHeader>

          <Textarea
            autoFocus
            rows={3}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSave()
              }
              if (e.key === 'Escape') onClose()
            }}
            placeholder="Título de la tarjeta..."
            className="resize-none bg-background p-2.5"
          />

          <Button onClick={handleSave} disabled={!title.trim()} className="w-full">
            Guardar
          </Button>

          <Separator />

          {/* Estado / Columna */}
          <div>
            <span className="block text-xs font-semibold text-muted-foreground mb-1.5">
              Mover a lista
            </span>
            <div className="flex flex-wrap gap-1.5">
              {STATUSES.map((st) => {
                const isCurrent = task.status === st
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleStatusChange(st)}
                    style={{
                      borderColor: STATUS_COLOR[st],
                      backgroundColor: isCurrent ? STATUS_COLOR[st] : 'transparent',
                      color: isCurrent ? '#fff' : STATUS_COLOR[st],
                    }}
                    className="text-xs py-1 px-2.5 rounded-md border font-medium transition-colors hover:opacity-90"
                  >
                    {STATUS_LABEL[st]}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Prioridad */}
          <div>
            <span className="block text-xs font-semibold text-muted-foreground mb-1.5">
              Prioridad
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PRIORITIES.map((pr) => {
                const isCurrent = task.priority === pr
                return (
                  <button
                    key={pr}
                    type="button"
                    onClick={() => handlePriorityChange(pr)}
                    style={{
                      borderColor: PRIORITY_COLOR[pr],
                      backgroundColor: isCurrent ? PRIORITY_COLOR[pr] : 'transparent',
                      color: isCurrent ? '#fff' : PRIORITY_COLOR[pr],
                    }}
                    className="text-xs py-1 px-2.5 rounded-md border font-medium transition-colors hover:opacity-90"
                  >
                    {PRIORITY_LABEL[pr]}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Portada */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-muted-foreground">
                Portada (Color)
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowColorPicker((v) => !v)}
                className="h-6 px-2 text-xs gap-1"
              >
                <Palette className="h-3.5 w-3.5" />
                {showColorPicker ? 'Ocultar' : 'Elegir'}
              </Button>
            </div>

            {showColorPicker ? (
              <div className="flex flex-wrap gap-2 mt-1.5">
                <SimpleTooltip content="Sin portada">
                  <button
                    type="button"
                    onClick={() => setCover(null)}
                    aria-label="Sin portada"
                    className="w-6 h-6 rounded-full border-2 border-dashed border-border hover:border-primary flex items-center justify-center cursor-pointer transition-colors"
                  >
                    {!coverColor ? <Check className="h-3.5 w-3.5" /> : null}
                  </button>
                </SimpleTooltip>
                {TRELLO_COVER_COLORS.map((c) => {
                  const active = coverColor === c.value
                  return (
                    <SimpleTooltip key={c.value} content={c.name}>
                      <button
                        type="button"
                        onClick={() => setCover(c.value)}
                        aria-label={c.name}
                        style={{ backgroundColor: c.value }}
                        className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-110 ${
                          active ? 'ring-2 ring-background ring-offset-2 ring-offset-primary' : ''
                        }`}
                      >
                        {active ? <Check className="h-3.5 w-3.5 text-white" /> : null}
                      </button>
                    </SimpleTooltip>
                  )
                })}
              </div>
            ) : null}
          </div>

          <Separator />

          {/* Acciones */}
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleDuplicate}
              className="flex-1 gap-1.5 text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicar
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleDelete}
              className="flex-1 gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
