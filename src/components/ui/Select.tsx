import { useId, type SelectHTMLAttributes } from 'react'

import { cn } from '../../lib/cn'

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  error?: string
  hint?: string
  label?: string
}

export function Select({ className, error, hint, id, label, ...props }: SelectProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const descriptionId = hint ? `${selectId}-hint` : undefined
  const errorId = error ? `${selectId}-error` : undefined
  const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="space-y-2">
      {label ? (
        <label
          className="block text-sm font-semibold text-clinical-navy"
          htmlFor={selectId}
        >
          {label}
        </label>
      ) : null}
      <select
        aria-describedby={describedBy}
        aria-invalid={Boolean(error)}
        className={cn(
          'min-h-11 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-ink shadow-sm outline-none transition-[border-color,box-shadow] focus:border-muted-teal focus:ring-4 focus:ring-muted-teal/15 motion-reduce:transition-none',
          error && 'border-red-700 focus:border-red-700 focus:ring-red-700/15',
          className,
        )}
        id={selectId}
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
