export type CountdownParts = {
  days: number
  hours: number
  minutes: number
  seconds: number
  totalSeconds: number
}

export function getCountdownParts(
  revealAt: string,
  now = new Date(),
): CountdownParts | null {
  const target = Date.parse(revealAt)
  if (!Number.isFinite(target)) return null
  const totalSeconds = Math.max(0, Math.ceil((target - now.getTime()) / 1000))
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalSeconds,
  }
}

export function countdownLabel(value: number) {
  return String(value).padStart(2, '0')
}

export function formatRevealDate(revealAt: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(revealAt))
}
