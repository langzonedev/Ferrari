import * as T from 'three'
import { createCar, resetCar, stepCar, shiftCar } from './physics.js'
import { interior } from './interior.js'
import { Timer } from './timing.js'
import { track, buildTrack } from './track.js'
import { contactShadow } from './studio.js'

const touchUI = matchMedia('(pointer:coarse)').matches
const $ = (id) => document.getElementById(id)
const tick = 1 / 120,
  clamp = (n, a, b) => Math.max(a, Math.min(n, b))
const follow = (a, b, t) => a + (b - a) * t
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))

function guide() {
  const n = 28,
    geom = new T.BufferGeometry()
  const vertices = new Float32Array(n * 12 * 3),
    colors = new Float32Array(vertices.length)
  geom.setAttribute('position', new T.BufferAttribute(vertices, 3))
  geom.setAttribute('color', new T.BufferAttribute(colors, 3))
  const mesh = new T.Mesh(
    geom,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.63,
      depthWrite: false,
      side: T.DoubleSide,
      vertexColors: true,
      toneMapped: false,
    }),
  )
  mesh.frustumCulled = false
  const shape = [
    [-0.45, 0],
    [0, 0.78],
    [0, 1.29],
    [0, 1.29],
    [0.45, 0],
    [0, 0.78],
    [0.45, 0],
    [0.45, 0.51],
    [0, 1.29],
    [-0.45, 0],
    [-0.45, 0.51],
    [0, 1.29],
  ]
  // A backwards braking pass over the centreline. The displayed colours
  // respond to the approach speed rather than a fixed braking point.
  const limits = track.points.map((p, i) => {
    let v = Infinity
    for (let k = 0; k < 155; k++) {
      const bend = Math.abs(track.points[(i + k) % track.points.length].curvature)
      v = Math.min(v, 0.68 / Math.max(bend, 0.0001) + 2.65 * k)
    }
    return Math.sqrt(v * 9.81)
  })
  const green = new T.Color(0x71edd0),
    amber = new T.Color(0xffbc37),
    red = new T.Color(0xff2820)
  function update(car, ground) {
    const offset = Math.ceil((ground.s + 5) / 6) * 6
    let j = 0
    for (let i = 0; i < n; i++) {
      const s = offset + i * 6,
        p = track.at(s)
      const limit = limits[Math.round(p.s / 2) % limits.length] * Math.sqrt(car.grip)
      const speed = Math.max(0, car.speed),
        target = limit - 0.045 * speed
      const col = speed >= target ? red : speed > target * 0.83 ? amber : green
      const c = Math.cos(p.heading),
        sn = Math.sin(p.heading)
      for (const [x, z] of shape) {
        vertices[j] = p.x + x * c + z * sn
        vertices[j + 1] = p.y + 0.04 + z * p.pitch
        vertices[j + 2] = p.z - x * sn + z * c
        col.toArray(colors, j)
        j += 3
      }
    }
    geom.attributes.position.needsUpdate = true
    geom.attributes.color.needsUpdate = true
  }
  return { mesh, update }
}
function circuitMap() {
  const d = track.points
    .filter((_, i) => i % 4 === 0)
    .map((p) => -p.x.toFixed(2) + ',' + (-p.z).toFixed(2))
    .join(' ')
  $('map').innerHTML =
    '<svg viewBox="-800 -550 860 960"><polygon points="' +
    d +
    '" stroke="#13151988" stroke-width="41" fill="none"/><polygon points="' +
    d +
    '" stroke="#fff" stroke-linejoin="round" stroke-width="17" fill="none"/><path stroke="#fff" stroke-width="14" d="M-34 0h68"/><circle id="location" r="28" fill="#ff3026" stroke="white" stroke-width="9"/></svg>'
}
export function session({ renderer, prefs, audio, reference, lapDone, clock, saveCamera }) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 1, 0.055, 2700)
  const circuit = buildTrack(),
    interiors = new Map()
  const daylight = new T.HemisphereLight(0xe3f2ff, 0xb59b7b, 1.45)
  const sun = new T.DirectionalLight(0xfff1dc, 3.15)
  const shadow = contactShadow(),
    assist = guide()
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -5, right: 5, bottom: -5, top: 5, near: 5, far: 180 })
  sun.shadow.normalBias = 0.023
  sun.shadow.bias = -0.00025
  scene.fog = new T.FogExp2(0xd0deec, 0.00145)
  scene.add(circuit, daylight, sun, sun.target)
  const ready = Promise.all([new T.TextureLoader().loadAsync('./public/sky.jpg'), circuit.ready]).then(
    ([sky]) => {
      sky.mapping = T.EquirectangularReflectionMapping
      sky.colorSpace = T.SRGBColorSpace
      scene.background = sky
      scene.backgroundIntensity = 1.25
      // Bake reflections of the paddock once. The car picks up the skyline
      // and grandstand, without six extra scene renders per driving frame.
      const cube = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType })
      const probe = new T.CubeCamera(0.5, 2400, cube)
      probe.position.set(0, 1.1, 0)
      probe.update(renderer, scene)
      scene.environment = cube.texture
      scene.environmentIntensity = 0.79
      scene.add(assist.mesh, shadow)
    },
  )
  circuitMap()
  let trace,
    car,
    mesh,
    timer,
    ground,
    running,
    started,
    frame,
    last,
    elapsed = 0,
    view,
    viewPitch,
    peak,
    bestLast,
    noticeUntil
  const buttons = new Set(),
    touch = new Map()
  const held = (k) => buttons.has(k) || (touch.size > 0 && [...touch.values()].includes(k))
  function newTrace() {
    return { speeds: [Math.round(car.speed * 3.6)], peak: 0, g: 0, launch: null, rolling: timer.lap > 1 }
  }
  function pressed(code) {
    if (code === 'KeyC') {
      prefs.camera = (prefs.camera + 1) % 4
      saveCamera()
      notify(['Chase', 'Wide chase', 'Bonnet', 'Cockpit'][prefs.camera], 1.25)
    }
    if (prefs.manual && ['KeyQ', 'KeyE'].includes(code)) shiftCar(car, code === 'KeyE' ? 1 : -1)
    if (code === 'KeyR' && started) {
      resetCar(car, ground.x, ground.z, ground.heading)
      view = ground.heading
      timer.resetPosition(ground.s)
      notify('Reset · Lap invalid')
    }
  }
  function key(e) {
    if (!running) return
    if (
      [
        'Space',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
        'KeyQ',
        'KeyE',
        'KeyC',
        'KeyR',
      ].includes(e.code)
    ) {
      e.preventDefault()
      buttons.add(e.code)
      if (!e.repeat) pressed(e.code)
    }
  }
  window.addEventListener('keyup', (e) => buttons.delete(e.code))
  for (const btn of $('pads').children) {
    btn.onpointerdown = (e) => {
      e.preventDefault()
      if (!running) return
      btn.setPointerCapture(e.pointerId)
      touch.set(e.pointerId, btn.dataset.key)
      btn.classList.add('held')
      pressed(btn.dataset.key)
    }
    btn.onlostpointercapture = (e) => {
      touch.delete(e.pointerId)
      btn.classList.remove('held')
    }
  }
  $('pads').oncontextmenu = (e) => e.preventDefault()
  function notify(text, duration = 2.5) {
    $('banner').textContent = text
    noticeUntil = performance.now() + 1000 * duration
  }
  async function start(config, vehicle) {
    await ready
    if (mesh) scene.remove(mesh.root)
    mesh = vehicle
    scene.add(mesh.root)
    car = createCar(config)
    timer = new Timer(track.length)
    trace = newTrace()
    ground = track.nearest(car.x, car.z)
    started = false
    view = 0
    viewPitch = 0
    peak = 0
    bestLast = null
    noticeUntil = 0
    $('brief').hidden = false
    $('banner').textContent = ''
    $('tips').innerHTML = matchMedia('(pointer:coarse)').matches
      ? 'Hold Gas to start'
      : '<kbd>W</kbd> Accelerate &nbsp; <kbd>S</kbd> Brake &nbsp; <kbd>A</kbd> <kbd>D</kbd> Steer'
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.shadowMap.enabled = prefs.quality > 0
    renderer.shadowMap.type = T.PCFShadowMap
  }
  function stop() {
    cancelAnimationFrame(frame)
    running = false
    buttons.clear()
    touch.clear()
    for (const btn of $('pads').children) btn.classList.remove('held')
  }
  function run() {
    running = true
    elapsed = 0
    last = performance.now()
    $('pads').classList.toggle('manual', prefs.manual)
    $('map').hidden = !prefs.map
    assist.mesh.visible = prefs.line
    frame = requestAnimationFrame(loop)
  }
  function integrate(input) {
    const over = -ground.edge
    const outer = ground.curvature * ground.offset < 0
    const surface =
      over < 0
        ? 'road'
        : over < 1.42
          ? 'kerb'
          : over > 3.1 && outer && Math.abs(ground.curvature) > 0.004
            ? 'gravel'
            : 'grass'
    const dir = car.heading - ground.heading
    stepCar(car, input, tick, surface, Math.cos(dir) * ground.pitch)
    peak = Math.max(peak, car.speed * 3.6)
    ground = track.nearest(car.x, car.z)
    // Constrain the projected body to the guardrails, remove normal
    // velocity and retain some momentum parallel to the barrier.
    const extent = 0.99 * Math.abs(Math.cos(dir)) + 2.2 * Math.abs(Math.sin(dir))
    if (ground.barrier < extent) {
      const side = Math.sign(ground.offset)
      const correction = side * (extent - ground.barrier + 0.012)
      car.x -= correction * Math.cos(ground.heading)
      car.z += correction * Math.sin(ground.heading)
      const hit = (car.speed * Math.sin(dir) - car.lateral * Math.cos(dir)) * side
      if (hit > 0) {
        const parallel = car.speed * Math.cos(dir) + car.lateral * Math.sin(dir)
        car.speed = parallel * Math.cos(dir) * 0.74 - hit * 0.18 * side * Math.sin(dir)
        car.lateral = parallel * Math.sin(dir) * 0.52 + hit * 0.18 * side * Math.cos(dir)
        car.yawRate *= 0.2
      }
      ground = track.nearest(car.x, car.z)
    }
    const wasValid = !timer.invalid
    const kmh = car.speed * 3.6
    if (!trace.rolling && !trace.launch && kmh >= 100 && !timer.invalid) {
      trace.launch = timer.time + tick
      notify('0–100 km/h  ·  ' + trace.launch.toFixed(2) + ' s', 2.3)
    }
    trace.peak = Math.max(trace.peak, kmh)
    trace.g = Math.max(trace.g, Math.abs(car.gLat))
    if (ground.s >= trace.speeds.length * 25 && ground.s < trace.speeds.length * 25 + 3) {
      trace.speeds.push(Math.round(kmh))
    }
    const lap = timer.step(tick, ground.s, ground.edge < -1.16)
    if (lap) {
      trace.speeds.push(Math.round(kmh))
      lap.trace = trace
      trace = newTrace()
      bestLast = lap
      const pb = lapDone(lap)
      notify(
        (lap.valid ? (pb ? 'Personal best' : 'Lap complete') : 'Lap invalid') + ' · ' + clock(lap.time),
        4,
      )
    } else if (wasValid && timer.invalid) notify('Track limits · Lap invalid')
  }
  function display(dt) {
    const speed = Math.abs(car.speed),
      kmh = Math.round(speed * 3.6)
    const pitch = ground.pitch * Math.cos(car.heading - ground.heading)
    const height = ground.y + 0.017 + (car.surface === 'kerb' ? 0.032 : 0)
    mesh.root.position.set(car.x, height, car.z)
    mesh.root.rotation.set(-pitch, car.heading, 0, 'YXZ')
    mesh.body.rotation.x = -0.015 * car.gLong
    mesh.body.rotation.z = -0.026 * car.gLat
    shadow.position.set(car.x, ground.y + 0.024, car.z)
    shadow.rotation.set(-Math.PI / 2 - ground.pitch, car.heading, 0, 'YXZ')
    for (const w of mesh.wheels) {
      w.w.rotation.x = car.wheelAngle
      if (w.front) w.pivot.rotation.y = -car.steer
    }
    mesh.red.emissive.setRGB(car.brake * 2 + 0.055, 0.012 * car.brake, 0)
    sun.target.position.set(car.x, ground.y, car.z)
    sun.position.set(car.x - 80, ground.y + 110, car.z + 60)
    if (prefs.line) assist.update(car, ground)
    const inside = prefs.camera === 3,
      hood = prefs.camera >= 2,
      wide = prefs.camera === 1
    const variant = clamp(speed / 74, 0, 1)
    const distance = wide ? 8.3 : 6.18 + variant * 0.49
    view += angle(car.heading - view) * (1 - Math.exp(-11 * dt))
    viewPitch = follow(viewPitch, pitch, 1 - Math.exp(-9 * dt))
    const heading = hood ? car.heading : view
    const x = Math.sin(heading),
      z = Math.cos(heading)
    const back = inside ? -1.005 : hood ? -1.03 : distance
    const up = inside ? 0.978 : hood ? 1.115 : wide ? 3.44 : 2.09
    const shake =
      car.surface === 'kerb' || car.surface === 'gravel'
        ? 0.024 * Math.sin(timer.time * 93) * Math.min(1, speed * 0.12)
        : 0
    camera.position.set(car.x - x * back, height + up - back * viewPitch + shake, car.z - z * back)
    if (inside) {
      camera.position.x += z * 0.302
      camera.position.z -= x * 0.302
    }
    const aim = (hood ? -0.09 : wide ? -0.217 : -0.16) + viewPitch
    camera.lookAt(camera.position.x + x * 10, camera.position.y + 10 * aim, camera.position.z + z * 10)
    camera.fov = (hood ? 67 : wide ? 54 : 56) + variant * 8 + Math.max(0, 1 - camera.aspect) * 19
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    $('rev').hidden = inside
    $('pads').classList.toggle('in-car', inside)
    if (inside) {
      if (!interiors.has(car.config.id)) interiors.set(car.config.id, interior(car.config))
      interiors.get(car.config.id).draw(renderer, car, camera.aspect)
    }
    $('velocity').textContent = kmh
    $('gear').textContent = car.gear < 0 ? 'R' : car.gear
    $('rpm').textContent = 100 * Math.round(car.rpm / 100) + ' rpm'
    $('needle').setAttribute('stroke-dasharray', Math.min(74, (74 * car.rpm) / car.redline) + ' 100')
    $('rev').classList.toggle('high', car.rpm > car.redline * 0.925)
    $('location').setAttribute('cx', -car.x)
    $('location').setAttribute('cy', -car.z)
    $('time').textContent = clock(timer.time)
    $('lap').textContent = 'Lap ' + String(timer.lap).padStart(2, '0')
    $('best').textContent = clock(reference()?.time)
    const i = timer.splits.length - 1
    const delta = timer.splits[i] - reference()?.splits[i]
    $('delta').textContent = timer.invalid
      ? 'Invalid lap'
      : Number.isFinite(delta)
        ? (delta <= 0 ? '' : '+') + delta.toFixed(3) + ' s'
        : ''
    $('delta').style.color = !timer.invalid && delta <= 0 ? '#89ffbf' : '#ff806c'
    if (performance.now() > noticeUntil) {
      $('banner').textContent =
        Math.cos(car.heading - ground.heading) < -0.25
          ? 'Wrong way · ' + (touchUI ? 'Pause to reset' : 'R to reset')
          : ground.edge < -1.3 && speed < 2
            ? touchUI
              ? 'Pause to reset'
              : 'Press R to reset'
            : ''
    }
  }
  function loop(now) {
    if (!running) return
    const dt = clamp((now - last) / 1000, 0, 0.15)
    last = now
    const input = {
      throttle: Number(held('KeyW') || held('ArrowUp')),
      brake: Number(held('KeyS') || held('ArrowDown')),
      steer: Number(held('KeyD') || held('ArrowRight')) - Number(held('KeyA') || held('ArrowLeft')),
      handbrake: held('Space'),
      manual: prefs.manual,
    }
    if (!started && (input.throttle || input.brake)) {
      started = true
      $('brief').hidden = true
    }
    if (started) {
      elapsed += dt
      while (elapsed >= tick) {
        integrate(input)
        elapsed -= tick
      }
    }
    audio.update(car)
    display(dt)
    frame = requestAnimationFrame(loop)
  }
  const summary = () =>
    'Lap ' +
    timer.lap +
    ' · ' +
    clock(timer.time) +
    ' · Peak ' +
    Math.round(peak) +
    ' km/h' +
    (bestLast ? '<br>Last lap ' + clock(bestLast.time) + (bestLast.valid ? '' : ' (invalid)') : '') +
    (reference() ? '<br>Personal best ' + clock(reference().time) : '')
  function leave() {
    stop()
    if (mesh) scene.remove(mesh.root)
    mesh = null
    renderer.shadowMap.enabled = false
  }
  return { start, resize, stop, leave, run, key, summary, recover: () => pressed('KeyR') }
}
