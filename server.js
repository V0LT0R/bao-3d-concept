import express from 'express'
import multer from 'multer'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createStore, check } from './lib/store.js'
import { render } from './lib/render.js'
import { langs } from './lib/copy.js'

const root = import.meta.dirname
const token = () => randomBytes(32).toString('base64url')
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 3, fileSize: 10 * 1024 * 1024, fields: 1, fieldSize: 512000 },
}).fields(['image', 'thumb', 'pdf'].map((name) => ({ name, maxCount: 1 })))

export function createApp({ dir = join(root, '.local'), password = process.env.BAO_PASSWORD } = {}) {
  const store = createStore(dir)
  if (!password) {
    const file = join(dir, 'admin.txt')
    if (!existsSync(file)) writeFileSync(file, token(), { mode: 0o600, flag: 'wx' })
    password = readFileSync(file, 'utf8').trim()
  }
  check(password.length >= 12, 'Задайте пароль длиной от 12 символов.')
  const salt = token(),
    hash = scryptSync(password, salt, 32)
  const app = express(),
    sessions = new Map()
  let attempts = [],
    version = token()
  app.locals.store = store
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    check(['localhost', '127.0.0.1', '[::1]'].includes(req.hostname), 'Local access only', 403)
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'",
    })
    const session = req.headers.cookie?.match(/(?:^|;\s*)bao=([\w-]+)/)?.[1]
    req.admin = sessions.get(session) > Date.now()
    req.session = session
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      check(
        req.get('x-bao') === 'editor' &&
          (!req.get('origin') || req.get('origin') === 'http://' + req.get('host')),
        'Запрос отклонён.',
        403,
      )
    }
    next()
  })
  app.use('/static', express.static(join(root, 'public'), { cacheControl: false }))
  for (const font of ['manrope', 'golos-text']) {
    app.use('/fonts/' + font, express.static(join(root, 'node_modules/@fontsource-variable', font)))
  }
  for (const name of ['three.module.js', 'three.core.js']) {
    app.get('/vendor/' + name, (_, res) => res.sendFile(join(root, 'node_modules/three/build', name)))
  }
  app.get('/portrait', (_, res) => {
    const file = join(dir, 'portrait.webp')
    if (!existsSync(file)) return res.redirect('/static/art/4.webp')
    res.sendFile('portrait.webp', { root: resolve(dir) })
  })
  app.get('/media/:id', (req, res) => {
    const file = store.file(req.params.id, req.admin)
    if (!file) return res.sendStatus(404)
    res.type(file.mime).send(Buffer.from(file.bytes))
  })
  app.get('/api/version', (_, res) => res.json({ version }))
  app.get(['/admin', '/login.html'], (_, res) => res.sendFile(join(root, 'admin.html')))
  app.post('/api/login', express.json(), (req, res) => {
    const now = Date.now()
    attempts = attempts.filter((t) => t > now - 60000)
    check(attempts.length < 8, 'Повторите через минуту.', 429)
    attempts.push(now)
    const pass = req.body?.password
    check(
      typeof pass === 'string' &&
        pass.length <= 1024 &&
        timingSafeEqual(scryptSync(pass, salt, 32), hash) &&
        req.body.username === 'admin',
      'Неверный логин или пароль.',
      401,
    )
    attempts = []
    for (const [key, until] of sessions) if (until <= now) sessions.delete(key)
    const key = token()
    const maxAge = 8 * 3600 * 1000
    sessions.set(key, now + maxAge)
    res.cookie('bao', key, { httpOnly: true, sameSite: 'strict', maxAge }).json({ ok: true })
  })
  app.use('/api/admin', (req, res, next) => {
    check(req.admin, 'Войдите в систему.', 401)
    next()
  })
  app.post('/api/admin/logout', (req, res) => {
    sessions.delete(req.session)
    res.clearCookie('bao').json({ ok: true })
  })
  app.get('/api/admin/records', (_, res) => res.json(store.all(true)))
  app.post('/api/admin/records', upload, async (req, res) => {
    let input
    try {
      input = JSON.parse(req.body.data)
    } catch {
      check(false)
    }
    check(input && typeof input === 'object')
    const record = await store.edit(input, req.files || {})
    version = token()
    res.json(record)
  })
  app.delete('/api/admin/records/:id', (req, res) => {
    store.remove(req.params.id)
    version = token()
    res.json({ ok: true })
  })
  app.get('/', (_, res) => res.redirect('/ru/'))
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    const path = req.path.split('/').filter(Boolean)
    const lang = langs.includes(path[0]) ? path.shift() : 'en'
    let [page = '', slug] = path
    if (path.length > 2) return next()
    if (page.endsWith('.html'))
      return res.redirect('/' + lang + '/' + (page === 'index.html' ? '' : page.slice(0, -5)))
    const html = render({ lang, page, slug, query: req.query, store, version })
    if (!html) return next()
    res.send(html)
  })
  app.use((_, res) => res.status(404).type('html').send('<a href="/">404 · BAO</a>'))
  app.use((err, req, res, next) => {
    const isUpload = err instanceof multer.MulterError
    if (!err.status && !isUpload) console.error(err)
    res.status(isUpload ? 400 : err.status || 500).json({
      error: isUpload
        ? 'Проверьте файлы. Лимит 10 МБ на файл.'
        : err.status
          ? err.message
          : 'Не удалось обработать запрос.',
    })
  })
  return app
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.env.PORT || 4173)
  createApp().listen(port, '127.0.0.1', () => console.log('BAO · http://127.0.0.1:' + port + '/ru/'))
}
