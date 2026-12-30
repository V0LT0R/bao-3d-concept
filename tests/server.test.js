import test from 'node:test'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { PDFDocument } from 'pdf-lib'
import { createApp } from '../server.js'

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'bao-test-'))
  const password = randomUUID()
  const app = createApp({ dir, password })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    app.locals.store.close()
    rmSync(dir, { recursive: true })
  })
  const get = (path, opts) => fetch('http://127.0.0.1:' + server.address().port + path, opts)
  const headers = { 'X-BAO': 'editor' }
  const auth = await get('/api/login', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password }),
  })
  assert.equal(auth.status, 200)
  headers.Cookie = auth.headers.get('set-cookie').split(';')[0]
  const edit = (data, files = {}) => {
    const body = new FormData()
    body.set('data', JSON.stringify(data))
    for (const [name, blob] of Object.entries(files)) body.append(name, blob, 'sample.' + name)
    return get('/api/admin/records', { method: 'POST', headers, body })
  }
  return { get, edit, headers }
}
test('Access control, file validation, active content and logout', async (t) => {
  const { get, edit, headers } = await fixture(t)
  assert.equal((await get('/api/admin/records')).status, 401)
  assert.equal(
    (await get('/api/admin/records', { method: 'POST', headers: { 'X-BAO': 'editor' } })).status,
    401,
  )
  assert.equal(
    (
      await get('/api/admin/records', {
        method: 'POST',
        headers: { ...headers, origin: 'https://example.org' },
      })
    ).status,
    403,
  )
  const base = { type: 'certificates', translations: { en: { title: 'Document' } } }
  const invalid = new Blob(['<svg onload=alert(1)>'], { type: 'image/png' })
  assert.equal((await edit(base, { image: invalid })).status, 400)
  assert.equal((await edit(base, { pdf: invalid })).status, 400)
  assert.equal((await edit({ ...base, published: true })).status, 400)
  assert.equal((await edit({ ...base, link: 'javascript:alert(1)' })).status, 400)
  const pdf = await PDFDocument.create()
  pdf.addPage()
  pdf.addJavaScript('example', 'void 0')
  assert.equal((await edit(base, { pdf: new Blob([await pdf.save()]) })).status, 400)
  assert.equal((await get('/api/admin/logout', { headers, method: 'POST' })).status, 200)
  assert.equal((await get('/api/admin/records', { headers })).status, 401)
})
for (const type of ['publications', 'projects', 'certificates']) {
  test(type + ' lifecycle with isolated media', async (t) => {
    const { get, edit, headers } = await fixture(t)
    const pdf = await PDFDocument.create()
    pdf.addPage()
    const picture = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#05315c' } })
      .png()
      .toBuffer()
    const input = {
      type,
      slug: 'test-item',
      translations: { ru: { title: 'Проверка <script>', body: '<script>unsafe()</script>' } },
      featured: true,
      published: false,
    }
    const result = await edit(input, { image: new Blob([picture]), pdf: new Blob([await pdf.save()]) })
    assert.equal(result.status, 200)
    const record = await result.json()
    const detail = '/uk/' + type + '/test-item'
    const urls = [detail, ...[record.image, record.pdf, record.thumb].map((id) => '/media/' + id)]
    for (const url of urls) assert.equal((await get(url)).status, 404)
    assert.equal((await get(urls[1], { headers })).status, 200)
    assert.doesNotMatch(await (await get('/ru/')).text(), /test-item/)
    record.published = true
    const saved = await (await edit(record)).json()
    assert.equal(record.id, saved.id)
    assert.equal(record.slot, saved.slot)
    for (const url of urls) assert.equal((await get(url)).status, 200)
    if (type === 'certificates')
      assert.deepEqual(Buffer.from(await (await get(urls[1])).arrayBuffer()), picture)
    assert.match(await (await get('/ru/')).text(), /test-item/)
    assert.match(await (await get('/ru/' + type)).text(), /Проверка &lt;script&gt;/)
    assert.match(await (await get(detail)).text(), /&lt;script&gt;unsafe/)
    if (type === 'publications') assert.equal((await edit({ ...input, slug: 'duplicate' })).status, 409)
    record.translations.ru.title = 'Новая версия'
    assert.equal((await edit(record)).status, 200)
    assert.match(await (await get(detail)).text(), /Новая версия/)
    assert.match(await (await get('/en/' + type)).text(), /Новая версия/)
    assert.match(await (await get('/ru/')).text(), /Новая версия/)
    assert.equal((await edit({ ...record, published: false })).status, 200)
    for (const url of urls) assert.equal((await get(url)).status, 404)
    assert.equal((await get('/api/admin/records/' + record.id, { method: 'DELETE', headers })).status, 200)
    assert.equal((await get(urls[1], { headers })).status, 404)
  })
}
test('Edited scenes and grouping preserve existing positions', async (t) => {
  const { get, headers, edit } = await fixture(t)
  const scene = (await (await get('/api/admin/records', { headers })).json()).find((r) => r.id === 'profile')
  scene.translations.ru.title = 'Заголовок для проверки'
  assert.equal((await edit(scene)).status, 200)
  assert.match(await (await get('/ru/')).text(), /Заголовок для проверки/)
  assert.doesNotMatch(await (await get('/en/')).text(), /Заголовок для проверки/)
  const items = []
  for (let i = 0; i < 8; i++) {
    const res = await edit({
      type: 'projects',
      featured: true,
      published: true,
      translations: { en: { title: 'Item ' + i } },
    })
    items.push(await res.json())
  }
  assert.equal(new Set(items.map((r) => r.slot)).size, 6)
  const html = await (await get('/en/')).text()
  for (const item of items) assert.ok(html.includes(item.slug))
  await get('/api/admin/records/' + items[0].id, { method: 'DELETE', headers })
  const records = await (await get('/api/admin/records', { headers })).json()
  for (const item of items.slice(1)) assert.equal(records.find((r) => r.id === item.id).slot, item.slot)
})
