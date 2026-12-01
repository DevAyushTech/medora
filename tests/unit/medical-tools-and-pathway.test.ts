import { describe, expect, it } from 'vitest'

import {
  calculateAnionGap,
  calculateBmi,
  calculateBsa,
  calculateMap,
  calculatePulsePressure,
} from '../../src/lib/data/medicalCalculators'
import { clinicalSkillStations } from '../../src/lib/data/clinicalSkills'
import { chuvsuPathwaySources, sixYearPathway } from '../../src/lib/data/sixYearPathway'

describe('medical learning calculations', () => {
  it('calculates adult BMI and shows the formula', () => {
    const result = calculateBmi({ weightKg: 70, heightCm: 175 })
    expect(result.value).toBeCloseTo(22.86, 2)
    expect(result.unit).toBe('kg/m²')
    expect(result.formula).toContain('weight')
  })

  it('calculates BSA using Mosteller', () => {
    const result = calculateBsa({ weightKg: 70, heightCm: 175 })
    expect(result.value).toBeCloseTo(Math.sqrt((70 * 175) / 3600), 5)
  })

  it('calculates MAP and pulse pressure', () => {
    expect(calculateMap({ systolic: 120, diastolic: 80 }).value).toBeCloseTo(93.333, 2)
    expect(calculatePulsePressure({ systolic: 120, diastolic: 80 }).value).toBe(40)
  })

  it('calculates anion gap and albumin correction', () => {
    expect(
      calculateAnionGap({ sodium: 140, chloride: 104, bicarbonate: 24 }).value,
    ).toBe(12)
    expect(
      calculateAnionGap({ sodium: 140, chloride: 104, bicarbonate: 24, albuminGdl: 2 })
        .value,
    ).toBe(17)
  })

  it('rejects missing, zero and implausible measurements', () => {
    expect(() => calculateBmi({ weightKg: 0, heightCm: 170 })).toThrow()
    expect(() => calculateMap({ systolic: 80, diastolic: 120 })).toThrow()
    expect(() => calculateAnionGap({ sodium: 140, chloride: 104 })).toThrow()
  })
})

describe('six-year learning pathway provenance', () => {
  it('provides six sequential navigable supplementary years with populated topics', () => {
    expect(sixYearPathway.map((year) => year.year)).toEqual([1, 2, 3, 4, 5, 6])
    expect(
      sixYearPathway.every(
        (year) => year.topics.length >= 5 && year.subjects.length >= 5,
      ),
    ).toBe(true)
    expect(sixYearPathway.every((year) => year.status === 'supplementary')).toBe(true)
  })

  it('links to the official ChuvSU programme and clearly documents the semester-allocation limit', () => {
    expect(
      chuvsuPathwaySources.some((source) => source.url.includes('chuvsu.ru')),
    ).toBe(true)
    expect(
      chuvsuPathwaySources.some((source) =>
        source.note.toLowerCase().includes('semester placement'),
      ),
    ).toBe(true)
  })
})

describe('clinical skills practice library', () => {
  it('contains unique, populated stations with safety checks and source links', () => {
    expect(clinicalSkillStations.length).toBeGreaterThanOrEqual(8)
    expect(new Set(clinicalSkillStations.map((station) => station.id)).size).toBe(
      clinicalSkillStations.length,
    )
    expect(
      clinicalSkillStations.every(
        (station) =>
          station.steps.length >= 5 &&
          station.safety.length >= 2 &&
          station.source.url.startsWith('https://'),
      ),
    ).toBe(true)
  })
})
