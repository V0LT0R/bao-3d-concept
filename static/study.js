import * as T from '../vendor/three.module.js'
import { follow } from './motion.js'
import { basic, mesh, instances, lines, random, sensor, globe, steel } from './models.js'
import { city } from './city.js'
import { elasticGraph, watchPointer } from './hover.js'
import { globeControl } from './globe-control.js'

const tau = Math.PI * 2
function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d')
  const fill = ctx.createRadialGradient(48, 48, 2, 48, 48, 48)
  for (const [p, color] of [
    [0, '#ffeed5'],
    [0.1, '#ff743d'],
    [0.29, '#ff531a73'],
    [1, '#ff501000'],
  ])
    fill.addColorStop(p, color)
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(c)
}

function constellation(group, beacon) {
  const rand = random(453)
  const hubs = [
    [-1.55, 0.62, 0.55],
    [1.3, 1, -0.54],
    [0.82, -1.32, 0.41],
    [-0.65, -0.26, -1.35],
  ]
  const dots = [],
    threads = []
  for (const [x, y, z] of hubs) {
    const center = new T.Vector3(x, y, z)
    mesh(group, new T.SphereGeometry(0.17, 24, 16), steel(0x96d2ef), x, y, z)
    for (let i = 0; i < 124; i++) {
      const p = new T.Vector3()
        .setFromSphericalCoords(0.18 + rand() * 1.33, Math.acos(2 * rand() - 1), rand() * tau)
        .add(center)
      const r = rand() > 0.93 ? 0.054 : 0.013 + rand() * 0.011
      for (let j = 0; j < dots.length; j++)
        if (p.distanceToSquared(dots[j]) < 0.24) threads.push(dots.length, j)
      dots.push(p)
      p.radius = r
    }
  }
  const particles = instances(
    group,
    new T.IcosahedronGeometry(1, 1),
    steel(0x96c8eb),
    dots.map((v) => [...v.toArray(), v.radius, v.radius, v.radius]),
  )
  const repel = elasticGraph(group, dots, threads, 0.38, particles)
  const orbit = new T.CatmullRomCurve3(
    hubs.map((p) => new T.Vector3(...p)),
    true,
  )
  mesh(group, new T.TubeGeometry(orbit, 160, 0.015, 6, true), basic(0xff7547))
  const light = beacon(group, 0.094)
  return (p, t, ray) => {
    light.position.copy(orbit.getPoint(p))
    group.rotation.set(0.18 + p * 0.36, p * 2.75 + Math.sin(t * 0.22) * 0.21, -0.18 + p * 0.28)
    repel(ray, t)
  }
}

function timeline(group, beacon) {
  const events = [...document.querySelectorAll('.event')]
  const label = document.querySelector('.year-label')
  const count = Math.max(2, events.length)
  const phases = Array.from({ length: count }, (_, i) => i / (count - 1))
  const helix = (p, r = 1.91) => [r * Math.sin(p * tau * 1.6), 2.35 - 4.7 * p, r * Math.cos(p * tau * 1.6)]
  const wire = new T.CatmullRomCurve3(Array.from({ length: 160 }, (_, i) => new T.Vector3(...helix(i / 159))))
  mesh(group, new T.TubeGeometry(wire, 280, 0.014, 8, false), basic(0xff7842))
  const ticks = []
  for (let i = 0; i <= 320; i++) {
    const p = i / 320
    ticks.push(helix(p, i % 8 === 0 ? 1.27 : 1.64), helix(p))
  }
  lines(group, ticks, 0x62b5d6, 0.65, true)
  for (const y of [-2.36, 0, 2.36]) {
    mesh(group, new T.TorusGeometry(1.02, 0.009, 5, 100), basic(0x7eb5d3, 0.55), 0, y, 0).rotation.x =
      Math.PI / 2
  }
  const stems = phases.map((p) => helix(p, 1.02))
  lines(
    group,
    stems.flatMap(([x, , z]) => [
      [x, -2.36, z],
      [x, 2.36, z],
    ]),
    0x68abdc,
    0.29,
    true,
  )
  const points = phases.map((p) =>
    mesh(group, new T.SphereGeometry(0.088, 20, 14), steel(0x8cb8d1), ...helix(p)),
  )
  const light = beacon(group, 0.127)
  let current = -1
  return (p, t, ray, tilt) => {
    group.rotation.order = 'XYZ'
    group.rotation.x = 0.249 + tilt.y * 0.09
    group.rotation.z = -0.125
    group.rotation.y = -p * tau * 1.6 + Math.sin(t * 0.5) * 0.053 + tilt.x * 0.46
    light.position.set(...helix(p))
    const next = Math.round(p * (count - 1))
    if (next !== current) {
      events[current]?.classList.remove('reading')
      if (current >= 0) points[current].scale.setScalar(1)
      current = next
      points[next].scale.setScalar(1.37)
      events[current]?.classList.add('reading')
      label.textContent = events[current]?.querySelector('time').textContent ?? ''
    }
  }
}

function model(kind, group, beacon) {
  if (kind === 'city') return city(group, beacon)
  if (kind === 'timeline') return timeline(group, beacon)
  if (kind === 'sensor') {
    const animate = sensor(group)
    group.children[0].position.set(0, 0.03, 0)
    group.rotation.order = 'YXZ'
    return (p, t, ray) => {
      group.rotation.y = 0.3 - p * 0.88
      animate(0.19 * (1 - p), p * 0.85, t, ray)
    }
  }
  return constellation(group, beacon)
}

export async function attachStudy(panel) {
  const canvas = panel.querySelector('canvas')
  const ctx = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!ctx) return
  const renderer = new T.WebGLRenderer({ canvas, context: ctx, alpha: true, antialias: true })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 0.1, 80)
  const stage = new T.Group()
  scene.add(stage, new T.HemisphereLight(0xebf8ff, 0x6090b2, 1.38))
  for (const [color, power, pos] of [
    [0xf4fcff, 2.26, [-4, 6, 3]],
    [0x7ce2ff, 2.58, [3, 3, -5]],
  ]) {
    const light = new T.DirectionalLight(color, power)
    light.position.set(...pos)
    scene.add(light)
  }
  const glow = glowTexture()
  function beacon(parent, r) {
    const light = mesh(parent, new T.SphereGeometry(r, 16, 12), basic(0xff7835))
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false }))
    sprite.scale.setScalar(r * 13)
    light.add(sprite)
    return light
  }
  const kind = panel.dataset.model
  let animate, control
  if (kind === 'globe') {
    const mask = new Image()
    mask.src = new URL('./art/land.png',import.meta.url).href
    await mask.decode()
    const earth = globe(stage, mask, true)
    earth.root.position.set(0, 0, 0)
    stage.scale.setScalar(0.78)
    const dot = beacon(earth.astana, 0.074)
    const point = new T.Vector3()
    control = globeControl(panel, earth)
    animate = (p, t, ray, tilt) => {
      earth.animate(0.22 * (1 - p), control.step(t), tilt)
      const visibility = earth.markerVisibility(camera, point)
      dot.visible = visibility > 0
      dot.scale.setScalar(visibility)
    }
  } else animate = model(kind, stage, beacon)
  const pointer = watchPointer(canvas)
  const events = [...document.querySelectorAll('.event')]
  const motion = follow(0, 0.091)
  let visible = false,
    frame,
    progress = 0,
    target = 0,
    last = 0,
    marks = [],
    measure = true
  function resize() {
    const w = panel.clientWidth,
      h = panel.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(1.75, devicePixelRatio))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.z = Math.max(1, 1.25 / camera.aspect) * (kind === 'city' ? 11.55 : 11.45)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    control?.place(camera, true)
    pointer.measure()
    marks = events.map((el) => el.getBoundingClientRect().top + scrollY + el.offsetHeight / 2)
    measure = true
  }
  function read() {
    const max = document.documentElement.scrollHeight - innerHeight
    if (!marks.length || kind !== 'timeline') {
      const isInline = matchMedia('(max-width:960px)').matches
      if (isInline) {
        const rect = panel.getBoundingClientRect()
        return T.MathUtils.clamp((innerHeight - rect.top) / (innerHeight + rect.height), 0, 1)
      }
      return max > 0 ? T.MathUtils.clamp(scrollY / max, 0, 1) : 0
    }
    // At the edges the first and last rows cannot both reach the middle of the viewport.
    if (max <= 0 || marks.length === 1) return 0
    const center = innerHeight * 0.46
    const first = Math.min(center, marks[0])
    const last = Math.max(center, marks.at(-1) - max)
    const y = scrollY + T.MathUtils.lerp(first, last, T.MathUtils.clamp(scrollY / max, 0, 1))
    const i = marks.findIndex((m) => m >= y)
    if (i <= 0) return i === 0 ? 0 : 1
    return (i - 1 + (y - marks[i - 1]) / (marks[i] - marks[i - 1])) / (marks.length - 1)
  }
  function draw(now) {
    if (!visible || document.hidden) return
    frame = requestAnimationFrame(draw)
    if (measure) {
      target = read()
      measure = false
    }
    if (progress === target && !pointer.moving && !control?.moving && now - last < 32) return
    const tilt = pointer.tilt((now - last) * 0.001)
    const ray = kind === 'network' || kind === 'sensor' ? pointer.ray(camera) : null
    last = now
    progress = motion.step(target, now)
    animate(progress, now * 0.001, ray, tilt)
    renderer.render(scene, camera)
    if (!panel.classList.contains('ready')) {
      panel.classList.add('ready')
      pointer.measure()
    }
  }
  function start() {
    cancelAnimationFrame(frame)
    if (visible && !document.hidden) frame = requestAnimationFrame(draw)
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    start()
  })
  const sizeObserver = new ResizeObserver(resize)
  const onScroll = () => {
    measure = true
  }
  function dispose() {
    visible = false
    cancelAnimationFrame(frame)
    observer.disconnect()
    sizeObserver.disconnect()
    pointer.dispose()
    control?.dispose()
    removeEventListener('scroll', onScroll)
    removeEventListener('resize', resize)
    document.removeEventListener('visibilitychange', start)
    scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.dispose()
      if (o.isInstancedMesh) o.dispose()
    })
    renderer.dispose()
    glow.dispose()
    panel.classList.remove('ready')
    panel.querySelector('.year-label')?.replaceChildren()
    events.forEach((el) => el.classList.remove('reading'))
  }
  resize()
  progress = motion.reset(read())
  observer.observe(panel)
  sizeObserver.observe(panel)
  sizeObserver.observe(panel.parentElement)
  addEventListener('resize', resize)
  addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('visibilitychange', start)
  canvas.addEventListener('webglcontextlost', dispose, { once: true })
  addEventListener('pagehide', (event) => {
    if (!event.persisted) dispose()
  })
}
