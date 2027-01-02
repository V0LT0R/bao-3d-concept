import * as T from '../vendor/three.module.js'
import { sensor, globe, network, random } from './models.js'
import { createSets } from './sets.js'
import { flight, ease, entrance } from './flight.js'
import { campus } from './campus.js'
import { constellation } from './constellation.js'
import { residence } from './residence.js'
import { watchPointer } from './hover.js'
import { globeControl } from './globe-control.js'

const lerp = T.MathUtils.lerp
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
    [0.754, 0.58],
    [0.765, 0.57],
    [0.765, 0.565],
    [0.765, 0.56],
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
    [0.456, 0.675],
    [0.505, 0.541],
    [0.695, 0.566],
    [0.765, 0.431],
    [0.749, 0.382],
    [0.731, 0.334],
    [0.784, 0.232],
    [0.874, 0.159],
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
function filament(canvas, order) {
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
  function draw(progress, time, astana, visibility, guide) {
    const i = Math.min(5, Math.floor(progress)),
      t = progress - i
    const mix = ease(0, 1, t)
    const mid = ease(0.045, 0.42, t) * (1 - ease(0.55, 0.955, t))
    const travel = ease(0.1, 0.89, t)
    // Guide the tip toward the landmark of each passage. The same spline remains
    // visible through the doors, across the room and along the return journey.
    const routes = [
      [0.9, 0.66, 0.63, 0.54],
      [0.589, 0.532, 0.49, 0.508],
      [0.57, 0.49, 0.74, 0.71],
      [0.51, 0.5, 0.729, 0.32],
      [0.65, 0.36, 0.57, 0.46],
      [0.585, 0.43, 0.651, 0.525],
    ]
    const [x0, y0, x1, y1] = routes[i]
    const arcX = guide?.x ?? lerp(x0, x1, travel)
    const arcY = guide?.y ?? lerp(y0, y1, travel)
    const focus = guide ? ease(0, 0.14, t) * (1 - ease(0.87, 1, t)) : mid
    const w = Math.max(W, (H * 16) / 9),
      h = (w * 9) / 16
    const ends = [11, 8, 11, 10, 11, 11, 8]
    const end = lerp(lerp(ends[order[i]], ends[order[i + 1]], mix), 8, mid)
    const at = (slot, k, n) => {
      const j = order[slot]
      if (k === 8 && j === 6 && astana) return (n ? 1 - astana.y : 1 + astana.x) * 0.5
      const v = rails[j][k][n]
      const anchor = cropAnchor(j, W / H)
      return n ? (v * h - (h - H) * 0.5) / H : (v * w - (w - W) * anchor) / W
    }
    path.points.forEach((p, k) => {
      const x = lerp(at(i, k, 0), at(i + 1, k, 0), mix)
      const y = lerp(at(i, k, 1), at(i + 1, k, 1), mix)
      const z = 0.38 * Math.sin(k * 0.8 + progress)
      const view = 2 * (10 - z) * Math.tan((23 * Math.PI) / 180)
      const weight = Math.min(1, k / 7)
      const sx = lerp(x, arcX + (k - 8) * 0.09, focus * weight)
      const sy = lerp(y, arcY - 0.072 * Math.sin((k - 8) * 0.6) + 0.018 * (8 - k), focus * weight)
      p.set(((sx - 0.5) * view * W) / H, (0.5 - sy) * view, z)
    })
    ctx.clearRect(0, 0, W, H)
    // Fade the route as Astana crosses the horizon instead of drawing through the Earth.
    const strength = astana ? lerp(1, visibility, ease(0.62, 0.89, t)) : 1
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
    const radius = Math.min(1, H / 620) * (26 + Math.sin(time * 2.6) * 3 + mid * (guide ? 9 : 37))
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
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  const material = new T.ShaderMaterial({
    uniforms: {
      plate: { value: tex },
      index: { value: i },
      fade: { value: 1 },
      edge: { value: 0 },
      portal: { value: 0 },
      doorway: { value: new T.Vector3(entrance.x, entrance.y, entrance.width) },
      ripple: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D plate;uniform int index;uniform float fade;uniform float edge;uniform float portal,ripple;uniform vec3 doorway;varying vec2 v;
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
   }else if(index==3){
     // Mask the three visible stretches of the Esil separately so neither
     // the arch nor the lattice of the footbridge moves with the reflections.
     float x=v.x;
     float front=smoothstep(.55,.57,x)*(1.-smoothstep(.663,.685,x));
     front*=smoothstep(.494+.113*x,.506+.113*x,y)*(1.-smoothstep(.431+.222*x,.45+.222*x,y));
     float middle=1.-smoothstep(.015,.045,abs(x-(.731-.93*(y-.41))));
     middle*=smoothstep(.428,.45,y)*(1.-smoothstep(.475,.505,y));
     float bend=1.-smoothstep(.008,.031,abs(x-(.581+1.33*(y-.308))));
     bend*=smoothstep(.307,.347,y)*(1.-smoothstep(.374,.393,y));
     float water=max(front,max(middle,bend));
     float wave=.55*sin(y*891.+ripple+x*52.)+.45*sin(1133.*y-1.3*ripple+93.*x);
     c=texture2D(plate,v+vec2(.0015,.00054)*water*wave).rgb;
     // Cool architectural highlights, retaining the warm promenade lights.
     float skyward=1.-smoothstep(.24,.52,y);
     float glass=smoothstep(.19,.74,c.b)*skyward;
     c+=vec3(-.04,.035,.09)*glass;
     c*=mix(vec3(1.),vec3(.88,.96,1.045),smoothstep(.27,.52,x)*skyward);
   }else if(index==6){
    c=vec3(.008,.055,.095);
   }else{
    float enabled=1.;
    if(index==0)enabled=smoothstep(.45,.54,y)*(1.-smoothstep(.49,.576,v.x)*smoothstep(.24,.31,v.y)*(1.-smoothstep(.78,.88,v.x)));
    if(index==1)enabled=smoothstep(.55,.61,y);
    if(index==5)enabled=smoothstep(.67,.73,y);
    float mask=hot(c);
    if(index==5){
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
   // Feather only exposed edges on the wide views. The glass entrance opens
   // onto real geometry rendered behind the campus at the same camera position.
   vec2 border=min(v,1.-v);
   float coverage=mix(1.,smoothstep(.0,.135,border.x)*smoothstep(.0,.15,border.y),edge);
   if(index==1 && edge>0.){
     vec2 q=(v-vec2(.65,.48))*vec2(1.95,1.71);
     coverage*=1.-edge*smoothstep(.65,1.04,length(q));
   }
   if(index==1 && portal>0.){
     vec2 dist=abs((v-.5)*vec2(16.,9.)-doorway.xy)*1672./doorway.z;
     coverage*=1.-portal*(1.-smoothstep(1.,1.009,max(dist.x/334.,dist.y/233.)));
   }
   gl_FragColor=vec4(c,fade*coverage);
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
  const camera = new T.PerspectiveCamera(44, 1, 0.015, 3200)
  const pointer = watchPointer(canvas)
  const order = sections.map((section) => Number(section.dataset.index))
  const sets = createSets()
  const stages = [sets.sky.scene, sets.avenue, sets.jamb]
  const thread = filament(overlay, order),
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
    if (scene.userData.lights) dispose(scene.userData.lights.scene)
    for (const layer of Object.values(scene.userData.residence ?? {})) dispose(layer)
    if (scene.userData.campus) {
      dispose(scene.userData.campus.frame)
      dispose(scene.userData.campus.hall)
    }
    scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.uniforms?.plate?.value.dispose()
      o.material?.dispose()
      if (o.isInstancedMesh) o.dispose()
    })
  }
  async function build(slot) {
    const i = order[slot]
    const images = [i === 6 ? new URL('./art/land.png',import.meta.url).href : sections[slot].querySelector('img').src]
    if (i === 1)
      images.push(new URL('./art/entrance.webp',import.meta.url).href, new URL('./art/laboratory.webp',import.meta.url).href, new URL('./art/atrium.webp',import.meta.url).href)
    if (i === 5) images.push(new URL('./art/study.webp',import.meta.url).href, new URL('./art/facade.webp',import.meta.url).href, new URL('./art/quay.webp',import.meta.url).href)
    const [img, ...textures] = await Promise.all(images.map(loadImage))
    const scene = new T.Scene()
    const sky = new T.HemisphereLight(0xc2e6ff, 0x223850, 1.19)
    const key = new T.DirectionalLight(0xf1faff, 2.25)
    const fill = new T.DirectionalLight(0x65baff, 2.5)
    key.position.set(-3, 5, 3)
    fill.position.set(4, 2, -4)
    scene.add(sky, key, fill)
    backdrop(scene, img, i)
    if (i === 1) {
      scene.userData.campus = campus(...textures)
      scene.add(scene.userData.campus.facade)
    }
    if (i === 5) scene.userData.residence = residence(...textures)
    let animate, earth
    if (i === 4) {
      const graph = network(scene, lite, [...sections[slot].querySelectorAll('.pin.node')])
      animate = graph.animate
      scene.userData.lights = constellation(graph, lite)
    } else if (i === 2) animate = sensor(scene)
    else if (i === 6) {
      earth = globe(scene, img, lite)
      stars(scene, lite)
    }
    const materials = new Map()
    scene.traverse((o) => {
      if (o.material) materials.set(o.material, [o.material.opacity, o.material.transparent])
    })
    if (!alive || Math.abs(position - slot) > 2) return dispose(scene)
    // Upload and compile adjacent scenes before the flight reaches them.
    const rooms = scene.userData.campus
    const layers = rooms
      ? [scene, rooms.hall, rooms.frame]
      : [scene, ...Object.values(scene.userData.residence ?? {})]
    if (scene.userData.lights) layers.push(scene.userData.lights.scene)
    for (const layer of layers) {
      layer.traverse((o) => {
        const tex = o.material?.uniforms?.plate?.value
        if (tex) renderer.initTexture(tex)
      })
      renderer.compileAsync(layer, camera).catch(() => {})
    }
    if (earth) scene.userData.control = globeControl(sections[slot].querySelector('.spots'), earth)
    cache.set(slot, {
      scene,
      earth,
      map: i === 3 ? img : null,
      pin: sections[slot].querySelector('.city'),
      animate,
      materials,
    })
    // Decoding order is arbitrary, including when starting from a deep link.
    cache.get(5)?.scene.userData.lights.connect(cache.get(4)?.map, cache.get(6)?.earth)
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
  let prepared = -1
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
  function aim({ x, y, z, yaw = 0, pitch = 0 }) {
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    camera.position.set(x, y, z).applyQuaternion(camera.quaternion)
    camera.updateMatrixWorld()
    renderer.clearDepth()
  }
  function renderScene(slot, pose, time) {
    const world = cache.get(slot)
    const { alpha, edge = 0, portal = 0 } = pose
    if (!world || (alpha <= 0 && !world.earth && !world.scene.userData.lights)) return
    const { animate, scene, earth, pin, materials } = world
    aim(pose)
    const enter = ease(0, 0.88, slot - position),
      exit = ease(0, 0.88, position - slot)
    if (earth) {
      const control = scene.userData.control
      control.place(camera, position > 5.83)
      earth.animate(enter, control.step(time), tilt)
      earth.atmosphere.uniforms.fadeIn.value = alpha
      visibility = earth.markerVisibility(camera, astana)
      astana.project(camera)
      pin.style.opacity = visibility
      pin.style.left = T.MathUtils.clamp((W * (1 + astana.x)) / 2, 30, W - 144) + 'px'
      pin.style.top = Math.max(110, (H * (1 - astana.y)) / 2) + 'px'
    } else if (animate)
      animate(enter, exit, time, Math.abs(position - slot) < 0.13 ? pointer.ray(camera) : null)
    if (alpha <= 0) {
      // Keep the endpoints current while only the moving points are visible.
      scene.updateMatrixWorld()
      return
    }
    for (const [m, [opacity, transparent]] of materials) {
      if (m.uniforms?.fade) {
        m.uniforms.fade.value = alpha * (pose.backdrop ?? 1)
        m.uniforms.ripple.value = (position - slot) * 9
        m.uniforms.edge.value = edge
        m.uniforms.portal.value = portal
      } else {
        m.transparent = transparent || alpha < 1
        m.opacity = opacity * alpha
      }
    }
    scene.userData.campus?.orient(pose)
    renderer.render(scene, camera)
  }
  function props(scene, pose) {
    if (pose.alpha <= 0) return
    aim(pose)
    scene.traverse((o) => {
      const m = o.material
      if (!m) return
      if (m.uniforms?.alpha) m.uniforms.alpha.value = pose.alpha
      else {
        m.userData.base ??= m.opacity
        m.opacity = m.userData.base * pose.alpha
        m.transparent = true
      }
    })
    renderer.render(scene, camera)
  }
  function origin(slot) {
    return (16 - Math.min(16, (9 * W) / H)) * (cropAnchor(order[slot], W / H) - 0.5)
  }
  function compose(i, t, time) {
    if (t === 0 || !cache.has(i + 1) || t === 1 || !cache.has(i)) {
      const slot = !cache.has(i) || (t === 1 && cache.has(i + 1)) ? i + 1 : i
      renderScene(slot, { x: origin(slot), y: 0, z: 11, alpha: 1 }, time)
      return
    }
    const path = flight(i, t, Math.min(16, (9 * W) / H), origin)
    const drawFrom = () => renderScene(i, path.from, time)
    const drawTo = () => renderScene(i + 1, path.to, time)
    if (path.divide != null) {
      // The moving wall hides the boundary while the lab and office share the frame.
      const seam = T.MathUtils.clamp(path.divide, 0, 1) * W
      renderer.setScissorTest(true)
      if (seam < W) {
        renderer.setScissor(seam, 0, W - seam, H)
        drawTo()
      }
      if (seam > 0) {
        renderer.setScissor(0, 0, seam, H)
        drawFrom()
      }
      renderer.setScissorTest(false)
      props(sets.jamb, path.jamb)
      return
    }
    if (path.street) {
      const { x, y, z } = path.street
      sets.sky.mat.uniforms.origin.value.set(
        0.5 - (x * camera.projectionMatrix.elements[0]) / (2 * z),
        0.5 - (y * camera.projectionMatrix.elements[5]) / (2 * z),
      )
      props(sets.sky.scene, path.street)
    }
    if (path.entry) {
      const rooms = cache.get(i).scene.userData.campus
      rooms.slide(path.entry)
      props(rooms.hall, path.hall)
      drawTo()
      drawFrom()
      props(rooms.frame, path.entry)
      return path
    }
    if (path.office) {
      const { study, wall, reflection, quay } = cache.get(i).scene.userData.residence
      const pose = path.office
      if (path.quay.alpha > 0 || pose.alpha < 1) drawTo()
      props(quay, path.quay)
      props(study, { ...pose, alpha: 1 - ease(0.34, 0.452, t) })
      drawFrom()
      props(wall, pose)
      props(reflection, { ...pose, alpha: ease(0.212, 0.395, t) * pose.alpha * 0.74 })
      return path
    }
    drawTo()
    if (path.street) props(sets.avenue, path.street)
    drawFrom()
    if (path.lights) {
      const lights = cache.get(5).scene.userData.lights
      if (path.lights.alpha > 0) {
        lights.move(path, cache.get(6)?.earth, canvas.height)
        renderer.render(lights.scene, camera)
      }
      return path
    }
  }
  function draw(now) {
    if (!alive) return
    requestAnimationFrame(draw)
    if (document.hidden) return
    advance(now)
    const next = Math.round(position)
    const interactive = [2, 4, 6].includes(order[next])
    if (!dirty && !interactive && Number.isInteger(position)) return
    if (
      !dirty &&
      !(interactive && pointer.moving) &&
      !cache.get(next)?.scene.userData.control?.moving &&
      now - last < (lite ? 48 : 30)
    )
      return
    const i = Math.min(5, Math.floor(position)),
      t = position - i
    if (!cache.has(i) && !cache.has(i + 1)) return
    dirty = false
    tilt = pointer.tilt(Math.max(0, (now - last) * 0.001), fullWidth ? 0.4 : 0)
    last = now
    renderer.clear()
    const crossing = compose(i, t, now * 0.001)
    let guide
    if (crossing?.entry) {
      // Project the door centre and chip with the same lens as the geometry.
      const { entry, to } = crossing
      const distance = Math.max(0.12, entry.z)
      const k = ease(0.3, 0.56, t)
      const lens = camera.projectionMatrix.elements
      guide = {
        x: 0.5 - lens[0] * 0.5 * lerp(entry.x / distance, (to.x - 3.04) / (to.z - 0.78), k),
        y: 0.5 + lens[5] * 0.5 * lerp(entry.y / distance + 0.014, (to.y - 0.12) / (to.z - 0.78), k),
      }
    }
    if (crossing?.office) {
      const { office, to } = crossing
      const lens = camera.projectionMatrix.elements
      const depth = Math.hypot(Math.max(0, office.z), 11)
      // The spark leaves the sill and then follows the promenade to the bend.
      const exit = ease(0.083, 0.278, t),
        street = ease(0.485, 0.841, t)
      const wx =
        ((1 - exit) * ((0.676 - 0.5) * 16 - crossing.from.x)) / crossing.from.z - (exit * office.x) / depth
      const wy =
        ((1 - exit) * ((0.5 - 0.813) * 9 - crossing.from.y)) / crossing.from.z -
        (exit * (office.y + 5.55)) / depth
      guide = {
        x: 0.5 + 0.5 * lens[0] * lerp(wx, ((0.731 - 0.5) * 16 - to.x) / to.z, street),
        y: 0.5 - 0.5 * lens[5] * lerp(wy, ((0.5 - 0.334) * 9 - to.y) / to.z, street),
      }
    }
    if (crossing?.lights) {
      // Tie the travelling light to the bend of the Esil, the main paper
      // node and the projected Astana marker rather than to the viewport.
      const {
        from,
        to,
        lights: { orbit },
      } = crossing
      const lens = camera.projectionMatrix.elements
      const start = rails[orbit ? 4 : 3][8]
      const node = rails[4][8]
      const k = orbit ? ease(0.15, 0.84, t) : ease(0.19, 0.766, t)
      const x = (v, pose) => (lens[0] * ((v[0] - 0.5) * 16 - pose.x)) / pose.z
      const y = (v, pose) => (lens[5] * ((0.5 - v[1]) * 9 - pose.y)) / pose.z
      guide = {
        x: 0.5 + 0.5 * lerp(x(start, from), orbit ? astana.x : x(node, to), k),
        y:
          0.5 -
          0.5 * lerp(y(start, from), orbit ? astana.y : y(node, to), k) -
          4 * k * (1 - k) * (orbit ? 0.07 : 0.088),
      }
    }
    thread.draw(position, now * 0.001, i === 5 && cache.has(6) ? astana : null, visibility, guide)
  }
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      alive = false
      pointer.dispose()
      sections[6].querySelector('.city').style.removeProperty('opacity')
      for (const entry of cache.values()) dispose(entry.scene)
      for (const stage of stages) dispose(stage)
      lost()
    },
    { once: true },
  )
  resize()
  const initial = sections.findIndex((s) => s.classList.contains('active'))
  position = Math.max(0, initial)
  await load(position)
  seek(Math.max(0, initial))
  for (const scene of stages) renderer.compileAsync(scene, camera).catch(() => {})
  draw(performance.now())
  return { seek, resize }
}
