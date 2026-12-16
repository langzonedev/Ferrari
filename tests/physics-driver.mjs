// Digital inputs for regression laps. Re-evaluate 4–10 times per second.
// Uses only car motion and the centreline, with no direct path following.
export function driver(car, track) {
  const current = track.nearest(car.x, car.z)
  const speed = Math.max(1, car.speed)
  const look = 6 + 0.6 * speed
  const target = track.at(current.s + look)
  const angle =
    car.heading - Math.atan2(car.lateral, speed) - Math.atan2(target.x - car.x, target.z - car.z)
  const curvature = (2 * Math.sin(angle)) / look
  const g = 9.81 * car.grip
  const demand = (curvature * (speed ** 2 + 45)) / g
  const steer = Math.abs(demand) > 0.32 ? Math.sign(demand) : 0
  let limit = 60
  for (let m = 0; m < 260; m += 6) {
    const k = Math.max(1e-5, Math.abs(track.at(current.s + m).curvature))
    const safe = Math.sqrt((0.64 / k + 1.18 * Math.max(0, m - speed * 0.3)) * g)
    limit = Math.min(limit, safe)
  }
  return {
    steer,
    throttle: speed < limit - 0.6 ? 1 : 0,
    brake: speed > limit + 0.6 ? 1 : 0,
  }
}
