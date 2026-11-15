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

/** Convert a datetime-local value interpreted in an explicit IANA timezone to UTC. */
export function zonedDateTimeToIso(value: string, timezone: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null

  const [, yearText, monthText, dayText, hourText, minuteText] = match
  const target = [
    Number(yearText),
    Number(monthText),
    Number(dayText),
    Number(hourText),
    Number(minuteText),
  ]
  const [year, month, day, hour, minute] = target
  const wallClockUtc = Date.UTC(year, month - 1, day, hour, minute)
  if (!Number.isFinite(wallClockUtc)) return null

  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    let instant = wallClockUtc
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const parts = formatter.formatToParts(new Date(instant))
      const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
      const representedUtc = Date.UTC(
        Number(values.year),
        Number(values.month) - 1,
        Number(values.day),
        Number(values.hour),
        Number(values.minute),
      )
      instant -= representedUtc - wallClockUtc
    }

    const finalParts = formatter.formatToParts(new Date(instant))
    const finalValues = Object.fromEntries(
      finalParts.map((part) => [part.type, part.value]),
    )
    const actual = [
      Number(finalValues.year),
      Number(finalValues.month),
      Number(finalValues.day),
      Number(finalValues.hour),
      Number(finalValues.minute),
    ]
    if (actual.some((part, index) => part !== target[index])) return null
    return new Date(instant).toISOString()
  } catch {
    return null
  }
}
