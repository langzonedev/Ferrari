import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { instruments } from './instruments.js'

// Second pass with its own projection. The driver stays in the seat while the
// exterior camera reacts to bumps, cornering loads and field of view changes.
export function interior(config) {
  const classic = config.id === '250-gto',
    dino = config.id === 'dino-246-gt',
    modern = config.id === '458-italia'
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.05, 10)
  const group = new T.Group(),
    wheel = new T.Group()
  scene.add(group, new T.HemisphereLight(0xf2f2ff, 0xbabac5, 1.66))
  const sun = new T.DirectionalLight(0xfff0d8, 2.2)
  sun.position.set(-1, 3, 1.5)
  scene.add(sun)
  const mat = (color, gloss = 0x222222) =>
    new T.MeshPhongMaterial({ color, specular: gloss, shininess: 27 })
  const leather = mat(0x28272b, 0x272525),
    metal = mat(classic || dino ? 0xb3b5b9 : 0x46484c),
    rubber = mat(0x101013, 0x0d0e0f)
  const red = mat(0xc02117),
    rim = classic ? mat(0x9e4d21, 0x744433) : leather
  const trim = mat(dino ? 0x64656a : config.id === 'testarossa' ? 0x5d3423 : 0x37373a)
  const yellow = mat(0xffbf01)
  function mesh(parent, geo, material, x, y, z) {
    const m = new T.Mesh(geo, material)
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  const box = (parent, m, w, h, d, x, y, z, r = 0.009) =>
    mesh(parent, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z)
  const disc = (parent, m, r, x, y, z) =>
    mesh(parent, new T.CylinderGeometry(r, r, 0.012, 48).rotateX(Math.PI / 2), m, x, y, z)
  const ring = (parent, m, r, thick, x, y, z) =>
    mesh(parent, new T.TorusGeometry(r, thick, 14, 90), m, x, y, z)
  box(group, leather, 4.6, 0.78, 0.545, 0, -0.726, -1.43, 0.042)
  box(group, leather, 5, 0.22, 0.16, 0, 0.858, -1.38, 0.055)
  box(group, trim, 5, 0.034, 0.08, 0, 0.75, -1.39, 0.015)
  box(group, trim, 3, 0.32, 0.07, 0, -0.552, -1.165, 0.018)
  box(group, rubber, 0.593, 0.292, 0.17, 0, -0.394, -1.166, 0.048)
  box(group, leather, 0.609, 0.062, 0.257, 0, -0.271, -1.186, 0.027)
  const gauges = instruments(config)
  const tex = new T.CanvasTexture(gauges.canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.generateMipmaps = false
  tex.minFilter = T.LinearFilter
  mesh(
    group,
    new T.PlaneGeometry(0.525, 0.197),
    new T.MeshBasicMaterial({ map: tex, toneMapped: false }),
    0,
    -0.389,
    -1.075,
  )
  for (const s of [-1, 1]) {
    box(group, leather, 0.088, 1.806, 0.12, s * 0.958, 0.337, -1.45, 0.028).rotation.z = s * 0.352
    box(group, trim, 0.021, 1.806, 0.025, s * 0.925, 0.337, -1.375, 0.009).rotation.z = s * 0.352
    for (let n = 0; n < (s < 0 ? 1 : 2); n++) {
      const x = s * (0.453 + n * 0.193),
        y = -0.474
      if (config.id === 'testarossa' || config.id === 'f40') {
        box(group, rubber, 0.174, 0.109, 0.07, x, y, -1.123)
        for (let i = -2; i <= 2; i++)
          box(group, metal, 0.157, 0.008, 0.024, x, y + 0.017 * i, -1.093, 0.003)
      } else {
        disc(group, rubber, 0.079, x, y, -1.121)
        ring(group, metal, 0.076, 0.007, x, y, -1.11)
        for (let i = -2; i <= 2; i++)
          box(group, metal, 0.129 - Math.abs(i) * 0.016, 0.008, 0.024, x, y + 0.022 * i, -1.108, 0.003)
      }
    }
    if (modern) box(group, metal, 0.045, 0.17, 0.015, s * 0.233, -0.409, -0.938).rotation.z = -s * 0.17
  }
  group.add(wheel)
  wheel.position.set(0, -0.45, -0.846)
  wheel.rotation.x = -0.13
  ring(wheel, rim, 0.282, classic ? 0.014 : modern ? 0.034 : 0.024, 0, 0, 0)
  ring(wheel, classic ? metal : rubber, 0.282, classic ? 0.002 : 0.003, 0, 0, classic ? 0.014 : 0.024)
  for (let i = 0; i < 3; i++) {
    const a = i === 0 ? -Math.PI / 2 : i === 1 ? 0.174 : Math.PI - 0.174
    const spoke = new T.Group()
    wheel.add(spoke)
    spoke.rotation.z = a
    box(spoke, metal, 0.255, modern ? 0.079 : 0.052, 0.027, 0.141, 0, 0.009)
    if (modern) box(spoke, leather, 0.19, 0.047, 0.03, 0.135, 0, 0.031)
    if (classic || dino)
      for (let j = 0; j < 3; j++) disc(spoke, rubber, 0.014 - j * 0.002, 0.095 + j * 0.059, 0, 0.02)
  }
  disc(wheel, leather, modern ? 0.098 : 0.075, 0, 0, 0.027)
  disc(wheel, metal, 0.058, 0, 0, 0.04)
  disc(wheel, rubber, 0.048, 0, 0, 0.047)
  disc(wheel, yellow, 0.036, 0, 0, 0.057)
  const emblem = document.createElement('canvas')
  emblem.width = emblem.height = 256
  const ctx = emblem.getContext('2d')
  ctx.fillStyle = '#ffc400'
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = '#181614'
  ctx.font = 'italic 900 49px Barlow, Arial'
  ctx.textAlign = 'center'
  ctx.fillText('PROVA', 128, 146)
  const logo = new T.CanvasTexture(emblem)
  logo.colorSpace = T.SRGBColorSpace
  mesh(
    wheel,
    new T.CircleGeometry(0.034, 48),
    new T.MeshBasicMaterial({ map: logo, toneMapped: false }),
    0,
    0,
    0.065,
  )
  const leds = []
  if (modern) {
    disc(wheel, red, 0.023, -0.157, -0.016, 0.049)
    disc(wheel, metal, 0.026, 0.151, -0.014, 0.049)
    box(wheel, red, 0.008, 0.052, 0.015, 0.151, -0.014, 0.065, 0.002).rotation.z = -0.39
    for (let i = -2; i <= 2; i++) {
      const led = new T.MeshBasicMaterial({ color: 0x380101 })
      leds.push(led)
      disc(wheel, led, 0.0067, i * 0.021, 0.282 - i * i * 0.0008, 0.035)
    }
  }
  function draw(renderer, car, aspect) {
    if (gauges.draw(car)) tex.needsUpdate = true
    leds.forEach((m, i) => m.color.setHex(car.rpm / car.redline > 0.71 + i * 0.059 ? 0xff1900 : 0x380101))
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    const scale = Math.min(1, aspect * 1.55)
    group.scale.x = group.scale.y = scale
    const compact = aspect < 1 && matchMedia('(pointer: coarse)').matches
    group.position.y = -0.57 * (1 - scale) + (compact ? 0.186 : 0)
    group.children[0].scale.y = compact ? 1.06 : 1
    wheel.rotation.z = -car.steer * 9.4
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(scene, camera)
    renderer.autoClear = true
  }
  return { draw }
}
