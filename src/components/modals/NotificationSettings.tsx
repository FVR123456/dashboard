import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import { Stack, Typography } from '@/components/ui'
import { SectionTitle } from '@/components/ui/bits'
import Card from '@mui/material/Card'
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive'
import {
  getNotificationPermission,
  requestNotificationPermission,
  useNotificationPreference,
} from '@/utils/notifications'

export function NotificationSettings() {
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

  return (
    <Card sx={{ p: 2.5 }}>
      <SectionTitle icon={<NotificationsActiveIcon />}>Notificaciones</SectionTitle>
      <Stack spacing={1.5}>
        <FormControlLabel
          control={<Switch checked={enabled} onChange={(e) => handleToggle(e.target.checked)} />}
          label="Avisar cuando una tarea vence"
        />

        {permission === 'unsupported' ? (
          <Alert severity="info">Tu navegador no soporta notificaciones.</Alert>
        ) : null}

        {permission === 'denied' ? (
          <Alert severity="warning">
            Las notificaciones estan bloqueadas. Para activarlas, cambia el permiso del sitio desde los ajustes
            de tu navegador (el candado junto a la barra de direcciones).
          </Alert>
        ) : null}

        {permission === 'default' && enabled ? (
          <Button variant="outlined" onClick={() => void handleRequestPermission()} sx={{ alignSelf: 'flex-start' }}>
            Activar notificaciones
          </Button>
        ) : null}

        {permission === 'granted' && enabled ? (
          <Alert severity="success">Notificaciones activas para tareas que vencen hoy o estan vencidas.</Alert>
        ) : null}

        <Typography variant="caption" color="text.secondary">
          Revisamos tus tareas cada pocos minutos mientras el panel esta abierto y avisamos una vez por dia por
          tarea.
        </Typography>
      </Stack>
    </Card>
  )
}
