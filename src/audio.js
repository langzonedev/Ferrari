// One period is 720 degrees of crank rotation. Each cylinder contributes
// one pulse. Slightly different timing and amplitude at each bank give
// the exhaust a lower register beneath the main firing frequency.
function pulseTrain(ctx, cylinders, intake) {
  const real = new Float32Array(161)
  const imag = new Float32Array(real.length)
  for (let h = 1; h < real.length; h++) {
    const order = h / cylinders
    const amplitude = Math.exp(-order * (intake ? 0.29 : 0.55))
    for (let i = 0; i < cylinders; i++) {
      const bank = i % 2 ? 1 : -1
      const delay = (intake ? 0.19 : -0.087) * bank + 0.127 * Math.sin(i * 4.2)
      const phase = 2 * Math.PI * order * (i + delay)
      const pulse = amplitude * (1 + bank * 0.38 + 0.37 * Math.cos(i * 2.3))
      real[h] += pulse * Math.cos(phase)
      imag[h] += pulse * Math.sin(phase)
    }
  }
  // Crank order and valve train.
  real[2] += cylinders * (intake ? -0.11 : 0.5)
  real[4] += cylinders * 0.2
  return ctx.createPeriodicWave(real, imag)
}

function noiseLoop(ctx) {
  const source = ctx.createBufferSource()
  source.buffer = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const samples = source.buffer.getChannelData(channel)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  source.loop = true
  source.start()
  return source
}

function makeGraph(ctx) {
  const master = ctx.createGain()
  master.gain.value = 0
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -14
  compressor.knee.value = 8
  compressor.ratio.value = 4
  compressor.attack.value = 0.005
  compressor.release.value = 0.12
  compressor.connect(master).connect(ctx.destination)

  // Unequal reflections keep the engine from sounding like a single
  // oscillator in the centre of the listener's head.
  const reflections = ctx.createChannelMerger(2)
  for (let i = 0; i < 2; i++) {
    const echo = ctx.createDelay(0.1)
    echo.delayTime.value = i ? 0.037 : 0.025
    const send = ctx.createGain()
    send.gain.value = 0.23
    compressor.connect(echo).connect(send).connect(reflections, 0, i)
  }
  reflections.connect(master)

  const noise = noiseLoop(ctx)
  function layer(type, frequency, q, source = noise) {
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = q
    const amp = ctx.createGain()
    amp.gain.value = 0
    source.connect(filter).connect(amp).connect(compressor)
    return { source, level: amp.gain, frequency: filter.frequency }
  }

  const exhaust = layer('lowpass', 650, 0.5, ctx.createOscillator())
  const intake = layer('bandpass', 1200, 1.2, ctx.createOscillator())
  const turbine = layer('lowpass', 5100, 0, ctx.createOscillator())
  // Gentle pitch wander, most noticeable at idle.
  const flutter = ctx.createBiquadFilter()
  flutter.frequency.value = 23
  const depth = ctx.createGain()
  noise.connect(flutter).connect(depth)
  for (const voice of [exhaust, intake, turbine]) {
    depth.connect(voice.source.detune)
    voice.source.start()
  }
  return {
    master: master.gain,
    depth: depth.gain,
    exhaust,
    intake,
    turbine,
    induction: layer('bandpass', 950, 0.8),
    road: layer('lowpass', 330, 0.7),
    wind: layer('bandpass', 1100, 0.8),
    tyre: layer('bandpass', 1080, 14),
    gravel: layer('bandpass', 2900, 0.8),
    vent: layer('bandpass', 2800, 1.75),
    thump: layer('lowpass', 270, 2.5),
  }
}

// Reuse the graph between cars, fade out before suspending it in menus,
// and only request device audio from a user gesture (start or unmute).
export class EngineAudio {
  start() {
    this.running = true
    this.sync()
  }
  stop() {
    this.running = false
    this.sync()
  }
  mute(muted) {
    this.muted = muted
    this.sync()
  }
  sync() {
    clearTimeout(this.sleepTimer)
    if (!this.running || this.muted) {
      if (this.graph) {
        this.graph.master.setTargetAtTime(0, this.ctx.currentTime, 0.018)
        this.sleepTimer = setTimeout(() => this.ctx.suspend().catch(() => {}), 150)
      }
      this.lastGear = null
      this.lastLoad = 0
      return
    }
    try {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Context) return
      this.ctx ??= new Context()
      this.graph ??= makeGraph(this.ctx)
      this.ctx.resume().catch(() => {})
      this.graph.master.setTargetAtTime(0.56, this.ctx.currentTime, 0.06)
    } catch {
      // Keep the simulation running on devices with audio disabled.
      this.running = false
    }
  }
  update(car) {
    if (!this.running || this.muted || !this.graph) return
    const g = this.graph
    const cylinders = car.config.cylinders ?? 8
    if (cylinders !== this.cylinders) {
      this.cylinders = cylinders
      g.exhaust.source.setPeriodicWave(pulseTrain(this.ctx, cylinders, false))
      g.intake.source.setPeriodicWave(pulseTrain(this.ctx, cylinders, true))
    }
    const now = this.ctx.currentTime
    const set = (param, value, tau = 0.033) => param.setTargetAtTime(value, now, tau)
    const burst = (param, peak, tau) => {
      param.cancelScheduledValues(now)
      param.setValueAtTime(peak, now)
      param.setTargetAtTime(0, now, tau)
    }
    const rpm = car.rpm
    const revs = rpm / car.redline
    const limiter = revs > 0.995 && Math.sin(now * 81) > 0
    const load = car.shift || limiter ? 0 : car.throttle
    const cycle = rpm / 120
    const classic = car.config.year < 1980
    const speed = Math.min(1, Math.abs(car.speed) / 80)
    const rough = car.surface === 'grass' || car.surface === 'gravel'
    const kerb = car.surface === 'kerb'

    set(g.depth, 580 + (1 - revs) ** 3 * 1500)
    set(g.exhaust.source.frequency, cycle, 0.016)
    set(g.intake.source.frequency, cycle, 0.016)
    set(g.exhaust.frequency, 375 + (car.turbo ? 1500 : 2400) * revs + 690 * load)
    set(g.exhaust.level, 0.134 + 0.14 * revs + 0.27 * load, 0.016)
    set(g.intake.frequency, (classic ? 680 : 990) + 680 * revs)
    set(g.intake.level, (0.035 + 0.56 * load) * (car.turbo ? 0.66 : 1))
    set(g.induction.frequency, 390 + 990 * revs)
    set(g.induction.level, 0.025 + load * (0.105 + 0.16 * revs + 0.13 * car.boost))
    set(g.turbine.source.frequency, 1150 + 1920 * car.boost, 0.15)
    set(g.turbine.level, car.boost ** 2 * 0.025)

    set(g.road.frequency, 125 + speed * 375)
    set(g.road.level, speed * (kerb ? 1.8 : rough ? 1.35 : 0.47))
    set(g.wind.level, speed ** 1.7 * 0.28)
    set(g.gravel.level, rough ? Math.sqrt(speed) * 0.29 : 0)
    set(g.tyre.frequency, 760 + 420 * car.slip + 60 * Math.sin(now * 35))
    set(g.tyre.level, rough ? 0 : car.slip * Math.min(1, speed * 8) * 0.94)

    if (this.lastGear && this.lastGear !== car.gear && speed > 0.12) {
      burst(g.thump.level, 0.83 + 0.55 * load, 0.045)
    }
    if (this.lastLoad >= 0.45 && load < 0.45 && !limiter) {
      if (car.turbo && car.boost > 0.24) burst(g.vent.level, 0.59 * car.boost, 0.115)
      if (revs > 0.6 && !car.shift) burst(g.thump.level, 1.2, 0.06)
    }
    this.lastGear = car.gear
    this.lastLoad = load
  }
}
