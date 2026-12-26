import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

import { Alert, Button } from './ui'

interface ModalProps {
  title: string
  onClose: () => void
  children: ReactNode
  /** Drawer: slides over from the left, used for the mobile menu. */
  drawer?: boolean
}

/** Render it to open it. The native dialog traps focus and handles Escape. */
export function Modal({ title, onClose, children, drawer = false }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current!
    const opener = document.activeElement
    if (!dialog.open) dialog.showModal()
    return () => {
      dialog.close()
      // Removing an open dialog from the page does not return focus by itself.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (drawer && event.target === event.currentTarget) onClose()
      }}
      className={`bg-surface text-ink backdrop:bg-black/50 ${
        drawer
          ? 'm-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-line'
          : 'm-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-line'
      }`}
    >
      <div className={drawer ? 'flex h-full flex-col' : 'p-5'}>
        <div className={`flex items-start justify-between gap-4 ${drawer ? 'px-4 pt-4' : 'mb-4'}`}>
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-m-1 rounded p-1.5 text-muted hover:bg-subtle"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

interface ConfirmProps {
  title: string
  children: ReactNode
  confirmLabel: string
  dismissLabel?: string
  busy?: boolean
  error?: string | null
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  dismissLabel = 'Cancel',
  busy,
  error,
  onConfirm,
  onClose,
}: ConfirmProps) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-4">
        <div className="text-muted">{children}</div>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {dismissLabel}
          </Button>
          <Button variant="danger" busy={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
