import * as T from '../vendor/three.module.js'
import { elasticGraph, localPointer } from './hover.js'
export { mesh, basic, lines, points, box, instances, steel }
const tau = 2 * Math.PI
export function random(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
const basic = (color, opacity = 1) =>
  new T.MeshBasicMaterial({ color, transparent: opacity !== 1, opacity, depthWrite: opacity === 1 })
const steel = (color, shine = 70) => new T.MeshPhongMaterial({ color, specular: 0xceedff, shininess: shine })
function lines(parent, points, color, opacity = 1, segments = false) {
  const geo = new T.BufferGeometry().setFromPoints(points.map((p) => new T.Vector3(...p)))
  const o = new (segments ? T.LineSegments : T.Line)(
    geo,
    new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  )
  parent.add(o)
  return o
}
function points(parent, positions, color, size, opacity = 1) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions.flat(), 3))
  const p = new T.Points(
    g,
    new T.PointsMaterial({
      color,
      size,
      opacity,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  parent.add(p)
  return p
}
function box(g, w, h, d, m, x, y, z) {
  return mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z)
}
function rim(g, w, d, y, r, color, alpha = 1) {
  const path = new T.Path()
  path.moveTo(-w / 2 + r, -d / 2)
  for (let i = 0; i < 4; i++) {
    const x = (i === 0 || i === 1 ? 1 : -1) * (w / 2 - r)
    const z = (i === 1 || i === 2 ? 1 : -1) * (d / 2 - r)
    path.absarc(x, z, r, ((i - 1) * Math.PI) / 2, (i * Math.PI) / 2, false)
  }
  path.closePath()
  return lines(
    g,
    path.getPoints(8).map((p) => [p.x, y, p.y]),
    color,
    alpha,
  )
}
function plate(group, w, d, h, r, mat) {
  const s = new T.Shape()
  s.moveTo(r - w / 2, -d / 2)
  s.lineTo(w / 2 - r, -d / 2)
  s.quadraticCurveTo(w / 2, -d / 2, w / 2, r - d / 2)
  s.lineTo(w / 2, d / 2 - r)
  s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2)
  s.lineTo(r - w / 2, d / 2)
  s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r)
  s.lineTo(-w / 2, r - d / 2)
  s.quadraticCurveTo(-w / 2, -d / 2, r - w / 2, -d / 2)
  const shape = new T.ExtrudeGeometry(s, {
    depth: h,
    bevelSegments: 3,
    bevelSize: 0.023,
    bevelThickness: 0.02,
    curveSegments: 6,
  })
  shape.rotateX(-Math.PI / 2)
  return mesh(group, shape, mat)
}
function instances(group, geo, mat, coords) {
  const m = new T.InstancedMesh(geo, mat, coords.length)
  const o = new T.Object3D()
  coords.forEach(([x, y, z, w = 1, h = 1, d = 1], i) => {
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    o.updateMatrix()
    m.setMatrixAt(i, o.matrix)
  })
  group.add(m)
  return m
}
export function sensor(scene) {
  const unit = new T.Group()
  scene.add(unit)
  unit.position.set(3.04, 0.045, 0.78)
  unit.rotation.order = 'YXZ'
  unit.rotation.x = 0.386
  const pivot = new T.Group()
  unit.add(pivot)
  const layers = Array.from({ length: 4 }, () => {
    const layer = new T.Group()
    pivot.add(layer)
    return layer
  })
  const [base, board, cpu, glass] = layers
  const silver = steel(0x8a9bb1),
    dark = steel(0x112536),
    gold = steel(0xc4904d),
    pcb = steel(0x043046, 42)
  silver.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
     float glint=pow(abs(sin(vViewPosition.x*2.2+vViewPosition.z*.68)),9.);
     outgoingLight *= .53+.8*glint+.052*sin(vViewPosition.y*520.);
     outgoingLight += vec3(.07,.11,.15)*glint;
     #include <opaque_fragment>`,
    )
  }
  plate(base, 3.5, 3.18, 0.51, 0.23, silver)
  const well = plate(base, 3.19, 2.87, 0.025, 0.15, dark)
  well.position.y = 0.52
  rim(base, 3.43, 3.11, 0.54, 0.21, 0xf0faff, 0.88)
  rim(base, 3.5, 3.18, 0.055, 0.23, 0x253d4d)
  const grooves = []
  for (let i = -16; i <= 16; i++) grooves.push([-1.46, 0.58, i * 0.072], [1.46, 0.58, i * 0.072])
  lines(base, grooves, 0xa4c6dc, 0.34, true)
  plate(board, 3.28, 2.94, 0.095, 0.16, pcb)
  rim(board, 3.28, 2.94, 0.13, 0.16, 0x93cee0, 0.85)
  const vias = [],
    screws = []
  for (const x of [-1.42, 1.42])
    for (const z of [-1.26, 1.26]) {
      for (const [l, y, mat] of [
        [board, 0.135, gold],
        [base, 0.59, silver],
        [glass, 0.075, silver],
      ]) {
        const t = mesh(l, new T.TorusGeometry(0.087, 0.027, 8, 24), mat, x, y, z)
        t.rotation.x = Math.PI / 2
        mesh(l, new T.CylinderGeometry(0.067, 0.067, 0.008, 20), dark, x, y, z)
      }
      screws.push([x, 0.61, z])
    }
  instances(base, new T.CylinderGeometry(0.04, 0.04, 0.065, 16), silver, screws)
  const traces = [],
    pins = [],
    chips = [],
    feet = []
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2
    const rot = (x, y, z) => [x * Math.cos(a) - z * Math.sin(a), y, z * Math.cos(a) + x * Math.sin(a)]
    for (let i = -8; i <= 8; i++) {
      const x = i * 0.065,
        z = 0.875 + Math.abs(i) * 0.046
      const [px, py, pz] = rot(x, 0.02, 0.655)
      pins.push([px, py, pz, side % 2 ? 0.155 : 0.034, 0.068, side % 2 ? 0.034 : 0.155])
      traces.push(
        rot(x, 0.139, 0.22),
        rot(x, 0.139, z - 0.25),
        rot(x, 0.139, z - 0.25),
        rot(x + 0.17, 0.139, z - 0.08),
        rot(x + 0.17, 0.139, z - 0.08),
        rot(x + 0.17, 0.139, 1.32),
      )
      vias.push(rot(x + 0.17, 0.14, 1.32))
    }
    for (let i = 0; i < 6; i++) {
      const [x, y, z] = rot(0.73 + (i % 2) * 0.27, 0.21, 0.61 - Math.floor(i / 2) * 0.31)
      chips.push([x, y, z, 0.128, 0.086, 0.162])
      feet.push([x, y, z, 0.13, 0.071, 0.24])
    }
  }
  lines(board, traces, 0xd3b481, 0.95, true)
  instances(board, new T.CylinderGeometry(0.022, 0.022, 0.018, 10), gold, vias)
  instances(cpu, new T.BoxGeometry(), silver, pins)
  instances(board, new T.BoxGeometry(), silver, feet)
  instances(board, new T.BoxGeometry(), dark, chips)
  for (const [x, z, d] of [
    [-0.89, -0.8, 0.63],
    [0.78, 0.83, 0.46],
    [0, 0, 0.38],
  ]) {
    box(board, d, 0.16, d, dark, x, 0.24, z)
    box(board, d - 0.07, 0.03, d - 0.07, silver, x, 0.33, z)
  }
  box(board, 0.64, 0.23, 0.37, silver, -0.57, 0.24, 1.36)
  box(board, 0.53, 0.14, 0.06, dark, -0.57, 0.24, 1.54)
  for (let i = 0; i < 6; i++) box(board, 0.027, 0.068, 0.07, gold, -0.75 + i * 0.075, 0.24, 1.548)
  plate(cpu, 1.27, 1.27, 0.13, 0.08, dark)
  plate(cpu, 1.2, 1.2, 0.05, 0.08, silver).position.y = 0.14
  rim(cpu, 1.19, 1.19, 0.211, 0.08, 0xe5faff)
  const cover = new T.MeshPhongMaterial({
    color: 0x5fcaff,
    opacity: 0.2,
    transparent: true,
    specular: 0xffffff,
    shininess: 75,
    side: T.DoubleSide,
    depthWrite: false,
  })
  plate(glass, 3.46, 3.12, 0.04, 0.19, cover)
  for (const y of [0, 0.07]) rim(glass, 3.46, 3.12, y, 0.19, 0xc5edff, 0.9)
  for (const r of [0.42, 0.61, 0.9])
    lines(
      glass,
      Array.from({ length: 72 }, (_, i) => [
        Math.cos((tau * i) / 71) * r,
        0.08,
        Math.sin((tau * i) / 71) * r,
      ]),
      0xbad7ef,
      0.43,
    )
  for (const sign of [-1, 1])
    lines(
      glass,
      [
        [-1.41 * sign, 0.08, -1.26],
        [1.41 * sign, 0.08, 1.26],
      ],
      0xc5e7ff,
      0.35,
    )
  const local = localPointer(pivot)
  const center = new T.Vector3(),
    drift = new T.Vector3()
  const shifts = layers.map(() => new T.Vector3())
  let last = 0
  return (enter, exit, time, ray) => {
    pivot.rotation.y = -0.56 + enter * 0.86 - exit * 0.7 + Math.sin(time * 0.41) * 0.04
    unit.rotation.x = 0.46 + 0.35 * exit - 0.08 * enter
    const spread = 1 - enter * 0.85 - exit * 0.52
    const line = local(ray)
    const mix = 1 - Math.exp(-Math.min(0.05, time - last) / 0.13)
    last = time
    layers.forEach((layer, i) => {
      const y =
        [-2.35, -0.32, 0.96, 2.19][i] * spread +
        [-0.52, 0.04, 0.45, 0.65][i] * (1 - spread) +
        Math.sin(time * 0.72 + i * 0.34) * 0.036
      drift.set(0, 0, 0)
      if (line) {
        center.set(0, y, 0)
        line.closestPointToPoint(center, drift).sub(center)
        // The heavy base barely moves. The chip and clear cover lift independently.
        const lift =
          [0.06, 0.14, 0.23, 0.19][i] *
          (1 - T.MathUtils.smoothstep(drift.length(), 0.25, i === 2 ? 1.55 : 2.6))
        drift.set(drift.x * lift, lift, drift.z * lift)
      }
      const shift = shifts[i].lerp(drift, mix)
      layer.position.set(shift.x, y + shift.y, shift.z)
      layer.rotation.set(shift.z * 0.32, 0, -shift.x * 0.32)
    })
  }
}
export function globe(scene, mask, lite) {
  const earth = new T.Group()
  scene.add(earth)
  const R = 3.64
  earth.position.set(2.92, -0.92, 0.55)
  const globe = mesh(
    earth,
    new T.SphereGeometry(R, 96, 64),
    new T.MeshPhongMaterial({ color: 0x041422, emissive: 0x020e1a, specular: 0x07172a, shininess: 12 }),
  )
  const coord = (lat, lon, r = R + 0.02) => {
    const phi = ((lon - 59) * Math.PI) / 180,
      theta = (lat * Math.PI) / 180
    return [r * Math.cos(theta) * Math.sin(phi), r * Math.sin(theta), r * Math.cos(theta) * Math.cos(phi)]
  }
  const dots = []
  const c = document.createElement('canvas')
  c.width = 720
  c.height = 360
  const ctx = c.getContext('2d')
  ctx.drawImage(mask, 0, 0)
  const image = ctx.getImageData(0, 0, 720, 360).data
  const step = lite ? 2 : 1
  for (let y = 0; y < 360; y += step) {
    const lat = 90 - y / 2
    for (let x = 0; x < 720; x += step / Math.cos((lat * Math.PI) / 180)) {
      if (image[4 * (y * 720 + Math.floor(x)) + 3] > 110) dots.push(coord(lat, x / 2 - 180))
    }
  }
  const land = points(earth, dots, 0x9cddff, lite ? 0.031 : 0.019, 0.82)
  const grid = []
  for (let i = -180; i < 180; i += 15) {
    for (let j = -180; j < 180; j += 4) {
      if (Math.abs(i) < 90) grid.push(coord(i, j), coord(i, j + 4))
      if (j >= -90 && j < 90) grid.push(coord(j, i), coord(j + 4, i))
    }
  }
  lines(earth, grid, 0x609bc4, 0.22, true)
  const atmosphere = new T.ShaderMaterial({
    uniforms: { fadeIn: { value: 1 } },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `varying vec3 v;varying vec3 n;void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform float fadeIn;varying vec3 v;varying vec3 n;void main(){float rim=1.-max(0.,dot(normalize(n),normalize(v)));gl_FragColor=vec4(.28,.7,1.,pow(rim,3.)*1.55*fadeIn);}`,
  })
  mesh(earth, globe.geometry, atmosphere)
  const astana = new T.Object3D()
  astana.position.set(...coord(51.17, 71.43, R + 0.04))
  earth.add(astana)
  const center = new T.Vector3(),
    normal = new T.Vector3(),
    view = new T.Vector3()
  return {
    root: earth,
    land,
    atmosphere,
    radius: R,
    astana,
    markerVisibility(camera, point) {
      astana.getWorldPosition(point)
      earth.getWorldPosition(center)
      normal.subVectors(point, center).normalize()
      view.subVectors(camera.position, point).normalize()
      return T.MathUtils.smoothstep(normal.dot(view), 0, 0.15)
    },
    animate(enter, turn, hover) {
      // Spin about the geographic pole before tilting the whole globe toward the viewer.
      earth.rotation.set(
        0.651 + (turn?.y ?? 0) + (hover?.y ?? 0) * 0.04,
        -0.24 - enter * 1.55 + (turn?.x ?? 0) + (hover?.x ?? 0) * 0.085,
        0,
        'XYZ',
      )
    },
  }
}
export function network(scene, lite, buttons) {
  const rand = random(47)
  const group = new T.Group()
  scene.add(group)
  const vertices = [],
    links = []
  for (let i = 0; i < (lite ? 190 : 320); i++) {
    // A shallow, twisting disc follows the illustrated web of papers.
    const angle = rand() * tau,
      radius = Math.sqrt(rand())
    const x = 3.27 + Math.cos(angle) * radius * 4.36,
      y = 0.14 + Math.sin(angle) * radius * 3.19 + 0.115 * (x - 3.27) + 0.33 * Math.sin(1.44 * x),
      z = (rand() - 0.5) * (3.8 - 1.1 * radius) + 0.53 * radius * Math.sin(2 * angle)
    for (const [idx, q] of vertices.entries())
      if ((q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2 < (lite ? 1.54 : 1.26)) links.push(idx, i)
    vertices.push([x, y, z])
  }
  const particles = points(group, vertices, 0xb9e6ff, 0.026, 0.76)
  const repel = elasticGraph(
    group,
    vertices.map((v) => new T.Vector3(...v)),
    links,
    0.135,
    particles,
  )
  const hubs = []
  for (const b of buttons) {
    const { x, y, topic } = b.dataset
    const p = [(x - 0.5) * 16, (0.5 - y) * 9, 0]
    hubs.push(new T.Vector3(...p))
    mesh(scene, new T.SphereGeometry(0.188, 24, 16), steel(0x70afdf), ...p)
    for (const a of buttons) {
      if (a === b) break
      if (topic && topic === a.dataset.topic)
        lines(scene, [p, [(a.dataset.x - 0.5) * 16, (0.5 - a.dataset.y) * 9, 0]], 0x97d6ff, 0.64)
    }
  }
  function animate(enter, exit, time, ray) {
    group.rotation.x = Math.sin(time * 0.3) * 0.06 + enter * 0.43 + exit * 0.44
    group.rotation.y = Math.sin(time * 0.19) * 0.07 + exit * 0.25
    group.position.y = 0.08 * Math.sin(time * 0.48) + exit * 0.9
    repel(ray, time)
  }
  return { animate, particles, links, hubs }
}
