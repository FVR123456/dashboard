import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react'

type Severity = 'success' | 'info' | 'warning' | 'error'

interface ToastOptions {
  severity?: Severity
  actionLabel?: string
  onAction?: () => void
  duration?: number
}

interface ToastState extends ToastOptions {
  key: number
  message: string
}

const ToastContext = createContext<(message: string, options?: ToastOptions) => void>(() => {})

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const notify = useCallback((message: string, options: ToastOptions = {}) => {
    const key = Date.now()
    setToast({ key, message, ...options })
  }, [])

  useEffect(() => {
    if (!toast) return
    const duration = toast.duration ?? 4000
    if (duration <= 0) return

    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      setToast((prev) => (prev?.key === toast.key ? null : prev))
    }, duration)

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [toast])

  const value = useMemo(() => notify, [notify])

  const severityConfig = {
    success: {
      bg: 'bg-emerald-600 text-white dark:bg-emerald-700',
      icon: <CheckCircle2 className="w-4 h-4 shrink-0 text-white" />,
    },
    info: {
      bg: 'bg-sky-600 text-white dark:bg-sky-700',
      icon: <Info className="w-4 h-4 shrink-0 text-white" />,
    },
    warning: {
      bg: 'bg-amber-600 text-white dark:bg-amber-700',
      icon: <AlertTriangle className="w-4 h-4 shrink-0 text-white" />,
    },
    error: {
      bg: 'bg-rose-600 text-white dark:bg-rose-700',
      icon: <XCircle className="w-4 h-4 shrink-0 text-white" />,
    },
  }

  const currentConfig = severityConfig[toast?.severity ?? 'success']

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-7 left-1/2 -translate-x-1/2 z-[1400] pointer-events-none max-w-[92vw]">
        <AnimatePresence mode="wait">
          {toast && (
            <motion.div
              key={toast.key}
              initial={{ y: 40, opacity: 0, scale: 0.92 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 20, opacity: 0, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.7}
              onDragEnd={(_, info) => {
                if (Math.abs(info.offset.x) > 80) {
                  setToast(null)
                }
              }}
              className="pointer-events-auto cursor-grab"
            >
              <div
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl shadow-2xl text-sm font-medium ${currentConfig.bg}`}
              >
                {currentConfig.icon}
                <span className="leading-snug">{toast.message}</span>
                {toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.()
                      setToast(null)
                    }}
                    className="ml-2 px-2 py-0.5 text-xs font-bold rounded bg-white/20 hover:bg-white/30 transition-colors"
                  >
                    {toast.actionLabel ?? 'Deshacer'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setToast(null)}
                  className="ml-1 p-1 hover:bg-white/20 rounded-md transition-colors text-white/80 hover:text-white"
                  aria-label="Cerrar notificación"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
