const base = 'https://bao-cv.com/'
async function get(url, asJSON = false) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(25000),
    headers: { Accept: asJSON ? 'application/json' : 'text/html' },
  })
  if (!res.ok) throw Error('Public source unavailable (' + res.status + '): ' + url)
  return asJSON ? res.json() : res.text()
}
export async function readPublicData() {
  const profile = { names: {}, teaching: {}, links: {}, phones: [], grants: {} }
  const result = { profile }
  for (const [lang, suffix] of [
    ['en', ' of teaching.'],
    ['ru', ' преподавания.'],
    ['uk', ' викладання.'],
  ]) {
    const html = await get(base + (lang === 'en' ? '' : lang + '/') + 'index.html')
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1])
    const person = data['@graph'].find((node) => node['@type'] === 'Person')
    profile.names[lang] = lang === 'en' ? person.name : person.name.split(' ').reverse().join(' ')
    const years = html.match(/index_teaching_years">([^<]+)</)?.[1]
    if (years) profile.teaching[lang] = years + suffix
    if (lang !== 'en') continue
    profile.email = html.match(/href="mailto:([^"]+)"/)?.[1] || ''
    profile.phones = [...html.matchAll(/href="tel:[^"]+">([^<]+)</g)].map((m) => m[1])
    for (const url of person.sameAs) {
      const host = new URL(url).hostname
      if (host === 'orcid.org') profile.links.ORCID = url
      if (host === 'www.scopus.com') profile.links.Scopus = url
      if (host.startsWith('scholar.google.')) profile.links['Google Scholar'] = url
    }
  }
  const id = profile.links.ORCID?.match(/^https:\/\/orcid\.org\/([\dX-]+)$/)?.[1]
  if (!id) throw Error('Public ORCID missing from profile')
  for (const name of ['experience', 'activities', 'projects'])
    result[name] = await get(base + 'api/' + name, true)
  result.works = await get('https://pub.orcid.org/v3.0/' + id + '/works', true)
  let selected = 0
  for (const entry of result.projects) {
    for (const [, key] of entry.descriptionEn.matchAll(/\(([A-Z]{2}\d+)\)/g)) {
      if (!profile.grants[key]) profile.grants[key] = { featured: selected++ < 3 }
    }
  }
  return result
}
