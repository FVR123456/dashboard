import { useState } from 'react'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Bell } from 'lucide-react'
import {
  getNotificationPermission,
  requestNotificationPermission,
  useNotificationPreference,
} from '@/utils/notifications'

export function NotificationSettings({ embedded = false }: { embedded?: boolean }) {
  const [enabled, setEnabled] = useNotificationPreference()
  const [permission, setPermission] = useState(() => getNotificationPermission())

  const handleToggle = (checked: boolean) => {
    setEnabled(checked)
    setPermission(getNotificationPermission())
  }

  const handleRequestPermission = async () => {
    const result = await requestNotificationPermission()
    setPermission(result)
  }

  const content = (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-3 cursor-pointer text-sm font-medium text-foreground select-none">
        <Switch checked={enabled} onCheckedChange={handleToggle} />
        <span>Avisar cuando una tarea vence</span>
      </label>

      {permission === 'unsupported' ? (
        <div className="rounded-md border border-blue-500/20 bg-blue-500/10 p-3 text-sm text-blue-600 dark:text-blue-400">
          Tu navegador no soporta notificaciones.
        </div>
      ) : null}

      {permission === 'denied' ? (
        <div className="rounded-md border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-600 dark:text-amber-400">
          Las notificaciones estan bloqueadas. Para activarlas, cambia el permiso del sitio desde los ajustes
          de tu navegador (el candado junto a la barra de direcciones).
        </div>
      ) : null}

      {permission === 'default' && enabled ? (
        <Button variant="outline" size="sm" onClick={() => void handleRequestPermission()} className="self-start">
          Activar notificaciones
        </Button>
      ) : null}

      {permission === 'granted' && enabled ? (
        <div className="rounded-md border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-600 dark:text-emerald-400">
          Notificaciones activas para tareas que vencen hoy o estan vencidas.
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground leading-relaxed">
        Revisamos tus tareas cada pocos minutos mientras el panel esta abierto y avisamos una vez por dia por
        tarea.
      </p>
    </div>
  )

  if (embedded) {
    return content
  }

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 mb-3 font-semibold text-base">
        <Bell className="h-4 w-4 text-muted-foreground" />
        <span>Notificaciones</span>
      </div>
      {content}
    </Card>
  )
}
