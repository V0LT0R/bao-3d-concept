import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flight, entrance, waterfront } from '../public/flight.js'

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

test('The flight clears the sill before turning and keeps the same window on the map', () => {
  for (const span of [5, 11, 16]) {
    const anchor = (slot) => (16 - span) * (slot === 3 ? 0.44 : 0.4)
    let previous = flight(3, 0, span, anchor).office
    assert.ok(previous.z < 0)
    for (let i = 1; i <= 500; i++) {
      const { office, quay, to } = flight(3, i / 500, span, anchor)
      assert.ok(office.z > previous.z)
      if (office.z < 12) {
        assert.equal(office.yaw, 0)
        assert.ok(office.pitch === 0)
        if (Math.abs(office.z) < 2) {
          assert.ok(Math.abs(office.x) < 5 && Math.abs(office.y) < 6)
        }
      }
      if (quay.alpha > 0) {
        // In camera space the same window has the same angular coordinates.
        assert.ok(Math.abs((waterfront.x - to.x) / to.z + quay.x / quay.z) < 1e-8)
        assert.ok(Math.abs((waterfront.y - to.y) / to.z + quay.y / quay.z) < 1e-8)
        if (office.alpha > 0) {
          assert.ok(office.alpha === 1 || quay.alpha === 1)
          assert.equal(office.z, quay.z)
        }
      }
      previous = office
    }
    assert.ok(Math.abs(previous.z - waterfront.distance) < 1e-8)
    assert.equal(previous.alpha, 0)
  }
})

test('The city recedes continuously and its lights remain visible between the illustrations', () => {
  for (const leg of [4, 5]) {
    let prior = pose(leg, 0)
    assert.equal(prior.lights.alpha, 0)
    for (let i = 1; i <= 200; i++) {
      const frame = pose(leg, i / 200)
      const { from, to, lights } = frame
      assert.ok(from.z >= prior.from.z && to.z >= prior.to.z)
      assert.ok(from.alpha <= prior.from.alpha && to.alpha >= prior.to.alpha)
      assert.ok(Math.max(from.alpha, to.alpha, lights.alpha) > 0.49)
      assert.ok(lights.links >= 0 && lights.links <= 1)
      if (lights.links > 0) assert.ok(lights.alpha > 0)
      assert.equal(lights.orbit, leg === 5)
      prior = frame
    }
    assert.equal(prior.lights.alpha, 0)
  }
})
