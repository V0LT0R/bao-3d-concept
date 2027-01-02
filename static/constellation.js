import * as T from '../vendor/three.module.js'
import { ease } from './flight.js'
import { cityLights, pairLights } from './lights.js'

function windows(image, count) {
  const canvas = document.createElement('canvas')
  canvas.width = 896
  canvas.height = 504
  const ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return cityLights(ctx.getImageData(0, 0, canvas.width, canvas.height), count)
}

// Select real land vertices across the hemisphere facing the camera as the
// graph wraps around it. Retain local coordinates so they turn with Earth.
function continents(earth, count) {
  const dots = earth.land.geometry.attributes.position
  const orientation = new T.Euler(0.651, -0.64, 0)
  const candidates = []
  const stride = Math.max(1, Math.floor(dots.count / 6000))
  for (let i = 0; i < dots.count; i += stride) {
    const local = new T.Vector3().fromBufferAttribute(dots, i)
    const p = local.clone().applyEuler(orientation)
    if (p.z - 0.14 * p.x > 1) candidates.push({ x: p.x, y: p.y, local })
  }
  return Array.from({ length: count }, (_, i) => candidates[Math.floor((i * candidates.length) / count)])
}

// Both shaders read the same camera-space positions. A displaced node can
// never separate from its incident lines, even if the user reverses mid-flight.
function geometry(links, count) {
  const scene = new T.Scene()
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const light = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  function buffer() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', position)
    g.setAttribute('light', light)
    return g
  }
  const style = {
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 light;
      uniform float scale;
      varying vec3 state;
      void main(){
        state=light;
        gl_Position=projectionMatrix*vec4(position,1.);
        gl_PointSize=clamp(scale*light.z/max(4.,-position.z),2.,82.);
      }`,
  }
  const scale = { value: 1 }
  const alpha = { value: 0 }
  const linksAlpha = { value: 0 }
  const edges = buffer()
  edges.setIndex(links)
  const lines = new T.LineSegments(
    edges,
    new T.ShaderMaterial({
      ...style,
      uniforms: { scale, alpha: linksAlpha },
      fragmentShader: `varying vec3 state; uniform float alpha;
      void main(){
        vec3 tint=mix(vec3(.39,.76,1.),vec3(1.,.62,.31),state.x);
        gl_FragColor=vec4(tint,alpha*state.y);
      }`,
    }),
  )
  const stars = new T.Points(
    buffer(),
    new T.ShaderMaterial({
      ...style,
      uniforms: { scale, alpha },
      fragmentShader: `varying vec3 state; uniform float alpha;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float r=dot(d,d);
        vec3 tint=mix(vec3(.32,.75,1.), vec3(1.,.455,.084),state.x);
        vec3 halo=tint*(.24*exp(-5.*r)+.44*exp(-27.*r));
        vec3 core=mix(vec3(.86,.97,1.),vec3(1.,.78,.38),state.x)*exp(-105.*r);
        gl_FragColor=vec4(halo+core,alpha*state.y);
      }`,
    }),
  )
  lines.frustumCulled = stars.frustumCulled = false
  scene.add(lines, stars)
  return { scene, position, light, alpha, linksAlpha, scale }
}

export function constellation({ particles, links, hubs }, lite) {
  const graph = particles.geometry.attributes.position
  const nodes = Array.from({ length: graph.count }, (_, i) => new T.Vector3().fromBufferAttribute(graph, i))
  const edges = links.slice()
  for (const hub of hubs) {
    for (let i = 0; i < graph.count; i++)
      if (hub.distanceToSquared(nodes[i]) < 1.68) edges.push(i, nodes.length)
    nodes.push(hub)
  }
  const count = nodes.length
  const drawing = geometry(edges, count)
  let city, land
  function connect(image, earth) {
    if (image && !city) city = pairLights(nodes, windows(image, count))
    if (earth && !land) land = pairLights(nodes, continents(earth, count))
  }
  const p = new T.Vector3(),
    q = new T.Vector3(),
    center = new T.Vector3(),
    normal = new T.Vector3()
  function move({ from, to, lights }, earth, height) {
    const { phase: t, orbit, alpha, links } = lights
    const view = orbit ? from : to
    const { position, light } = drawing
    drawing.alpha.value = alpha
    drawing.linksAlpha.value = links * (lite ? 0.42 : 0.285)
    drawing.scale.value = height * (orbit ? 0.22 : 0.218 + 0.098 * (1 - ease(0.3, 0.605, t)))
    if (orbit) center.setFromMatrixPosition(earth.root.matrixWorld).sub(to)
    for (let i = 0; i < count; i++) {
      const hub = i >= graph.count
      if (hub) p.copy(nodes[i])
      else p.fromBufferAttribute(graph, i).applyMatrix4(particles.matrixWorld)
      p.sub(view)
      const seed = (i * 0.61803399) % 1
      let warmth = 0,
        visibility = 1
      if (!orbit) {
        const lamp = city[i]
        q.set(lamp.x - from.x, lamp.y - from.y, -from.z)
        // A wave starts by the water. Lights clear the receding map before
        // their fine blue connections appear, then settle into the live web.
        const delay = 0.096 * seed + (0.07 * (lamp.x + 3)) / 11
        const k = ease(0.139 + delay, 0.633 + delay, t)
        const arc = 4 * k * (1 - k)
        warmth = (0.68 + 0.32 * lamp.warmth) * (1 - ease(0.33, 0.93, k))
        q.lerp(p, k)
        q.y += arc * (0.48 + 0.74 * seed)
        q.z += arc * (1.12 + 1.4 * seed)
      } else {
        const k = ease(0.138 + seed * 0.13, 0.677 + seed * 0.13, t)
        q.copy(land[i].local).applyMatrix4(earth.root.matrixWorld).sub(to)
        normal.subVectors(q, center).normalize()
        const facing = -normal.dot(q) / q.length()
        visibility = 1 - ease(0.5, 0.93, k) * (1 - ease(-0.055, 0.12, facing))
        q.lerp(p, 1 - k)
        q.z += 4 * k * (1 - k) * (0.48 + 0.44 * seed)
      }
      position.setXYZ(i, q.x, q.y, q.z)
      light.setXYZ(i, warmth, visibility * (hub ? 1.5 : 0.52 + 0.45 * seed), hub ? 2.65 : 0.64 + 0.6 * seed)
    }
    position.needsUpdate = light.needsUpdate = true
  }
  return { scene: drawing.scene, connect, move }
}
