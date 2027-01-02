import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { once } from 'node:events'
import express from 'express'

const folder = resolve('.cache/pages')
const prefix = '/bao-3d-concept/'
const entries = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
let urls = 0
for (const file of entries) {
  const path = join(file.parentPath, file.name)
  assert.doesNotMatch(path, /\.sqlite|seed\.json|admin\.(?:html|js|css|txt)|\.env$/)
  if (!path.endsWith('.html')) continue
  const html = readFileSync(path, 'utf8')
  assert.doesNotMatch(html, /href="\/admin"|src="\/|href="\/|data-link="\//)
  for (const [, link] of html.matchAll(/\b(?:src|href|data-link)="([^"]+)"/g)) {
    if (/^(?:[a-z]+:|#|\?)/i.test(link)) continue
    const name = link.split(/[?#]/)[0]
    const target = resolve(file.parentPath, name, name.endsWith('/') ? 'index.html' : '')
    assert.ok(target.startsWith(folder) && existsSync(target), path + ' => ' + link)
    urls++
  }
}
console.log('Static links checked', urls)
let browser, server
try {
  let base = process.argv[2]
  if (!base) {
    const app = express()
    app.use(prefix, express.static(folder))
    server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    base = 'http://127.0.0.1:' + server.address().port + prefix
  }
  browser = await chromium.launch({
    channel: process.env.BAO_BROWSER || 'chrome',
    args: ['--enable-unsafe-swiftshader'],
  })
  const p = await browser.newPage({ baseURL: base, viewport: { width: 1350, height: 760 } })
  p.setDefaultTimeout(15000)
  const problems = []
  p.on('pageerror', (e) => problems.push(e.message))
  p.on('request', (r) => {
    if (!r.url().startsWith(base) && r.url().startsWith('http')) problems.push('outside base ' + r.url())
  })
  p.on('response', (r) => {
    if (r.status() >= 400) problems.push(r.status() + ' ' + r.url())
  })
  p.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text().slice(0, 140))
  })
  await p.goto('./')
  await p.waitForSelector('.cinema #profile.active')
  assert.equal(await p.locator('#journey .scene').count(), 7)
  assert.equal(await p.locator('.login,#play').count(), 0)
  assert.ok(await p.locator('#profile img').evaluate((img) => img.complete && img.naturalWidth > 0))
  await p.goto('ru/#projects')
  await p.waitForSelector('.cinema #projects.active')
  for (const id of ['publications', 'contacts']) {
    await p.click('#next')
    await p.waitForSelector('html:not(.flying) #' + id + '.active')
  }
  await p.waitForSelector('.globe-grip')
  console.log('Home, WebGL journey and globe OK')
  await p.goto('ru/publications/')
  if ((await p.locator('.pager a').count()) > 1) {
    await p.click('.pager a:nth-child(2)')
    await p.waitForSelector('.pager a:nth-child(2).chosen')
    const title = await p.locator('.item h2').first().innerText()
    await p.fill('[name=q]', title)
    await p.press('[name=q]', 'Enter')
    await p.waitForURL('**/*?q=*')
    assert.equal(await p.locator('.item h2').first().innerText(), title)
    await p.click('.sort')
    await p.waitForURL(/order=asc/)
    await p.click('.languages summary')
    await p.click('.languages a[lang=en]')
    await p.waitForURL(/en\/publications\/\?q=/)
    assert.equal(await p.inputValue('[name=q]'), title)
    await p.goto('uk/publications/')
    await p.locator('.item').first().click()
    await p.waitForSelector('.reader')
    await p.reload()
    await p.waitForSelector('.reader')
  }
  await p.goto('ru/projects/')
  if (await p.locator('.item').count()) {
    await p.locator('.item').first().click()
    await p.waitForSelector('.reader')
  }
  await p.goto('ru/certificates/')
  if (await p.locator('.item').count()) {
    await p.locator('.item').first().click()
    if (await p.locator('.zoom').count()) {
      await p.click('.zoom')
      await p.waitForSelector('dialog[open]')
      await p.locator('dialog img').evaluate((img) => img.decode())
    }
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto('en/#certificates')
  await p.waitForSelector('.cinema #certificates.active')
  await p.click('#next')
  await p.waitForSelector('html:not(.flying) #projects.active')
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390)
  console.log('Catalogues, localized routes, media and mobile view OK')
  assert.deepEqual(problems, [])
} finally {
  await browser?.close()
  if (server) await new Promise((done) => server.close(done))
}
