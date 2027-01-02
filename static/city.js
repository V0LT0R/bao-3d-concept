import * as T from '../vendor/three.module.js'
import { random, mesh, box, basic, lines, instances, steel } from './models.js'

// All layers share a coordinate system so that buildings stay aligned to the river.
const river = (z) => 0.64 * Math.sin(1.82 * z + 0.34) + z * 0.19
const width = 5.55,
  depth = 4.5

function sheet(layer, index) {
  const base = box(
    layer,
    width,
    0.055,
    depth,
    basic([0x123044, 0x1b5979, 0x123955][index], index ? 0.67 : 1),
    0,
    -0.04,
    0,
  )
  const edges = new T.LineSegments(
    new T.EdgesGeometry(base.geometry),
    new T.LineBasicMaterial({ color: 0x95e7fc, transparent: true, opacity: 0.9 }),
  )
  base.add(edges)
  const strokes = []
  for (let i = -11; i <= 11; i++) {
    const u = i * 0.223
    strokes.push([u, 0.002, -2.23], [u, 0.002, 2.23])
    if (Math.abs(i) < 10) strokes.push([-2.73, 0.002, u], [2.73, 0.002, u])
  }
  lines(layer, strokes, 0x6bbed9, index === 1 ? 0.52 : 0.22, true)
  if (index === 0) return
  // Isolines of a smooth ridged surface, traced on horizontal cross sections.
  const contours = []
  for (let j = 0; j < 40; j++) {
    const row = (n) => {
      const x = width * (n / 72 - 0.5)
      const z = depth * (j / 40 - 0.5)
      const h = 0.16 * Math.sin(3 * x + z) * Math.cos(z * 4 - x) + 0.08 * Math.sin(x * 5 + z * 2)
      return [x, 0.037 + Math.abs(h) * 0.36, z + h * (1 - Math.abs(z) / 2.25)]
    }
    for (let n = 0; n < 72; n++) contours.push(row(n), row(n + 1))
  }
  lines(layer, contours, 0x89dcfd, 0.55, true)
}

function water(layer) {
  const vertices = [],
    coords = [],
    indices = []
  for (let n = 0; n <= 96; n++) {
    const z = depth * (n / 96 - 0.5)
    for (const sign of [-1, 1]) {
      vertices.push(river(z) + sign * 0.239, 0.015, z)
      coords.push((sign + 1) / 2, n / 96)
    }
    const a = 2 * n
    if (n > 0) indices.push(a - 2, a, a + 1, a - 2, a + 1, a - 1)
  }
  const surface = new T.BufferGeometry()
  surface.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  surface.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  surface.setIndex(indices)
  const time = { value: 0 }
  mesh(
    layer,
    surface,
    new T.ShaderMaterial({
      uniforms: { time },
      side: T.DoubleSide,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;uniform float time;
  void main(){
    float bank=smoothstep(.42,.5,abs(v.x-.5));
    float light=pow(max(0.,sin(49.*v.y + time + 1.5*sin(7.*v.x+time))),7.);
    gl_FragColor=vec4(mix(vec3(.095,.46,.61)+light*.14,vec3(.63,.93,1.),bank),1.);
  }`,
    }),
  )
  return time
}

function skyline(layer, rand) {
  const towers = [],
    caps = [],
    roofs = [],
    foliage = []
  const glass = steel(0x437494, 42)
  // Local coordinates keep the windows fixed to each facade while the model rotates.
  glass.onBeforeCompile = (shader) => {
    const varyings = 'varying vec3 facade;varying float tower;\n'
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   facade=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   tower=instanceMatrix[3].x*100.+instanceMatrix[3].y;
  `,
      )
    shader.fragmentShader =
      varyings +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
   vec2 panel=vec2(facade.x+facade.z,facade.y)*vec2(26.,23.);
   vec2 pane=fract(panel);
   float rand=fract(sin(dot(floor(panel),vec2(18.23,4.69))+tower)*453.73);
   float lit=smoothstep(.13,.22,pane.x)*(1.-smoothstep(.75,.86,pane.x))*smoothstep(.14,.26,pane.y)*(1.-smoothstep(.74,.84,pane.y));
   outgoingLight=outgoingLight*(.43+.25*lit)+vec3(.025,.060,.09);
   outgoingLight+=lit*(rand>.87?vec3(1.,.69,.3):vec3(.13,.34,.56)*rand);
   #include <opaque_fragment>
  `,
      )
  }
  for (let j = -7; j <= 7; j++) {
    const z = 0.28 * j
    for (let i = -9; i <= 9; i++) {
      const x = 0.282 * i
      const bank = Math.abs(x - river(z))
      if (bank < 0.48 || Math.abs(z - 0.84) < 0.06 || Math.abs(z + 1.12) < 0.06) continue
      if (rand() < 0.14 || bank < 0.64) {
        for (let k = 0; k < 7; k++)
          foliage.push([
            x + rand() * 0.2 - 0.1,
            0.05,
            z + rand() * 0.2 - 0.1,
            0.047,
            0.04 + 0.07 * rand(),
            0.043,
          ])
        continue
      }
      const peak =
        Math.exp(-((x - 1.05) ** 2 + (z + 0.53) ** 2) * 0.95) +
        0.66 * Math.exp(-((x + 1.2) ** 2 + (z - 0.1) ** 2) * 1.6)
      const h = 0.07 + rand() ** 2 * (0.35 + peak * 1.9)
      const w = 0.145 + rand() * 0.09,
        d = 0.15 + rand() * 0.09
      towers.push([x, h * 0.5, z, w, h, d])
      caps.push([x, h + 0.012, z, w + 0.012, 0.022, d + 0.012])
      if (h > 0.48) roofs.push([x, h + 0.056, z, w * 0.65, 0.09, d * 0.68])
    }
  }
  instances(layer, new T.BoxGeometry(), glass, towers)
  instances(layer, new T.BoxGeometry(), steel(0xc4e6f9), caps)
  instances(layer, new T.BoxGeometry(), steel(0x355775), roofs)
  instances(layer, new T.IcosahedronGeometry(1, 0), steel(0x116657), foliage)
}

function bridges(layer) {
  const ice = steel(0xd8eaf9),
    cables = []
  for (const z of [0.84, -1.12]) {
    const cx = river(z)
    box(layer, 5.43, 0.025, 0.13, ice, 0, 0.055, z)
    for (const s of [-1, 1]) {
      const x = cx + s * 0.335
      box(layer, 0.038, 0.47, 0.036, ice, x, 0.24, z)
      for (let k = -5; k <= 5; k++) cables.push([x, 0.47, z], [x + k * 0.059, 0.075, z])
    }
  }
  lines(layer, cables, 0xd5f7ff, 0.86, true)
}

export function city(group, beacon) {
  const rand = random(512)
  const layers = Array.from({ length: 3 }, (_, i) => {
    const layer = new T.Group()
    sheet(layer, i)
    group.add(layer)
    return layer
  })
  const main = layers[0]
  skyline(main, rand)
  bridges(main)
  const time = water(main)
  const path = new T.CatmullRomCurve3(
    Array.from({ length: 61 }, (_, i) => {
      const z = depth * (0.5 - i / 60)
      return new T.Vector3(river(z), 0.135 + 0.065 * Math.cos(z * 5), z)
    }),
  )
  mesh(main, new T.TubeGeometry(path, 120, 0.014, 8, false), basic(0xff7236))
  mesh(main, new T.TubeGeometry(path, 90, 0.041, 6, false), basic(0xff5014, 0.18))
  const light = beacon(main, 0.06)
  for (const z of [1.63, 0.1, -1.78]) {
    const x = river(z)
    const y = 0.57 + 0.21 * Math.sin(z * 7)
    lines(
      main,
      [
        [x, 0.07, z],
        [x, y, z],
      ],
      0xff8652,
      0.82,
    )
    beacon(main, 0.046).position.set(x, y, z)
    const ring = mesh(main, new T.TorusGeometry(0.105, 0.008, 5, 32), basic(0xff9063), x, 0.077, z)
    ring.rotation.x = Math.PI / 2
  }
  group.rotation.order = 'ZXY'
  return (p, t, ray, tilt) => {
    group.rotation.x = 0.42 + p * 0.25 + tilt.y * 0.105
    group.rotation.y = -0.55 + p * 1.24 + 0.048 * Math.sin(t * 0.45) + tilt.x * 0.42
    group.scale.setScalar(1 - 0.06 * p)
    group.position.y = -0.07 + 0.46 * p
    layers[1].position.y = -0.34 - 0.45 * p
    layers[2].position.y = -0.68 - 0.9 * p
    time.value = t * 1.45
    light.position.copy(path.getPoint(0.05 + 0.9 * p))
  }
}
