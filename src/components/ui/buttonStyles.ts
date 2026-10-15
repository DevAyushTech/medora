import { cn } from '../../lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost'

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-clinical-navy text-white shadow-sm hover:bg-clinical-navy/90 focus-visible:outline-clinical-navy',
  secondary:
    'bg-medical-sage text-clinical-navy hover:bg-medical-sage/75 focus-visible:outline-muted-teal',
  ghost: 'text-clinical-navy hover:bg-medical-sage/60 focus-visible:outline-muted-teal',
}

export function buttonClassName(
  variant: ButtonVariant = 'primary',
  className?: string,
) {
  return cn(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-[background-color,color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none',
    variantClasses[variant],
    className,
  )
}
