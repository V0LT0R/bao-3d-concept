import * as T from '../vendor/three.module.js'

const clamp = T.MathUtils.clamp
const tau = 2 * Math.PI

// Only the projected sphere accepts drags. The surrounding page keeps normal scrolling and links.
export function globeControl(host, model) {
  const grip = document.createElement('div')
  grip.className = 'globe-grip'
  grip.title = {
    ru: 'Потяните, чтобы повернуть глобус. Двойной щелчок вернёт Астану.',
    uk: 'Перетягніть, щоб повернути глобус. Подвійне клацання поверне Астану.',
    en: 'Drag to rotate the globe. Double-click to return to Astana.',
  }[document.documentElement.lang]
  grip.hidden = true
  host.append(grip)
  const center = new T.Vector3()
  const target = new T.Vector2(),
    rotation = new T.Vector2(),
    speed = new T.Vector2()
  let drag,
    last,
    size = 1,
    returning = false

  function move(event) {
    if (!drag || event.pointerId !== drag.id) return
    const scale = 3.4 / size
    const dx = (event.clientX - drag.x) * scale,
      dy = (event.clientY - drag.y) * scale
    const dt = Math.max(0.008, (event.timeStamp - drag.time) * 0.001)
    target.x += dx
    target.y = clamp(target.y + dy, -2.1, 0.82)
    speed.set(clamp(dx / dt, -4, 4), clamp(dy / dt, -2, 2))
    drag.x = event.clientX
    drag.y = event.clientY
    drag.time = event.timeStamp
  }
  function release(event) {
    if (!drag || (event.pointerId != null && drag.id !== event.pointerId)) return
    if (event.type !== 'pointerup' || event.timeStamp - drag.time > 90) speed.set(0, 0)
    if (grip.hasPointerCapture(drag.id)) grip.releasePointerCapture(drag.id)
    drag = null
    grip.classList.remove('turning')
  }
  grip.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || drag) return
    returning = false
    size = Math.max(1, grip.offsetHeight)
    speed.set(0, 0)
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp }
    grip.setPointerCapture(event.pointerId)
    grip.classList.add('turning')
  })
  grip.addEventListener('pointermove', move)
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    grip.addEventListener(type, release)
  window.addEventListener('blur', release)
  grip.addEventListener('dblclick', () => {
    speed.set(0, 0)
    // Take the short way back even after several full turns.
    target.set(Math.round(rotation.x / tau) * tau, 0)
    returning = true
  })

  function place(camera, enabled) {
    model.root.getWorldPosition(center).applyMatrix4(camera.matrixWorldInverse)
    const r = model.radius * model.root.matrixWorld.getMaxScaleOnAxis()
    const d = -center.z,
      denom = d * d - r * r
    grip.hidden = !enabled || d <= r
    if (grip.hidden) {
      if (drag) release({ type: 'cancel' })
      return
    }
    // Perspective projection of the tangent rays to a sphere, including off-axis views.
    const fx = camera.projectionMatrix.elements[0],
      fy = camera.projectionMatrix.elements[5]
    const w = (fx * r * Math.sqrt(denom + center.x * center.x)) / denom
    const h = (fy * r * Math.sqrt(denom + center.y * center.y)) / denom
    grip.style.left = 50 * (1 + (fx * center.x * d) / denom) + '%'
    grip.style.top = 50 * (1 - (fy * center.y * d) / denom) + '%'
    grip.style.width = w * 100 + '%'
    grip.style.height = h * 100 + '%'
  }
  return {
    place,
    get moving() {
      return !!drag || speed.lengthSq() > 0.001 || target.distanceToSquared(rotation) > 0.000001
    },
    step(time) {
      const dt = last === undefined ? 0 : Math.min(0.05, Math.max(0, time - last))
      last = time
      if (!drag) {
        const decay = Math.exp(-dt * 6)
        target.addScaledVector(speed, (1 - decay) / 6)
        target.y = clamp(target.y, -2.1, 0.82)
        speed.multiplyScalar(decay)
      }
      rotation.lerp(target, 1 - Math.exp(-dt * (returning ? 8 : 24)))
      return rotation
    },
    dispose() {
      window.removeEventListener('blur', release)
      grip.remove()
    },
  }
}
