import { describe, expect, it } from 'vitest'

import {
  countdownLabel,
  formatRevealDate,
  getCountdownParts,
  zonedDateTimeToIso,
} from '../../src/features/birthday/countdown'
import {
  birthdayMemoryInputSchema,
  memoryImageExtension,
} from '../../src/lib/data/birthday'

describe('birthday countdown', () => {
  const reveal = '2030-01-02T03:04:05.000Z'

  it('handles future, exact, and past release boundaries', () => {
    expect(getCountdownParts(reveal, new Date('2030-01-01T03:04:04.000Z'))).toEqual({
      days: 1,
      hours: 0,
      minutes: 0,
      seconds: 1,
      totalSeconds: 86401,
    })
    expect(getCountdownParts(reveal, new Date(reveal))?.totalSeconds).toBe(0)
    expect(
      getCountdownParts(reveal, new Date('2030-01-03T03:04:05.000Z'))?.totalSeconds,
    ).toBe(0)
  })

  it('returns null for invalid timestamps and pads display values', () => {
    expect(getCountdownParts('not-a-date')).toBeNull()
    expect(countdownLabel(4)).toBe('04')
    expect(countdownLabel(104)).toBe('104')
  })

  it('formats the canonical timestamp in the configured timezone', () => {
    expect(formatRevealDate(reveal, 'Europe/Moscow')).toContain('January')
    expect(formatRevealDate(reveal, 'Europe/Moscow')).toContain('6:04')
    expect(formatRevealDate('2024-03-10T07:00:00.000Z', 'America/New_York')).toContain(
      '3:00',
    )
  })

  it('validates plain-text memories and rejects active or oversized image types', () => {
    expect(
      birthdayMemoryInputSchema.parse({
        title: '',
        body: '<script>alert(1)</script>',
        occurredOn: '2030-01-02',
      }).title,
    ).toBe('Memory')
    expect(() =>
      birthdayMemoryInputSchema.parse({
        title: 'x',
        body: '',
        occurredOn: 'not-a-date',
      }),
    ).toThrow()
    expect(memoryImageExtension({ type: 'image/jpeg', size: 100 })).toBe('jpg')
    expect(() => memoryImageExtension({ type: 'image/svg+xml', size: 100 })).toThrow()
    expect(() =>
      memoryImageExtension({ type: 'image/png', size: 10 * 1024 * 1024 + 1 }),
    ).toThrow()
  })
})

describe('couple countdown timezone conversion', () => {
  it('converts Kolkata and Moscow wall-clock values to canonical UTC instants', () => {
    expect(zonedDateTimeToIso('2030-01-01T12:00', 'Asia/Kolkata')).toBe(
      '2030-01-01T06:30:00.000Z',
    )
    expect(zonedDateTimeToIso('2030-01-01T09:00', 'Europe/Moscow')).toBe(
      '2030-01-01T06:00:00.000Z',
    )
  })

  it('rejects malformed dates and unknown timezone identifiers', () => {
    expect(zonedDateTimeToIso('2030-13-40T25:99', 'Asia/Kolkata')).toBeNull()
    expect(zonedDateTimeToIso('2030-01-01T09:00', 'Mars/Olympus')).toBeNull()
    expect(zonedDateTimeToIso('tomorrow', 'Asia/Kolkata')).toBeNull()
  })
})
