import { useId, type InputHTMLAttributes } from 'react'

import { cn } from '../../lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: string
  hint?: string
  label?: string
}

export function Input({ className, error, hint, id, label, ...props }: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const descriptionId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="space-y-2">
      {label ? (
        <label
          className="block text-sm font-semibold text-clinical-navy"
          htmlFor={inputId}
        >
          {label}
        </label>
      ) : null}
      <input
        aria-describedby={describedBy}
        aria-invalid={Boolean(error)}
        className={cn(
          'min-h-11 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-ink shadow-sm outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-muted-teal focus:ring-4 focus:ring-muted-teal/15 motion-reduce:transition-none',
          error && 'border-red-700 focus:border-red-700 focus:ring-red-700/15',
          className,
        )}
        id={inputId}
        {...props}
      />
      {hint ? (
        <p className="text-xs leading-relaxed text-ink-muted" id={descriptionId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="text-xs font-medium text-red-800" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  )
}
