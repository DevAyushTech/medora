import { useEffect, useId, useRef } from 'react'
import { Button } from './Button'
import { ErrorMessage } from './ErrorMessage'

interface ConfirmDialogProps {
  cancelLabel?: string
  confirmLabel?: string
  description: string
  error?: string
  onCancel: () => void
  onConfirm: () => void
  open: boolean
  pending?: boolean
  title: string
}

export function ConfirmDialog({
  cancelLabel = 'Cancel',
  confirmLabel = 'Confirm',
  description,
  error,
  onCancel,
  onConfirm,
  open,
  pending = false,
  title,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (open && dialog && !dialog.open) {
      openerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
      dialog.showModal()
      cancelRef.current?.focus()
    } else if (!open && dialog?.open) {
      dialog.close()
      openerRef.current?.focus()
      openerRef.current = null
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-ink/10 bg-white p-6 shadow-xl backdrop:bg-clinical-navy/40"
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) onCancel()
      }}
    >
      <h2 className="text-xl font-semibold text-clinical-navy" id={`${id}-title`}>
        {title}
      </h2>
      <p className="my-4 text-sm leading-relaxed text-ink/65" id={`${id}-description`}>
        {description}
      </p>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="mt-6 flex justify-end gap-3">
        <Button ref={cancelRef} variant="ghost" onClick={onCancel} disabled={pending}>
          {cancelLabel}
        </Button>
        <Button onClick={onConfirm} disabled={pending}>
          {pending ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
