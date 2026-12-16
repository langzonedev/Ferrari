const spacing = 100

export class Timer {
  constructor(length) {
    this.length = length
    this.lap = 1
    this.time = 0
    this.distance = 0
    this.invalid = false
    this.splits = []
  }

  // Repositioning cannot earn a checkpoint or a finish.
  resetPosition(s) {
    this.distance = ((s % this.length) + this.length) % this.length
    this.invalid = true
  }

  step(dt, s, invalid = false) {
    const { length, distance: from, time } = this
    // Unwrap the track coordinate relative to the last position. Backing
    // across the start line puts the car at a negative lap distance.
    const to = s + Math.round((from - s) / length) * length
    const delta = to - from
    this.time += dt
    this.distance = to
    this.invalid ||= Boolean(invalid) || Math.abs(delta) > spacing + 1e-6
    if (delta <= 0) return null

    const crossedAt = (gate) => time + dt * ((gate - from) / delta)
    const next = (this.splits.length + 1) * spacing
    if (next < length && from < next && to >= next) this.splits.push(crossedAt(next))
    if (to < length) return null

    const finish = crossedAt(length)
    this.splits.push(finish)
    const valid = !this.invalid && this.splits.length === Math.ceil(length / spacing)
    const result = { valid, time: finish, splits: this.splits }
    this.lap++
    this.distance = to - length
    this.time = Math.max(0, this.time - finish)
    this.invalid = Boolean(invalid)
    this.splits = []
    return result
  }
}
