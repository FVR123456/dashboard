import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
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
  } catch {
    // Ignorar si el audio está bloqueado por el navegador
  }
}

export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const { logTime } = useData()
  const notify = useToast()

  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const [activeTaskTitle, setActiveTaskTitle] = useState('')
  const [mode, setMode] = useState<TimerMode>('pomodoro')
  const [isRunning, setIsRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_POMODORO_SECONDS)
  const [secondsElapsed, setSecondsElapsed] = useState(0)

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
  }, [stopTimer])

  const stopAndSave = useCallback(() => {
    stopTimer()
    if (activeTaskId && secondsElapsed >= 30) {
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
  }, [activeTaskId, activeTaskTitle, logTime, notify, secondsElapsed, stopTimer])

  const startFocus = useCallback(
    (taskId: string, title: string, timerMode: TimerMode = 'pomodoro') => {
      // Si ya era la misma tarea, reanudar la sesión existente
      if (activeTaskId === taskId) {
        setIsRunning(true)
        lastTickTimeRef.current = Date.now()
        return
      }

      // Si había otra tarea en curso con tiempo acumulado suficiente, guardarla antes de sustituirla
      if (activeTaskId && secondsElapsed >= 30) {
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
    [activeTaskId, activeTaskTitle, logTime, notify, secondsElapsed, stopTimer],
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
      setSecondsElapsed((prev) => prev + deltaSec)

      if (mode === 'pomodoro') {
        setSecondsLeft((prev) => {
          const next = prev - deltaSec
          if (next <= 0) {
            if (!hasFinishedRef.current) {
              hasFinishedRef.current = true
              playChime()
              notify(`¡Pomodoro completado para "${activeTaskTitle}"! Tómate un descanso.`, {
                severity: 'success',
                duration: 8000,
              })
            }
            setIsRunning(false)
            stopTimer()
            return 0
          }
          return next
        })
      } else {
        setSecondsLeft((prev) => prev + deltaSec)
      }
    }, 500)

    return () => stopTimer()
  }, [isRunning, activeTaskId, mode, activeTaskTitle, notify, stopTimer])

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
