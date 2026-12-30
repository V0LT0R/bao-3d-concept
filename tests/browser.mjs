import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createApp } from '../server.js'

const dir = mkdtempSync(join(tmpdir(), 'bao-ui-'))
const password = randomUUID()
const app = createApp({ dir, password })
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
let browser
const errors = []
async function page(options) {
  const p = await browser.newPage({ baseURL: base, viewport: { width: 1360, height: 768 }, ...options })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (message) => {
    if (message.type() === 'error' && /WebGL|Shader Error/.test(message.text())) errors.push(message.text())
  })
  p.setDefaultTimeout(8500)
  return p
}
try {
  browser = await chromium.launch({
    channel: process.env.BAO_BROWSER || 'chrome',
    args: ['--enable-unsafe-swiftshader'],
  })
  const a = await page()
  await a.goto('/admin')
  await a.fill('[name=username]', 'admin')
  await a.fill('[name=password]', password)
  await a.click('#signin button')
  await a.waitForSelector('#library')
  for (const type of ['publications', 'projects', 'certificates']) {
    await a.click('nav button[data-key="' + type + '"]')
    await a.click('#add')
    await a.fill('[name=title]', type === 'projects' ? 'Астана' : 'Test ' + type)
    await a.fill('[name=topic]', 'Topic')
    await a.fill('[name=summary]', 'Test preview')
    await a.fill('[name=slug]', 'sample')
    if (type === 'projects') await a.fill('[name=link]', 'https://bao-cv.com/projects.html')
    await a.check('[name=featured]')
    if (type === 'certificates') await a.setInputFiles('[name=image]', 'public/art/land.png')
    await a.click('#preview')
    assert.ok((await a.textContent('#sample')).includes('Test preview'))
    await a.click('#proof button')
    await a.click('#draft')
    await a.waitForSelector('button.row .draft')
    await a.click('button.row')
    await a.click('#publish')
    await a.waitForSelector('button.row .live')
  }
  console.log('Editor login, preview, draft and publication passed')
  const p = await page()
  await p.goto('/ru/')
  await p.waitForSelector('.cinema')
  await p.click('#next')
  await p.waitForSelector('#career.active')
  await p.waitForTimeout(1000)
  await p.click('#prev')
  await p.waitForSelector('#profile.active')
  await p.waitForTimeout(1000)
  await p.click('nav [data-step="4"]')
  await p.click('.skip')
  await p.waitForSelector('#publications.active')
  await p.click('#play')
  await p.waitForSelector('#play[aria-label="Пауза"]')
  await p.mouse.wheel(0, 5)
  await p.waitForSelector('#play[aria-label="Запустить тур"]')
  await p.click('button.node')
  await p.waitForSelector('.tip a')
  await p.click('.tip a')
  await p.waitForURL('**/publications/sample')
  await p.goBack()
  await p.waitForSelector('#publications.active')
  await p.click('#publications .primary')
  await p.waitForURL('**/ru/publications')
  await p.fill('[name=q]', 'Test')
  await p.press('[name=q]', 'Enter')
  await p.waitForURL('**/publications?*')
  const url = p.url()
  await p.click('.item')
  await p.click('.return')
  await p.waitForURL(url)
  await p.waitForFunction(() => document.activeElement.matches('.item'))
  await p.click('button[data-theme]:visible')
  assert.equal(await p.getAttribute('html', 'data-theme'), 'light')
  await p.click('summary')
  await p.click('.languages [lang=uk]')
  await p.waitForURL('**/uk/publications*')
  assert.equal(await p.getAttribute('html', 'data-theme'), 'light')
  console.log('WebGL, forward, reverse, menu skip, pause, graph, catalogue state, theme and language passed')
  await p.goto('/ru/projects/sample')
  await p.waitForSelector('.study.ready[data-model=city] canvas')
  assert.equal(await p.locator('a[href*="bao-cv.com"]').count(), 0)
  assert.ok(
    await p.evaluate(async () => {
      await document.fonts.ready
      return ['Manrope Variable', 'Golos Text Variable'].every(
        (name) =>
          [...document.fonts].some((face) => face.family.includes(name) && face.status === 'loaded') &&
          document.fonts.check('600 24px "' + name + '"', 'Астана'),
      )
    }),
  )
  assert.equal(await p.getAttribute('html', 'data-theme'), 'light')
  console.log('Project links, local fonts and 3D city passed')
  const mobile = await page({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } })
  await mobile.goto('/ru/')
  await mobile.click('.burger')
  await mobile.click('nav [data-step="2"]')
  await mobile.waitForSelector('#research.active')
  await mobile.waitForTimeout(900)
  await mobile.click('#research .pin:first-child')
  await mobile.waitForSelector('.tip')
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 390)
  await mobile.goto('/ru/certificates')
  await mobile.click('.item')
  await mobile.click('.zoom')
  await mobile.waitForSelector('dialog[open]')
  for (const mode of ['reduced', 'no-webgl']) {
    const fallback = await page({ reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference' })
    if (mode === 'no-webgl')
      await fallback.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null
      })
    await fallback.goto('/en/#research')
    await fallback.waitForTimeout(700)
    assert.equal(await fallback.locator('section:not([inert]) .primary').count(), 7)
    assert.equal(await fallback.locator('.cinema').count(), 0)
    await fallback.click('#research .primary')
    await fallback.waitForURL('**/en/activity')
    await fallback.waitForSelector('.study .fallback')
    assert.equal(await fallback.isVisible('.study canvas'), false)
  }
  assert.deepEqual(errors, [])
  console.log('Mobile, document zoom and both fallback modes passed')
} finally {
  await browser?.close()
  await new Promise((resolve) => server.close(resolve))
  app.locals.store.close()
  rmSync(dir, { recursive: true })
}
