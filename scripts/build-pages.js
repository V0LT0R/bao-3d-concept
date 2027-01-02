import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { langs, pages, contentTypes } from '../lib/copy.js'
import { render } from '../lib/render.js'
import { createStore } from '../lib/store.js'
import { pageLinks } from './paths.js'

const root = resolve(import.meta.dirname, '..')

export function buildPages(input, output) {
  mkdirSync(output, { recursive: true })
  const out = realpathSync(output)
  if (out !== resolve(output)) throw Error('Export directory must not be a symbolic link')
  const manifest = join(root, '.cache', 'pages-manifest.json')
  const generated = new Set()
  function destination(path) {
    const filename = resolve(out, path)
    if (!filename.startsWith(out + sep)) throw Error('Unexpected export path')
    mkdirSync(dirname(filename), { recursive: true })
    if (
      realpathSync(dirname(filename)) !== dirname(filename) ||
      (existsSync(filename) && realpathSync(filename) !== filename)
    )
      throw Error('Unexpected symlink in export')
    generated.add(filename)
    return filename
  }
  const write = (path, content) => writeFileSync(destination(path), content)
  const copy = (src, path) => copyFileSync(join(root, src), destination(path))
  const read = (src) => readFileSync(join(root, src), 'utf8')
  write('.nojekyll', '')
  // Only public client code and its runtime dependencies go to Pages.
  for (const name of readdirSync(join(root, 'public'))) {
    if (name.startsWith('admin.')) continue
    if (name.endsWith('.js') || name === 'style.css') {
      const text = read('public/' + name)
        .replaceAll("'/vendor/", "'../vendor/")
        .replaceAll("'/fonts/", "'../fonts/")
        .replace(/'\/static\/art\/([^']+)'/g, "new URL('./art/$1',import.meta.url).href")
      write('static/' + name, text)
    }
  }
  for (const name of readdirSync(join(root, 'public/art'))) {
    if (/\.(webp|png)$/.test(name)) copy('public/art/' + name, 'static/art/' + name)
  }
  copy('public/mark.svg', 'static/mark.svg')
  copy('scripts/catalogue.js', 'static/catalogue.js')
  copy('scripts/paths.js', 'static/paths.js')
  copy('lib/copy.js', 'static/copy.js')
  copy('lib/render.js', 'static/render.js')
  for (const name of ['three.core.js', 'three.module.js'])
    copy('node_modules/three/build/' + name, 'vendor/' + name)
  copy('node_modules/three/LICENSE', 'vendor/LICENSE.txt')
  for (const font of ['golos-text', 'manrope']) {
    const dir = 'node_modules/@fontsource-variable/' + font + '/'
    const css = read(dir + 'index.css')
    write('fonts/' + font + '/index.css', css)
    copy(dir + 'LICENSE', 'fonts/' + font + '/LICENSE.txt')
    for (const [, file] of css.matchAll(/url\(\.\/(files\/[\w-]+\.woff2)\)/g))
      copy(dir + file, 'fonts/' + font + '/' + file)
  }

  const portrait = join(input, 'portrait.webp')
  copyFileSync(
    existsSync(portrait) ? portrait : join(root, 'public/art/4.webp'),
    destination('static/art/portrait.webp'),
  )
  const store = createStore(input)
  let pageCount = 0
  try {
    // all() and file(id,false) both enforce publication state. Unattached
    // uploads, private drafts and raw database files never leave the store.
    const published = store.all()
    const extensions = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'application/pdf': 'pdf',
    }
    for (const r of published) {
      for (const key of ['image', 'thumb', 'pdf']) {
        if (!r[key]) continue
        const file = store.file(r[key], false)
        const ext = extensions[file?.mime]
        if (!ext || !/^[a-f0-9-]+$/i.test(r[key])) throw Error('Unavailable media for ' + r.slug)
        r[key] += '.' + ext
        write('media/' + r[key], file.bytes)
      }
    }
    const snapshot = { profile: store.profile, defaults: store.defaults, all: () => published }
    function build(path, lang, page = '', slug = '') {
      const html = render({ lang, page, slug, query: {}, store: snapshot, standalone: true })
      write([...path, 'index.html'].join('/'), pageLinks(html, path.length))
      pageCount++
    }
    build([], 'ru')
    for (const lang of langs) {
      build([lang], lang)
      for (const page of pages) build([lang, page], lang, page)
      for (const { type, slug } of published) {
        if (contentTypes.includes(type)) build([lang, type, slug], lang, type, slug)
      }
    }
  } finally {
    store.close()
  }

  // A new build must also unpublish deleted pages and attachments. Only
  // prune files from the previous export, leaving Git metadata untouched.
  if (out === join(root, '.cache', 'pages')) {
    if (existsSync(manifest)) {
      for (const name of JSON.parse(readFileSync(manifest, 'utf8'))) {
        const file = resolve(out, name)
        if (
          file.startsWith(out + sep) &&
          !name.startsWith('.') &&
          !generated.has(file) &&
          existsSync(file) &&
          realpathSync(file) === file
        )
          unlinkSync(file)
      }
    }
    writeFileSync(manifest, JSON.stringify([...generated].map((file) => file.slice(out.length + 1))))
  }
  return { pageCount, files: generated.size }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const output = join(root, '.cache', 'pages')
  const stats = buildPages(join(root, '.local'), output)
  console.log(output, stats)
}
