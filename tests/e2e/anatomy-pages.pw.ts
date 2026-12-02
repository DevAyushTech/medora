test('Cloudflare Pages serves the configured CSP on the login route', async ({
  page,
}) => {
  const response = await page.goto('/login')
  expect(response).not.toBeNull()
  const headers = response?.headers() ?? {}
  const csp = headers['content-security-policy'] ?? ''
  expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'")
  expect(csp).not.toContain("'unsafe-eval'")
  expect(csp).toContain('frame-src')
})
import { expect, test } from '@playwright/test'

test('Cloudflare Pages headers and interactive skeletal anatomy', async ({ page }) => {
  test.skip(
    !process.env.MEDORA_E2E_STORAGE_STATE,
    'Set MEDORA_E2E_STORAGE_STATE to an authenticated Playwright storage-state file.',
  )
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(error.message))

  const response = await page.goto('/app/anatomy')
  expect(response).not.toBeNull()
  const csp = response?.headers()['content-security-policy'] ?? ''
  expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'")
  expect(csp).not.toContain("'unsafe-eval'")

  await expect(page.getByRole('heading', { name: '3D Human Anatomy.' })).toBeVisible()
  await expect(page.getByText(/Ready .*drag to rotate/i)).toBeVisible({
    timeout: 45_000,
  })
  await expect(page.locator('canvas')).toBeVisible()

  const search = page.getByLabel('Structure search')
  await search.fill('Femur')
  await page.getByRole('button', { name: /Femur/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Femur' })).toBeVisible()
  expect(
    consoleErrors.filter((error) =>
      /content security policy|blocked by csp/i.test(error),
    ),
  ).toEqual([])
})
