import { forwardRef, type ButtonHTMLAttributes } from 'react'

import type { ButtonVariant } from './buttonStyles'
import { buttonClassName } from './buttonStyles'

export type { ButtonVariant } from './buttonStyles'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, type = 'button', variant = 'primary', ...props }, ref) => (
    <button
      className={buttonClassName(variant, className)}
      ref={ref}
      type={type}
      {...props}
    />
  ),
)

Button.displayName = 'Button'
