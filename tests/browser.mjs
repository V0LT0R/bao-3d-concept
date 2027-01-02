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
  const order = ['profile', 'career', 'research', 'certificates', 'projects', 'publications', 'contacts']
  assert.deepEqual(await p.locator('#journey .scene').evaluateAll((nodes) => nodes.map((s) => s.id)), order)
  for (const selector of ['nav [data-step]', '.track a']) {
    assert.deepEqual(
      await p.locator(selector).evaluateAll((nodes) => nodes.map((a) => a.hash.slice(1))),
      order,
    )
  }
  const samples = await p.evaluate(async () => {
    const track = document.querySelector('.track')
    const history = []
    scrollTo(0, innerHeight * 0.5)
    const start = performance.now()
    do {
      await new Promise(requestAnimationFrame)
      history.push(parseFloat(track.style.getPropertyValue('--progress')))
    } while (performance.now() - start < 1250)
    return history
  })
  assert.ok(samples.some((n) => n > 0 && n < 8))
  await p.waitForFunction(
    () => document.querySelector('#career.active')?.style.getPropertyValue('--caption') === '0',
  )
  assert.equal(await p.evaluate(() => scrollY), 384)
  await p.evaluate(() => scrollTo(0, 0))
  await p.waitForFunction(
    () => parseFloat(document.querySelector('.track').style.getPropertyValue('--progress')) === 0,
  )
  await p.click('#next')
  await p.waitForFunction(() => scrollY > 0 && scrollY < innerHeight / 2)
  await p.click('#prev')
  await p.waitForSelector('html:not(.flying) #profile.active')
  assert.equal(await p.evaluate(() => scrollY), 0)
  await p.click('#next')
  await p.waitForSelector('#career.active')
  await p.waitForSelector('html:not(.flying)')
  await p.click('#next')
  await p.waitForSelector('html:not(.flying) #research.active')
  await p.click('#prev')
  await p.waitForSelector('html:not(.flying) #career.active')
  assert.ok(await p.locator('.cinema #world').isVisible())
  await p.click('#prev')
  await p.waitForSelector('html:not(.flying) #profile.active')
  await p.click('nav [data-step="5"]')
  await p.click('.skip')
  await p.waitForSelector('#publications.active')
  assert.deepEqual(await p.locator('.arrows button').evaluateAll((nodes) => nodes.map((b) => b.id)), [
    'prev',
    'next',
  ])
  await p.click('#prev')
  await p.waitForSelector('html:not(.flying) #projects.active')
  await p.click('#next')
  await p.waitForSelector('html:not(.flying) #publications.active')
  await p.click('#next')
  await p.waitForSelector('html:not(.flying) #contacts.active .city')
  await p.click('#prev')
  await p.waitForSelector('html:not(.flying) #publications.active')
  const alignment = await p.evaluate(async () => {
    const T = await import('/vendor/three.module.js')
    const { network, globe } = await import('/static/models.js')
    const { flight } = await import('/static/flight.js')
    const { constellation } = await import('/static/constellation.js')
    const city = new Image()
    city.src = document.querySelector('#projects img').src
    const mask = new Image()
    mask.src = '/static/art/land.png'
    await Promise.all([city.decode(), mask.decode()])
    const scene = new T.Scene()
    const graph = network(scene, false, [...document.querySelectorAll('button.node')])
    const earth = globe(scene, mask, false)
    const lights = constellation(graph, false)
    lights.connect(city, earth)
    const dots = lights.scene.children.find((o) => o.isPoints).geometry.attributes.position
    const edges = lights.scene.children.find((o) => o.isLineSegments).geometry.attributes.position
    graph.animate(0.2, 0, 1, null)
    earth.animate(0.2, { x: 0.5, y: 0.1 })
    scene.updateMatrixWorld()
    const sample = (leg, t) => {
      const route = flight(leg, t, 12, () => 1.7)
      lights.move(route, earth, 720)
      return route
    }
    const point = new T.Vector3()
    const { to } = sample(4, 0.845)
    let gap = 0
    const vertices = graph.particles.geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      const actual = point.fromBufferAttribute(dots, i).add(to)
      const expected = new T.Vector3()
        .fromBufferAttribute(vertices, i)
        .applyMatrix4(graph.particles.matrixWorld)
      gap = Math.max(gap, actual.distanceTo(expected))
    }
    const landing = sample(5, 0.835)
    const land = earth.land.geometry.attributes.position
    const targets = new Set()
    const key = (v) =>
      v
        .toArray()
        .map((n) => Math.round(n * 1000))
        .join(',')
    for (let i = 0; i < land.count; i++) targets.add(key(point.fromBufferAttribute(land, i)))
    const inverse = earth.root.matrixWorld.clone().invert()
    let matches = 0
    for (let i = 0; i < dots.count; i++)
      if (targets.has(key(point.fromBufferAttribute(dots, i).add(landing.to).applyMatrix4(inverse))))
        matches++
    return { gap, shared: edges === dots, ratio: matches / dots.count }
  })
  assert.ok(alignment.shared && alignment.gap < 1e-5 && alignment.ratio > 0.99, JSON.stringify(alignment))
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
  console.log('WebGL, forward, reverse, menu skip, arrows, graph, catalogue state, theme and language passed')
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
  for (const [route, kind] of [
    ['about', 'network'],
    ['activity', 'sensor'],
  ]) {
    await p.goto('/uk/' + route)
    const panel = p.locator('.study.ready[data-model="' + kind + '"]')
    await panel.hover()
    await p.mouse.move(30, 30, { steps: 8 })
    assert.ok(await panel.locator('canvas').isVisible())
  }
  const movement = await p.evaluate(async () => {
    const T = await import('/vendor/three.module.js')
    const { elasticGraph } = await import('/static/hover.js')
    const { sensor, instances } = await import('/static/models.js')
    const group = new T.Group()
    const dots = [new T.Vector3(0.15, 0, 0), new T.Vector3(3, 0, 0)]
    const mesh = instances(
      group,
      new T.BoxGeometry(),
      new T.MeshBasicMaterial(),
      dots.map((v) => v.toArray()),
    )
    const repel = elasticGraph(group, dots, [0, 1], 0.35, mesh)
    const edges = group.children.find((o) => o.isLineSegments).geometry.attributes.position
    const ray = new T.Ray(new T.Vector3(0, 0, 10), new T.Vector3(0, 0, -1))
    const device = new T.Group()
    const animate = sensor(device)
    const unit = device.children[0]
    // Aim past the edge of the raised CPU, well above the base.
    unit.position.set(-0.45, -0.88, 0)
    const layers = unit.children[0].children
    const sample = () => [
      mesh.instanceMatrix.array[12],
      edges.getX(0),
      edges.getX(1),
      ...layers.map((l) => Math.hypot(l.position.x, l.position.z)),
    ]
    for (let i = 1; i <= 120; i++) {
      repel(ray, i / 60)
      animate(0, 0, i / 60, ray)
    }
    const hover = sample()
    for (let i = 121; i <= 240; i++) {
      repel(null, i / 60)
      animate(0, 0, i / 60, null)
    }
    return [hover, sample()]
  })
  const [hover, rest] = movement
  assert.ok(hover[0] > 0.25 && hover[0] === hover[1] && hover[2] === 3)
  assert.ok(Math.abs(rest[0] - 0.15) < 0.0001)
  assert.ok(hover[5] > hover[3] + 0.01)
  assert.ok(rest.slice(3).every((x) => Math.abs(x) < 0.0001))
  console.log('Pointer repulsion, connected edges, individual sensor layers and return to rest passed')
  await p.goto('/ru/#projects')
  await p.waitForSelector('.cinema #projects.active')
  await p.click('#prev')
  await p.waitForSelector('html:not(.flying) #certificates.active')
  await p.click('#next')
  await p.waitForSelector('html:not(.flying) #projects.active')
  assert.ok(await p.locator('.cinema #world').isVisible())
  const pin = p.locator('#projects .pin').first()
  const start = await pin.boundingBox()
  const art = await p.locator('#world').boundingBox()
  await p.mouse.move(art.x + art.width * 0.94, art.y + art.height * 0.25)
  await p.waitForTimeout(420)
  assert.deepEqual(await pin.boundingBox(), start)
  await pin.click()
  await p.waitForSelector('.tip a')
  for (const route of ['/ru/#contacts', '/uk/contact']) {
    await p.goto(route)
    const grip = p.locator('.globe-grip')
    await grip.waitFor({ state: 'visible' })
    const box = await grip.boundingBox()
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    const onTour = route.includes('#')
    const hasMarker = (visible) =>
      p.waitForFunction((show) => {
        const opacity = Number(getComputedStyle(document.querySelector('#contacts .city')).opacity)
        return show ? opacity > 0.95 : opacity < 0.05
      }, visible)
    if (onTour) await hasMarker(true)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.waitForSelector('.globe-grip.turning')
    // The pointer leaves the sphere. Capture keeps the gesture active until release.
    await p.mouse.move(x - box.width * 0.73, y - box.height * 0.12, { steps: 9 })
    await p.mouse.up()
    assert.equal(await p.locator('.globe-grip.turning').count(), 0)
    if (onTour) await hasMarker(false)
    await p.mouse.dblclick(x, y)
    if (onTour) await hasMarker(true)
  }
  console.log('Fixed project view and links, globe dragging, horizon and reset passed')
  const mobile = await page({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } })
  await mobile.goto('/ru/')
  assert.equal(await mobile.locator('.arrows button:visible').count(), 2)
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
    assert.equal(await fallback.locator('#play').count(), 0)
    assert.equal(await fallback.locator('section:not([inert]) .primary').count(), 7)
    assert.equal(await fallback.locator('.cinema').count(), 0)
    await fallback.click('#research .primary')
    await fallback.waitForURL('**/en/activity')
    await fallback.waitForSelector('.study .fallback')
    assert.equal(await fallback.isVisible('.study canvas'), false)
    await fallback.goto('/en/contact')
    await fallback.waitForSelector('.study .fallback')
    assert.equal(await fallback.locator('.globe-grip').count(), 0)
  }
  assert.deepEqual(errors, [])
  console.log('Mobile, document zoom and both fallback modes passed')
} finally {
  await browser?.close()
  await new Promise((resolve) => server.close(resolve))
  app.locals.store.close()
  rmSync(dir, { recursive: true })
}
