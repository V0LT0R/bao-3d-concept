import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flight, entrance } from '../public/flight.js'

const origin = (slot) => 0.18 * slot
const pose = (leg, t) => flight(leg, t, 16, origin)

test('The camera meets every stop at the same framing on wide and narrow stages', () => {
  for (const span of [7, 12, 16]) {
    const anchor = (slot) => (16 - span) * (0.13 + 0.04 * slot)
    const atRest = (view, slot) => {
      assert.ok(Math.abs(view.x - anchor(slot)) < 1e-7)
      assert.ok(Math.abs(view.y) < 1e-7)
      assert.ok(Math.abs(view.z - 11) < 1e-7)
      assert.equal(view.alpha, 1)
      assert.ok(Math.abs(view.edge) < 1e-7)
    }
    for (let i = 0; i < 6; i++) {
      atRest(flight(i, 0, span, anchor).from, i)
      atRest(flight(i, 1, span, anchor).to, i + 1)
    }
  }
})

test('Retracing a move reproduces the same sets and camera poses', () => {
  for (let i = 0; i < 6; i++) {
    const frames = Array.from({ length: 101 }, (_, j) => pose(i, j / 100))
    for (let j = 100; j >= 0; j--) {
      const path = pose(i, j / 100)
      assert.deepEqual(path, frames[j])
      for (const view of [path.from, path.to]) {
        assert.ok([view.x, view.y, view.z, view.alpha].every(Number.isFinite))
        assert.ok(view.alpha >= 0 && view.alpha <= 1)
        if (view.alpha > 0) assert.ok(view.z > 0)
      }
    }
  }
})

test('The city leads through the campus to the lab and the next office, then recedes', () => {
  assert.ok(pose(0, 0.25).from.x > origin(0))
  assert.ok(pose(0, 0.25).street.z > pose(0, 0.75).street.z)
  const approach = pose(1, 0.2)
  const inside = pose(1, 0.61)
  assert.equal(approach.entry.open, 0)
  assert.ok(approach.entry.z > 0)
  assert.equal(inside.entry.open, 1)
  assert.ok(inside.hall.z < 0 && inside.hall.alpha === 1 && inside.to.z > 11)
  assert.ok(pose(2, 0).divide > 1 && pose(2, 1).divide < 0)
  assert.equal(pose(2, 0.5).jamb.alpha, 1)
  assert.equal(pose(3, 0.4).office.alpha, 1)
  for (const leg of [3, 4, 5]) {
    assert.ok(pose(leg, 0.6).from.z > pose(leg, 0.3).from.z)
    assert.ok(pose(leg, 0.6).to.z > pose(leg, 0.3).to.z)
  }
})

test('The lens stays on the glass opening and crosses it only after the doors part', () => {
  const frames = Array.from({ length: 501 }, (_, n) => pose(1, n / 500))
  let prior = frames[0]
  for (const view of frames.slice(1)) {
    const { entry, hall, from, to } = view
    assert.ok(entry.z < prior.entry.z)
    assert.ok(entry.open >= prior.entry.open)
    assert.ok(to.z < prior.to.z)
    assert.equal(hall.z, entry.z)
    assert.ok(Math.abs(from.x - entrance.x - entry.x) < 1e-8)
    assert.ok(Math.abs(from.y - entrance.y - entry.y) < 1e-8)
    if (entry.open > 0) assert.equal(from.slope, 0)
    if (Math.abs(entry.z) < 0.12) {
      assert.equal(entry.open, 1)
      assert.ok(Math.abs(entry.x) < 0.002 && Math.abs(entry.y) < 0.002)
    }
    prior = view
  }
  assert.equal(frames[0].from.slope, 1)
  assert.equal(frames.at(-1).to.backdrop, 1)
})
