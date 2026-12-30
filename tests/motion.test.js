import test from 'node:test'
import assert from 'node:assert/strict'
import { follow } from '../public/motion.js'

test('Wheel bursts move the camera continuously at different frame rates', () => {
  for (const fps of [30, 60, 120]) {
    const track = follow(0)
    let value = track.step(0, 0)
    for (let frame = 1; frame <= fps * 2; frame++) {
      const next = track.step(1, (frame * 1000) / fps)
      assert.ok(next >= value && next <= 1)
      assert.ok(next - value <= 1.66 / fps)
      value = next
    }
    assert.equal(value, 1)
  }
})
test('A pause preserves fractional progress and a direct jump resets inertia', () => {
  const track = follow(3)
  for (let i = 0; i < 80; i++) track.step(3.42, i * 17)
  assert.equal(track.step(3.42, 3000), 3.42)
  const reverse = track.step(3, 3020)
  assert.ok(reverse < 3.42 && reverse > 3.39)
  track.reset(6)
  assert.equal(track.step(6, 3037), 6)
})

test('A scrollbar drag across all sections catches up without jumping straight to the end', () => {
  const track = follow(0)
  assert.ok(track.step(6, 0) < 0.1)
  for (let i = 1; i <= 100; i++) track.step(6, i * 17)
  assert.ok(track.step(6, 1717) > 5.99)
})
