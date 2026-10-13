import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { buildTheme } from '@/theme'

export type ModePreference = 'light' | 'dark' | 'system'

interface ModeContext {
  preference: ModePreference
  resolved: 'light' | 'dark'
  setPreference: (p: ModePreference) => void
  toggle: () => void
}

const Ctx = createContext<ModeContext>({
  preference: 'system',
  resolved: 'light',
  setPreference: () => {},
  toggle: () => {},
})

export const useThemeMode = () => useContext(Ctx)

const KEY = 'dashboard:theme'

export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  const [preference, setPreference] = useState<ModePreference>(
    () => (localStorage.getItem(KEY) as ModePreference) ?? 'system',
  )

  useEffect(() => {
    localStorage.setItem(KEY, preference)
  }, [preference])

  const resolved: 'light' | 'dark' =
    preference === 'system' ? (prefersDark ? 'dark' : 'light') : preference

  const theme = useMemo(() => buildTheme(resolved), [resolved])

  const value = useMemo<ModeContext>(
    () => ({
      preference,
      resolved,
      setPreference,
      toggle: () => setPreference(resolved === 'dark' ? 'light' : 'dark'),
    }),
    [preference, resolved],
  )

  useEffect(() => {
    document.documentElement.style.colorScheme = resolved
    document.documentElement.classList.toggle('dark', resolved === 'dark')
    document.documentElement.setAttribute('data-theme', resolved)
  }, [resolved])

  return (
    <Ctx.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </Ctx.Provider>
  )
}
