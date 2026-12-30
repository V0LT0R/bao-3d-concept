import * as T from '/vendor/three.module.js'
import { sensor, globe, network, architecture, random } from './models.js'
import { watchPointer } from './hover.js'
import { globeControl } from './globe-control.js'

const smooth = (a, b, x) => T.MathUtils.smoothstep(x, a, b)
const lerp = T.MathUtils.lerp
const focus = [
  [0.89, 0.555],
  [0.756, 0.576],
  [0.676, 0.516],
  [0.606, 0.434],
  [0.724, 0.467],
  [0.747, 0.79],
  [0.78, 0.47],
]
const approach = [
  [0.69, 0.5],
  [0.5, 0.78],
  [0.676, 0.52],
  [0.604, 0.44],
  [0.58, 0.33],
  [0.742, 0.635],
  [0.73, 0.61],
]
const crop = [0.836, 0.88, 0.904, 0.9, 0.935, 0.94, 0.93]
export function cropAnchor(i, aspect) {
  if (document.documentElement.dataset.theme === 'light')
    return Math.min(1, 0.5 + ((crop[i] - 0.5) * 7.8) / Math.max(0.01, 16 - aspect * 9))
  return aspect < 1.16 ? crop[i] : 0.69
}
// Screen-space constraints on a single 3D spline. Point 8 is the travelling light.
// The camera and the spline are both functions of scroll, including on the return trip.
const rails = [
  [
    [-0.1, 1.1],
    [0.13, 0.95],
    [0.28, 0.95],
    [0.4, 0.922],
    [0.47, 0.916],
    [0.54, 0.875],
    [0.62, 0.821],
    [0.718, 0.785],
    [0.777, 0.758],
    [0.85, 0.68],
    [0.92, 0.548],
    [1.1, 0.476],
  ],
  [
    [-0.1, 0.99],
    [0.18, 0.91],
    [0.34, 0.851],
    [0.43, 0.79],
    [0.53, 0.738],
    [0.62, 0.727],
    [0.69, 0.697],
    [0.71, 0.63],
    [0.753, 0.58],
    [0.751, 0.57],
    [0.754, 0.565],
    [0.76, 0.56],
  ],
  [
    [-0.1, 0.94],
    [0.18, 0.92],
    [0.3, 0.89],
    [0.44, 0.8],
    [0.592, 0.74],
    [0.672, 0.681],
    [0.674, 0.582],
    [0.69, 0.523],
    [0.697, 0.457],
    [0.693, 0.33],
    [0.884, 0.26],
    [1.04, 0.15],
  ],
  [
    [-0.1, 1.08],
    [0.17, 0.83],
    [0.335, 0.776],
    [0.44, 0.68],
    [0.462, 0.54],
    [0.54, 0.464],
    [0.7, 0.414],
    [0.774, 0.374],
    [0.759, 0.281],
    [0.81, 0.169],
    [0.9, 0.1],
    [1.1, -0.05],
  ],
  [
    [-0.1, 1.06],
    [0.11, 0.89],
    [0.3, 0.84],
    [0.411, 0.755],
    [0.462, 0.6],
    [0.515, 0.392],
    [0.566, 0.314],
    [0.644, 0.379],
    [0.724, 0.467],
    [0.79, 0.484],
    [0.914, 0.245],
    [1.1, 0.37],
  ],
  [
    [-0.1, 1.07],
    [0.13, 0.923],
    [0.28, 0.885],
    [0.44, 0.853],
    [0.59, 0.841],
    [0.644, 0.83],
    [0.653, 0.829],
    [0.656, 0.822],
    [0.676, 0.813],
    [0.762, 0.845],
    [0.89, 0.804],
    [1.12, 0.715],
  ],
  [
    [-0.1, 1],
    [0.15, 0.825],
    [0.33, 0.799],
    [0.44, 0.763],
    [0.497, 0.645],
    [0.559, 0.372],
    [0.653, 0.242],
    [0.731, 0.281],
    [0.78, 0.47],
    [0.79, 0.49],
    [0.79, 0.5],
    [0.79, 0.51],
  ],
]
function filament(canvas) {
  const ctx = canvas.getContext('2d')
  const path = new T.CatmullRomCurve3(
    rails[0].map(() => new T.Vector3()),
    false,
    'centripetal',
  )
  const pos = new T.Vector3()
  const camera = new T.PerspectiveCamera(46, 1, 0.1, 60)
  camera.position.z = 10
  camera.updateMatrixWorld()
  let W, H, dpi
  function resize(w, h, d) {
    W = w
    H = h
    dpi = d
    canvas.width = w * d
    canvas.height = h * d
    ctx.setTransform(d, 0, 0, d, 0, 0)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  function draw(progress, time, astana, visibility, shifts) {
    const i = Math.min(5, Math.floor(progress)),
      t = progress - i
    const mix = smooth(0, 1, t)
    // Move the same light along a shallow arc across the hand-off between scenes.
    // Derive the whole path from scroll, so going back retraces it exactly.
    const mid = smooth(0.08, 0.4, t) * (1 - smooth(0.6, 0.94, t))
    const travel = smooth(0.18, 0.82, t)
    const arcX = lerp(0.38, 0.78, travel)
    const arcY = 0.56 - 0.13 * Math.sin(travel * Math.PI)
    const w = Math.max(W, (H * 16) / 9),
      h = (w * 9) / 16
    const end = lerp([11, 8, 11, 10, 11, 11][i], [8, 11, 10, 11, 11, 8][i], mix)
    const at = (j, k, n) => {
      if (k === 8 && j === 6 && astana) return (n ? 1 - astana.y : 1 + astana.x) * 0.5
      const v = rails[j][k][n]
      const anchor = cropAnchor(j, W / H)
      const delta = shifts[j]?.[2 * k + n] || 0
      return delta + (n ? (v * h - (h - H) * 0.5) / H : (v * w - (w - W) * anchor) / W)
    }
    path.points.forEach((p, k) => {
      const x = lerp(at(i, k, 0), at(i + 1, k, 0), mix)
      const y = lerp(at(i, k, 1), at(i + 1, k, 1), mix)
      const z = 0.38 * Math.sin(k * 0.8 + progress)
      const view = 2 * (10 - z) * Math.tan((23 * Math.PI) / 180)
      const weight = Math.min(1, k / 7)
      const sx = lerp(x, arcX + (k - 8) * 0.09, mid * weight)
      const sy = lerp(y, arcY - 0.1 * Math.sin((k - 8) * 0.67 + travel * Math.PI), mid * weight)
      p.set(((sx - 0.5) * view * W) / H, (0.5 - sy) * view, z)
    })
    ctx.clearRect(0, 0, W, H)
    // Fade the route as Astana crosses the horizon instead of drawing through the Earth.
    const strength = astana ? lerp(1, visibility, smooth(0.62, 0.89, t)) : 1
    if (strength <= 0) return
    const trace = new Path2D()
    let x, y
    for (let k = 0; k <= 172; k++) {
      path.getPoint(((end / 11) * k) / 172, pos).project(camera)
      x = (W * (1 + pos.x)) / 2
      y = (H * (1 - pos.y)) / 2
      if (k === 0) trace.moveTo(x, y)
      else trace.lineTo(x, y)
    }
    const gradient = ctx.createLinearGradient(0, 0, W, 0)
    gradient.addColorStop(0, '#ff5a1a16')
    gradient.addColorStop(0.38, '#ff6223a1')
    gradient.addColorStop(0.7, '#ffa15c')
    gradient.addColorStop(1, '#ff6a2b')
    ctx.lineCap = 'round'
    for (const [a, width] of [
      [0.055, 11],
      [0.16, 4],
      [1, 1.3],
    ]) {
      ctx.strokeStyle = gradient
      ctx.globalAlpha = a * strength
      ctx.lineWidth = width
      ctx.stroke(trace)
    }
    ctx.globalAlpha = strength
    path.getPoint(8 / 11, pos).project(camera)
    x = (W * (1 + pos.x)) / 2
    y = (H * (1 - pos.y)) / 2
    if (mid > 0) {
      ctx.save()
      ctx.globalAlpha = mid * strength
      ctx.lineWidth = 2.1
      ctx.strokeStyle = '#ffe2b8'
      ctx.shadowBlur = 10
      ctx.shadowColor = '#ff7234'
      ctx.beginPath()
      for (let j = 0; j <= 24; j++) {
        path.getPoint((7.18 + (0.82 * j) / 24) / 11, pos).project(camera)
        ctx.lineTo(W * (1 + pos.x) * 0.5, H * (1 - pos.y) * 0.5)
      }
      ctx.stroke()
      ctx.restore()
    }
    const radius = 26 + Math.sin(time * 2.6) * 3 + mid * 37
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
    for (const [stop, color] of [
      [0, '#fff'],
      [0.075, '#fff4cf'],
      [0.145, '#ff8b31'],
      [0.36, '#ff4d0f99'],
      [1, '#fe330000'],
    ])
      glow.addColorStop(stop, color)
    ctx.fillStyle = glow
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
  }
  return { resize, draw }
}

// Before compositing, reject baked orange highlights in the path's colour range.
// The portrait and warm windows are protected by scene-specific masks.
function backdrop(scene, img, i) {
  const tex = new T.Texture(img)
  tex.needsUpdate = true
  tex.generateMipmaps = false
  tex.minFilter = T.LinearFilter
  const material = new T.ShaderMaterial({
    uniforms: {
      plate: { value: tex },
      index: { value: i },
      fade: { value: 1 },
      viewport: { value: new T.Vector2() },
    },
    transparent: true,
    depthWrite: false,
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D plate;uniform int index;uniform float fade;uniform vec2 viewport;varying vec2 v;
  float hot(vec3 c){return smoothstep(.036,.16,c.r-c.b)*smoothstep(.03,.18,c.r-c.g);}
  void main(){
   vec3 c=texture2D(plate,v).rgb;
   float y=1.-v.y;
   if(index==2){
    float m=smoothstep(.44,.515,v.x)*(1.-smoothstep(.88,.965,v.x));
    vec3 room=vec3(.013,.052,.079)+vec3(.015,.036,.058)*(1.+cos(7.*v.y));
    room+=vec3(.04,.078,.101)*pow(max(0.,1.-abs(v.x-.66)*4.),2.);
    room*=.78+.22*sin(6.28*v.y);
    vec3 lab=mix(texture2D(plate,v+vec2(.0,.026)).rgb,texture2D(plate,v-vec2(.0,.026)).rgb,.5);
    c=mix(mix(c,lab,hot(c)),room,m);
   }else if(index==6){
    c=vec3(.008,.055,.095);
   }else{
    float enabled=1.;
    if(index==0)enabled=smoothstep(.45,.54,y)*(1.-smoothstep(.49,.576,v.x)*smoothstep(.24,.31,v.y)*(1.-smoothstep(.78,.88,v.x)));
    if(index==1)enabled=smoothstep(.55,.61,y);
    if(index==5)enabled=smoothstep(.67,.73,y);
    float mask=hot(c);
    if(index==3||index==5){
     float warmth=smoothstep(.0,.18,c.r-c.b);
     if(warmth>0.){
      vec3 avg=vec3(.0);
      float n=.0;
      for(int k=0;k<8;k++){
       float a=float(k)*.785398;
       vec3 adjacent=texture2D(plate,v+vec2(.011*cos(a),.019*sin(a))).rgb;
       float accept=1.-smoothstep(.0,.14,adjacent.r-adjacent.b);
       avg+=adjacent*accept;
       n+=accept;
      }
      vec3 localColor=vec3(.055,.143,.218)+c.g*vec3(.25,.31,.37);
      c=mix(c,(avg+localColor*.63)/(n+.63),warmth*enabled);
     }
     mask=0.;
    }
    if(enabled>.0&&mask>.0){
     vec3 base=mix(texture2D(plate,v+vec2(-.008,.019)).rgb,texture2D(plate,v+vec2(.008,-.019)).rgb,.5);
     base=mix(base,base.bgr*.54,hot(base));
     c=mix(c,base,enabled*mask);
    }
    if(index==4){
     float d=length((v-vec2(.724,.533))*vec2(1.778,1.));
     c=mix(vec3(.04,.15,.22),c,smoothstep(.045,.134,d));
     c*=.68;
    }
   }
   // A soft reveal spreads from the moving light instead of superimposing two images.
   float coverage=1.;
   if(fade<1.){
     vec2 uv=gl_FragCoord.xy/viewport;
     vec2 center=vec2(.58,.65);
     float d=length(uv-center);
     float radius=mix(-.24,1.14,fade);
     coverage=1.-smoothstep(radius-.24,radius+.24,d);
   }
   gl_FragColor=vec4(c,coverage);
  }`,
  })
  const plane = new T.Mesh(new T.PlaneGeometry(16, 9), material)
  plane.renderOrder = -99
  scene.add(plane)
}
function stars(scene, lite) {
  const rand = random(9678),
    arr = []
  for (let j = 0; j < (lite ? 360 : 1350); j++)
    arr.push((rand() - 0.5) * 23, (rand() - 0.5) * 14, rand() * 8 - 4)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(arr, 3))
  const p = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 0.011,
      color: 0x98c8eb,
      transparent: true,
      opacity: 0.63,
      depthWrite: false,
    }),
  )
  scene.add(p)
  return p
}
async function loadImage(src) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}
export async function createJourney(canvas, overlay, sections, lost, advance) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  })
  if (!gl) return null
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true })
  renderer.autoClear = false
  renderer.setClearColor(0x020e19)
  const camera = new T.PerspectiveCamera(44, 1, 0.03, 90)
  const pointer = watchPointer(canvas)
  const thread = filament(overlay),
    cache = new Map(),
    pending = new Map()
  const lite = (navigator.hardwareConcurrency || 6) <= 4 || matchMedia('(pointer:coarse)').matches
  let W,
    H,
    position = 0,
    dirty = true,
    alive = true,
    last = 0
  const astana = new T.Vector3()
  const shifts = rails.map((rail, i) => ([1, 3, 5].includes(i) ? new Float32Array(rail.length * 2) : null))
  let tilt,
    visibility = 1,
    fullWidth = false
  const resize = () => {
    W = canvas.parentElement.clientWidth
    H = canvas.parentElement.clientHeight
    if (!W || !H) {
      W = innerWidth
      H = innerHeight
    }
    const dpi = Math.min(devicePixelRatio, lite ? 1 : 1.5, Math.sqrt(2400000 / (W * H)))
    renderer.setPixelRatio(dpi)
    renderer.setSize(W, H, false)
    thread.resize(W, H, dpi)
    camera.aspect = W / H
    fullWidth = W > innerWidth * 0.8 && W > H
    camera.fov = (2 * Math.atan(Math.min(9, (16 * H) / W) / 22) * 180) / Math.PI
    camera.updateProjectionMatrix()
    pointer.measure()
    dirty = true
  }
  function dispose(scene) {
    scene.userData.control?.dispose()
    scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.uniforms?.plate?.value.dispose()
      o.material?.dispose()
      if (o.isInstancedMesh) o.dispose()
    })
  }
  async function build(i) {
    const img = await loadImage(i === 6 ? '/static/art/land.png' : sections[i].querySelector('img').src)
    const scene = new T.Scene()
    const sky = new T.HemisphereLight(0xc2e6ff, 0x223850, 1.19)
    const key = new T.DirectionalLight(0xf1faff, 2.25)
    const fill = new T.DirectionalLight(0x65baff, 2.5)
    key.position.set(-3, 5, 3)
    fill.position.set(4, 2, -4)
    scene.add(sky, key, fill)
    backdrop(scene, img, i)
    let animate, earth
    if (i === 0 || i === 4) animate = network(scene, i, lite, [...sections[i].querySelectorAll('.pin.node')])
    else if (i === 2) animate = sensor(scene)
    else if (i === 6) {
      earth = globe(scene, img, lite)
      stars(scene, lite)
    } else animate = architecture(scene, i)
    const materials = new Map()
    scene.traverse((o) => {
      if (o.material) materials.set(o.material, [o.material.opacity, o.material.transparent])
    })
    if (!alive || Math.abs(position - i) > 2) return dispose(scene)
    // Upload and compile adjacent scenes before the first frame of a crossfade.
    for (const material of materials.keys()) {
      const tex = material.uniforms?.plate?.value
      if (tex) renderer.initTexture(tex)
    }
    renderer.compileAsync(scene, camera).catch(() => {})
    if (earth) scene.userData.control = globeControl(sections[i].querySelector('.spots'), earth)
    const pins = [...sections[i].querySelectorAll('.pin')].map((el) => ({
      el,
      x: +el.dataset.x,
      y: +el.dataset.y,
    }))
    cache.set(i, { scene, earth, pins, animate, materials })
    dirty = true
  }
  function load(i) {
    if (i < 0 || i > 6 || cache.has(i)) return
    if (!pending.has(i))
      pending.set(
        i,
        build(i).finally(() => pending.delete(i)),
      )
    return pending.get(i)
  }
  let prepared = -1,
    revealed = 0
  function seek(v) {
    position = v
    dirty = true
    const n = Math.round(v)
    if (n === prepared) return
    prepared = n
    for (const [i, entry] of cache)
      if (Math.abs(i - n) > 2) {
        dispose(entry.scene)
        cache.delete(i)
      }
    for (const i of [n, n + 1, n - 1]) load(i)?.catch(() => {})
  }
  // Orbit a short distance around the scene. Reproject the line and clickable markers
  // by the same amount, so they stay registered to the landmark underneath them.
  const point = new T.Vector3()
  function perspective(i, t, pins, span) {
    const amount = (i === 3 ? 0.128 : 0.084) * (1 - smooth(0, 0.32, t))
    const yaw = -tilt.x * amount,
      pitch = -tilt.y * amount * 0.62
    const { x, y, z } = camera.position
    const distance = z - 0.53 * (span * Math.abs(yaw) + (span / camera.aspect) * Math.abs(pitch))
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion)
    camera.position.x += x
    camera.position.y += y
    camera.updateMatrixWorld()
    const delta = (u, v) => {
      const px = (u - 0.5) * 16,
        py = (0.5 - v) * 9
      point.set(px, py, 0).project(camera)
      point.x = (point.x - ((px - x) * camera.projectionMatrix.elements[0]) / z) * 0.5
      point.y = (((py - y) * camera.projectionMatrix.elements[5]) / z - point.y) * 0.5
      return point
    }
    rails[i].forEach(([u, v], k) => {
      const shift = delta(u, v)
      shifts[i][2 * k] = shift.x
      shifts[i][2 * k + 1] = shift.y
    })
    for (const pin of pins) {
      const shift = delta(pin.x, pin.y)
      pin.el.style.translate = `${(shift.x * W).toFixed(1)}px ${(shift.y * H).toFixed(1)}px`
    }
  }
  function renderScene(i, enter, exit, alpha, time) {
    const world = cache.get(i)
    if (!world || alpha <= 0) return
    const { animate, scene, earth, pins, materials } = world
    const a = enter ? approach[i] : focus[i],
      t = enter || exit
    const zoom = t * (enter ? 0.32 : i === 0 ? 0.28 : i === 4 ? 0.48 : 0.4)
    const span = Math.min(16, (9 * W) / H)
    const offset = (16 - span) * (cropAnchor(i, W / H) - 0.5)
    const limitX = (16 - span * (1 - zoom)) * 0.5
    const limitY = (9 - Math.min(9, (16 * H) / W) * (1 - zoom)) * 0.5
    camera.position.set(
      T.MathUtils.clamp(lerp(offset, (a[0] - 0.5) * 16 - 0.08 * span * (1 - zoom), t), -limitX, limitX),
      T.MathUtils.clamp((0.5 - a[1]) * 9 * t, -limitY, limitY),
      11 * (1 - zoom),
    )
    camera.rotation.set(0, 0, 0)
    if (shifts[i]) perspective(i, t, pins, span)
    else camera.updateMatrixWorld()
    if (earth) {
      const control = scene.userData.control
      control.place(camera, position > 5.72)
      earth.animate(enter, control.step(time), tilt)
      visibility = earth.markerVisibility(camera, astana)
      astana.project(camera)
      const pin = pins[0].el
      pin.style.opacity = visibility
      pin.style.left = T.MathUtils.clamp((W * (1 + astana.x)) / 2, 30, W - 144) + 'px'
      pin.style.top = Math.max(110, (H * (1 - astana.y)) / 2) + 'px'
    } else animate(enter, exit, time, t < 0.12 && !shifts[i] ? pointer.ray(camera) : null)
    for (const [m, [opacity, transparent]] of materials) {
      if (m.uniforms?.fade) {
        m.uniforms.fade.value = alpha
        m.uniforms.viewport.value.set(canvas.width, canvas.height)
      } else {
        m.transparent = transparent || alpha < 1
        m.opacity = opacity * alpha
      }
    }
    renderer.clearDepth()
    renderer.render(scene, camera)
  }
  function draw(now) {
    if (!alive) return
    requestAnimationFrame(draw)
    if (document.hidden) return
    advance(now)
    const next = Math.round(position)
    if (
      !dirty &&
      revealed === next &&
      !pointer.moving &&
      !cache.get(next)?.scene.userData.control?.moving &&
      now - last < (lite ? 48 : 30)
    )
      return
    const i = Math.min(5, Math.floor(position)),
      t = position - i
    if (!cache.has(i) && !cache.has(i + 1)) return
    dirty = false
    tilt = pointer.tilt(Math.max(0, (now - last) * 0.001), fullWidth ? 0.4 : 0)
    // Finish a short reveal even when the wheel stops exactly between chapters.
    // The camera and thread stay under scroll control.
    const step = Math.min(0.05, (now - last) / 1000) / 0.28
    if (Math.abs(revealed - next) > 1 || Math.abs(revealed - next) <= step) revealed = next
    else revealed += Math.sign(next - revealed) * step
    last = now
    const blend = cache.has(i + 1) ? (cache.has(i) ? smooth(0, 1, revealed - i) : 1) : 0
    renderer.clear()
    if (blend < 1) renderScene(i, 0, smooth(0, 0.65, t), 1, now / 1000)
    if (blend > 0) renderScene(i + 1, 1 - smooth(0.35, 1, t), 0, blend, now / 1000)
    thread.draw(position, now / 1000, i === 5 && blend > 0 ? astana : null, visibility, shifts)
  }
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      alive = false
      pointer.dispose()
      for (const section of sections)
        for (const pin of section.querySelectorAll('.pin')) {
          pin.style.removeProperty('translate')
          pin.style.removeProperty('opacity')
        }
      for (const entry of cache.values()) dispose(entry.scene)
      lost()
    },
    { once: true },
  )
  resize()
  const initial = sections.findIndex((s) => s.classList.contains('active'))
  position = Math.max(0, initial)
  revealed = position
  await load(position)
  seek(Math.max(0, initial))
  draw(performance.now())
  return { seek, resize }
}
