import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

interface UiContextValue {
  taskId: string | null
  openTask: (id: string) => void
  closeTask: () => void
  paletteOpen: boolean
  setPaletteOpen: (open: boolean) => void
  quickAddOpen: boolean
  setQuickAddOpen: (open: boolean) => void
}

const Ctx = createContext<UiContextValue>({
  taskId: null,
  openTask: () => {},
  closeTask: () => {},
  paletteOpen: false,
  setPaletteOpen: () => {},
  quickAddOpen: false,
  setQuickAddOpen: () => {},
})

export const useUi = () => useContext(Ctx)

export function UiProvider({ children }: { children: ReactNode }) {
  const [taskId, setTaskId] = useState<string | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [quickAddOpen, setQuickAddOpen] = useState(false)

  const value = useMemo<UiContextValue>(
    () => ({
      taskId,
      openTask: setTaskId,
      closeTask: () => setTaskId(null),
      paletteOpen,
      setPaletteOpen,
      quickAddOpen,
      setQuickAddOpen,
    }),
    [taskId, paletteOpen, quickAddOpen],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
