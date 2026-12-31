import { follow } from './motion.js'
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const root = document.documentElement
const labels = JSON.parse($('#labels').textContent)
const narrow = matchMedia('(max-width:760px),(max-aspect-ratio:1/1)')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const menu = $('#navigation'),
  burger = $('.burger')
function toggleMenu(on) {
  burger.setAttribute('aria-expanded', on)
  menu.classList.toggle('open', on)
}
burger.onclick = () => toggleMenu(!menu.classList.contains('open'))
document.addEventListener('click', (ev) => {
  if (!ev.target.closest('.languages')) $('.languages').open = false
  if (!ev.target.closest('.burger')) toggleMenu(false)
  if (!ev.target.closest('.pin,.tip')) closeTip()
})
for (const b of $$('button[data-theme]'))
  b.onclick = () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'
    try {
      localStorage.setItem('bao-theme', root.dataset.theme)
    } catch {}
  }
if ($('.zoom')) $('.zoom').onclick = () => $('dialog').showModal()
const tip = $('.tip')
function closeTip() {
  if (tip) tip.hidden = true
  for (const pin of $$('.pin[aria-expanded=true]')) pin.setAttribute('aria-expanded', false)
}
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    toggleMenu(false)
    $('.languages').open = false
    $('.pin[aria-expanded=true]')?.focus()
    closeTip()
  }
})
function openPin(pin) {
  const active = pin.ariaExpanded === 'true'
  closeTip()
  if (active) return
  pin.setAttribute('aria-expanded', 'true')
  const tag = document.createElement('small')
  tag.textContent = pin.dataset.topic || pin.ariaLabel
  const text = document.createElement(pin.dataset.link ? 'a' : 'span')
  text.textContent = pin.dataset.info || pin.ariaLabel
  if (pin.dataset.link) text.href = pin.dataset.link
  tip.replaceChildren(tag, text)
  if (pin.dataset.link) {
    const catalog = pin.dataset.link.slice(0, pin.dataset.link.lastIndexOf('/'))
    if (pin.dataset.thumb) {
      const img = new Image()
      img.src = '/media/' + pin.dataset.thumb
      img.alt = ''
      tip.prepend(img)
    }
    const extra = JSON.parse(pin.dataset.group)
    if (+pin.dataset.total > 5) extra.push({ slug: '', title: labels.all })
    for (const r of extra) {
      const link = document.createElement('a')
      link.href = catalog + (r.slug ? '/' + r.slug : '')
      link.textContent = r.title
      tip.append(link)
    }
  }
  tip.hidden = false
  const rect = pin.getBoundingClientRect()
  tip.style.left = Math.max(12, Math.min(innerWidth - tip.offsetWidth - 12, rect.x - 40)) + 'px'
  tip.style.top =
    Math.max(
      10,
      Math.min(
        innerHeight - tip.offsetHeight - 10,
        rect.y > tip.offsetHeight + 92 ? rect.y - tip.offsetHeight - 12 : rect.bottom + 12,
      ),
    ) + 'px'
  if (pin.dataset.link) text.focus({ preventScroll: true })
}
for (const pin of $$('button.pin')) pin.onclick = () => openPin(pin)
const focusables = $$('a,button')
document.addEventListener(
  'click',
  (event) => {
    const a = event.target.closest('a')
    if (
      !a ||
      a.target ||
      a.origin !== location.origin ||
      (a.pathname === location.pathname && a.search === location.search)
    )
      return
    const focus = a.closest('.tip') ? $('.pin[aria-expanded=true]') : a
    history.replaceState({ ...history.state, focus: focusables.indexOf(focus), y: scrollY }, '')
  },
  true,
)
const backNav = performance.getEntriesByType('navigation')[0]?.type === 'back_forward'
const restore = () => {
  if (history.state?.focus != null) {
    scrollTo(0, history.state.y || 0)
    focusables[history.state.focus]?.focus({ preventScroll: true })
  }
}
if (backNav) requestAnimationFrame(restore)
if ($('.return'))
  $('.return').onclick = (event) => {
    if (!document.referrer && history.state?.internal !== true) return
    if (history.length > 1) {
      event.preventDefault()
      history.back()
    }
  }
// Preserve search, page number and focus without relying on referrer headers.
try {
  const trail = JSON.parse(sessionStorage.getItem('bao-to') || 'null')
  if (trail === location.href) history.replaceState({ ...history.state, internal: true }, '')
  sessionStorage.removeItem('bao-to')
  document.addEventListener('click', (ev) => {
    const a = ev.target.closest('a')
    if (a && !ev.defaultPrevented && !a.target && a.origin === location.origin)
      sessionStorage.setItem('bao-to', JSON.stringify(a.href))
  })
} catch {}
async function refresh() {
  if (document.hidden) return
  try {
    const res = await fetch('/api/version', { cache: 'no-store' })
    if (!res.ok) throw Error()
    if ((await res.json()).version !== document.body.dataset.version) location.reload()
    $('#offline').hidden = true
  } catch {
    $('#offline').hidden = false
  }
}
setInterval(refresh, 6000)
addEventListener('pageshow', (ev) => {
  if (ev.persisted) {
    refresh()
    restore()
  }
})
document.addEventListener('visibilitychange', refresh)
addEventListener('offline', () => ($('#offline').hidden = false))
addEventListener('online', refresh)

if ($('#journey')) initJourney()
const study = $('.study')
if (study && !reduced.matches) {
  import('./study.js')
    .then(({ attachStudy }) => attachStudy(study))
    .catch((error) => console.warn('Static illustration', error))
}
async function initJourney() {
  const sections = $$('.scene'),
    scroll = $('.scroll'),
    play = $('#play'),
    skip = $('.skip')
  const track = $('.track')
  const clamp = (x) => Math.max(0, Math.min(1, x))
  let progress = 0,
    current = -1,
    flight,
    auto = false,
    timer,
    target = 0,
    pending = false,
    renderer,
    cinema = false,
    crop
  const motion = follow(0, narrow.matches ? 0.052 : 0.087)
  let stops
  const sectionY = (i) => stops?.[i] ?? sections[i].offsetTop
  const measure = () => {
    let i = sections.findLastIndex((s, j) => sectionY(j) <= scrollY + 1)
    i = Math.max(0, i)
    return i === 6 ? 6 : i + clamp((scrollY - sectionY(i)) / (sectionY(i + 1) - sectionY(i)))
  }
  const position = () => {
    for (const section of sections) {
      const img = section.querySelector('img')
      const art = section.querySelector('.art')
      const w = art.clientWidth,
        h = art.clientHeight
      const width = Math.max(w, (h * 16) / 9),
        height = (width * 9) / 16
      const anchor = cinema
        ? crop(Number(section.dataset.index), w / h)
        : parseFloat(getComputedStyle(img).objectPosition) / 100
      for (const pin of section.querySelectorAll('.pin')) {
        const { x, y } = pin.dataset
        pin.style.left = Math.min(w - 25, Math.max(25, x * width - (width - w) * anchor)) + 'px'
        pin.style.top = y * height - (height - h) / 2 + 'px'
      }
    }
  }
  function fit() {
    for (const section of sections) {
      const copy = section.querySelector('.copy')
      const title = copy.querySelector('h1,h2')
      const limit = title.clientWidth
      for (const line of title.children) {
        line.style.removeProperty('font-size')
        line.style.whiteSpace = 'nowrap'
        const fs = parseFloat(getComputedStyle(line).fontSize)
        if (line.scrollWidth > limit)
          line.style.fontSize = Math.max(26, ((fs * limit) / line.scrollWidth) * 0.99) + 'px'
        line.style.whiteSpace = ''
      }
      copy.classList.toggle('large', copy.scrollHeight > innerHeight * 0.7)
      copy.classList.remove('compact')
      if (root.classList.contains('touch-tour') && copy.scrollHeight > copy.clientHeight)
        copy.classList.add('compact')
    }
  }
  function update(next) {
    progress = next
    const index = Math.round(progress)
    const distance = Math.abs(progress - index)
    const blend = clamp((distance - 0.045) / 0.13)
    const passing = cinema && flight && index !== flight.from && index !== flight.i
    const fade = passing ? 0 : 1 - blend * blend * (3 - 2 * blend)
    if (index !== current) {
      current = index
      closeTip()
      sections.forEach((s, i) => {
        s.classList.toggle('active', i === index)
        s.inert = cinema && i !== index
      })
      for (const a of $$('[data-step]')) {
        a.classList.toggle('past', Number(a.dataset.step) < current)
        if (Number(a.dataset.step) === current) a.setAttribute('aria-current', 'page')
        else a.removeAttribute('aria-current')
      }
      for (const a of $$('.languages a')) a.hash = sections[current].id
      scroll.classList.toggle('up', current === 6)
      scroll.lastElementChild.textContent = current === 6 ? labels.top : labels.down
      scroll.ariaLabel = current === 6 ? labels.top : labels.down
      $('output').textContent = String(current + 1).padStart(2, '0')
    }
    if (!flight) {
      const hash = '#' + sections[index].id
      if (location.hash !== hash && (location.hash || index)) history.replaceState(history.state, '', hash)
    }
    const active = sections[current]
    active.style.setProperty('--fade', fade)
    // Give the camera the whole stage in the middle of each crossing.
    const inset = root.dataset.theme === 'light' || narrow.matches
    const opacity = passing
      ? 0
      : !cinema
        ? 1
        : inset
          ? 1 - clamp((distance - 0.225) / 0.247)
          : 1 - clamp((distance - 0.045) / 0.17)
    active.style.setProperty('--caption', opacity)
    active.style.setProperty('--shift', (index - progress) * 55 * (1 - opacity) + 'px')
    active.querySelector('.spots').inert = cinema && fade < 0.5
    active.querySelector('.copy').inert = cinema && opacity < 0.05
    track.style.setProperty('--progress', (progress / 6) * 100 + '%')
    renderer?.seek(progress)
  }
  function advance(now) {
    // Navigation, native scrolling, camera and orange line all use the same frame.
    if (flight?.step) return flight.step(now)
    if (!pending) return
    const next = motion.step(target, now)
    pending = next !== target
    if (next !== progress) update(next)
  }
  function sync() {
    target = measure()
    pending = false
    update(motion.reset(target))
  }
  function autoplay(on) {
    auto = on
    clearTimeout(timer)
    play.ariaLabel = play.title = on ? labels.pause : labels.start
    play.innerHTML = on
      ? '<svg class="i pause" viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'
      : '<svg class="i play" viewBox="0 0 24 24"><path d="M6 3v18l15-9Z"/></svg>'
    if (on) timer = setTimeout(() => go(current === 6 ? 0 : current + 1, true), current === 6 ? 0 : 4800)
  }
  function cancelFlight() {
    if (flight?.frame) cancelAnimationFrame(flight.frame)
    flight = null
    root.classList.remove('flying')
    skip.hidden = true
  }
  function stop() {
    if (auto) autoplay(false)
    if (flight) {
      cancelFlight()
      sync()
    }
  }
  function go(index, tour = false, instant = false) {
    if (!tour) autoplay(false)
    cancelFlight()
    const i = (index + 7) % 7
    const start = cinema ? progress * sectionY(1) : scrollY,
      dest = sectionY(i),
      delta = dest - start
    const leg = Math.abs(current - i) === 1 ? Math.min(current, i) : -1
    const pace = cinema ? ({ 1: 1760, 3: 1940 }[leg] ?? 1340) : 650
    const duration =
      reduced.matches || instant ? 0 : Math.min(2650, pace * Math.sqrt(Math.abs(delta) / sectionY(1)))
    pending = false
    let last = performance.now(),
      elapsed = 0
    const move = { i, from: current }
    flight = move
    root.classList.add('flying')
    skip.hidden = duration < 1800 || leg === 3
    function frame(now) {
      if (flight !== move) return
      elapsed += Math.min(56, Math.max(0, now - last))
      last = now
      const f = duration ? clamp(elapsed / duration) : 1
      const y =
        start +
        delta * (cinema ? f - (0.24 * Math.sin(2 * Math.PI * f)) / (2 * Math.PI) : f * f * (3 - 2 * f))
      scrollTo(0, y)
      if (cinema && f < 1) update(motion.reset(y / sectionY(1)))
      if (f < 1) {
        if (!move.step) move.frame = requestAnimationFrame(frame)
      } else {
        cancelFlight()
        sync()
        if (auto) autoplay(i !== 6)
      }
    }
    if (cinema) move.step = frame
    else move.frame = requestAnimationFrame(frame)
  }
  skip.onclick = () => go(flight?.i ?? current, false, true)
  for (const a of $$('[data-step]'))
    a.onclick = (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return
      ev.preventDefault()
      go(Number(a.dataset.step))
    }
  function step(direction) {
    // Between stops, reversing should retrace the unfinished part of the move.
    const near = cinema ? (direction < 0 ? Math.ceil(progress) : Math.floor(progress)) : current
    const destination = near + direction
    if (flight?.i !== destination) go(destination)
  }
  $('#prev').onclick = () => step(-1)
  $('#next').onclick = scroll.onclick = () => step(1)
  play.onclick = () => (auto ? stop() : autoplay(true))
  for (const type of ['wheel', 'touchstart']) addEventListener(type, stop, { passive: true })
  addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.tour')) stop()
  })
  addEventListener('keydown', (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.target.closest('input,textarea,select,summary')) return
    const direction = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -1, ArrowDown: 1, PageDown: 1, PageUp: -1 }[
      ev.key
    ]
    if (cinema && (direction || ev.key === 'Home' || ev.key === 'End')) {
      ev.preventDefault()
      if (direction) step(direction)
      else go(ev.key === 'Home' ? 0 : 6)
    } else if (ev.key === 'Escape' && flight) go(flight.i, false, true)
    else if (!['Tab', 'Shift'].includes(ev.key)) stop()
  })
  addEventListener(
    'scroll',
    () => {
      if (!tip.hidden) closeTip()
      if (!cinema) return sync()
      if (flight) return
      target = measure()
      pending = target !== progress
    },
    { passive: true },
  )
  const resize = () => {
    fit()
    stops = sections.map((s) => s.offsetTop)
    position()
    renderer?.resize()
    sync()
  }
  addEventListener('resize', resize)
  document.fonts.ready.then(resize)
  new MutationObserver(resize).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  for (const mq of [narrow, reduced]) mq.addEventListener('change', () => location.reload())
  const anchor = sections.findIndex((s) => s.id === location.hash.slice(1))
  function setup() {
    if (anchor >= 0 && !backNav) scrollTo(0, sectionY(anchor))
    else if (backNav) restore()
    resize()
  }
  setup()
  if (reduced.matches || innerHeight < 495 || (narrow.matches && (innerHeight < 745 || innerWidth > 610)))
    return
  try {
    const world = await import('./world.js')
    const { createJourney } = world
    crop = world.cropAnchor
    renderer = await createJourney(
      $('#world'),
      $('#thread'),
      sections,
      () => {
        stop()
        for (const el of $$('.copy,.spots')) el.inert = false
        document.body.classList.remove('cinema')
        root.classList.remove('touch-tour')
        cinema = false
        renderer = null
        current = -1
        resize()
      },
      advance,
    )
    if (!renderer) return
    const y = measure()
    cinema = true
    document.body.classList.add('cinema')
    if (narrow.matches) root.classList.add('touch-tour')
    current = -1
    scrollTo(0, y * sections[1].offsetTop)
    resize()
  } catch (error) {
    console.warn('Static mode', error)
  }
}
