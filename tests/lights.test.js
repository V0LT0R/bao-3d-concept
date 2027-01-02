import { test } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { cityLights, pairLights } from '../public/lights.js'

test('Window lights come from distinct bright pixels of the upper map layer', async () => {
  const width = 896,
    height = 504
  const data = await sharp('public/art/3.webp').resize(width, height).ensureAlpha().raw().toBuffer()
  const points = cityLights({ width, height, data }, 326)
  assert.equal(points.length, 326)
  assert.equal(new Set(points.map((p) => p.x + ',' + p.y)).size, 326)
  assert.ok(points.some((p) => p.warmth > 0.7))
  assert.ok(points.some((p) => p.warmth < 0.3))
  for (const { x, y } of points) {
    const u = x / 16 + 0.5,
      v = 0.5 - y / 9
    const offset = 4 * (Math.floor(v * height) * width + Math.floor(u * width))
    assert.ok(v < 0.45 + 0.21 * u && Math.max(...data.subarray(offset, offset + 3)) > 100)
  }
})

test('Spatial pairing preserves neighbourhoods and assigns every light exactly once', () => {
  const nodes = [
    { x: 9, y: 1 },
    { x: 0, y: 0 },
    { x: 2, y: 2 },
    { x: 8, y: -1 },
    { x: 9, y: 5 },
  ]
  const lights = nodes.map(({ x, y }) => ({ x: x * 2, y: y * 1.5 }))
  assert.deepEqual(pairLights(nodes, lights.slice().reverse()), lights)
})
