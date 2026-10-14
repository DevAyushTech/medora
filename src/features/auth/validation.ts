import { z } from 'zod'

export const emailSchema = z.object({
  email: z
    .email('Enter a valid email address.')
    .max(254)
    .transform((value) => value.trim()),
})
export const loginSchema = emailSchema.extend({
  password: z.string().min(1, 'Enter your password.').max(256, 'Password is too long.'),
})
export const passwordSchema = z
  .object({
    password: z
      .string()
      .min(12, 'Use at least 12 characters.')
      .max(128, 'Use no more than 128 characters.'),
    confirmation: z.string(),
  })
  .refine((value) => value.password === value.confirmation, {
    path: ['confirmation'],
    message: 'Passwords must match.',
  })
