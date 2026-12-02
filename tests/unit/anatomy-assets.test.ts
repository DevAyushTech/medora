import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const anatomyRoot = resolve(process.cwd(), 'public/anatomy')
const manifest = JSON.parse(
  readFileSync(resolve(anatomyRoot, 'structures.json'), 'utf8'),
) as {
  count: number
  systems: Array<{ id: string; label: string }>
  structures: Array<{
    name: string
    displayName: string
    system: string
    latin: string | null
  }>
}

describe('MEDORA anatomy asset bundle', () => {
  it('contains the seven expected model systems and named structures', () => {
    expect(manifest.systems.map((system) => system.id)).toEqual([
      'skeletal',
      'joints',
      'muscular',
      'cardiovascular',
      'lymphatic',
      'nervous',
      'visceral',
    ])
    expect(manifest.count).toBeGreaterThan(0)
    expect(manifest.structures).toHaveLength(manifest.count)
    expect(manifest.structures.some((item) => item.name === 'Femur')).toBe(true)
    expect(manifest.structures.some((item) => item.name === 'Liver')).toBe(true)
    expect(
      manifest.structures.every(
        (item) => ![...item.name.trim()].every((character) => character === '?'),
      ),
    ).toBe(true)
  })

  it('ships compressed model files below Cloudflare Pages per-file size limits', () => {
    for (const system of manifest.systems) {
      const size = statSync(resolve(anatomyRoot, 'models', `${system.id}.glb`)).size
      expect(size).toBeGreaterThan(0)
      expect(size).toBeLessThan(25 * 1024 * 1024)
    }
  })

  it('includes the required share-alike attribution and model scope notice', () => {
    const credits = readFileSync(resolve(anatomyRoot, 'ASSET-CREDITS.md'), 'utf8')
    expect(credits).toContain('CC BY-SA 4.0')
    expect(credits).toContain('BodyParts3D')
    expect(credits).toContain('adult male')
  })
})
