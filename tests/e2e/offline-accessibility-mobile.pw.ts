import { expect, test } from '@playwright/test'

test('login is usable at a narrow mobile viewport with accessible form controls', async ({
  page,
}) => {
  await page.goto('/login')

  for (const width of [320, 360, 390, 430, 768, 820, 1024]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(
      page.getByRole('heading', { name: 'Keep learning close.' }),
    ).toBeVisible()
    const email = page.getByRole('textbox', { name: 'Email address' })
    const password = page.getByLabel('Password')
    await expect(email).toBeVisible()
    await expect(password).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(overflow, `Unexpected horizontal overflow at ${width}px`).toBe(false)
  }
})

test('service worker cache policy excludes private API and arbitrary user content', async () => {
  const fs = await import('node:fs/promises')
  const source = await fs.readFile('public/sw.js', 'utf8')
  expect(source).toContain(
    'const PRIVATE_API_PATH = /\\/(?:auth|rest|storage|functions)\\/v1\\//',
  )
  expect(source).toContain(
    'const STATIC_PATH = /^\\/(?:assets\\/|icons\\/|anatomy\\/)/',
  )
  expect(source).toContain(
    'if (url.origin !== self.location.origin || PRIVATE_API_PATH.test(url.pathname)) return',
  )
  expect(source).toContain(
    'Only explicit public app-shell assets may enter Cache Storage',
  )
  expect(source).not.toContain('cache.put(request, response.clone())')
})
