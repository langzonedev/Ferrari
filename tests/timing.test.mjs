import test from 'node:test'
import assert from 'node:assert/strict'
import { Timer } from '../src/timing.js'

test('Standing start, 100 m cumulative splits and a rolling start', () => {
  const timer = new Timer(3000)
  assert.equal(timer.lap, 1)
  for (let s = 0; s < 3000; s += 50) assert.equal(timer.step(1, s), null)
  const result = timer.step(1, 0)
  assert.equal(result.valid, true)
  assert.equal(result.time, 61)
  assert.deepEqual(
    result.splits,
    Array.from({ length: 30 }, (_, i) => 3 + i * 2),
  )
  assert.equal(timer.lap, 2)
  assert.equal(timer.time, 0)
  assert.deepEqual(timer.splits, [])
  for (let s = 50; s < 3000; s += 50) timer.step(1, s)
  assert.equal(timer.step(1, 0).time, 60)
  assert.equal(result.splits[0], 3)
})

test('A tick spanning a checkpoint or finish is split at the crossing', () => {
  const timer = new Timer(350)
  for (const s of [80, 160, 240, 320]) timer.step(2, s)
  const result = timer.step(2, 50)
  assert.deepEqual(result, { valid: true, time: 8.75, splits: [2.5, 5, 7.5, 8.75] })
  assert.equal(timer.time, 1.25)
  timer.step(2, 130)
  assert.deepEqual(timer.splits, [2.5])
})

test('Reverse crossings cannot finish a lap or duplicate a checkpoint', () => {
  const timer = new Timer(400)
  for (const s of [395, 390, 0, 20, 100, 75, 100]) assert.equal(timer.step(1, s), null)
  assert.equal(timer.lap, 1)
  assert.deepEqual(timer.splits, [5])
  for (const s of [200, 300]) timer.step(1, s)
  assert.deepEqual(timer.step(1, 0), { valid: true, time: 10, splits: [5, 8, 9, 10] })
})

test('Leaving the circuit invalidates only the affected laps', () => {
  const timer = new Timer(400)
  for (const s of [100, 200, 300]) timer.step(1, s, s === 200)
  assert.equal(timer.invalid, true)
  assert.equal(timer.step(1, 0).valid, false)
  assert.equal(timer.invalid, false)
  for (const s of [100, 200, 300]) timer.step(1, s)
  assert.equal(timer.step(1, 0).valid, true)
  for (const s of [100, 200, 300]) timer.step(1, s)
  assert.equal(timer.step(1, 0, true).valid, false)
  assert.equal(timer.invalid, true)
})

test('Skipping a gate or recovering to another position cannot set a record', () => {
  const timer = new Timer(600)
  timer.step(1, 100)
  timer.step(1, 310)
  assert.equal(timer.invalid, true)
  for (const s of [400, 500]) timer.step(1, s)
  assert.equal(timer.step(1, 0).valid, false)
  timer.step(1, 100)
  timer.resetPosition(575)
  assert.equal(timer.lap, 2)
  assert.equal(timer.time, 1)
  assert.equal(timer.invalid, true)
  assert.equal(timer.step(1, 0).valid, false)
  assert.equal(timer.invalid, false)
})
