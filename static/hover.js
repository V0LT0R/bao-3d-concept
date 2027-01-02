import * as T from '../vendor/three.module.js'

// The main canvas sits under HTML links. Listen without capturing events or blocking scrolling.
export function watchPointer(canvas) {
  const caster = new T.Raycaster()
  const ndc = new T.Vector2()
  const tilt = new T.Vector2()
  let movedAt = -Infinity
  const controller = new AbortController()
  const options = { signal: controller.signal, passive: true }
  let point,
    bounds,
    changed = true
  function forget() {
    point = undefined
    movedAt = performance.now()
  }
  function measure() {
    changed = true
  }
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return forget()
      point = { x: event.clientX, y: event.clientY }
      movedAt = performance.now()
    },
    options,
  )
  window.addEventListener(
    'pointerout',
    (event) => {
      if (!event.relatedTarget) forget()
    },
    options,
  )
  window.addEventListener('pointercancel', forget, options)
  window.addEventListener('blur', forget, options)
  window.addEventListener('scroll', measure, options)
  window.addEventListener('resize', measure, options)
  function inside() {
    if (!point) return false
    if (changed) {
      bounds = canvas.getBoundingClientRect()
      changed = false
    }
    if (!bounds.width || !bounds.height) return false
    ndc.set(
      (2 * (point.x - bounds.left)) / bounds.width - 1,
      1 - (2 * (point.y - bounds.top)) / bounds.height,
    )
    return Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1
  }
  return {
    measure,
    dispose: () => controller.abort(),
    get moving() {
      return performance.now() - movedAt < 700
    },
    // On the full-width dark stage the model sits to the right of the text column.
    tilt(dt, left = 0) {
      const weight = !inside() ? 0 : left ? T.MathUtils.smoothstep(ndc.x, left * 2 - 1, left * 2 - 0.8) : 1
      const mix = 1 - Math.exp(-Math.min(0.05, dt) * 8)
      tilt.x += ((weight * (ndc.x - left)) / (1 - left) - tilt.x) * mix
      tilt.y += (-weight * ndc.y - tilt.y) * mix
      return tilt
    },
    ray(camera) {
      if (!inside()) return null
      camera.updateMatrixWorld()
      caster.setFromCamera(ndc, camera)
      return caster.ray
    },
  }
}

// Work in model coordinates so hover still lines up after the scroll animation rotates the object.
export function localPointer(group) {
  const inverse = new T.Matrix4()
  const local = new T.Ray()
  return (ray) => {
    if (!ray) return null
    group.updateWorldMatrix(true, false)
    return local.copy(ray).applyMatrix4(inverse.copy(group.matrixWorld).invert())
  }
}

// Both the indexed lines and the rendered vertices use the same displaced positions.
// Keep the original positions immutable so touching the same area repeatedly cannot move the graph.
export function elasticGraph(group, vertices, indices, opacity, particles) {
  const geometry = particles.isPoints ? particles.geometry : new T.BufferGeometry().setFromPoints(vertices)
  const positions = geometry.getAttribute('position').setUsage(T.DynamicDrawUsage)
  const connections = new T.BufferGeometry()
  connections.setAttribute('position', positions)
  connections.setIndex(indices)
  const links = new T.LineSegments(
    connections,
    new T.LineBasicMaterial({
      color: 0x75b9df,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  )
  group.add(links)
  const local = localPointer(group)
  const nearest = new T.Vector3(),
    offset = new T.Vector3(),
    current = new T.Vector3()
  const matrix = new T.Matrix4()
  const instanced = particles.isInstancedMesh
  if (instanced) particles.instanceMatrix.setUsage(T.DynamicDrawUsage)
  let moving = false,
    last = 0
  return (ray, time) => {
    const dt = Math.min(0.05, time - last)
    last = time
    if (!ray && !moving) return
    const line = local(ray)
    const mix = 1 - Math.exp(-dt / (line ? 0.084 : 0.16))
    // A long hover can settle at a displaced position. Still animate its release.
    moving = Boolean(line)
    for (let i = 0; i < vertices.length; i++) {
      const origin = vertices[i]
      offset.set(0, 0, 0)
      if (line) {
        line.closestPointToPoint(origin, nearest)
        offset.subVectors(origin, nearest)
        const distance = offset.length()
        const radius = instanced ? 1.04 : 1.25
        const force = Math.max(0, 1 - distance / radius)
        offset.multiplyScalar((0.34 * force * force) / Math.max(0.06, distance))
      }
      const target = offset.add(origin)
      current.fromBufferAttribute(positions, i)
      if (current.distanceToSquared(target) < 1e-8) current.copy(target)
      else {
        current.lerp(target, mix)
        moving = true
      }
      positions.setXYZ(i, current.x, current.y, current.z)
      if (instanced) {
        particles.getMatrixAt(i, matrix)
        particles.setMatrixAt(i, matrix.setPosition(current))
      }
    }
    positions.needsUpdate = true
    if (instanced) particles.instanceMatrix.needsUpdate = true
  }
}
