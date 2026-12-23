'use client'

import { createContext, useCallback, useContext, useRef, useState } from 'react'

type ToastContextValue = {
  showToast: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const TOAST_DURATION_MS = 2000

export function AppToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState('')
  const [visible, setVisible] = useState(false)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showToast = useCallback((msg: string) => {
    // restart cleanly if a toast is already showing
    if (hideTimer.current) clearTimeout(hideTimer.current)
    setMessage(msg)
    setVisible(true)
    hideTimer.current = setTimeout(() => setVisible(false), TOAST_DURATION_MS)
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Pill styling copied verbatim from the explore page toast */}
      <div
        aria-live="polite"
        className={`fixed inset-x-0 top-[max(4.5rem,calc(env(safe-area-inset-top)+3.75rem))] z-[120] flex justify-center px-4 transition-all duration-200 pointer-events-none ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
          }`}
      >
        <div className="rounded-full bg-foreground px-4 py-2 shadow-lg">
          <p className="text-sm font-medium text-background">{message}</p>
        </div>
      </div>
    </ToastContext.Provider>
  )
}

export function useAppToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useAppToast must be used inside <AppToastProvider>')
  }
  return ctx
}
