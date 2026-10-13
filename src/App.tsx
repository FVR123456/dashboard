import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import { AppShell } from '@/components/layout/AppShell'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import {
  AuthProvider,
  DataProvider,
  FocusTimerProvider,
  ThemeModeProvider,
  ToastProvider,
  UiProvider,
} from '@/context'
import { useAuth } from '@/hooks'
// Rutas: se cargan de forma diferida para mantener el chunk inicial ligero.
const Login = lazy(() => import('@/pages/Login').then((m) => ({ default: m.Login })))
const Today = lazy(() => import('@/pages/Today').then((m) => ({ default: m.Today })))
const Tasks = lazy(() => import('@/pages/Tasks').then((m) => ({ default: m.Tasks })))
const Board = lazy(() => import('@/pages/Board').then((m) => ({ default: m.Board })))
const Calendar = lazy(() => import('@/pages/Calendar').then((m) => ({ default: m.Calendar })))
const Metrics = lazy(() => import('@/pages/Metrics').then((m) => ({ default: m.Metrics })))
const Links = lazy(() => import('@/pages/Links').then((m) => ({ default: m.Links })))
const Tags = lazy(() => import('@/pages/Tags').then((m) => ({ default: m.Tags })))
const Settings = lazy(() => import('@/pages/Settings').then((m) => ({ default: m.Settings })))

function PageFallback() {
  return (
    <Box sx={{ display: 'grid', placeItems: 'center', py: 10 }}>
      <CircularProgress />
    </Box>
  )
}

function Routing() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '100dvh' }}>
        <CircularProgress />
      </Box>
    )
  }

  if (!user) {
    return (
      <Suspense fallback={<PageFallback />}>
        <Login />
      </Suspense>
    )
  }

  return (
    <DataProvider>
      <UiProvider>
        <FocusTimerProvider>
          <ErrorBoundary>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route element={<AppShell />}>
                  <Route path="/" element={<Today />} />
                  <Route path="/tablero" element={<Board />} />
                  <Route path="/tareas" element={<Tasks />} />
                  <Route path="/calendario" element={<Calendar />} />
                  <Route path="/metricas" element={<Metrics />} />
                  <Route path="/enlaces" element={<Links />} />
                  <Route path="/etiquetas" element={<Tags />} />
                  <Route path="/ajustes" element={<Settings />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </FocusTimerProvider>
      </UiProvider>
    </DataProvider>
  )
}

export default function App() {
  return (
    <ThemeModeProvider>
      <ToastProvider>
        <BrowserRouter>
          <AuthProvider>
            <Routing />
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </ThemeModeProvider>
  )
}
