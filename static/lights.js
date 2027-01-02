// Sample the brightest window or lamp in each small tile of the city.
// Ignore the two blue survey layers below the actual streets.
export function cityLights({ data, width, height }, count) {
  const peaks = []
  const tile = Math.max(1, Math.round(width / 128))
  for (let y = Math.floor(0.115 * height); y < 0.65 * height; y += tile) {
    for (let x = Math.floor(0.25 * width); x < width; x += tile) {
      if (y / height > 0.433 + (0.206 * x) / width) continue
      let best = null
      for (let j = y; j < Math.min(y + tile, height); j++)
        for (let i = x; i < Math.min(x + tile, width); i++) {
          const k = 4 * (j * width + i)
          const r = data[k],
            g = data[k + 1],
            b = data[k + 2]
          const score = 0.44 * r + 0.43 * g + 0.13 * b + 0.22 * Math.max(0, r - b)
          if (!best || best.score < score)
            best = {
              x: 16 * ((i + 0.5) / width - 0.5),
              y: 9 * (0.5 - (j + 0.5) / height),
              score,
              warmth: Math.max(0, Math.min(1, (r - b + 30) / 104)),
            }
        }
      if (best) peaks.push(best)
    }
  }
  peaks.sort((a, b) => b.score - a.score)
  // A bright apartment block should not consume the budget for both bridges.
  const lights = []
  for (const separation of [0.217, 0.14, 0.08, 0]) {
    for (const p of peaks) {
      if (lights.length === count) return lights
      if (separation && p.score < 115) break
      if (!lights.some((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 <= separation ** 2)) lights.push(p)
    }
  }
  return lights
}

// Pair neighbourhoods, then streets, then individual points. Each endpoint
// has exactly one traveller and short paths keep the web from tangling.
export function pairLights(nodes, targets) {
  const result = new Array(nodes.length)
  function divide(indices, points, axis) {
    if (indices.length <= 1) {
      if (indices.length) result[indices[0]] = points[0]
      return
    }
    indices.sort((a, b) => nodes[a][axis] - nodes[b][axis])
    points.sort((a, b) => a[axis] - b[axis])
    const mid = indices.length >> 1,
      next = axis === 'x' ? 'y' : 'x'
    divide(indices.slice(0, mid), points.slice(0, mid), next)
    divide(indices.slice(mid), points.slice(mid), next)
  }
  divide(
    nodes.map((_, i) => i),
    targets.slice(),
    'x',
  )
  return result
}
