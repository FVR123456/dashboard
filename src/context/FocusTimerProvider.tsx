import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useMemo,
  type ReactNode,
} from 'react'
import { useData } from './DataProvider'
import { useToast } from './ToastProvider'

export type TimerMode = 'pomodoro' | 'stopwatch'

interface FocusTimerContextValue {
  activeTaskId: string | null
  activeTaskTitle: string
  mode: TimerMode
  isRunning: boolean
  secondsLeft: number
  secondsElapsed: number
  startFocus: (taskId: string, title: string, mode?: TimerMode) => void
  pause: () => void
  resume: () => void
  stopAndSave: () => void
  cancel: () => void
}

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null)

export function useFocusTimer(): FocusTimerContextValue {
  const ctx = useContext(FocusTimerContext)
  if (!ctx) throw new Error('useFocusTimer debe usarse dentro de <FocusTimerProvider>')
  return ctx
}

const DEFAULT_POMODORO_SECONDS = 25 * 60

const SESSION_KEY = 'dashboard:focus_timer'

interface SavedTimer {
  activeTaskId: string
  activeTaskTitle: string
  mode: TimerMode
  secondsLeft: number
  secondsElapsed: number
  isRunning: boolean
  lastSavedAt: number
}

function loadSavedTimer(): SavedTimer | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    return JSON.parse(raw) as SavedTimer
  } catch {
    return null
  }
}

function saveTimerState(state: SavedTimer | null) {
  try {
    if (!state) sessionStorage.removeItem(SESSION_KEY)
    else sessionStorage.setItem(SESSION_KEY, JSON.stringify(state))
  } catch {}
}

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(587.33, ctx.currentTime) // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.3) // A5
    gain.gain.setValueAtTime(0.2, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.85)
    osc.onended = () => {
      void ctx.close().catch(() => {})
    }
  } catch {
    // Ignorar si el audio está bloqueado por el navegador
  }
}

export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const { logTime } = useData()
  const notify = useToast()

  const saved = useMemo(() => loadSavedTimer(), [])

  const [activeTaskId, setActiveTaskId] = useState<string | null>(() => saved?.activeTaskId ?? null)
  const [activeTaskTitle, setActiveTaskTitle] = useState(() => saved?.activeTaskTitle ?? '')
  const [mode, setMode] = useState<TimerMode>(() => saved?.mode ?? 'pomodoro')
  const [isRunning, setIsRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(() => saved?.secondsLeft ?? DEFAULT_POMODORO_SECONDS)
  const [secondsElapsed, setSecondsElapsed] = useState(() => saved?.secondsElapsed ?? 0)

  const timerRef = useRef<number | null>(null)
  const lastTickTimeRef = useRef<number>(Date.now())
  const hasFinishedRef = useRef(false)

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const cancel = useCallback(() => {
    stopTimer()
    setActiveTaskId(null)
    setActiveTaskTitle('')
    setIsRunning(false)
    setSecondsLeft(DEFAULT_POMODORO_SECONDS)
    setSecondsElapsed(0)
    hasFinishedRef.current = false
    saveTimerState(null)
  }, [stopTimer])

  const stopAndSave = useCallback(() => {
    stopTimer()
    if (activeTaskId && secondsElapsed >= 30 && !hasFinishedRef.current) {
      const minutes = Math.max(1, Math.round(secondsElapsed / 60))
      logTime(activeTaskId, minutes)
      notify(`Sesión guardada: ${minutes} min añadidos a "${activeTaskTitle}"`, {
        severity: 'success',
      })
    }
    setActiveTaskId(null)
    setActiveTaskTitle('')
    setIsRunning(false)
    setSecondsLeft(DEFAULT_POMODORO_SECONDS)
    setSecondsElapsed(0)
    hasFinishedRef.current = false
    saveTimerState(null)
  }, [activeTaskId, activeTaskTitle, logTime, notify, secondsElapsed, stopTimer])

  const startFocus = useCallback(
    (taskId: string, title: string, timerMode: TimerMode = 'pomodoro') => {
      // Si ya era la misma tarea, reanudar la sesión existente
      if (activeTaskId === taskId) {
        if (mode === 'pomodoro' && secondsLeft <= 0) {
          setSecondsLeft(DEFAULT_POMODORO_SECONDS)
          setSecondsElapsed(0)
          hasFinishedRef.current = false
        }
        setIsRunning(true)
        lastTickTimeRef.current = Date.now()
        return
      }

      // Si había otra tarea en curso con tiempo acumulado suficiente, guardarla antes de sustituirla
      if (activeTaskId && secondsElapsed >= 30 && !hasFinishedRef.current) {
        const minutes = Math.max(1, Math.round(secondsElapsed / 60))
        logTime(activeTaskId, minutes)
        notify(`Sesión anterior guardada: ${minutes} min para "${activeTaskTitle}"`, {
          severity: 'info',
        })
      }

      stopTimer()
      setActiveTaskId(taskId)
      setActiveTaskTitle(title)
      setMode(timerMode)
      setSecondsLeft(timerMode === 'pomodoro' ? DEFAULT_POMODORO_SECONDS : 0)
      setSecondsElapsed(0)
      hasFinishedRef.current = false
      lastTickTimeRef.current = Date.now()
      setIsRunning(true)
      notify(`Enfoque iniciado: "${title}"`, { severity: 'info' })
    },
    [activeTaskId, activeTaskTitle, logTime, mode, notify, secondsElapsed, secondsLeft, stopTimer],
  )

  const pause = useCallback(() => {
    setIsRunning(false)
    stopTimer()
  }, [stopTimer])

  const resume = useCallback(() => {
    lastTickTimeRef.current = Date.now()
    setIsRunning(true)
  }, [])

  useEffect(() => {
    if (!isRunning || !activeTaskId) {
      stopTimer()
      return
    }

    lastTickTimeRef.current = Date.now()

    timerRef.current = window.setInterval(() => {
      const nowTs = Date.now()
      const deltaSec = Math.floor((nowTs - lastTickTimeRef.current) / 1000)
      if (deltaSec < 1) return

      lastTickTimeRef.current += deltaSec * 1000
      setSecondsElapsed((prev: number) => prev + deltaSec)

      if (mode === 'pomodoro') {
        setSecondsLeft((prev: number) => {
          const next = Math.max(0, prev - deltaSec)
          saveTimerState({ activeTaskId, activeTaskTitle, mode, secondsLeft: next, secondsElapsed: secondsElapsed + deltaSec, isRunning: true, lastSavedAt: Date.now() })
          return next
        })
      } else {
        setSecondsLeft((prev: number) => {
          const next = prev + deltaSec
          saveTimerState({ activeTaskId, activeTaskTitle, mode, secondsLeft: next, secondsElapsed: secondsElapsed + deltaSec, isRunning: true, lastSavedAt: Date.now() })
          return next
        })
      }
    }, 500)

    return () => stopTimer()
  }, [isRunning, activeTaskId, mode, stopTimer])

  useEffect(() => {
    if (mode !== 'pomodoro' || !isRunning || !activeTaskId || secondsLeft > 0) return
    if (hasFinishedRef.current) return

    hasFinishedRef.current = true
    stopTimer()
    setIsRunning(false)
    const minutes = Math.max(1, Math.round((secondsElapsed || DEFAULT_POMODORO_SECONDS) / 60))
    logTime(activeTaskId, minutes)
    playChime()
    notify(
      `¡Pomodoro completado (${minutes} min registrados en "${activeTaskTitle}")! Tómate un descanso.`,
      {
        severity: 'success',
        duration: 8000,
      },
    )
  }, [activeTaskId, activeTaskTitle, isRunning, logTime, mode, notify, secondsElapsed, secondsLeft, stopTimer])

  return (
    <FocusTimerContext.Provider
      value={{
        activeTaskId,
        activeTaskTitle,
        mode,
        isRunning,
        secondsLeft,
        secondsElapsed,
        startFocus,
        pause,
        resume,
        stopAndSave,
        cancel,
      }}
    >
      {children}
    </FocusTimerContext.Provider>
  )
}

