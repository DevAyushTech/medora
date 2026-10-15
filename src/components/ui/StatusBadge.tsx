import { cn } from '../../lib/cn'

interface StatusBadgeProps {
  children: string
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'navy'
}

const tones = {
  neutral: 'bg-ink/5 text-ink-muted',
  success: 'bg-medical-sage text-clinical-navy',
  warning: 'bg-[#f4ead5] text-[#78561e]',
  danger: 'bg-red-50 text-red-800',
  navy: 'bg-clinical-navy text-white',
}

export function StatusBadge({ children, tone = 'neutral' }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-1 text-xs font-semibold',
        tones[tone],
      )}
    >
      {children}
    </span>
  )
}
