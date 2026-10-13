import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'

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

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Box
        sx={{
          position: 'fixed',
          bottom: 28,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1400,
          pointerEvents: 'none',
          maxWidth: '92vw',
        }}
      >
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
              style={{ pointerEvents: 'auto', cursor: 'grab' }}
            >
              <Alert
                severity={toast.severity ?? 'success'}
                variant="filled"
                onClose={() => setToast(null)}
                sx={{
                  alignItems: 'center',
                  boxShadow: (t) =>
                    t.palette.mode === 'dark'
                      ? '0 12px 36px rgba(0, 0, 0, 0.65)'
                      : '0 8px 30px rgba(0, 0, 0, 0.2)',
                  borderRadius: 2,
                  px: 2,
                  py: 1,
                  fontSize: '0.875rem',
                  fontWeight: 500,
                }}
                action={
                  toast.onAction ? (
                    <Button
                      color="inherit"
                      size="small"
                      onClick={() => {
                        toast.onAction?.()
                        setToast(null)
                      }}
                      sx={{ fontWeight: 700, ml: 1, textTransform: 'none' }}
                    >
                      {toast.actionLabel ?? 'Deshacer'}
                    </Button>
                  ) : undefined
                }
              >
                {toast.message}
              </Alert>
            </motion.div>
          )}
        </AnimatePresence>
      </Box>
    </ToastContext.Provider>
  )
}
