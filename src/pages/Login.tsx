import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import { Stack } from '@/components/ui'
import TextField from '@mui/material/TextField'
import { Typography } from '@/components/ui'
import { useAuth } from '@/hooks'
import { mono } from '@/theme'

export function Login() {
  const { mode, signIn, signUp, signInLocal } = useAuth()
  const [tab, setTab] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setBusy(true)
    try {
      if (tab === 'in') {
        await signIn(email.trim(), password)
      } else {
        await signUp(email.trim(), password)
        setInfo('Cuenta creada. Si tu proyecto pide confirmacion, revisa tu correo y luego inicia sesion.')
        setTab('in')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo salio mal')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        bgcolor: 'background.default',
        p: 3,
      }}
    >
      <Stack sx={{ width: '100%', maxWidth: 400 }} spacing={3}>
        <Stack direction="row" alignItems="center" spacing={1.5} justifyContent="center">
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2,
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              display: 'grid',
              placeItems: 'center',
              fontFamily: mono,
              fontWeight: 700,
            }}
          >
            D
          </Box>
          <Typography variant="h2">Dashboard Personal</Typography>
        </Stack>

        <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3 }}>
          {mode === 'cloud' ? (
            <Box component="form" onSubmit={submit}>
              <Typography variant="h2" sx={{ mb: 0.5 }}>
                {tab === 'in' ? 'Entrar' : 'Crear cuenta'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                {tab === 'in'
                  ? 'Accede con tu correo y contraseña.'
                  : 'Tu cuenta es privada: solo tu ves tus datos.'}
              </Typography>

              {error ? (
                <Alert severity="error" sx={{ mb: 2 }} role="alert">
                  {error}
                </Alert>
              ) : null}
              {info ? (
                <Alert severity="info" sx={{ mb: 2 }}>
                  {info}
                </Alert>
              ) : null}

              <Stack spacing={2}>
                <TextField
                  label="Correo"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                  fullWidth
                  size="medium"
                />
                <TextField
                  label="Contraseña"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={tab === 'in' ? 'current-password' : 'new-password'}
                  required
                  fullWidth
                  size="medium"
                  helperText={tab === 'up' ? 'Minimo 6 caracteres' : ' '}
                />
                <Button type="submit" variant="contained" size="large" disabled={busy} fullWidth>
                  {busy ? 'Un momento...' : tab === 'in' ? 'Entrar' : 'Crear cuenta'}
                </Button>
              </Stack>

              <Divider sx={{ my: 2.5 }} />
              <Typography variant="body2" color="text.secondary" align="center">
                {tab === 'in' ? '¿Aun no tienes cuenta? ' : '¿Ya tienes cuenta? '}
                <Link
                  component="button"
                  type="button"
                  onClick={() => {
                    setTab(tab === 'in' ? 'up' : 'in')
                    setError(null)
                  }}
                  sx={{ fontWeight: 600 }}
                >
                  {tab === 'in' ? 'Crear una' : 'Entrar'}
                </Link>
              </Typography>
            </Box>
          ) : (
            <Box>
              <Typography variant="h2" sx={{ mb: 0.5 }}>
                Modo local
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Aun no hay un proyecto de Supabase configurado, asi que los datos se guardan en este
                navegador. Puedes usar el dashboard completo y conectar la nube despues.
              </Typography>
              <Button variant="contained" size="large" fullWidth onClick={signInLocal}>
                Entrar
              </Button>
              <Alert severity="info" sx={{ mt: 3 }} icon={false}>
                <Typography variant="caption">
                  Para tener login real y datos en la nube: crea un proyecto en Supabase, copia
                  <Box component="code" sx={{ fontFamily: mono, mx: 0.5 }}>
                    .env.example
                  </Box>
                  a
                  <Box component="code" sx={{ fontFamily: mono, mx: 0.5 }}>
                    .env
                  </Box>
                  y rellena las dos variables.
                </Typography>
              </Alert>
            </Box>
          )}
        </Paper>
      </Stack>
    </Box>
  )
}
