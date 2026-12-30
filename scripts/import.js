import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { readPublicData } from './public-data.js'

// Offline adapter. The inputs are public exports, never credentials or a production connection.
const dir = process.argv[2] || '.reference'
const source = process.argv.includes('--online') ? await readPublicData() : null
const read = (file) => (source ? source[file] : JSON.parse(readFileSync(join(dir, file + '.json'), 'utf8')))
const profile = read('profile')
const lines = (name) =>
  read(name).map((x) => ({
    year: x.year,
    ru: profile[name]?.[x._id] || x.descriptionRu || '',
    en: x.descriptionEn,
    uk: x.descriptionUa,
  }))
const records = []
const used = new Set()
const unique = (k) => {
  if (used.has(k)) return false
  used.add(k)
  return true
}
for (const entry of read('projects')) {
  const grants = [
    ...entry.descriptionEn.replace(/\s+/g, ' ').matchAll(/\(([A-Z]{2}\d+)\) "([^"]+)" \((\d{4}-\d{4})\)/g),
  ]
  for (const [, key, title, period] of grants) {
    if (!unique(key)) continue
    const id = key.toLowerCase()
    const info = profile.grants?.[key] || {}
    records.push({
      id,
      slug: id,
      type: 'projects',
      date: period.slice(0, 4),
      period,
      featured: !!info.featured,
      published: true,
      translations: Object.fromEntries(
        ['ru', 'en', 'uk'].map((lang) => [
          lang,
          {
            title: info[lang]?.title || title,
            topic: info[lang]?.topic || key,
            role: info[lang]?.role || '',
            summary: info[lang]?.summary || key,
            body: lang === 'en' ? '' : title,
          },
        ]),
      ),
    })
  }
}
for (const group of read('works').group) {
  const item = group['work-summary'][0]
  const id = 'orcid-' + item['put-code']
  const title = item.title.title.value
  const doi =
    item['external-ids']?.['external-id']
      ?.find((e) => e['external-id-type'] === 'doi')
      ?.['external-id-value']?.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '') || ''
  if (!unique(title.trim().toLowerCase()) || (doi && !unique(doi.toLowerCase()))) continue
  const date = item['publication-date']
  const topic = /cit|scientom|publicat|публікац|цитир|наукометр|scopus/i.test(title)
    ? ['Наукометрия', 'Наукометрія', 'Scientometrics']
    : /near dup|пошук|дублікат/i.test(title)
      ? ['Поиск совпадений', 'Пошук збігів', 'Similarity search']
      : /hydro|emissions/i.test(title)
        ? ['Окружающая среда', 'Довкілля', 'Environment']
        : /predict|forecast|прогноз/i.test(title)
          ? ['Прогнозирование', 'Прогнозування', 'Forecasting']
          : ['Информационные системы', 'Інформаційні системи', 'Information systems']
  records.push({
    id,
    slug: id,
    type: 'publications',
    source: 'ORCID',
    published: true,
    featured: records.filter((r) => r.featured && r.type === 'publications').length < 6,
    doi,
    link: /^https?:\/\//.test(item.url?.value) ? item.url.value : profile.links.ORCID,
    date: [date?.year?.value, date?.month?.value, date?.day?.value].filter(Boolean).join('-'),
    translations: Object.fromEntries(
      ['ru', 'uk', 'en'].map((lang, l) => [
        lang,
        { title, topic: topic[l], summary: item['journal-title']?.value || 'ORCID' },
      ]),
    ),
  })
}
const { grants, ...rest } = profile
const out = {
  profile: { ...rest, experience: lines('experience'), activities: lines('activities') },
  records,
}
if (process.argv.includes('--check')) {
  console.log(
    'Import check',
    out.records.length,
    'records,',
    out.profile.experience.length,
    'career events,',
    out.profile.activities.length,
    'activities',
  )
  process.exit(0)
}
mkdirSync('.local', { recursive: true })
if (existsSync('.local/seed.json') && !process.argv.includes('--replace'))
  throw Error('Seed exists. Use --replace to refresh the import file.')
writeFileSync('.local/seed.json', JSON.stringify(out, null, 2))
console.log(records.length, 'records ready for initial import.')
