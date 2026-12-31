// One reversible camera move between adjacent stops. All depths use the same
// perspective: at distance 11 the original 16 by 9 illustration fills the stage.
const mix = (a, b, k) => a + (b - a) * k
export function ease(a, b, t) {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return k * k * (3 - 2 * k)
}
// Centre of the glass entrance in the 16 × 9 exterior.
export const entrance = { x: 4.06, y: -0.56, width: 1.6 }
export function flight(index, t, span, origin) {
  const home = (i) => ({ x: origin(i), y: 0, z: 11, alpha: 1, edge: 0 })
  const from = home(index),
    to = home(index + 1)
  const s = ease(0, 1, t)
  const path = { from, to }
  if (index === 0) {
    // Truck to the right before descending along the central avenue.
    const pan = ease(0, 0.67, t),
      approach = ease(0.18, 1, t)
    from.x += span * pan * 1.12
    from.edge = ease(0, 0.12, t)
    from.alpha = 1 - ease(0.13, 0.58, t)
    const far = 1 - approach
    to.z = 11 + 32 * far * far
    to.y = far * 3.35
    to.x = mix(to.x, 2.1, far) - span * 2.05 * (1 - pan) * far
    to.edge = 1 - ease(0.66, 1, t)
    path.street = { x: to.x - 3.45, y: to.y, z: to.z, alpha: ease(0.08, 0.35, t) * (1 - ease(0.57, 0.9, t)) }
  } else if (index === 1) {
    // The camera keeps its speed as it crosses the threshold at t = 0.57.
    // The long approach decelerates into the last few metres of the walk.
    const travel = t < 0.12 ? 0.06 + (t * t) / 0.24 : t > 0.82 ? 0.91 - (1 - t) ** 2 / 0.36 : t
    const speed = 4.5,
      threshold = 0.57
    const finish = speed * (threshold - 0.91)
    const z = (11 - speed * (threshold - 0.06)) * (1 - ease(0, 0.58, t)) ** 3 + speed * (threshold - travel)
    const exterior = Math.max(0, z / 11)
    const unit = 0.04
    const align = ease(0.67, 1, t)
    const x = (from.x - entrance.x) * exterior ** 1.82 + (to.x - 3.04) * unit * align
    const y = -entrance.y * exterior ** 1.48
    const portal = ease(0.25, 0.337, t)
    const interior = ease(0.8, 1, t)
    Object.assign(from, {
      x: x + entrance.x,
      y: y + entrance.y,
      z,
      portal,
      slope: ease(2.8, 11, z),
      alpha: z > 0.015 ? 1 : 0,
    })
    Object.assign(to, {
      x: 3.04 + x / unit,
      y: y / unit,
      z: 11 + (z - finish) / unit,
      backdrop: interior,
    })
    path.hall = { x, y, z, alpha: portal }
    path.entry = {
      x,
      y,
      z,
      alpha: z > 0.015 ? portal : 0,
      detail: ease(0.18, 0.355, t),
      open: ease(0.305, 0.512, t),
      transmission: ease(0.18, 0.52, t),
    }
  } else if (index === 2) {
    // Shoulder-height lateral move through a second doorway.
    const cross = ease(0.025, 0.975, t)
    const distance = 11 + Math.sin(Math.PI * s) * 1.9
    from.z = to.z = distance
    from.x += span * cross * 0.92
    to.x -= span * (1 - cross) * 0.92
    from.edge = to.edge = Math.sin(s * Math.PI)
    path.divide = 1.18 - 1.36 * cross
    path.jamb = {
      x: (0.5 - path.divide) * span * 0.71,
      y: 0,
      z: 7.81,
      alpha: ease(0.03, 0.32, t) * (1 - ease(0.68, 0.97, t)),
    }
  } else if (index === 3) {
    // Back through the office window, then away from the building to the river.
    const away = ease(0.21, 1, t)
    const building = ease(0, 0.935, t)
    const ax = 5.1,
      ay = 1.98
    to.z = mix(3.05, 11, away)
    to.x = mix(ax, to.x, away)
    to.y = mix(ay, 0, away)
    from.z = 11 * Math.exp(4.7 * building)
    from.x = mix(from.x, 0, ease(0, 0.38, t)) + ((to.x - ax) * from.z) / to.z
    from.y = ((to.y - ay) * from.z) / to.z
    from.edge = 0
    from.inOffice = true
    from.pitch = -0.255 * ease(0.16, 0.67, t)
    from.yaw = -0.5 * ease(0.115, 0.69, t)
    from.alpha = 1 - ease(0.58, 0.83, t)
    path.office = { ...from, alpha: ease(0.015, 0.156, t) * (1 - ease(0.555, 0.783, t)) }
  } else {
    // Keep pulling back. The city lights become nodes, then wrap around the globe.
    const final = index === 5
    const ax = final ? 3.58 : 3.1,
      ay = final ? 0.29 : 0.25
    const drift = ease(0, 0.87, t)
    from.z = 11 * Math.exp((final ? 1.28 : 1.66) * drift)
    from.x = mix(from.x, ax - (span * 0.1 * from.z) / 11, drift)
    from.y = mix(0, ay, drift)
    from.edge = ease(0, 0.36, t)
    from.alpha = 1 - ease(0.13, 0.72, t)
    const zoom = 1 - s
    to.z = 11 - (final ? 4.2 : 3.3) * zoom
    to.x = mix(to.x, final ? 2.32 : 2.56, zoom)
    to.y = mix(0, final ? -0.49 : 0.2, zoom)
    path.dust = {
      x: to.x - (final ? 2.92 : 3.58),
      y: to.y - (final ? -0.92 : 0.29),
      z: to.z - (final ? 0.55 : 0),
      alpha: ease(0.06, 0.39, t) * (1 - ease(0.53, 0.965, t)),
      phase: final ? s : 0,
    }
  }
  return path
}
