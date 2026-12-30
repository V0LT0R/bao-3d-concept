/** Track native scroll with two damped stages. No wheel interception or scroll correction. */
export function follow(start, response = 0.082) {
  let value = start,
    lead = start,
    last
  return {
    reset(to) {
      value = lead = to
      last = undefined
      return value
    },
    step(to, now) {
      const dt = last === undefined ? 1 / 60 : Math.max(0, Math.min((now - last) / 1000, 0.05))
      last = now
      const mix = 1 - Math.exp(-dt / response)
      // A large wheel delta must not skip the intermediate views in a single frame.
      // Keep single-step scrolling gentle, but catch up with long scrollbar drags.
      const extra = Math.max(0, Math.abs(to - lead) - 1)
      const range = Math.min(10, 1.65 + 5 * extra) * response
      lead += Math.max(-range, Math.min(range, to - lead)) * mix
      value += (lead - value) * mix
      if (Math.abs(to - value) + Math.abs(to - lead) < 0.00035) value = lead = to
      return value
    },
  }
}
