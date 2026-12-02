import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const headers = readFileSync(resolve(process.cwd(), 'public/_headers'), 'utf8')
const redirects = readFileSync(resolve(process.cwd(), 'public/_redirects'), 'utf8')

describe('Cloudflare Pages deployment contract', () => {
  it('keeps the SPA fallback and browser security headers present', () => {
    expect(redirects).toContain('/* /index.html 200')
    expect(headers).toContain('X-Content-Type-Options: nosniff')
    expect(headers).toContain('X-Frame-Options: DENY')
    expect(headers).toContain('Referrer-Policy: no-referrer')
    expect(headers).toContain('Strict-Transport-Security: max-age=31536000')
    expect(headers).toContain("frame-ancestors 'none'")
    expect(headers).toContain(
      "frame-src 'self' https://atlas.taim.best https://histologyguide.com https://medicine.nus.edu.sg https://openstax.org",
    )
    expect(headers).toContain("object-src 'none'")
    expect(headers).toContain("script-src 'self' 'wasm-unsafe-eval'")
    expect(headers).toContain('wss://*.supabase.co')
  })

  it('does not permit executable inline or eval scripts through the CSP', () => {
    const policy = headers.match(/Content-Security-Policy:\s*(.+)/)?.[1] ?? ''
    expect(policy).not.toContain("'unsafe-eval'")
    const scriptSource = policy.match(/script-src ([^;]+)/)?.[1] ?? ''
    expect(scriptSource).toContain("'wasm-unsafe-eval'")
    expect(scriptSource).not.toContain("'unsafe-inline'")
    expect(policy).not.toContain("script-src 'unsafe-inline'")
  })
})
