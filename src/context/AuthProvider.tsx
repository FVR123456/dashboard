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
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  signInLocal: () => void
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthContextValue>({
  user: null,
  loading: true,
  mode: 'local',
  signIn: async () => {},
  signUp: async () => {},
  signInLocal: () => {},
  signOut: async () => {},
})

export const useAuth = () => useContext(Ctx)

const LOCAL_KEY = 'dashboard:local-session'
const LOCAL_USER: AuthUser = { id: 'local', email: 'sesion local' }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    if (!isCloud || !supabase) {
      // Acceso directo con sesion local para observar la aplicacion de inmediato
      const isLoggedOut = localStorage.getItem(LOCAL_KEY) === 'logged_out'
      setUser(isLoggedOut ? null : LOCAL_USER)
      setLoading(false)
      return
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      const s = data.session
      setUser(s ? { id: s.user.id, email: s.user.email ?? '' } : null)
      setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session ? { id: session.user.id, email: session.user.email ?? '' } : null)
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
      mode: isCloud ? 'cloud' : 'local',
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
    [user, loading],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

function translate(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.'
  if (m.includes('already registered')) return 'Ese correo ya tiene cuenta. Inicia sesion.'
  if (m.includes('password should be')) return 'La contraseña debe tener al menos 6 caracteres.'
  if (m.includes('email not confirmed')) return 'Confirma tu correo antes de entrar.'
  return message
}
