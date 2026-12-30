import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { PDFDocument, PDFName, PDFDict } from 'pdf-lib'
import { langs, ids, pages, contentTypes, sceneDefaults } from './copy.js'

export function check(ok, message = 'Проверьте заполненные поля.', code = 400) {
  if (!ok) throw Object.assign(new Error(message), { status: code })
}

const text = (value, max = 500) => {
  if (value == null) return ''
  check(
    typeof value === 'string' && value.length <= max,
    'Недопустимое значение или превышена длина поля (' + max + ').',
  )
  return value.trim()
}
export function clean(input, previous) {
  const type = previous?.type || input.type
  check(contentTypes.includes(type) || previous?.type === 'scene', 'Неизвестный тип записи.')
  const r = { id: previous?.id || randomUUID(), type, published: input.published === true, translations: {} }
  for (const lang of langs) {
    const entry = input.translations?.[lang]
    if (!entry) continue
    const fields =
      type === 'scene'
        ? ['label', 'title', 'accent', 'summary', 'button', 'target']
        : ['title', 'topic', 'summary', 'body', 'role', 'organization', 'authors']
    const data = Object.fromEntries(
      fields.map((k) => [k, text(entry[k], k === 'body' ? 90000 : k === 'summary' ? 1800 : 700)]),
    )
    if (!data.title) continue
    if (type === 'scene') {
      check(
        data.button &&
          (pages.includes(data.target) ||
            /^https:\/\/[^ \s]+$/i.test(data.target) ||
            /^mailto:[^\s@]+@[^\s@]+$/.test(data.target)),
        'Укажите подпись и адрес кнопки.',
      )
      check(
        (data.title + data.accent).length <= 100 && data.summary.length <= 360,
        'Сократите заголовок до 100, описание до 360 знаков.',
      )
    }
    r.translations[lang] = data
  }
  check(Object.keys(r.translations).length, 'Введите заголовок хотя бы на одном языке.')
  if (type === 'scene') return r
  r.slug = previous?.slug || text(input.slug, 100) || r.id
  check(
    /^[a-z0-9][a-z0-9-]{0,99}$/.test(r.slug),
    'Для адреса используйте латинские строчные буквы, цифры и дефис.',
  )
  r.featured = input.featured === true
  r.date = text(input.date, 10)
  check(
    !r.date || /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/.test(r.date),
    'Дата в формате ГГГГ-ММ-ДД, ГГГГ-ММ или ГГГГ.',
  )
  r.period = text(input.period, 80)
  r.link = text(input.link, 1024)
  check(
    !r.link || (/^https?:\/\//i.test(r.link) && URL.canParse(r.link)),
    'Нужна полная ссылка с https:// или http://.',
  )
  if (type === 'publications') {
    r.doi = text(input.doi, 250).replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    check(!r.doi || /^10\.\d{4,9}\/\S+$/i.test(r.doi), 'Некорректный DOI.')
    r.source = ['Scopus', 'ORCID'].includes(input.source) ? input.source : ''
  }
  return r
}

async function validate(file, preserveImage = false) {
  const bytes = file.buffer
  try {
    if (file.fieldname === 'pdf') {
      check(bytes.subarray(0, 5).toString() === '%PDF-')
      const pdf = await PDFDocument.load(bytes, { throwOnInvalidObject: true, updateMetadata: false })
      check(pdf.getPageCount() > 0)
      for (const [, object] of pdf.context.enumerateIndirectObjects()) {
        if (object instanceof PDFDict)
          for (const key of [
            'JS',
            'JavaScript',
            'AA',
            'OpenAction',
            'EmbeddedFiles',
            'Launch',
            'RichMedia',
            'XFA',
          ])
            check(!object.has(PDFName.of(key)))
      }
      return ['application/pdf', bytes]
    }
    const image = sharp(bytes, { limitInputPixels: 25000000, failOn: 'error' })
    const { format } = await image.metadata()
    check(['jpeg', 'png', 'webp'].includes(format))
    if (preserveImage && file.fieldname === 'image') {
      // Decode the complete scan before keeping its exact original bytes.
      await image.stats()
      return ['image/' + format, bytes]
    }
    const processed = await image
      .rotate()
      .resize({ width: file.fieldname === 'thumb' ? 640 : 3600, withoutEnlargement: true })
      .webp({ quality: 94 })
      .toBuffer()
    return ['image/webp', processed]
  } catch {
    check(
      false,
      'Не удалось проверить файл. Нужен JPG, PNG, WebP до 25 Мп или обычный PDF без активного содержимого.',
    )
  }
}
export function createStore(dir) {
  mkdirSync(dir, { recursive: true })
  const db = new DatabaseSync(join(dir, 'bao.sqlite'))
  db.exec(`PRAGMA foreign_keys = ON;
 CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, type TEXT, slug TEXT, live INTEGER, body TEXT, UNIQUE(type,slug));
 CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY,owner TEXT REFERENCES records(id) ON DELETE CASCADE, mime TEXT, bytes BLOB);
 CREATE TABLE IF NOT EXISTS state(key TEXT PRIMARY KEY, value TEXT);`)
  const seedPath = join(dir, 'seed.json')
  const seed = existsSync(seedPath)
    ? JSON.parse(readFileSync(seedPath, 'utf8'))
    : { profile: {}, records: [] }
  const profile = seed.profile
  const defaults = sceneDefaults(profile)
  const put = db.prepare(`INSERT INTO records VALUES(?,?,?,?,?)
 ON CONFLICT(id) DO UPDATE SET body=excluded.body,live=excluded.live`)
  const save = (r) => {
    if (r.featured && r.slot == null) {
      const size = r.type === 'certificates' ? 4 : 6
      const counts = Array(size).fill(0)
      for (const row of db.prepare('SELECT body FROM records WHERE type=?').all(r.type)) {
        const record = JSON.parse(row.body)
        if (record.featured && record.slot != null) counts[record.slot]++
      }
      let slot = [...r.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 0) % size
      while (counts[slot] > Math.min(...counts)) slot = (slot + 1) % size
      r.slot = slot
    }
    put.run(r.id, r.type, r.slug || null, +r.published, JSON.stringify(r))
  }
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      fn()
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  if (!db.prepare("SELECT 1 FROM state WHERE key='seed'").get()) {
    transaction(() => {
      for (const r of defaults) save(r)
      for (const r of seed.records) save({ ...clean(r), id: r.id })
      db.exec("INSERT INTO state VALUES('seed','1')")
    })
  }
  const decode = (row) => row && JSON.parse(row.body)
  const all = (admin = false) =>
    db
      .prepare('SELECT body FROM records' + (admin ? '' : ' WHERE live=1') + ' ORDER BY rowid DESC')
      .all()
      .map(decode)
  const find = (id) => decode(db.prepare('SELECT body FROM records WHERE id=?').get(id))
  transaction(() => {
    for (const r of all(true).reverse()) if (r.featured && r.slot == null) save(r)
  })
  const file = (id, admin) =>
    db
      .prepare(
        'SELECT mime,bytes FROM files JOIN records ON owner=records.id WHERE files.id=? AND (live=1 OR ?=1)',
      )
      .get(id, +admin)
  function remove(id) {
    check(!ids.includes(id), 'Сцену удалять нельзя.')
    check(db.prepare('DELETE FROM records WHERE id=?').run(id).changes, 'Запись не найдена.', 404)
  }
  async function edit(data, uploads) {
    const previous = data.id ? find(text(data.id)) : null
    check(!data.id || previous, 'Запись не найдена.', 404)
    const r = clean(data, previous)
    if (previous?.slot != null) r.slot = previous.slot
    const files = []
    for (const key of ['image', 'pdf', 'thumb']) {
      if (uploads[key]) {
        check(r.type !== 'scene')
        files.push([
          (r[key] = randomUUID()),
          r.id,
          ...(await validate(uploads[key][0], r.type === 'certificates')),
        ])
      } else if (previous?.[key] && !data.remove?.includes(key)) r[key] = previous[key]
    }
    if (r.type === 'certificates' && r.published) check(r.pdf || r.image, 'Нужен оригинал документа.')
    if ((uploads.image || (!r.image && previous?.image)) && !uploads.thumb) delete r.thumb
    if (r.image && !r.thumb) {
      const original = files.find((f) => f[0] === r.image)?.[3] || file(r.image, true).bytes
      files.push([
        (r.thumb = randomUUID()),
        r.id,
        'image/webp',
        await sharp(original).rotate().resize({ width: 560, withoutEnlargement: true }).webp().toBuffer(),
      ])
    }
    transaction(() => {
      if (previous)
        check(
          JSON.stringify(previous) === JSON.stringify(find(r.id)),
          'Материал уже изменён, обновите страницу.',
          409,
        )
      if (r.type !== 'scene') {
        const titles = Object.values(r.translations).map((v) => v.title.toLowerCase())
        for (const other of all(true)) {
          if (other.type !== r.type || other.id === r.id) continue
          check(other.slug !== r.slug, 'Этот адрес уже занят.', 409)
          if (r.type === 'publications')
            check(
              !(r.doi && r.doi.toLowerCase() === other.doi?.toLowerCase()) &&
                !Object.values(other.translations).some((v) => titles.includes(v.title.toLowerCase())),
              'Публикация с таким DOI или названием уже существует.',
              409,
            )
        }
      }
      save(r)
      for (const f of files) db.prepare('INSERT INTO files VALUES(?,?,?,?)').run(...f)
      for (const key of ['image', 'pdf', 'thumb'])
        if (previous?.[key] && previous[key] !== r[key])
          db.prepare('DELETE FROM files WHERE id=?').run(previous[key])
    })
    return r
  }
  return { all, edit, remove, find, file, profile, defaults, close: () => db.close() }
}
