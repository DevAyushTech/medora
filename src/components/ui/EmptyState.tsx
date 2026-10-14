import { Inbox } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface EmptyStateProps {
  action?: ReactNode
  description: string
  icon?: LucideIcon
  title: string
}

export function EmptyState({
  action,
  description,
  icon: Icon = Inbox,
  title,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-3 py-3">
      <span className="grid size-10 place-items-center rounded-xl bg-medical-sage text-clinical-navy">
        <Icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
      </span>
      <div>
        <h3 className="font-semibold text-clinical-navy">{title}</h3>
        <p className="mt-1 max-w-md text-sm leading-relaxed text-ink/60">
          {description}
        </p>
      </div>
      {action ? <div>{action}</div> : null}
    </div>
  )
}
