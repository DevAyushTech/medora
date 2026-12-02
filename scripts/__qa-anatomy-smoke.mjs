import { chromium } from '@playwright/test'

const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: [
    '--enable-webgl',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
})
const errors = []
const failures = []

async function runViewport(name, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(`${name}: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${name} console: ${message.text()}`)
  })
  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText
    if (reason !== 'net::ERR_ABORTED')
      failures.push(`${name}: ${request.url()} — ${reason}`)
  })

  await page.goto('http://127.0.0.1:4174/scripts/anatomy-smoke.html', {
    waitUntil: 'domcontentloaded',
  })
  await page.getByText(/2,827 named 3D structures/i).waitFor({ timeout: 60000 })
  await page.getByText(/Ready · drag to rotate/i).waitFor({ timeout: 60000 })
  const canvas = page.locator('canvas').first()
  await canvas.waitFor({ state: 'visible' })
  const canvasInfo = await canvas.evaluate((element) => {
    const canvas = element
    const gl = canvas.getContext('webgl2')
    return {
      width: canvas.width,
      height: canvas.height,
      clientWidth: canvas.clientWidth,
      clientHeight: canvas.clientHeight,
      webgl2: Boolean(gl),
      glVersion: gl?.getParameter(gl.VERSION) ?? null,
    }
  })
  if (!canvasInfo.webgl2 || canvasInfo.width < 1 || canvasInfo.height < 1) {
    throw new Error(
      `${name}: WebGL canvas is not rendering: ${JSON.stringify(canvasInfo)}`,
    )
  }

  const box = await canvas.boundingBox()
  if (box) {
    await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.5)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.58, box.y + box.height * 0.5, {
      steps: 8,
    })
    await page.mouse.up()
    await page.mouse.wheel(0, -180)
  }

  const structureSearch = page.getByRole('textbox', { name: 'Structure search' })
  await structureSearch.fill('biceps brachii')
  await page
    .getByRole('button', { name: /biceps brachii/i })
    .first()
    .click()
  await page.getByRole('heading', { name: 'Origin · insertion · action' }).waitFor()
  await page.getByText(/radial tuberosity of the radius/i).waitFor()
  await page.getByRole('button', { name: 'Isolate selected' }).click()
  await page.getByRole('button', { name: 'Show all' }).click()
  await page.getByRole('button', { name: 'Reset view' }).click()

  await page.screenshot({ path: `D:/Temp/medora-anatomy-${name}.png`, fullPage: true })
  const layout = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }))
  if (layout.scrollWidth > layout.innerWidth + 2) {
    throw new Error(`${name}: horizontal overflow ${JSON.stringify(layout)}`)
  }

  const femaleTab = page.getByRole('button', { name: /adult female/i })
  await femaleTab.click()
  const femaleFrame = page.getByTitle(/human atlas adult female reference model/i)
  await femaleFrame.waitFor({ state: 'attached', timeout: 15000 })
  await page.waitForTimeout(5000)
  const frameUrl = await femaleFrame.getAttribute('src')

  const result = { viewport: name, canvas: canvasInfo, layout, femaleFrame: frameUrl }
  await context.close()
  return result
}

try {
  const desktop = await runViewport('desktop', { width: 1440, height: 900 })
  const mobile = await runViewport('mobile', { width: 390, height: 844 })
  console.log(JSON.stringify({ desktop, mobile, errors, failures }, null, 2))
  if (errors.length || failures.some((item) => !item.includes('atlas.taim.best'))) {
    process.exitCode = 1
  }
} finally {
  await browser.close()
}
