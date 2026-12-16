import test from 'node:test'
import assert from 'node:assert/strict'
import { track } from '../src/track.js'

const { at, nearest, length, width } = track

test('The circuit closes smoothly in both directions', () => {
  assert.deepEqual(at(0), at(length))
  assert.deepEqual(at(-0.125), at(length - 0.125))
  assert.equal(at(0).heading, 0)
  let lap = 0
  for (let s = 0; s < length; s++) {
    const p = at(s),
      q = at(s + 1)
    lap += Math.hypot(q.x - p.x, q.z - p.z)
    assert.ok(Math.abs(Math.tan(p.pitch)) < 0.06)
    assert.ok(Math.abs(p.curvature) < 1 / 36)
    assert.ok(Math.cos(q.heading - p.heading) > 0.999)
    assert.ok(Math.abs(q.pitch - p.pitch) < 0.002)
  }
  assert.ok(Math.abs(lap - length) < 0.1)
})

test('Both road edges, runoff and rails have a continuous nearest point', () => {
  for (let s = 0.5; s < length; s += 1.5) {
    const p = at(s)
    const rail = nearest(p.x, p.z).barrier
    assert.ok(rail >= 10 - 1e-6 && rail <= 16 + 1e-6)
    for (const d of [-rail, -width / 2, 0, width / 2, rail]) {
      const q = nearest(p.x + d * Math.cos(p.heading), p.z - d * Math.sin(p.heading))
      assert.ok(Math.abs(q.s - s) < 0.03)
      assert.ok(Math.abs(q.y - p.y) < 0.002)
      assert.ok(Math.abs(q.offset - d) < 0.001)
      assert.ok(Math.abs(q.edge + Math.abs(d) - width / 2) < 0.001)
      assert.ok(Math.abs(q.barrier + Math.abs(d) - rail) < 0.003)
    }
  }
})
