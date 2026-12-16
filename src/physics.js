// SI units throughout, except at the garage boundary. Local axes are
// longitudinal (forward) and lateral (driver's right), with positive right yaw.
const G = 9.80665
const RAD = Math.PI / 30
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const mix = (a, b, t) => a + (b - a) * t
const follow = (a, b, dt, tau) => mix(a, b, 1 - Math.exp(-dt / tau))
function smooth(x) {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}

// Ratios describe the spacing. The top-speed reference sets the overall
// reduction unless the garage supplies measured speeds for each gear.
const ratios = {
  '250-gto': [3.11, 2.05, 1.5, 1.21, 1.03],
  'dino-246-gt': [2.31, 1.76, 1.43, 1.2, 1.03],
  testarossa: [3.139, 2.014, 1.526, 1.167, 0.875],
  f40: [2.77, 1.71, 1.23, 0.96, 0.77],
  f50: [2.933, 2.157, 1.681, 1.36, 1.107, 0.903],
  '458-italia': [3.077, 2.185, 1.626, 1.286, 1.028, 0.839, 0.693],
}

const surfaces = {
  road: { grip: 1, roll: 0.014, drag: 0 },
  kerb: { grip: 0.88, roll: 0.032, drag: 0.0001 },
  grass: { grip: 0.52, roll: 0.108, drag: 0.0013 },
  gravel: { grip: 0.44, roll: 0.188, drag: 0.0016 },
}

export function createCar(config, x = 0, z = 0, heading = 0) {
  const {
    year = 1990,
    rpm = 7500,
    weight = 1200,
    topSpeed = 300,
    gears = 5,
    finalDrive = 1,
    power = 400,
    turbo = false,
  } = config
  const classic = year < 1980
  const modern = year >= 2008
  const redline = config.redline ?? Math.round(rpm * (modern ? 1.025 : 1.075))
  const box =
    config.ratios ??
    ratios[config.id] ??
    Array.from({ length: gears }, (_, i) => 3.6 ** (1 - i / Math.max(1, gears - 1)))
  const vmax = topSpeed / 3.6
  const speeds = config.gearSpeeds
    ? config.gearSpeeds.map((kmh) => kmh / 3.6)
    : box.map((ratio) => (vmax * (modern ? 1.035 : 1.012) * box.at(-1)) / ratio)
  const peakTorqueAtPower = (power * 735.5) / (rpm * RAD)
  const mass = weight + 145 // Driver, fuel and working fluids
  const car = {
    config,
    mass,
    redline,
    turbo,
    idle: classic ? 1050 : 880,
    peakRPM: rpm,
    peakTorqueAtPower,
    torque: config.torque ?? peakTorqueAtPower * (turbo ? 1.24 : 1.16),
    torqueRPM: Math.min(config.torqueRpm ?? rpm * (turbo ? 0.58 : 0.72), rpm * 0.985),
    efficiency: modern ? 0.905 : 0.875,
    gearSpeeds: speeds.map((v) => v / finalDrive),
    shiftTime: config.shiftTime ?? (modern && gears > 6 ? 0.07 : classic ? 0.32 : 0.235),
    rearWeight: config.rearWeight ?? (classic ? 0.5 : 0.58),
    wheelbase: config.wheelbase ?? 2.55,
    grip: config.grip ?? (classic ? 0.87 : modern ? 1.17 : 1.03),
    driveGrip: modern ? 1.055 : 1,
    downforce: config.downforce ?? (classic ? 0 : modern ? 115 : 36),
    braking: (config.braking ?? 1) * (classic ? 0.87 : modern ? 0.98 : 0.93),
  }
  // Infer effective air resistance from available wheel power in top gear.
  // A shorter final drive changes the ratio without changing the body.
  const topRPM = (redline * vmax) / speeds.at(-1)
  const pull = (torqueAt(car, topRPM) * topRPM * RAD * car.efficiency) / vmax
  car.drag = Math.max(0.1, (pull - mass * G * surfaces.road.roll) / (vmax * vmax))
  return resetCar(car, x, z, heading)
}

export function resetCar(car, x = 0, z = 0, heading = 0) {
  return Object.assign(car, {
    x,
    z,
    heading,
    speed: 0,
    lateral: 0,
    yawRate: 0,
    wheelAngle: 0,
    rpm: car.idle,
    gear: 1,
    shift: 0,
    reverseDelay: 0,
    throttle: 0,
    brake: 0,
    steer: 0,
    boost: 0,
    slip: 0,
    gLong: 0,
    gLat: 0,
    surface: 'road',
  })
}

export function shiftCar(car, delta) {
  const gear = car.gear + Math.sign(delta)
  if (
    !delta ||
    car.shift > 0 ||
    car.gear < 1 ||
    gear < 1 ||
    gear > car.gearSpeeds.length ||
    car.speed > car.gearSpeeds[gear - 1]
  )
    return false
  car.gear = gear
  car.shift = car.shiftTime
  return true
}

function torqueAt(c, rpm) {
  if (rpm <= c.torqueRPM) {
    return c.torque * mix(c.turbo ? 0.54 : 0.63, 1, smooth(rpm / c.torqueRPM))
  }
  const blend = smooth((rpm - c.torqueRPM) / (c.peakRPM - c.torqueRPM))
  const peak = mix(c.torque, c.peakTorqueAtPower, blend)
  const falloff = 1 - 0.07 * smooth((rpm - c.peakRPM) / Math.max(1, c.redline - c.peakRPM))
  return Math.min(peak, (c.peakTorqueAtPower * c.peakRPM) / rpm) * falloff
}

function drivetrain(c, input, dt) {
  const gas = clamp(input.throttle ?? 0, 0, 1)
  const stop = clamp(input.brake ?? 0, 0, 1)
  c.reverseDelay = c.speed < 0.15 && stop && !gas ? c.reverseDelay + dt : 0
  if (c.reverseDelay > 0.36 && c.gear !== -1) {
    c.gear = -1
    c.shift = 0
  } else if (c.gear === -1 && gas && c.speed > -0.15) {
    c.gear = 1
    c.shift = 0
  }
  const reverse = c.gear === -1
  const brake = reverse ? gas : stop
  const throttle = brake || input.handbrake ? 0 : reverse ? stop * 0.48 : gas
  c.brake = follow(c.brake, brake, dt, 0.042)
  c.throttle = follow(c.throttle, throttle, dt, 0.06)
  c.shift = Math.max(0, c.shift - dt)
  if (!reverse && !input.manual && !c.shift) {
    const speeds = c.gearSpeeds
    if (c.speed > speeds[c.gear - 1] * 0.984) shiftCar(c, 1)
    else if (c.gear > 1 && c.speed < speeds[c.gear - 2] * (0.65 + 0.13 * throttle)) shiftCar(c, -1)
  }

  const gearSpeed = reverse ? 10 : c.gearSpeeds[c.gear - 1]
  const wheelRPM = (Math.abs(c.speed) * c.redline) / gearSpeed
  // A slipping clutch takes up progressively above idle on launch.
  const clutchRPM = mix(c.idle, c.peakRPM * 0.32 + wheelRPM * 0.5, c.throttle)
  const engineRPM = Math.max(wheelRPM, clutchRPM)
  c.rpm = follow(c.rpm, Math.min(c.redline, engineRPM), dt, c.shift ? c.shiftTime * 0.32 : 0.052)
  if (c.turbo) {
    const demand = c.throttle * smooth((c.rpm / c.peakRPM - 0.28) / 0.32)
    c.boost = follow(c.boost, demand, dt, demand > c.boost ? 0.32 : 0.15)
  }
  if (c.shift || wheelRPM > c.redline) return 0
  const torque = torqueAt(c, engineRPM) * (c.turbo ? 0.57 + 0.43 * c.boost : 1)
  const force = (torque * c.efficiency * c.throttle * c.redline * RAD) / gearSpeed
  return reverse ? -force : force
}

// Combined slip. Saturate lateral demand smoothly, reserve space for it
// when driving/braking, then limit the resultant at each axle.
function remaining(limit, used) {
  return Math.sqrt(Math.max(0, limit * limit - used * used))
}

export function stepCar(c, input, dt, surface = 'road', pitch = 0) {
  if (!(dt > 0)) return c
  const ground = surfaces[surface] ?? surfaces.road
  c.surface = surface
  const drive = drivetrain(c, input, dt)
  const u = c.speed,
    v = c.lateral,
    yaw = c.yawRate
  const speed = Math.abs(u)
  const L = c.wheelbase,
    a = L * c.rearWeight,
    b = L - a
  const mu = c.grip * ground.grip
  const aero = c.downforce * G * (u / (200 / 3.6)) ** 2
  const weight = c.mass * G * Math.cos(pitch) + aero
  const transfer = clamp((c.gLong * 0.45) / L, -0.25, 0.25)
  const rearLoad = weight * (c.rearWeight + transfer)
  const frontMax = (weight - rearLoad) * mu
  const rearMax = rearLoad * mu

  // Reduce available lock with speed so a digital key can still make
  // precise corrections on the straight. The front tyres can still scrub.
  const maxLock = Math.min(0.51, Math.atan((1.28 * L * G * c.grip) / (u * u + 38)) + 0.036)
  const target = clamp(input.steer ?? 0, -1, 1) * maxLock
  c.steer = follow(c.steer, target, dt, Math.abs(target) > Math.abs(c.steer) ? 0.145 : 0.073)
  const slipF = c.steer - Math.atan2(v + yaw * a, Math.max(u, 4))
  const slipR = -Math.atan2(v - yaw * b, Math.max(u, 4))
  const latF = frontMax * Math.tanh(14 * slipF)
  const latR = rearMax * Math.tanh(17 * slipR)
  const hand = Boolean(input.handbrake)
  const pedal = Math.min(1, c.brake * c.braking)
  const brakeF = pedal * remaining(frontMax, latF * 0.87)
  const brakeR = hand ? rearMax : pedal * remaining(rearMax, latR * 0.98)
  const traction = c.driveGrip * remaining(rearMax, latR * 0.995)
  const propulsion = clamp(drive, -traction, traction)
  const frontReserve = remaining(frontMax, brakeF)
  const fyF = clamp(latF, -frontReserve, frontReserve)
  const rearSide = remaining(rearMax, propulsion / c.driveGrip - Math.sign(u) * brakeR)
  const fyR = clamp(latR, -rearSide, rearSide)

  const rolling = G * ground.roll + ground.drag * u * u
  const coast = (1 - c.throttle) * (c.rpm / c.redline) * 1.27
  const resistance = rolling + coast + (brakeF + brakeR + c.drag * u * u) / c.mass
  const dynamic = smooth((u - 3) / 4)
  const scrub = fyF * Math.sin(c.steer)
  const free = u + (propulsion / c.mass - G * Math.sin(pitch)) * dt
  const forward = Math.sign(free) * Math.max(0, Math.abs(free) - resistance * dt)
  const longitudinal = forward - (scrub / c.mass) * dt

  // Low-speed no-slip geometry avoids the singularity of the dynamic
  // bicycle at zero and makes reversing predictable on the keyboard.
  const curvature = Math.tan(c.steer) / L
  const pathSpeed = forward + Math.sign(forward) * (Math.hypot(u, v) - speed)
  const kinematicSpeed = pathSpeed / Math.hypot(1, b * curvature)
  const kinematicYaw = kinematicSpeed * curvature
  const frontSide = fyF * Math.cos(c.steer)
  const moment = a * frontSide - b * fyR
  const lateralAccel = (frontSide + fyR) / c.mass
  const inertia = c.mass * (L * 0.47) ** 2
  const dynamicYaw = yaw + (dt * moment) / inertia
  // A virtual stability controller allows the tail to step out but keeps
  // a long keypress from becoming an unrecoverable spin. Limit the rate at
  // which yaw can diverge from the velocity vector, not the path curvature.
  const travelRate = (u * lateralAccel - (v * (longitudinal - u)) / dt) / Math.max(16, u * u + v * v)
  const lockFraction = Math.min(1, Math.abs(c.steer) / maxLock)
  const allowance = hand ? 0.46 : 0.003 + lockFraction * (0.082 + 0.025 * (1 - ground.grip))
  const yawCentre = travelRate - slipR * 6
  const stabilised = clamp(dynamicYaw, yawCentre - allowance * 6, yawCentre + allowance * 6)
  const nextYaw = mix(kinematicYaw, stabilised, dynamic)
  const angle = 0.5 * (yaw + nextYaw) * dt
  const side = v + dt * lateralAccel
  // Rotate the velocity into the new body frame without adding energy.
  c.speed = mix(kinematicSpeed, longitudinal * Math.cos(angle) + side * Math.sin(angle), dynamic)
  c.lateral = mix(kinematicYaw * b, side * Math.cos(angle) - longitudinal * Math.sin(angle), dynamic)
  c.yawRate = nextYaw
  c.heading -= angle
  c.x += dt * (Math.sin(c.heading) * c.speed - Math.cos(c.heading) * c.lateral)
  c.z += dt * (Math.cos(c.heading) * c.speed + Math.sin(c.heading) * c.lateral)
  c.wheelAngle += (c.speed * dt) / 0.34
  c.gLong = follow(c.gLong, (mix(forward, longitudinal, dynamic) - u) / dt / G, dt, 0.09)
  c.gLat = follow(c.gLat, mix(kinematicYaw * forward, lateralAccel, dynamic) / G, dt, 0.075)
  const skid = dynamic * smooth((Math.max(Math.abs(slipF), Math.abs(slipR)) - 0.072) / 0.14)
  const spin = smooth((Math.abs(drive) - traction) / rearMax)
  c.slip = follow(c.slip, Math.max(skid, spin * 0.5, hand ? Math.min(1, speed / 5) : 0), dt, 0.06)
  return c
}
