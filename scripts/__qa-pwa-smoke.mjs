import { chromium } from '@playwright/test'

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const context = await browser.newContext()
const page = await context.newPage()
const failures = []
page.on('pageerror', (error) => failures.push(error.message))

try {
  await page.goto('http://127.0.0.1:4175/login', { waitUntil: 'networkidle' })
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), {
    timeout: 15000,
  })
  // The first navigation installs the worker; reload once so the worker caches the app assets.
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), {
    timeout: 15000,
  })
  const online = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    return {
      controller: Boolean(navigator.serviceWorker.controller),
      activeState: registration.active?.state ?? null,
      scope: registration.scope,
      manifest:
        document.querySelector('link[rel="manifest"]')?.getAttribute('href') ?? null,
    }
  })

  const anatomyOnline = await page.evaluate(async () => {
    const response = await fetch('/anatomy/structures.json')
    return { status: response.status, data: await response.json() }
  })
  await context.setOffline(true)
  await page.goto('http://127.0.0.1:4175/login', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => document.body?.innerText.includes('Sign in to MEDORA'),
    { timeout: 10000 },
  )
  const offlineShell = await page.locator('body').innerText()
  const anatomyOffline = await page.evaluate(async () => {
    const response = await fetch('/anatomy/structures.json')
    const data = await response.json()
    return { status: response.status, count: data.count }
  })
  if (!offlineShell.trim()) throw new Error('Offline app shell was blank')
  if (anatomyOffline.count !== anatomyOnline.data.count)
    throw new Error('Cached anatomy catalogue did not match online data')
  if (failures.length) throw new Error(failures.join('; '))
  console.log(
    JSON.stringify(
      {
        online,
        anatomyOnline: {
          status: anatomyOnline.status,
          count: anatomyOnline.data.count,
        },
        offlineShellVisible: true,
        anatomyOffline,
        errors: failures,
      },
      null,
      2,
    ),
  )
} finally {
  await browser.close()
}
