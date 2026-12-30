// One reversible camera move between adjacent stops. All depths use the same
// perspective: at distance 11 the original 16 by 9 illustration fills the stage.
const mix = (a, b, k) => a + (b - a) * k
export function ease(a, b, t) {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return k * k * (3 - 2 * k)
}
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
    // Door centre on the campus image. Convert from its metre scale to the
    // smaller laboratory model only once, in the same perspective frustum.
    const doorX = 4.05,
      doorY = -0.76,
      unit = 0.096
    const depth = 3.18,
      finish = 11 * unit - depth
    const z = finish + (11 - finish) * (1 - s) ** 3
    const exterior = Math.max(0, z / 11)
    const inLab = ease(0.44, 1, t)
    const x = (from.x - doorX) * exterior ** 1.45 + (to.x - 3.04) * unit * inLab
    const y = -doorY * exterior ** 1.34
    const open = ease(0.235, 0.46, t)
    Object.assign(from, {
      x: x + doorX,
      y: y + doorY,
      z,
      portal: ease(0.11, 0.25, t),
      alpha: z > 0.03 ? 1 : 0,
    })
    Object.assign(to, { x: 3.04 + x / unit, y: y / unit, z: (z + depth) / unit, edge: 1 - ease(0.78, 1, t) })
    path.hall = { x, y, z, alpha: ease(0.09, 0.22, t) * (1 - ease(0.69, 0.975, t)) }
    path.entry = { x, y, z, alpha: ease(0.07, 0.225, t) * (1 - ease(0.405, 0.47, t)), open }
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
