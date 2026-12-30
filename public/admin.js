const $ = (sel) => document.querySelector(sel)
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const kinds = {
  all: 'Все материалы',
  scene: 'Тексты сцен',
  publications: 'Статьи',
  projects: 'Проекты',
  certificates: 'Сертификаты',
}
const names = { scene: 'Текст сцены', publications: 'Статья', projects: 'Проект', certificates: 'Сертификат' }
const scenes = ['profile', 'career', 'research', 'projects', 'publications', 'certificates', 'contacts']
const destinations = [
  'about',
  'experience',
  'activity',
  'projects',
  'publications',
  'certificates',
  'contact',
]
const editor = $('#editor')
const sceneLabels = ['Профиль', 'Опыт', 'Исследования', 'Проекты', 'Статьи', 'Сертификаты', 'Контакты']
const fields = {
  label: 'Надпись над заголовком',
  title: 'Заголовок',
  accent: 'Выделенная часть',
  summary: 'Краткое описание',
  button: 'Подпись кнопки',
  target: 'Назначение кнопки',
  topic: 'Тема',
  body: 'Основной текст',
  role: 'Роль',
  organization: 'Организация',
  authors: 'Авторы',
  date: 'Дата · ГГГГ-ММ-ДД',
  period: 'Период',
  link: 'Внешняя ссылка',
  slug: 'Постоянный адрес · латиница',
  doi: 'DOI',
}
const translate = {
  scene: ['label', 'title', 'accent', 'summary', 'button', 'target'],
  publications: ['title', 'topic', 'summary', 'body', 'authors'],
  projects: ['title', 'topic', 'summary', 'body', 'role'],
  certificates: ['title', 'topic', 'organization', 'summary', 'body'],
}
let records = [],
  type = 'all',
  status = 'all',
  page = 1,
  record,
  lang = 'ru',
  noticeTimer
const objectURLs = new Map()
function notify(message) {
  const box = $('#notice')
  box.textContent = message
  box.hidden = false
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (box.hidden = true), 5500)
}
async function request(url, method = 'GET', body) {
  const headers = { 'X-BAO': 'editor' }
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }
  let res
  try {
    res = await fetch('/api/' + url, { method, body, headers })
  } catch {
    throw Error('Сервер недоступен. Проверьте подключение и повторите попытку.')
  }
  if (res.status === 401) {
    $('#login').hidden = false
    $('#desk').hidden = true
  }
  const data = await res.json()
  if (!res.ok) throw Error(data.error)
  return data
}
function chip(label, value, selected) {
  return `<button class="chip ${value === selected ? 'chosen' : ''}" type="button" data-key="${value}">${label}</button>`
}
function pic(r) {
  const i =
    r.type === 'scene' ? scenes.indexOf(r.id) : { projects: 3, certificates: 5, publications: 4 }[r.type]
  if (r.thumb || r.image) return '/media/' + (r.thumb || r.image)
  return !i ? '/portrait' : '/static/art/' + i + '.webp'
}
const titleOf = (r) => r.translations.ru?.title || r.translations.en?.title || r.translations.uk?.title
const badge = (published) =>
  published ? '<b class="live">● &nbsp;Опубликовано</b>' : '<b class="draft">● &nbsp;Черновик</b>'
function list() {
  for (const b of document.querySelectorAll('nav button'))
    b.classList.toggle('current', b.dataset.key === type)
  $('#status').innerHTML = [
    ['Все', 'all'],
    ['Опубликовано', 'live'],
    ['Черновики', 'draft'],
  ]
    .map(([label, val]) => chip(label, val, status))
    .join('')
  $('#add').hidden = type === 'scene'
  const q = $('#query').value.toLowerCase().trim()
  const rows = records.filter(
    (r) =>
      (type === 'all' || r.type === type) &&
      (status === 'all' || r.published === (status === 'live')) &&
      JSON.stringify(r.translations).toLowerCase().includes(q),
  )
  if (type === 'scene') rows.sort((a, b) => scenes.indexOf(a.id) - scenes.indexOf(b.id))
  else rows.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const count = Math.ceil(rows.length / 10)
  page = Math.min(count || 1, page)
  $('#rows').innerHTML =
    `<div class="row"><small>Название</small><small>Раздел</small><small>Статус</small><small>Дата</small><span></span></div>` +
    (rows
      .slice((page - 1) * 10, page * 10)
      .map(
        (r) =>
          `<button class="row" data-id="${esc(r.id)}"><strong><img loading="lazy" alt="" src="${pic(r)}">${esc(r.type === 'scene' ? sceneLabels[scenes.indexOf(r.id)] + ' · ' + titleOf(r) : titleOf(r))}</strong><span>${names[r.type]}</span><span>${badge(r.published)}</span><time>${esc(r.date || '—')}</time><span>•••</span></button>`,
      )
      .join('') || '<p class="empty">Записей пока нет.</p>')
  $('#pages').innerHTML =
    count <= 1 ? '' : Array.from({ length: count }, (_, i) => chip(i + 1, i + 1, page)).join('')
}
function release() {
  for (const url of objectURLs.values()) URL.revokeObjectURL(url)
  objectURLs.clear()
}
function library() {
  release()
  editor.hidden = true
  $('#library').hidden = false
  list()
  window.scrollTo(0, 0)
}
async function load(silent = false) {
  try {
    records = await request('admin/records')
    $('#login').hidden = true
    $('#desk').hidden = false
    library()
  } catch (err) {
    if (!silent || $('#login').hidden) notify(err.message)
  }
}
$('nav').innerHTML = Object.keys(kinds)
  .map((k, i) => `<button data-key="${k}"><span>0${i + 1}</span>${kinds[k]}</button>`)
  .join('')
$('nav').onclick = (ev) => {
  const btn = ev.target.closest('button')
  if (!btn) return
  type = btn.dataset.key
  page = 1
  status = 'all'
  $('#query').value = ''
  library()
}
$('#signin').onsubmit = async (ev) => {
  ev.preventDefault()
  try {
    await request('login', 'POST', Object.fromEntries(new FormData(ev.target)))
    ev.target.reset()
    await load()
  } catch (err) {
    notify(err.message)
  }
}
$('#logout').onclick = async () => {
  try {
    await request('admin/logout', 'POST')
    location.reload()
  } catch (err) {
    notify(err.message)
  }
}
$('#status').onclick = (ev) => {
  if (ev.target.dataset.key) {
    status = ev.target.dataset.key
    page = 1
    list()
  }
}
$('#query').oninput = () => {
  page = 1
  list()
}
$('#pages').onclick = (ev) => {
  if (ev.target.dataset.key) {
    page = +ev.target.dataset.key
    list()
    scrollTo(0, 0)
  }
}
$('#add').onclick = () => (type === 'all' ? $('#type').showModal() : edit({ type, translations: {} }))
$('#type').onclose = (ev) => {
  if (ev.target.returnValue) edit({ type: ev.target.returnValue, translations: {} })
  ev.target.returnValue = ''
}
$('#rows').onclick = (ev) => {
  const id = ev.target.closest('[data-id]')?.dataset.id
  if (id) edit(records.find((r) => r.id === id))
}
function field(key, data = {}) {
  const label = key === 'topic' && record.type === 'certificates' ? 'Тип документа' : fields[key]
  const val = esc(data[key])
  const attrs = `name="${key}" ${key === 'slug' && record.id ? 'readonly' : ''} ${key === 'target' ? 'list="targets"' : ''}`
  const input = ['body', 'summary'].includes(key)
    ? `<textarea ${attrs}>${val}</textarea>`
    : `<input ${attrs} value="${val}">`
  return `<label>${label}${input}</label>`
}
function localized() {
  $('#tabs').innerHTML = ['ru', 'uk', 'en'].map((l) => chip(l.toUpperCase(), l, lang)).join('')
  $('#localized').innerHTML =
    translate[record.type].map((k) => field(k, record.translations[lang])).join('') +
    `<datalist id="targets">${destinations.map((k, i) => `<option value="${k}">${sceneLabels[i]}</option>`).join('')}</datalist>`
}
function readFields() {
  const data = new FormData(editor)
  record.translations[lang] = Object.fromEntries(translate[record.type].map((k) => [k, data.get(k)]))
  for (const key of ['date', 'slug', 'link', 'doi', 'period', 'source'])
    if (data.has(key)) record[key] = data.get(key)
  record.featured = data.has('featured')
  record.remove = data.getAll('remove')
}
$('#tabs').onclick = (ev) => {
  if (ev.target.dataset.key) {
    readFields()
    lang = ev.target.dataset.key
    localized()
  }
}
function edit(item) {
  record = structuredClone(item)
  lang = 'ru'
  $('#library').hidden = true
  editor.hidden = false
  const kind = record.type,
    scene = kind === 'scene'
  $('#heading').textContent = names[kind] + (scene ? ' · ' + sceneLabels[scenes.indexOf(item.id)] : '')
  $('#state').innerHTML = badge(item.published)
  $('#draft').textContent = item.published ? 'Снять с публикации' : 'Сохранить черновик'
  $('#publish').textContent = item.published ? 'Сохранить изменения ↗' : 'Опубликовать ↗'
  $('#remove').hidden = !item.id || scene
  localized()
  const file = (key, label) =>
    `<label>${label}<input type="file" name="${key}" accept="${key === 'pdf' ? 'application/pdf' : 'image/jpeg,image/png,image/webp'}"></label>${record[key] ? `<label><input type="checkbox" name="remove" value="${key}">Убрать файл</label>` : ''}`
  const cover = `<img id="cover" alt="" src="${pic(record)}">`
  $('#common').innerHTML = scene
    ? cover +
      '<p>Выберите раздел из списка или введите ссылку https:// либо mailto:. Если перевод пуст, используется доступный язык.</p>'
    : cover +
      file('image', kind === 'certificates' ? 'Изображение документа' : 'Обложка') +
      file('pdf', 'Файл PDF') +
      (kind === 'certificates' ? file('thumb', 'Миниатюра') : '') +
      field('date', item) +
      field('slug', item) +
      field('link', item) +
      (kind === 'projects' ? field('period', item) : '') +
      (kind === 'publications'
        ? field('doi', item) +
          `<label>Источник<select name="source"><option value="">Авторская статья</option>${['ORCID', 'Scopus'].map((k) => `<option ${item.source === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>`
        : '') +
      `<label><input type="checkbox" name="featured" ${item.featured ? 'checked' : ''}>Показать ${kind === 'certificates' ? 'в 3D-галерее' : kind === 'projects' ? 'на карте' : 'на графе'}</label>`
  scrollTo(0, 0)
}
editor.onchange = (ev) => {
  const el = ev.target
  if (el.type !== 'file') return
  const file = el.files[0]
  if (!file) return
  if (file.size > 10 * 1024 * 1024) {
    el.value = ''
    notify('Лимит 10 МБ на файл.')
    return
  }
  if (objectURLs.has(el.name)) URL.revokeObjectURL(objectURLs.get(el.name))
  const url = URL.createObjectURL(file)
  objectURLs.set(el.name, url)
  if (el.name !== 'pdf') $('#cover').src = url
}
$('#preview').onclick = () => {
  readFields()
  const data = [record.translations[lang], ...Object.values(record.translations)].find((t) => t.title) || {}
  const img = `<img alt="" src="${$('#cover').src}">`
  const pdf = objectURLs.get('pdf') || (record.pdf ? '/media/' + record.pdf : '')
  const scene = record.type === 'scene'
  $('#sample').innerHTML = scene
    ? `<section class="scene"><div class="art">${img}</div><div class="copy"><div class="eyebrow">${esc(data.label)}</div><h1>${esc(data.title)}<em>${esc(data.accent)}</em></h1><p>${esc(data.summary)}</p><div class="actions"><span class="primary">${esc(data.button)} →</span></div></div></section>`
    : `<div class="preview-grid"><article><small>${esc([data.topic, record.date, record.period].filter(Boolean).join(' / '))}</small><h1>${esc(data.title)}</h1><p>${esc([data.authors, data.organization, data.role, data.summary].filter(Boolean).join('\n'))}</p><div class="prose">${esc(data.body)}</div><p>${esc([record.doi, record.link].filter(Boolean).join('\n'))}</p></article><div>${img}${pdf ? `<a href="${pdf}" target="_blank" rel="noopener">PDF ↗</a>` : ''}</div></div>`
  $('#proof').showModal()
}
$('#back').onclick = library
$('#remove').onclick = async () => {
  if (!confirm('Удалить материал и его файлы без возможности восстановления?')) return
  try {
    await request('admin/records/' + record.id, 'DELETE')
    await load()
    notify('Материал удалён.')
  } catch (error) {
    notify(error.message)
  }
}
editor.onsubmit = async (ev) => {
  ev.preventDefault()
  const publish = ev.submitter?.name === 'publish'
  if (!publish && record.published && !confirm('Снять материал с публикации и сохранить как черновик?'))
    return
  readFields()
  const body = new FormData()
  body.append('data', JSON.stringify({ ...record, published: publish }))
  for (const input of editor.querySelectorAll('input[type=file]'))
    if (input.files[0]) body.append(input.name, input.files[0])
  $('#draft').disabled = $('#publish').disabled = true
  try {
    await request('admin/records', 'POST', body)
    await load()
    notify(publish ? 'Изменения опубликованы.' : 'Черновик сохранён.')
  } catch (error) {
    notify(error.message)
  } finally {
    $('#draft').disabled = $('#publish').disabled = false
  }
}
load(true)
