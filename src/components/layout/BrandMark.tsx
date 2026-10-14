import { Activity } from 'lucide-react'
import { Link } from 'react-router-dom'

import { cn } from '../../lib/cn'

interface BrandMarkProps {
  className?: string
  showTagline?: boolean
}

export function BrandMark({ className, showTagline = false }: BrandMarkProps) {
  return (
    <Link
      className={cn('inline-flex items-center gap-3 text-clinical-navy', className)}
      to="/app"
    >
      <span className="grid size-10 place-items-center rounded-2xl bg-clinical-navy text-white shadow-sm">
        <Activity aria-hidden="true" size={21} strokeWidth={2.25} />
      </span>
      <span className="flex flex-col text-left">
        <span className="font-semibold tracking-[0.2em]">MEDORA</span>
        {showTagline ? (
          <span className="text-xs text-ink/60">For the doctor you're becoming.</span>
        ) : null}
      </span>
    </Link>
  )
}
