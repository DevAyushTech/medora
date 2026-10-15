export const failures = {
  AUTH_REQUIRED: [401, 'Sign in again to use the tutor.'],
  NOT_ENABLED: [403, 'Tutor access has not been enabled for this account.'],
  TUTOR_UNAVAILABLE: [
    503,
    'The tutor is not configured. Your study tools remain available.',
  ],
  INVALID_REQUEST: [400, 'The tutor request is invalid or exceeds its input limit.'],
  CONTEXT_UNAVAILABLE: [
    400,
    'Selected study context is unavailable. Reload your workspace.',
  ],
  EDUCATIONAL_BOUNDARY: [
    422,
    'Use de-identified academic questions only. For real patient care, diagnosis, treatment, or dosing, consult a qualified clinician or supervisor. For urgent symptoms, seek urgent local medical care.',
  ],
  QUOTA_LIMIT: [
    429,
    'Today’s tutor limit has been reached. It resets at midnight UTC.',
  ],
  BUSY: [
    429,
    'A request is still running or was sent too recently. Please wait before trying again.',
  ],
  DUPLICATE: [
    409,
    'This request has already been attempted. It will not be sent to the provider again.',
  ],
  QUOTA_UNAVAILABLE: [
    503,
    'Tutor usage controls could not be checked. Please try later.',
  ],
  TIMEOUT: [
    504,
    'The tutor timed out. It may still count toward usage; retry only if needed.',
  ],
  CANCELLED: [499, 'Tutor request cancelled. Provider usage may still be charged.'],
  PROVIDER_BUSY: [503, 'The configured provider is busy. Try again later.'],
  PROVIDER_AUTH: [
    503,
    'The configured provider could not authenticate. Check the server configuration.',
  ],
  PROVIDER_REQUEST_REJECTED: [
    502,
    'The configured provider rejected the tutor request. Try again later.',
  ],
  PROVIDER_UNAVAILABLE: [
    502,
    'The configured provider could not answer. Try again later.',
  ],
  MALFORMED_RESPONSE: [
    502,
    'The tutor returned an incomplete response. Nothing was saved.',
  ],
} as const
export type FailureCode = keyof typeof failures
export class TutorFailure extends Error {
  readonly code: FailureCode
  constructor(code: FailureCode) {
    super(failures[code][1])
    this.code = code
  }
}
