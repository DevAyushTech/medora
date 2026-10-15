import { LoaderCircle } from 'lucide-react'

interface LoadingStateProps {
  label?: string
}

export function LoadingState({ label = 'Loading' }: LoadingStateProps) {
  return (
    <div
      aria-live="polite"
      className="flex items-center gap-2 text-sm text-ink-muted"
      role="status"
    >
      <LoaderCircle
        aria-hidden="true"
        className="size-4 animate-spin motion-reduce:animate-none"
      />
      <span>{label}</span>
    </div>
  )
}
