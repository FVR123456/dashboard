import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { isCloud, supabase } from '@/services/supabase'

export interface AuthUser {
  id: string
  email: string
}

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  mode: 'local' | 'cloud'
  isRecovery: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  resetPassword: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  cancelRecovery: () => void
  signInLocal: () => void
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthContextValue>({
  user: null,
  loading: true,
  mode: 'local',
  isRecovery: false,
  signIn: async () => {},
  signUp: async () => {},
  resetPassword: async () => {},
  updatePassword: async () => {},
  cancelRecovery: () => {},
  signInLocal: () => {},
  signOut: async () => {},
})

export const useAuth = () => useContext(Ctx)

const LOCAL_KEY = 'dashboard:local-session'
const LOCAL_USER: AuthUser = { id: 'local', email: 'desarrollo@local' }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [isRecovery, setIsRecovery] = useState(() => {
    if (typeof window === 'undefined') return false
    return (
      window.location.hash.includes('type=recovery') ||
      new URLSearchParams(window.location.search).get('type') === 'recovery'
    )
  })

  useEffect(() => {
    let active = true

    if (!isCloud || !supabase) {
      // Acceso directo con sesion local para observar la aplicacion de inmediato
      const isLoggedOut = localStorage.getItem(LOCAL_KEY) === 'logged_out'
      setUser(isLoggedOut ? null : LOCAL_USER)
      setLoading(false)
      return
    }

    // En desarrollo/local, si no hay sesión activa en Supabase, entra directo como usuario local a menos que haya cerrado sesión
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      const s = data.session
      const isLoggedOut = localStorage.getItem(LOCAL_KEY) === 'logged_out'
      setUser(s ? { id: s.user.id, email: s.user.email ?? '' } : (isLoggedOut ? null : LOCAL_USER))
      setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true)
      }
      const isLoggedOut = localStorage.getItem(LOCAL_KEY) === 'logged_out'
      setUser(session ? { id: session.user.id, email: session.user.email ?? '' } : (isLoggedOut ? null : LOCAL_USER))
      setLoading(false)
    })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      mode: isCloud && user?.id !== 'local' ? 'cloud' : 'local',
      isRecovery,
      async signIn(email, password) {
        if (!supabase) throw new Error('Supabase no esta configurado')
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw new Error(translate(error.message))
      },
      async signUp(email, password) {
        if (!supabase) throw new Error('Supabase no esta configurado')
        const { error } = await supabase.auth.signUp({ email, password })
        if (error) throw new Error(translate(error.message))
      },
      async resetPassword(email) {
        if (!supabase) throw new Error('Supabase no esta configurado')
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/`,
        })
        if (error) throw new Error(translate(error.message))
      },
      async updatePassword(password) {
        if (!supabase) throw new Error('Supabase no esta configurado')
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw new Error(translate(error.message))
        setIsRecovery(false)
        if (window.location.hash) {
          window.history.replaceState(null, '', window.location.pathname)
        }
      },
      cancelRecovery() {
        setIsRecovery(false)
        if (window.location.hash) {
          window.history.replaceState(null, '', window.location.pathname)
        }
      },
      signInLocal() {
        localStorage.removeItem(LOCAL_KEY)
        setUser(LOCAL_USER)
      },
      async signOut() {
        if (supabase) await supabase.auth.signOut()
        localStorage.setItem(LOCAL_KEY, 'logged_out')
        setUser(null)
      },
    }),
    [user, loading, isRecovery],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

function translate(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.'
  if (m.includes('already registered')) return 'Ese correo ya tiene cuenta. Inicia sesion.'
  if (m.includes('password should be')) return 'La contraseña debe tener al menos 6 caracteres.'
  if (m.includes('email not confirmed')) return 'Confirma tu correo antes de entrar.'
  if (m.includes('rate limit') || m.includes('over_email_send_rate_limit')) {
    return 'Límite de correos alcanzado. Por favor espera unos minutos antes de volver a intentar.'
  }
  return message
}
