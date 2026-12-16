import * as THREE from 'three'
import { Batch, canvasTexture, point, random } from './track-geometry.js'

const apron = 7.92
const kerb = 7.56

// All three scans are 1024 px square. Give each texture a matching solid
// surface so a slow or interrupted first download still leaves a usable road.
function tile(loader, file, color) {
  const map = loader.load(import.meta.env.BASE_URL + 'public/track/' + file + '.jpg')
  const blank = document.createElement('canvas')
  blank.width = blank.height = 1024
  const ctx = blank.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1024, 1024)
  map.image = blank
  map.needsUpdate = true
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

function armco() {
  return canvasTexture(512, 128, (ctx, w, h) => {
    const ramp = ctx.createLinearGradient(0, 0, 0, h)
    for (let row = 0; row < 2; row++) {
      for (const [t, c] of [
        [0, '#3d4850'],
        [0.16, '#a0adbc'],
        [0.3, '#dee3e5'],
        [0.46, '#97a4b3'],
        [0.56, '#637381'],
        [0.75, '#7b8993'],
        [0.96, '#434b50'],
      ])
        ramp.addColorStop((row + t) / 2, c)
    }
    ctx.fillStyle = ramp
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#43494c'
    for (const x of [5, 15, 251, 261]) {
      for (const y of [20, 52, 84, 116]) {
        ctx.beginPath()
        ctx.arc(x, y, 1.9, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  })
}

function fence() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.lineWidth = 1.4
    ctx.strokeStyle = '#515961'
    ctx.beginPath()
    for (let x = -w; x <= w * 2; x += 32) {
      for (const dx of [-w, w]) {
        ctx.moveTo(x, 0)
        ctx.lineTo(x + dx, h)
      }
    }
    ctx.stroke()
    ctx.fillStyle = '#42454b'
    for (const y of [0, 200, 390, 505]) ctx.fillRect(0, y, w, 3)
    ctx.fillRect(0, 0, 8, h)
  })
}

// Longitudinal coordinates of the rubbered-in line. A whole-lap wear mask
// modulates the repeating high-frequency surface scan, including in shadows.
const line = [
  [0, 0],
  [140, -1.5],
  [280, -4],
  [384, 4.4],
  [454, 2.2],
  [544, 4.1],
  [657, 1.9],
  [768, -4.3],
  [896, 0],
  [1005, 4.5],
  [1160, -3.8],
  [1314, 4],
  [1400, 2],
  [1490, 4],
  [1580, 1],
  [1755, -4.3],
  [1912, -3.4],
  [2060, 4.2],
  [2190, 1],
  [2250, 0],
  [2350, 3.8],
  [2456, 0],
  [2558, -4.2],
  [2640, -2],
  [2730, 4],
  [2855, 0],
  [3000, 0],
]
function wearMap() {
  const rand = random(88)
  return canvasTexture(512, 4096, (ctx, w, h) => {
    const px = w / 13
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    // Longitudinal seams, repaired sections and fine streaks in the aggregate.
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = 'rgba(14,8,9,0.032)'
      ctx.fillRect(rand() * w, rand() * h, rand() * 5 + 0.5, 10 + rand() * 600)
    }
    ctx.fillStyle = 'rgba(8,9,14,0.13)'
    for (const x of [w / 3, (2 * w) / 3]) ctx.fillRect(x, 0, 1.5, h)
    for (let i = 0; i < 86; i++) {
      ctx.fillStyle = 'rgba(10,10,14,0.06)'
      ctx.fillRect((Math.floor(rand() * 3) * w) / 3, rand() * h, w / 3, 5 + rand() * 42)
    }

    for (let i = 0; i < 70; i++) {
      const bias = (rand() + rand() - 1) * 2.1
      const phase = rand() * 7
      const wave = 0.08 + rand() * 0.58
      const from = i < 38 ? 0 : Math.floor(rand() * 3000)
      const to = i < 38 ? 3000 : from + 35 + rand() * 240
      ctx.strokeStyle = i < 38 ? 'rgba(12,10,14,0.017)' : 'rgba(12,10,14,0.067)'
      ctx.lineWidth = (0.08 + rand() * 0.155) * px
      for (const side of [-0.82, 0.82]) {
        ctx.beginPath()
        let k = 1
        for (let s = from; s <= Math.min(to, 3000); s += 3) {
          while (line[k][0] < s) k++
          const a = line[k - 1],
            b = line[k]
          const t = 0.5 - 0.5 * Math.cos((Math.PI * (s - a[0])) / (b[0] - a[0]))
          const x = side + bias + a[1] + (b[1] - a[1]) * t + wave * Math.sin(s * 0.057 + phase)
          ctx.lineTo(w * 0.5 + x * px, h * (1 - s / 3000))
        }
        ctx.stroke()
      }
    }
  })
}

function strip(batch, a, b, left, right, h1, h2, tint, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
  batch.quad(
    point(a, left, h1),
    point(a, right, h2),
    point(b, right, h2),
    point(b, left, h1),
    tint,
    u0,
    v0,
    u1,
    v1,
  )
}

function paintGrid(batch, at) {
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 32; i++) {
      const x = (i - 16) * 0.396
      strip(
        batch,
        at(j * 0.396),
        at((j + 1) * 0.396),
        x,
        x + 0.396,
        0.008,
        0.008,
        (i + j) % 2 ? 0xeae5d9 : 0x1b1a20,
      )
    }
  }
  for (let i = 0; i < 12; i++) {
    const s = -7 - i * 9
    const x = i % 2 === 0 ? -3.1 : 3.1
    strip(batch, at(s - 0.13), at(s), x - 1.47, x + 1.47, 0.007, 0.007, 0xdad7c8)
    for (const side of [-1, 1]) {
      const edge = x + 1.36 * side
      strip(batch, at(s - 1.07), at(s - 0.13), edge, edge + 0.11 * side, 0.007, 0.007, 0xdad7c8)
    }
  }
}

export function buildSurface(parent, track, railDistance) {
  const { points, at } = track
  const road = new Batch(),
    paint = new Batch(),
    grass = new Batch(),
    gravel = new Batch()
  const rails = new Batch(),
    wire = new Batch(),
    walls = new Batch()
  const rand = random(19)
  const manager = new THREE.LoadingManager()
  parent.ready = new Promise((resolve) => {
    manager.onLoad = resolve
  })
  const loader = new THREE.TextureLoader(manager)
  const grassMap = tile(loader, 'leafy_grass', '#978359')
  const asphaltMap = tile(loader, 'asphalt_track', '#221e1c')
  const gravelMap = tile(loader, 'gravel_floor_03', '#716c66')
  paintGrid(paint, at)

  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    const s = a.s
    strip(road, a, b, -6.5, 6.5, 0, 0, [3.45, 4.6, 5.6], 0, 3.25, s / 4, (s + 2) / 4)

    for (const dir of [-1, 1]) {
      const pit = Math.min(s, track.length - s)
      const outer = a.curvature * dir < 0
      const bend = Math.abs(a.curvature)
      const white = 0xe6e2d2
      const barrier = railDistance(s) * dir
      const nextBarrier = railDistance(b.s) * dir
      const rail = (batch, lo, hi, tint, v = 1) =>
        batch.quad(
          point(a, barrier, lo),
          point(b, nextBarrier, lo),
          point(b, nextBarrier, hi),
          point(a, barrier, hi),
          tint,
          s / 4,
          0,
          (s + 2) / 4,
          v,
        )
      strip(paint, a, b, 6.21 * dir, 6.39 * dir, 0.008, 0.008, white)

      if (bend > (outer ? 0.0072 : 0.0045)) {
        const tint = i % 2 ? white : 0xc61b26
        strip(paint, a, b, 6.5 * dir, kerb * dir, 0, 0.06, tint)
        strip(paint, a, b, kerb * dir, apron * dir, 0.06, 0, 0x168260)
      } else {
        strip(paint, a, b, 6.5 * dir, apron * dir, 0, 0, pit < 105 ? 0x197451 : 0x646765)
      }

      const inSand = outer && bend > 0.004
      const grassTint = [0.37, 0.58, 0.37]
      strip(grass, a, b, apron * dir, 9.6 * dir, 0, -0.01, grassTint, 0, 0.44, s / 4, (s + 2) / 4)
      strip(
        inSand ? gravel : grass,
        a,
        b,
        9.6 * dir,
        19 * dir,
        -0.01,
        -0.01,
        inSand ? [2.1, 1.85, 1.4] : grassTint,
        0,
        2.35,
        s / 4,
        (s + 2) / 4,
      )
      strip(grass, a, b, 19 * dir, 32 * dir, -0.01, -3.9, grassTint, 0, 3.25, s / 4, (s + 2) / 4)

      if (pit < 110) {
        rail(walls, -0.05, 0.89, dir > 0 ? 0xad1119 : 0xc8c7be)
        rail(walls, 0.89, 0.95, 0x747377)
        walls.quad(
          point(a, barrier, 0.95),
          point(b, nextBarrier, 0.95),
          point(b, nextBarrier + dir * 0.42, 0.95),
          point(a, barrier + dir * 0.42, 0.95),
          0xd9dbde,
        )
      } else if (outer && bend > 0.008) {
        rail(walls, -0.05, 1.03, i % 6 < 3 ? 0xd52a2d : 0xf4f1da)
      } else {
        rail(rails, 0.11, 0.86, 0xffffff)
      }
      if ((pit < 200 && dir < 0) || (outer && bend > 0.0045) || (s > 1590 && s < 1830)) {
        rail(wire, 0.86, 3.72, 0xffffff)
      }
      if (i % 2 === 0) {
        walls.panel(a, barrier - 0.077, -0.07, barrier + 0.077, 0.92, 0, 0x6c6e6b)
        const p = barrier + 0.11 * dir
        walls.quad(
          point(a, p, -0.06, -0.1),
          point(a, p, -0.06, 0.1),
          point(a, p, 0.92, 0.1),
          point(a, p, 0.92, -0.1),
          0x464949,
        )
      }
      // Smudged painted strip at the base of the retaining wall.
      const falloff = (dir > 0 ? 0.22 : 0.62) + rand() * 0.18
      walls.quad(
        point(a, barrier, 0.012),
        point(b, nextBarrier, 0.012),
        point(b, nextBarrier - falloff * dir, 0.012),
        point(a, barrier - falloff * dir, 0.012),
        0x474d3a,
      )
    }
  })
  const tarmac = road.finish(parent, 'Asphalt', { map: asphaltMap })
  const wear = wearMap()
  tarmac.material.userData.wear = wear
  tarmac.material.onBeforeCompile = (shader) => {
    shader.uniforms.wear = { value: wear }
    shader.fragmentShader =
      'uniform sampler2D wear;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb *= texture2D(wear, vMapUv / vec2(3.25,750.0)).rgb;',
      )
  }
  paint.finish(parent, 'Kerbs and linework', {
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  grass.finish(parent, 'Grass shoulders', { map: grassMap })
  gravel.finish(parent, 'Gravel traps', { map: gravelMap })
  rails.finish(parent, 'Armco', { map: armco() })
  walls.finish(parent, 'Barriers')
  wire.finish(parent, 'Catch fencing', { map: fence(), transparent: true, depthWrite: false }, true)
}
