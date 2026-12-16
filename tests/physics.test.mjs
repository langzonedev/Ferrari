import test from 'node:test'
import assert from 'node:assert/strict'
import { cars, configure } from '../src/cars.js'
import { createCar, resetCar, shiftCar, stepCar } from '../src/physics.js'
import { track } from '../src/track.js'
import { Timer } from '../src/timing.js'
import { driver } from './physics-driver.mjs'

const dt = 1 / 120
const go = { throttle: 1 },
  brake = { brake: 1 }
const f40 = cars.find((c) => c.id === 'f40')
const run = (car, input, seconds, surface, pitch) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) stepCar(car, input, dt, surface, pitch)
  return car
}

function stopDistance(config) {
  const car = createCar(config)
  for (let i = 0; i < 15 / dt && car.speed < 100 / 3.6; i++) stepCar(car, go, dt)
  const start = car.z
  for (let i = 0; i < 8 / dt && car.speed > 0; i++) stepCar(car, brake, dt)
  assert.ok(Math.abs(car.speed) < 0.001)
  return car.z - start
}

test('Launch, rated speed and emergency braking stay within tuning targets', () => {
  const launch = {
    f40: 4.13,
    '250-gto': 6.47,
    'dino-246-gt': 7.24,
    testarossa: 4.82,
    f50: 4,
    '458-italia': 3.35,
  }
  for (const config of cars) {
    const car = createCar(config)
    let time = 0
    while (time < 15 && car.speed < 100 / 3.6) {
      stepCar(car, go, dt)
      time += dt
    }
    assert.ok(Math.abs(time - launch[config.id]) < 0.3, config.id)
    run(car, go, 180)
    assert.ok(Math.abs(car.speed * 3.6 - config.topSpeed) < 1, config.id)
    assert.equal(car.gear, config.gears)
    assert.equal(car.x, 0)
    const distance = stopDistance(config)
    assert.ok(distance > 28 && distance < 53, config.id)
  }
})

test('Brakes, gearing, boost, rolling resistance and gradient affect performance', () => {
  assert.ok(stopDistance({ ...f40, braking: 1.08 }) < stopDistance(f40))
  const short = createCar({ ...f40, finalDrive: 1.2 })
  assert.ok(run(short, go, 100).speed * 3.6 < 280)
  const car = run(createCar(f40), go, 3)
  assert.ok(car.boost > 0.8)
  assert.ok(run({ ...car }, {}, 0.4).boost < 0.2)
  const grass = run({ ...car }, {}, 2, 'grass')
  const gravel = run({ ...car }, {}, 2, 'gravel')
  const uphill = run({ ...car }, {}, 2, 'road', 0.055)
  const downhill = run({ ...car }, {}, 2, 'road', -0.055)
  assert.ok(gravel.speed < grass.speed && grass.speed < uphill.speed && uphill.speed < downhill.speed)
})

test('Manual gearbox holds the limiter and refuses an unsafe downshift', () => {
  const gas = { ...go, manual: true }
  const car = run(createCar(f40), gas, 7)
  assert.equal(car.gear, 1)
  assert.ok(Math.abs(car.rpm - car.redline) < 50)
  assert.equal(shiftCar(car, -1), false)
  assert.equal(shiftCar(car, 1), true)
  assert.equal(shiftCar(car, 1), false)
  run(car, gas, 2)
  assert.equal(car.gear, 2)
  assert.equal(shiftCar(car, -1), false)
})

test('Reverse requires a hold and reset clears motion and the gearbox', () => {
  const car = run(createCar(f40), brake, 0.25)
  assert.equal(car.gear, 1)
  run(car, brake, 3)
  assert.equal(car.gear, -1)
  assert.ok(car.z < 0 && car.speed < 0)
  run(car, go, 3)
  assert.ok(car.gear > 0 && car.speed > 0)
  resetCar(car, 6, 8, 1)
  assert.deepEqual(car, createCar(f40, 6, 8, 1))
})

test('Left and right turns mirror each other, with more slip on handbrake', () => {
  const car = run(createCar(f40), go, 6)
  const left = run({ ...car }, { steer: -1 }, 0.8)
  const right = run({ ...car }, { steer: 1 }, 0.8)
  const slide = run({ ...car }, { steer: 1, handbrake: true }, 0.8)
  assert.ok(right.x < 0 && left.x > 0 && right.heading < 0)
  assert.equal(left.x, -right.x)
  assert.equal(left.z, right.z)
  assert.ok(slide.slip > right.slip && Math.abs(slide.lateral) > Math.abs(right.lateral))
  run(right, {}, 1.6)
  assert.ok(Math.abs(right.yawRate) < 0.01 && Math.abs(right.lateral) < 0.1)
})

test('Steering through the low-speed transition cannot sustain a coast forever', () => {
  for (const config of cars) {
    const car = createCar(config)
    car.speed = 8
    run(car, { steer: 1 }, 35)
    assert.ok(Math.hypot(car.speed, car.lateral) < 0.01, config.id)
  }
})

// Digital steering, throttle and brake only. No changes to the car's pose
// after the start. Require enough room for the car's width at both edges.
for (const model of cars) {
  test(model.name + ' can complete a clean lap in every available setup', () => {
    const start = track.at(0)
    for (let mask = 0; mask < 2 ** model.mods.length; mask++) {
      const car = createCar(configure(model, mask), start.x, start.z, start.heading)
      const timer = new Timer(track.length)
      let p = track.nearest(car.x, car.z),
        input,
        finish
      for (let tick = 0; tick < 180 / dt && !finish; tick++) {
        if (tick % 15 === 0) input = driver(car, track)
        stepCar(car, input, dt, 'road', p.pitch)
        p = track.nearest(car.x, car.z)
        if (!(p.edge > 1)) assert.fail('Off course at ' + p.s + ' m, setup ' + mask)
        finish = timer.step(dt, p.s, p.edge < 0)
      }
      assert.ok(finish?.valid, 'Invalid or incomplete lap, setup ' + mask)
      assert.equal(finish.splits.at(-1), finish.time)
    }
  })
}
