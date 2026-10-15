import { forwardRef, useId, type TextareaHTMLAttributes } from 'react'

import { cn } from '../../lib/cn'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string
  hint?: string
  label?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, hint, id, label, ...props }, ref) => {
    const generatedId = useId()
    const textareaId = id ?? generatedId
    const descriptionId = hint ? `${textareaId}-hint` : undefined
    const errorId = error ? `${textareaId}-error` : undefined
    const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined

    return (
      <div className="space-y-2">
        {label ? (
          <label
            className="block text-sm font-semibold text-clinical-navy"
            htmlFor={textareaId}
          >
            {label}
          </label>
        ) : null}
        <textarea
          aria-describedby={describedBy}
          aria-invalid={Boolean(error)}
          className={cn(
            'min-h-28 w-full resize-y rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-ink shadow-sm outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-muted-teal focus:ring-4 focus:ring-muted-teal/15 motion-reduce:transition-none',
            error && 'border-red-700 focus:border-red-700 focus:ring-red-700/15',
            className,
          )}
          id={textareaId}
          ref={ref}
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
  },
)

Textarea.displayName = 'Textarea'
