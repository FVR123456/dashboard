import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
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
const Notes = lazy(() => import('@/pages/Notes').then((m) => ({ default: m.Notes })))
const Tags = lazy(() => import('@/pages/Tags').then((m) => ({ default: m.Tags })))
const Settings = lazy(() => import('@/pages/Settings').then((m) => ({ default: m.Settings })))

function PageFallback() {
  return (
    <div className="grid place-items-center py-20 w-full">
      <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
    </div>
  )
}

function Routing() {
  const { user, loading, isRecovery } = useAuth()

  if (loading) {
    return (
      <div className="grid place-items-center min-h-[100dvh] w-full bg-background">
        <div className="w-10 h-10 rounded-full border-3 border-primary border-t-transparent animate-spin" />
      </div>
    )
  }

  if (isRecovery || !user) {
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
                  <Route path="/notas" element={<Notes />} />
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
