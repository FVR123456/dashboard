import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AlertCircle, Info, Lock } from 'lucide-react'
import { useAuth } from '@/hooks'

export function Login() {
  const { mode, signIn, signUp, signInLocal, resetPassword, updatePassword, isRecovery, cancelRecovery } = useAuth()
  const [tab, setTab] = useState<'in' | 'up' | 'forgot'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const activeView = isRecovery ? 'reset' : tab

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setBusy(true)
    try {
      if (activeView === 'reset') {
        if (password.length < 6) {
          throw new Error('La contraseña debe tener al menos 6 caracteres')
        }
        await updatePassword(password)
        setInfo('Contraseña actualizada con éxito.')
      } else if (tab === 'in') {
        await signIn(email.trim(), password)
      } else if (tab === 'up') {
        await signUp(email.trim(), password)
        setInfo('Cuenta creada. Si tu proyecto pide confirmación, revisa tu correo y luego inicia sesión.')
        setTab('in')
      } else if (tab === 'forgot') {
        await resetPassword(email.trim())
        setInfo('Te enviamos un enlace a tu correo. Revisa tu bandeja de entrada y la carpeta de spam.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo salió mal')
    } finally {
      setBusy(false)
    }
  }

  const title =
    activeView === 'reset'
      ? 'Nueva contraseña'
      : mode === 'cloud'
      ? tab === 'in'
        ? 'Entrar'
        : tab === 'up'
        ? 'Crear cuenta'
        : 'Recuperar contraseña'
      : 'Modo local'

  const description =
    activeView === 'reset'
      ? 'Introduce tu nueva contraseña para acceder a tu cuenta.'
      : mode === 'cloud'
      ? tab === 'in'
        ? 'Accede con tu correo y contraseña.'
        : tab === 'up'
        ? 'Tu cuenta es privada: solo tú ves tus datos.'
        : 'Ingresa tu correo registrado y te enviaremos las instrucciones.'
      : 'Los datos se guardan en este navegador. Puedes usar el dashboard completo sin configuración previa.'

  return (
    <div className="min-h-[100dvh] grid place-items-center bg-background p-4 sm:p-6">
      <div className="w-full max-w-sm space-y-4">
        {/* Brand header */}
        <div className="flex items-center justify-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary text-primary-foreground font-mono font-bold flex items-center justify-center text-lg shadow-sm">
            D
          </div>
          <span className="text-xl font-bold tracking-tight text-foreground">Dashboard Personal</span>
        </div>

        <Card className="border-border/80 shadow-lg">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-xl font-semibold">{title}</CardTitle>
            <CardDescription className="text-xs">{description}</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {info && (
              <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                <Info className="w-4 h-4 shrink-0" />
                <span>{info}</span>
              </div>
            )}

            {mode === 'cloud' || activeView === 'reset' ? (
              <form onSubmit={submit} className="space-y-3.5">
                {activeView === 'reset' ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Nueva contraseña</label>
                    <Input
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      disabled={busy}
                    />
                    <p className="text-[11px] text-muted-foreground">Mínimo 6 caracteres</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-foreground">Correo</label>
                      <Input
                        type="email"
                        placeholder="tu@correo.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        required
                        disabled={busy}
                      />
                    </div>

                    {tab !== 'forgot' && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-foreground">Contraseña</label>
                          {tab === 'in' && (
                            <button
                              type="button"
                              onClick={() => {
                                setTab('forgot')
                                setError(null)
                                setInfo(null)
                              }}
                              className="text-[11px] text-muted-foreground hover:text-primary transition-colors"
                            >
                              ¿Olvidaste tu contraseña?
                            </button>
                          )}
                        </div>
                        <Input
                          type="password"
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete={tab === 'in' ? 'current-password' : 'new-password'}
                          required
                          disabled={busy}
                        />
                        {tab === 'up' && (
                          <p className="text-[11px] text-muted-foreground">Mínimo 6 caracteres</p>
                        )}
                      </div>
                    )}
                  </>
                )}

                <Button type="submit" className="w-full font-medium" disabled={busy}>
                  {busy
                    ? 'Un momento...'
                    : activeView === 'reset'
                    ? 'Guardar nueva contraseña'
                    : tab === 'in'
                    ? 'Entrar'
                    : tab === 'up'
                    ? 'Crear cuenta'
                    : 'Enviar enlace de recuperación'}
                </Button>

                {activeView === 'reset' ? (
                  <div className="pt-2 text-center text-xs text-muted-foreground">
                    <button
                      type="button"
                      onClick={cancelRecovery}
                      className="font-medium text-muted-foreground hover:text-foreground hover:underline"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : tab === 'forgot' ? (
                  <div className="pt-2 text-center text-xs text-muted-foreground">
                    <button
                      type="button"
                      onClick={() => {
                        setTab('in')
                        setError(null)
                        setInfo(null)
                      }}
                      className="font-semibold text-primary hover:underline"
                    >
                      Volver a Iniciar sesión
                    </button>
                  </div>
                ) : (
                  <div className="pt-2 text-center text-xs text-muted-foreground">
                    {tab === 'in' ? '¿Aún no tienes cuenta? ' : '¿Ya tienes cuenta? '}
                    <button
                      type="button"
                      onClick={() => {
                        setTab(tab === 'in' ? 'up' : 'in')
                        setError(null)
                        setInfo(null)
                      }}
                      className="font-semibold text-primary hover:underline ml-1"
                    >
                      {tab === 'in' ? 'Crear una' : 'Entrar'}
                    </button>
                  </div>
                )}
              </form>
            ) : (
              <div className="space-y-4">
                <Button className="w-full" size="lg" onClick={signInLocal}>
                  Entrar ahora
                </Button>
                <div className="p-3 rounded-lg bg-muted text-[11px] text-muted-foreground leading-relaxed flex items-start gap-2">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Para login real con Supabase: copia <code className="font-mono bg-background px-1 rounded">.env.example</code> a{' '}
                    <code className="font-mono bg-background px-1 rounded">.env</code> con tus credenciales.
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
export default Login
