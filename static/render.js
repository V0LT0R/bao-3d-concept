import { ids, pages, ui, localize, langs, contentTypes } from './copy.js'
// Route order is independent of the stable record IDs and illustration numbers.
const route = [0, 1, 2, 5, 3, 4, 6]
const e = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const pad = (n) => String(n).padStart(2, '0')
const art = (i) => (i ? '/static/art/' + i + '.webp' : '/portrait')
const safeURL = (url) => (/^https?:\/\//i.test(url) ? e(url) : '#')
const ext = (label, url) =>
  `<a class="external" href="${safeURL(url)}" target="_blank" rel="noopener noreferrer">${e(label)} ${icon('ne')}</a>`
const paths = {
  arrow: 'M3 12h18m-8-8 8 8-8 8',
  back: 'M21 12H3m8 8-8-8 8-8',
  down: 'M12 2v20m-8-8 8 8 8-8',
  ne: 'M5 19 19 5M6 5h13v13',
  paper: 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h4',
  profile: 'M17 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM2 22c0-10 20-10 20 0',
  theme: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 0v20a10 10 0 0 0 0-20Z',
  chevron: 'm4 8 8 8 8-8',
  menu: 'M1 8h22M1 16h22',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 7 7',
  plus: 'M12 4v16M4 12h16',
  close: 'M4 4l16 16M4 20 20 4',
}
function icon(name) {
  return `<svg aria-hidden="true" class="i ${name}" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`
}
function btn(id, name, label, cls = 'circle') {
  return `<button id="${id}" class="${cls}" title="${label}" aria-label="${label}">${icon(name)}</button>`
}
const scriptJSON = (o) => JSON.stringify(o).replaceAll('<', '\\u003c')
const fullDate = (x) => x?.split('-').reverse().join('.') || ''
const profiles = (p, count = 3) =>
  Object.entries(p.links || {})
    .slice(0, count)
    .map(([k, url]) => ext(k, url))
    .join('')
function illustration(idx, model) {
  return `<aside class="study" data-model="${model}" aria-hidden="true">
  <img class="fallback" src="${art(idx)}" alt="">
  <canvas></canvas>
  ${model === 'timeline' ? '<div class="year-label"></div>' : ''}
  </aside>`
}
function projectModel(record) {
  const topic = record.translations.en?.topic || record.topic || ''
  if (/equipment|internet of things|оборудование|интернет вещей|інтернет речей|обладнання/i.test(topic))
    return 'sensor'
  if (/scientometrics|text analysis|наукометр|анал.з текст/i.test(topic)) return 'network'
  return 'city'
}
function header(ctx) {
  const { lang, suffix, u, idx, home } = ctx
  return `<header class="bar"><div class="mast"><a class="brand" href="/${lang}/" aria-label="BAO">BAO<span>.</span></a>
 <nav id="navigation" aria-label="${u.nav}">${route.map((i, step) => `<a data-step="${step}" ${i === idx ? 'aria-current="page"' : ''} href="/${lang}/#${ids[i]}">${u.menu[i]}</a>`).join('')}
 <div class="mobile-tools"><button data-theme>${u.theme}</button>${ctx.standalone ? '' : `<a href="/admin">${u.login}</a>`}</div></nav>
 <div class="tools"><details class="languages"><summary aria-label="${u.language}">${lang.toUpperCase()}${icon('chevron')}</summary>
 <div>${langs.map((l) => `<a lang="${l}" hreflang="${l}" href="/${l}/${e(suffix)}" ${l === lang ? 'aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('')}</div></details>
 <button class="themeBtn" data-theme title="${u.theme}" aria-label="${u.theme}">${icon('theme')}</button>
 ${ctx.standalone ? '' : `<a class="circle login" href="/admin" aria-label="${u.login}" title="${u.login}">${icon('profile')}</a>`}
 <button class="burger" aria-expanded="false" aria-controls="navigation" aria-label="${u.nav}">${icon('menu')}</button></div></div></header>`
}
function contact(profile) {
  return `<div class="contacts">${profile.email ? `<a href="mailto:${e(profile.email)}">${e(profile.email)}</a>` : ''}
 ${(profile.phones || []).map((x) => `<a href="tel:${e(x.replace(/\s/g, ''))}">${e(x)}</a>`).join('')}</div>`
}
function positions(records, i) {
  // Keep placement independent of the sort order in the catalogue.
  const grids = {
    3: [
      [0.575, 0.372],
      [0.794, 0.54],
      [0.729, 0.231],
      [0.89, 0.32],
      [0.503, 0.61],
      [0.705, 0.656],
    ],
    4: [
      [0.724, 0.467],
      [0.58, 0.33],
      [0.885, 0.611],
      [0.648, 0.75],
      [0.825, 0.236],
      [0.49, 0.55],
    ],
    5: [
      [0.755, 0.49],
      [0.55, 0.55],
      [0.46, 0.58],
      [0.41, 0.57],
    ],
  }
  const featured = records.filter((r) => r.featured && r.type === pages[i])
  return grids[i].flatMap((pos, slot) => {
    const group = featured.filter((r) => r.slot === slot)
    if (!group.length) return []
    const others = group.slice(1, 5).map(({ slug, title }) => ({ slug, title }))
    return [{ ...group[0], pos, others, total: group.length }]
  })
}
function spots(ctx, i) {
  const { u, records, lang } = ctx
  if (i === 6) return `<span class="pin city" data-x=".78" data-y=".47">${u.city}<b></b></span>`
  if (i < 2) return ''
  const pins =
    i === 2
      ? [
          { pos: [0.73, 0.46], title: u.layers[0], summary: u.layers[1] },
          { pos: [0.66, 0.67], title: u.layers[2], summary: u.layers[3] },
        ]
      : positions(records, i)
  return pins
    .map(
      ({ pos: [x, y], title, summary, topic, slug, slot, others, total, thumb }) =>
        `<button class="pin ${i === 4 ? 'node' : ''}" data-slot="${slot ?? ''}" data-x="${x}" data-y="${y}" aria-label="${e(title)}" aria-expanded="false" data-topic="${e(topic)}" ${slug ? `data-link="/${lang}/${pages[i]}/${e(slug)}" data-group="${e(JSON.stringify(others))}" data-total="${total}" data-thumb="${e(thumb)}"` : `data-info="${e(summary)}"`}>${total > 1 ? total : i === 4 ? '' : icon('plus')}</button>`,
    )
    .join('')
}
function journey(ctx) {
  const { lang, u, profile, scenes } = ctx
  return `<div id="stage" aria-hidden="true"><canvas id="world"></canvas><canvas id="thread"></canvas></div>
 <main id="journey">${route
   .map((i) => {
     const { label, title, accent, summary, button, target } = scenes[i]
     const h = i ? 'h2' : 'h1'
     const link = pages.includes(target) ? '/' + lang + '/' + target : target
     return `<section id="${ids[i]}" class="scene" data-index="${i}" aria-label="${u.menu[i]}">
 <div class="art"><img ${i ? 'loading="lazy"' : 'fetchpriority="high"'} src="${art(i)}" alt=""/><div class="spots">${spots(ctx, i)}</div></div>
 <div class="copy"><div class="eyebrow">${e(label)}</div>
 <${h}><span>${e(title)}</span><em>${e(accent)}</em></${h}>
 <p>${e(summary)}</p>${i === 6 ? contact(profile) : ''}
 <div class="actions"><a class="primary" href="${e(link)}">${e(button)} ${icon(i === 6 ? 'ne' : 'arrow')}</a>${i === 4 ? profiles(profile, 2) : ''}</div></div>
 </section>`
   })
   .join('')}</main>
 <div class="tip" hidden></div>
 <footer class="tour"><button class="scroll"><span class="circle">${icon('down')}</span><span>${u.down}</span></button>
 <div class="meter"><output>01</output><span class="separator"> / </span><div class="track">${route.map((i, step) => `<a href="#${ids[i]}" data-step="${step}" aria-label="${u.menu[i]}"></a>`).join('')}</div><span>07</span></div>
 <div class="arrows">${btn('prev', 'back', u.prev)}${btn('next', 'arrow', u.next)}</div>
 <button class="skip" hidden>${u.skip} ${icon('arrow')}</button></footer>`
}
function details(ctx) {
  const { profile: p, u, idx, lang, scenes } = ctx
  const list = idx === 1 ? p.experience : idx === 2 ? p.activities : []
  const model = ['network', 'timeline', 'sensor', null, null, null, 'globe'][idx]
  return `<h1>${e(u.titles[idx])}</h1><div class="bio"><article>
 ${idx === 0 ? '<img class="bio-portrait" src="/portrait" alt="">' : ''}
 ${idx === 0 || idx === 6 ? `<h2>${e(p.names?.[lang] || 'BAO')}</h2><p>${e(scenes[0].summary)}\nAstana IT University\n${e(p.teaching?.[lang])}</p><div class="actions">${profiles(p)}</div>${contact(p)}<div class="actions">${ext('Astana IT University', 'https://astanait.edu.kz/')}</div>` : ''}
 ${[0, 2].includes(idx) ? `<h2>${u.expertise}</h2><ul>${u.expertiseList.map((s) => `<li>${s}</li>`).join('')}</ul>` : ''}
 ${(list || []).map((x) => `<div class="event"><time>${e(x.year.replace('since ', lang === 'ru' ? 'с ' : lang === 'uk' ? 'з ' : 'since ').replace('present', lang === 'ru' ? 'н. в.' : lang === 'uk' ? 'дотепер' : 'present'))}</time><span>${e(x[lang] || x.en || x.uk)}</span></div>`).join('')}
 <div class="actions">${route
   .slice(1, -1)
   .filter((i) => i !== idx)
   .map((i) => `<a href="/${lang}/${pages[i]}">${u.menu[i]} ${icon('ne')}</a>`)
   .join('')}</div></article>
 ${illustration(idx, model)}</div>`
}
// Static pages can reapply the same filters client-side. Ship only the
// localized fields a public card or its search index actually uses.
function staticCatalogue(ctx) {
  const { lang, page, idx, profile, records } = ctx
  const cards = records
    .filter((r) => r.type === page)
    .map((r) => ({
      type: page,
      slug: r.slug,
      title: r.title,
      date: r.date,
      topic: r.topic,
      source: r.source,
      period: r.period,
      summary: r.summary,
      thumb: r.thumb,
      image: r.image,
      search: searchText(r),
      model: projectModel(r),
    }))
  const data = { lang, page, idx, profile: { links: profile.links }, records: cards }
  return `<div id="catalogue">${catalogue(ctx)}</div>
  <script type="application/json" id="catalogue-data">${scriptJSON(data)}</script>
  <script type="module" src="/static/catalogue.js"></script>`
}

const searchText = (r) =>
  [r.title, r.topic, r.summary, r.authors, r.doi, r.organization, r.body, r.period].join(' ').toLowerCase()

export function catalogue(ctx) {
  const { lang, u, page, idx, profile, query, records } = ctx
  const { q = '', topic = '', order = '', kind = '' } = query
  const all = records.filter((r) => r.type === page)
  const topics = [...new Set(all.map((r) => r.topic).filter(Boolean))]
  const search = String(q).trim().toLowerCase()
  const items = all
    .filter(
      (r) =>
        (!topic || r.topic === topic) &&
        (!kind || (kind === 'external' ? !!r.source : !r.source)) &&
        (r.search ?? searchText(r)).includes(search),
    )
    .sort((a, b) => (order === 'asc' ? 1 : -1) * (a.date || '').localeCompare(b.date || ''))
  const last = Math.ceil(items.length / 9)
  const n = Math.min(last || 1, Math.max(1, parseInt(query.p) || 1))
  const href = (props) => '?' + e(new URLSearchParams({ q, topic, order, kind, ...props }).toString())
  const chip = (label, filters, on) =>
    `<a class="chip ${on ? 'chosen' : ''}" href="${href(filters)}">${e(label)}</a>`
  return `<div class="intro"><h1>${e(u.titles[idx])}</h1>
 <form class="search"><button aria-label="${u.searchBtn}">${icon('search')}</button><input name="q" type="search" placeholder="${u.search}" aria-label="${u.search}" value="${e(q)}">
 ${Object.entries({ topic, order, kind })
   .map(([k, v]) => `<input type="hidden" name="${k}" value="${e(v)}">`)
   .join('')}</form></div>
 <div class="filters">${chip(u.all, { topic: '', kind: '' }, !topic && !kind)}${topics.map((t) => chip(t, { topic: t }, topic === t)).join('')}
 <a class="sort" href="${href({ order: order === 'asc' ? 'desc' : 'asc' })}">${order === 'asc' ? u.oldest : u.newest} ${icon('down')}</a></div>
 ${idx === 4 ? `<div class="filters">${chip(u.authors, { kind: kind === 'original' ? '' : 'original' }, kind === 'original')}${chip(u.bibliography, { kind: kind === 'external' ? '' : 'external' }, kind === 'external')}${profiles(profile)}</div>` : ''}
 <div class="list list${idx}">${items
   .slice((n - 1) * 9, n * 9)
   .map(
     (r) => `<a class="item" href="/${lang}/${page}/${e(r.slug)}">
 ${idx === 4 && !r.thumb && !r.image ? '<span class="paper-icon">' + icon('paper') + '</span>' : `<img loading="lazy" alt="" src="${r.thumb || r.image ? '/media/' + (r.thumb || r.image) : art(idx === 3 ? { sensor: 2, city: 3, network: 4 }[r.model ?? projectModel(r)] : idx)}"/>`}
 <div><small>${e([r.topic, r.source, idx !== 4 && r.period].filter(Boolean).join(' / '))}</small><h2>${e(r.title)}</h2>${idx === 3 ? `<p>${e(r.summary)}</p>` : ''}</div>
 ${idx === 4 ? `<time>${e(fullDate(r.date))}</time>` : ''}<span class="circle">${icon('ne')}</span></a>`,
   )
   .join('')}</div>
 ${!items.length ? `<p class="empty">${all.length ? u.none : u.empty}</p>` : ''}
 ${last > 1 ? `<div class="filters pager">${Array.from({ length: last }, (_, k) => chip(k + 1, { p: k + 1 }, k + 1 === n)).join('')}</div>` : ''}`
}
function moreRecords({ idx, u, records, lang, page }, current) {
  if (idx === 5) return ''
  const related = records
    .filter((r) => r.type === page && r.id !== current.id)
    .sort(
      (a, b) =>
        Number(b.topic === current.topic) - Number(a.topic === current.topic) ||
        (b.date || '').localeCompare(a.date || ''),
    )
    .slice(0, 2)
  if (!related.length) return ''
  return `<section class="related"><h2>${idx === 3 ? u.otherProjects : u.otherWorks}</h2><div>
  ${related.map((r) => `<a href="/${lang}/${page}/${e(r.slug)}"><small>${e(r.topic || r.source)}</small><span>${e(r.title)}</span>${icon('arrow')}</a>`).join('')}
  </div></section>`
}
function reader(ctx, r) {
  const { u, idx } = ctx
  const scan = idx === 5
  const project = idx === 3
  const code = project && /^[A-Z]{2}\d{6,}$/.test(r.summary) ? r.summary : ''
  const body = project && r.body === r.title ? '' : r.body
  const english = project && body && body === r.translations.en?.title
  const facts = [
    [u.period, r.period || fullDate(r.date)],
    [u.role, r.role],
    [u.code, code],
  ].filter(([, v]) => v)
  const meta =
    project && facts.length
      ? `<dl class="facts">${facts.map(([label, v]) => `<div><dt>${label}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>`
      : ''
  const summary = [r.authors, r.organization, !code && r.summary].filter(Boolean).join('\n')
  const link =
    r.link && !(project && /^(?:.+\.)?bao-cv\.com$/i.test(new URL(r.link).hostname))
      ? ext(project ? u.projectLink : u.source, r.link)
      : ''
  const original = '/media/' + (r.pdf || r.image)
  const visual =
    scan || r.image
      ? `<aside class="media">${scan && r.pdf ? `<iframe title="PDF" src="${original}"></iframe>` : `<img class="${scan ? 'scan' : ''}" alt="" src="/media/${r.image}"/>`}
 ${scan && r.image ? `<button class="zoom">${icon('plus')} ${u.zoom}</button><dialog><form method="dialog"><button>${u.close} ×</button></form><img alt="" src="/media/${r.image}"></dialog>` : ''}</aside>`
      : illustration(idx, project ? projectModel(r) : 'network')
  return `<div class="reader"><article><div class="eyebrow">${e([r.topic || u.menu[idx], r.source, !project && (r.period || fullDate(r.date))].filter(Boolean).join(' / '))}</div>
 <h1 class="${r.title.length > 74 ? 'long' : ''}">${e(r.title)}</h1>${meta}${summary ? `<p>${e(summary)}</p>` : ''}
 ${body ? `<div class="prose">${english ? `<h2>${u.english}</h2>` : ''}${e(body)}</div>` : ''}
 <div class="actions">${r.doi ? ext('DOI', 'https://doi.org/' + r.doi) : ''}${link}${r.pdf || scan ? `<a class="primary" href="${original}" target="_blank" rel="noopener">${r.pdf ? 'PDF' : u.original} ${icon('ne')}</a>` : ''}</div></article>
 ${visual}</div>${moreRecords(ctx, r)}`
}
export function render({ lang, page, slug, query, store, version = '', standalone = false }) {
  const home = !page,
    idx = home ? 0 : pages.indexOf(page)
  if (idx < 0) return
  const u = ui(lang),
    profile = store.profile
  const records = store.all().map((r) => localize(r, lang))
  const scenes = store.defaults.map((r) => records.find((s) => s.id === r.id) || localize(r, lang))
  const suffix =
    page + (slug ? '/' + slug : '') + (Object.keys(query).length ? '?' + new URLSearchParams(query) : '')
  const ctx = { lang, page, slug, query, home, idx, u, profile, records, scenes, suffix, standalone }
  const r = slug && records.find((r) => r.type === page && r.slug === slug)
  if (slug && !r) return
  const title = (r?.title || (home ? scenes[0].title + ' ' + scenes[0].accent : u.titles[idx])) + ' · BAO'
  const back = slug ? '/' + lang + '/' + page : '/' + lang + '/#' + ids[idx]
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>${e(title)}</title><meta name="description" content="${e(r?.summary || scenes[idx].summary)}">
 <meta name="theme-color" content="#040e19"><link rel="icon" href="/static/mark.svg">
 ${langs.map((l) => `<link rel="alternate" hreflang="${l}" href="/${l}/${e(suffix)}">`).join('')}
 <link rel="stylesheet" href="/static/style.css"><script src="/static/theme.js"></script></head>
 <body class="${home ? 'home' : 'inside'}" data-version="${version}">${header(ctx)}
 ${
   home
     ? journey(ctx)
     : `<main class="page"><a class="return" href="${back}">${icon('back')} ${slug ? u.titles[idx] : u.menu[idx]}</a>
 ${r ? reader(ctx, r) : contentTypes.includes(page) ? (standalone ? staticCatalogue(ctx) : catalogue(ctx)) : details(ctx)}
 <footer class="pagefoot"><small>BAO / ${u.menu[idx]}</small><a href="#">↑ ${u.top}</a></footer></main>`
 }
 <div id="offline" hidden>${u.offline}</div><script type="application/json" id="labels">${scriptJSON(u)}</script>
 <script type="module" src="/static/app.js"></script></body></html>`
}
