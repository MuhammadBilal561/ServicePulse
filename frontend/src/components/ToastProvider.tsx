import { CircleCheck } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'

import { ToastContext } from './toast-context'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const show = useCallback((message: string) => setToast((last) => ({ id: (last?.id ?? 0) + 1, message })), [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext value={show}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center">
        {toast && (
          <p
            key={toast.id}
            className="flex items-center gap-2 rounded-md border border-line bg-surface px-4 py-3 shadow-lg"
          >
            <CircleCheck aria-hidden className="size-5 shrink-0 text-good" />
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  )
}
