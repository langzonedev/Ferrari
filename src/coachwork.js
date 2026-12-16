import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bodies } from './profiles.js'
import { paints } from './cars.js'
const pi = Math.PI,
  V = T.Vector3
const mix = (a, b, t) => a + (b - a) * t
const clamp = (x) => Math.max(0, Math.min(1, x))

// Cubic Hermite interpolation keeps the highlights continuous across stations.
function profile(rows, z, i) {
  let j = 1
  while (j < rows.length - 1 && rows[j][0] < z) j++
  const a = rows[Math.max(0, j - 2)],
    b = rows[j - 1],
    c = rows[j],
    d = rows[Math.min(rows.length - 1, j + 1)]
  const h = c[0] - b[0],
    t = clamp((z - b[0]) / h)
  const m = (c[i] - a[i]) / (c[0] - a[0]),
    n = (d[i] - b[i]) / (d[0] - b[0])
  return mix(b[i], c[i], t * t * (3 - 2 * t)) + t * (1 - t) * h * ((1 - t) * m - t * n)
}

function finish(col, metalness = 0.15, roughness = 0.36) {
  return new T.MeshStandardMaterial({ color: col, metalness, roughness, side: T.DoubleSide })
}
function label(text, color, background) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, 512, 128)
  ctx.textAlign = 'center'
  ctx.font = 'italic 900 86px Arial'
  ctx.fillStyle = color
  ctx.fillText(text, 256, 95, 465)
  const mat = finish(0xffffff, 0.22, 0.4)
  mat.map = new T.CanvasTexture(canvas)
  mat.map.colorSpace = T.SRGBColorSpace
  mat.map.anisotropy = 4
  return mat
}

// Batch immobile panels by finish, keeping the wheels and brake lights live.
function parts() {
  const groups = new Map()
  function add(geo, mat, p, r) {
    if (r) geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...r)))
    if (p) geo.translate(...p)
    if (!groups.has(mat)) groups.set(mat, [])
    groups.get(mat).push(geo.index ? geo.toNonIndexed() : geo)
  }
  function panel(mat, n, m, sample) {
    const pos = [],
      uv = [],
      idx = []
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        pos.push(...sample(i / n, j / m))
        uv.push(i / n, j / m)
        const a = i * (m + 1) + j,
          b = a + (m + 1)
        if (i < n && j < m) idx.push(a, b, a + 1, a + 1, b, b + 1)
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    add(g, mat)
  }
  function box(mat, size, p, bevel = 0, r) {
    add(bevel ? new RoundedBoxGeometry(...size, 2, bevel) : new T.BoxGeometry(...size), mat, p, r)
  }
  function oval(mat, size, p, r) {
    add(new T.SphereGeometry(1, 24, 14).scale(...size), mat, p, r)
  }
  function tube(mat, radius, points, round = false) {
    const pts = points.map((p) => new V(...p))
    const path = round ? new T.CatmullRomCurve3(pts) : new T.CurvePath()
    if (!round) for (let i = 1; i < pts.length; i++) path.add(new T.LineCurve3(pts[i - 1], pts[i]))
    add(new T.TubeGeometry(path, Math.max(2, round ? pts.length * 3 : pts.length * 2), radius, 6), mat)
  }
  function line(mat, r, n, fn) {
    tube(
      mat,
      r,
      Array.from({ length: n + 1 }, (_, i) => fn(i / n)),
      true,
    )
  }
  function build() {
    const root = new T.Group()
    for (const [mat, list] of groups) {
      const geom = mergeGeometries(list)
      const mesh = new T.Mesh(geom, mat)
      mesh.castShadow = true
      root.add(mesh)
    }
    return root
  }
  return { panel, box, oval, tube, line, build, add }
}

function wheel(b, gto, modern, m) {
  const { add, box, build } = parts(),
    { silver, alloy, tyre, black, yellow, carbon, disc } = m
  // Rotation about x. Outer wheel face is in the positive x direction.
  const r = b.tyre,
    h = b.rim,
    half = b.classic ? 0.106 : 0.147
  const ring = (mat, radius, depth, x) =>
    add(new T.CylinderGeometry(radius, radius, depth, 48), mat, [x, 0, 0], [0, 0, -pi / 2])
  const rim = (mat, R, thick, x) =>
    add(new T.TorusGeometry(R, thick, 8, 56), mat, [x, 0, 0], [0, pi / 2, 0])
  const section = [
    [h - 0.008, -half],
    [r - 0.045, -half],
    [r - 0.019, -half + 0.012],
    [r, -half + 0.039],
    [r, 0.0],
    [r, half - 0.039],
    [r - 0.012, half - 0.021],
    [r - 0.024, half - 0.01],
    [r - 0.045, half],
    [h + 0.008, half + 0.002],
    [h - 0.002, half],
  ]
  add(
    new T.LatheGeometry(
      section.map((p) => new T.Vector2(...p)),
      64,
    ),
    tyre,
    [0, 0, 0],
    [0, 0, -pi / 2],
  )
  for (const t of [-0.58, -0.18, 0.18, 0.58]) rim(black, r - 0.002, 0.004, t * half)
  for (const d of [h + 0.013, r - 0.046, r - 0.041]) rim(tyre, d, 0.0018, half + 0.001)
  ring(black, h, 0.14, half - 0.097)
  ring(disc, h * 0.79, 0.012, half - 0.042)
  ring(carbon, 0.072, 0.019, half - 0.037)
  box(modern ? yellow : carbon, [0.042, h * 0.72, 0.055], [half - 0.04, 0.0, h * 0.73], 0.009)
  rim(silver, h - 0.006, 0.012, half)
  rim(alloy, h - 0.021, 0.009, half - 0.01)
  ring(alloy, 0.054, 0.053, half - 0.009)
  if (gto) {
    for (let i = 0; i < 54; i++) {
      const a = (i * 2 * pi) / 54,
        ap = a + (i % 2 ? 0.35 : -0.35)
      const p = new V(half + 0.014, Math.cos(a) * 0.035, Math.sin(a) * 0.035)
      const q = new V(half - 0.005, Math.cos(ap) * (h - 0.01), Math.sin(ap) * (h - 0.01))
      const d = q.clone().sub(p)
      const geom = new T.CylinderGeometry(0.0027, 0.0027, d.length(), 5)
      geom.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize()))
      add(geom, silver, p.lerp(q, 0.5).toArray())
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * pi) / 5
      const shape = new T.Shape()
      shape.moveTo(0.12 * h, -0.19 * h)
      shape.lineTo(0.41 * h, -0.18 * h)
      shape.lineTo(0.96 * h, -0.084 * h)
      shape.lineTo(0.96 * h, 0.084 * h)
      shape.lineTo(0.41 * h, 0.18 * h)
      shape.lineTo(0.12 * h, 0.19 * h)
      const spoke = new T.ExtrudeGeometry(shape, {
        depth: 0.017,
        bevelSegments: 2,
        bevelThickness: 0.005,
        bevelSize: 0.005,
      })
      spoke.rotateX(pi / 2)
      spoke.rotateZ(pi / 2)
      spoke.rotateX(a)
      add(spoke, alloy, [half - 0.021, 0, 0])
      if (!modern)
        for (let k = 0; k < 6; k++) {
          const angle = a + (k * pi) / 15
          add(
            new T.CylinderGeometry(0.004, 0.004, 0.005, 6),
            carbon,
            [half + 0.001, Math.cos(angle) * (h - 0.022), Math.sin(angle) * (h - 0.022)],
            [0, 0, pi / 2],
          )
        }
    }
  }
  ring(silver, 0.045, 0.035, half + 0.012)
  ring(gto ? alloy : black, 0.03, 0.009, half + 0.033)
  ring(gto ? silver : yellow, 0.022, 0.01, half + 0.035)
  return build()
}

export function model(car) {
  const { id } = car,
    b = bodies[id],
    { sections: S, cabin: C, front, tyre: R } = b
  const rear = front - car.wheelbase,
    tail = S[0][0],
    nose = S.at(-1)[0]
  const f40 = id === 'f40',
    gto = id === '250-gto',
    dino = id === 'dino-246-gt',
    tr = id === 'testarossa',
    f50 = id === 'f50',
    modern = id === '458-italia'
  const paint = new T.MeshPhysicalMaterial({
    color: paints[car.paint][1],
    metalness: 0.3,
    roughness: 0.225,
    clearcoat: 1,
    clearcoatRoughness: 0.09,
    side: T.DoubleSide,
  })
  const black = finish(0x08080a, 0.04, 0.68),
    carbon = finish(0x212125, 0.25, 0.43),
    glass = finish(0x10151b, 0.47, 0.115),
    silver = finish(0xc9ccd1, 0.89, 0.19),
    alloy = finish(0xb1b2b7, 0.74, 0.25),
    tyre = finish(0x101011, 0, 0.84),
    disc = finish(0x57595e, 0.67, 0.49),
    red = finish(0xa50606, 0.16, 0.18),
    lamp = finish(0xdfebff, 0.45, 0.17),
    amber = finish(0xf47508, 0.1, 0.2),
    yellow = finish(0xffb500, 0.2, 0.32)
  const { panel, box, oval, tube, line, build, add } = parts()
  const width = (z) => profile(S, z, 1),
    waist = (z) => profile(S, z, 3)
  const wheelY = (z) => {
    const d = Math.min(Math.abs(front - z), Math.abs(rear - z)),
      rad = R + 0.041
    return d > rad ? 0.128 : R + Math.sqrt(Math.max(0, rad * rad - d * d))
  }
  const shoulder = (z) => Math.max(waist(z) - b.radius, wheelY(z) + 0.018)
  const top = (u, z, dy = 0) => {
    const t = Math.abs(u),
      h = profile(S, z, 2),
      y = waist(z)
    const bulge = (y - h) * (0.5 - 0.5 * Math.cos(Math.min(1, t / (b.classic ? 0.815 : 0.862)) * pi))
    const roll =
      (waist(z) - shoulder(z)) * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(t, b.classic ? 8 : 14))))
    return [width(z) * u, h + bulge - roll + dy, z]
  }
  function flank(s, y, z, dx = 0) {
    const amt = clamp((waist(z) - b.radius - y) / 0.5)
    return [s * (width(z) - amt ** 1.7 * (b.classic ? 0.112 : 0.05) + dx), y, z]
  }
  // Upper skin and the rolled edge above each wheel opening.
  for (const s of [-1, 1]) {
    panel(paint, 46, 104, (a, v) => top(s * Math.sin((a * pi) / 2), mix(tail, nose, v)))
    const lip = (z, t, dx = 0) => {
      const h = shoulder(z),
        low = wheelY(z)
      const p = flank(s, mix(h, low, t), z, dx)
      p[0] += s * 0.009 * Math.sin(pi * t)
      return p
    }
    const rad = R + 0.041
    for (const [start, end, arch] of [
      [tail, rear - rad, false],
      [rear - rad, rear + rad, true],
      [rear + rad, front - rad, false],
      [front - rad, front + rad, true],
      [front + rad, nose, false],
    ]) {
      const at = (u, v) => {
        const z = mix(start, end, arch ? 0.5 - 0.5 * Math.cos(u * pi) : u)
        const p = lip(z, v)
        if (!arch) p[1] = mix(shoulder(z), 0.128, v)
        return p
      }
      panel(paint, 42, 10, at)
      if (arch) {
        const edge = (u) => at(u, 1)
        panel(black, 44, 1, (u, v) => {
          const [x, y, z] = edge(u)
          return [x - s * 0.042, mix(y, 0.145, v), z]
        })
        const center = (start + end) / 2
        add(
          new T.CylinderGeometry(R - 0.005, R - 0.005, 0.282, 48),
          black,
          [s * (width(center) - 0.235), R, center],
          [0, 0, pi / 2],
        )
        for (const z of [start, end]) {
          panel(paint, 8, 1, (u, v) => flank(s, mix(0.128, R, u), z, -v * 0.05))
        }
        line(paint, 0.01, 36, edge)
        panel(black, 44, 1, (u, v) => {
          const [x, y, z] = edge(u)
          return [x - s * v * 0.36, y - 0.004, z]
        })
      }
      if (!b.classic && !modern) {
        if (!arch)
          line(carbon, 0.009, 44, (u) => {
            const z = mix(start, end, u),
              y = Math.min(waist(z) - b.radius - 0.008, tr ? 0.43 : 0.39)
            return flank(s, Math.max(wheelY(z) + 0.002, y), z, 0.008)
          })
      }
    }
    line(b.classic ? silver : carbon, 0.018, 25, (u) => lip(mix(rear + rad, front - rad, u), 1))
  }
  box(black, [1.36, 0.13, nose - tail - 0.15], [0, 0.17, (nose + tail) / 2], 0.06)
  for (const z of [tail, nose]) {
    panel(paint, 80, 8, (a, v) => {
      const [x, y] = top(Math.sin((a - 0.5) * pi), z)
      return [x * (1 - v * 0.036), mix(y, 0.128, v), z]
    })
  }
  // Wraparound glass, screen seals, pillars and roof.
  const cw = (z) => profile(C, z, 1)
  const canopy = (a, z, rise = 0) => [
    cw(z) * a,
    profile(C, z, 2) - profile(C, z, 3) * (0.56 * a * a + 0.44 * a ** 6) + rise,
    z,
  ]
  const [back, wind] = b.glass,
    low = C[0][0],
    high = C.at(-1)[0]
  for (const [lo, hi, mat] of [
    [low, back, glass],
    [back, wind, paint],
    [wind, high, glass],
  ]) {
    panel(mat, 42, 21, (u, v) => canopy(2 * u - 1, mix(lo, hi, v)))
  }
  for (const z of [back, wind, high])
    line(b.classic ? silver : carbon, 0.009, 26, (u) => canopy(2 * u - 1, z))
  const flankGlass = (s, z, t, dx = 0) => {
    const [x, y] = canopy(s, z)
    const u = s * mix(Math.abs(x) / width(z), 0.867, t)
    const p = top(s * 0.867, z)
    return [width(z) * u + s * (0.014 * Math.sin(t * pi) + dx), mix(y, p[1] - 0.008, t), z]
  }
  for (const s of [-1, 1]) {
    const at = (z, t) => flankGlass(s, z, t)
    for (const [lo, hi, mat] of [
      [low, back - 0.03, paint],
      [back - 0.03, b.pillar, glass],
      [b.pillar, wind, glass],
      [wind, high, glass],
    ]) {
      if (hi > lo) panel(mat, 20, 12, (u, v) => at(mix(lo, hi, u), v))
    }
    for (const [lo, hi] of [
      [low, back],
      [back, wind],
      [wind, high],
    ]) {
      line(paint, 0.023, 24, (u) => canopy(s, mix(lo, hi, u)))
    }
    line(b.classic ? silver : black, 0.012, 42, (u) => at(mix(back, high, u), 0.963))
    for (const z of [b.pillar, back]) {
      line(black, 0.017, 10, (t) => flankGlass(s, z - 0.08 * t, t, 0.003))
    }
    if (f40 || tr) line(carbon, 0.009, 9, (t) => flankGlass(s, 0.38 - 0.1 * t, t, 0.005))
    // Door seams, mirrors, handles and lower intakes.
    const za = b.pillar - 0.08,
      zb = high - 0.205
    for (const z of [za, zb]) {
      line(black, 0.0032, 16, (u) => top(s * mix(0.861, 1, u), z, 0.002))
      line(black, 0.0032, 15, (u) => flank(s, mix(waist(z) - b.radius, 0.169, u), z, 0.011))
    }
    box(
      b.classic ? silver : black,
      [0.018, 0.021, 0.117],
      flank(s, waist(za) - b.radius - 0.045, za + 0.103, 0.012),
      0.008,
    )
    const mz = high - 0.289,
      my = waist(mz) + 0.12
    if (!tr || s > 0) {
      const mirrorHeight = tr ? 1.05 : my
      tube(b.classic ? silver : paint, 0.019, [
        at(mz, 0.88),
        [s * (width(mz) + 0.05), mirrorHeight, mz + 0.02],
      ])
      oval(b.classic ? silver : paint, [0.115, 0.051, 0.066], [s * (width(mz) + 0.087), mirrorHeight, mz])
      oval(glass, [0.093, 0.042, 0.018], [s * (width(mz) + 0.087), mirrorHeight, mz - 0.052])
    }
    const vent = (mat, z1, z2, y1, y2, h1, h2, dx = 0.014) =>
      panel(mat, 18, 5, (u, v) => flank(s, mix(y1, y2, u) + mix(h1, h2, u) * (v - 0.5), mix(z1, z2, u), dx))
    if (tr) {
      vent(black, -0.86, 0.31, 0.449, 0.457, 0.409, 0.03)
      for (let i = -2; i <= 2; i++)
        vent(paint, -0.907, 0.53, 0.45 + 0.075 * i, 0.45 + 0.004 * i, 0.027, 0.009, 0.027)
    } else if (f40) {
      vent(black, -0.8, -0.104, 0.556, 0.461, 0.167, 0.025)
      vent(black, -0.759, -0.321, 0.259, 0.224, 0.151, 0.012)
      for (let j = 0; j < 5; j++)
        vent(black, -2.065 + j * 0.059, -2.038 + j * 0.059, 0.59, 0.6, 0.21 - j * 0.019, 0.204 - j * 0.019)
      for (let j = 0; j < 3; j++) vent(black, 1.71 + j * 0.06, 1.74 + j * 0.06, 0.323, 0.329, 0.137, 0.128)
    } else if (gto) {
      for (let j = 0; j < 3; j++)
        vent(black, 0.464 + j * 0.108, 0.531 + j * 0.108, 0.513, 0.537, 0.243, 0.218)
    } else if (dino || f50 || modern) {
      vent(black, -0.825, f50 ? 0.545 : -0.09, 0.482, 0.576, f50 ? 0.271 : 0.137, 0.013)
      if (f50) vent(paint, -0.836, 0.426, 0.466, 0.555, 0.021, 0.007, 0.02)
    }
  }
  if (f40 || f50 || tr)
    for (let i = 0; i < (tr ? 14 : 9); i++) {
      const z = low + 0.079 + (i * (back - low - 0.155)) / (tr ? 13 : 8)
      line(carbon, tr ? 0.021 : 0.015, 22, (u) => canopy((2 * u - 1) * 0.94, z, 0.01))
    }
  if (dino || tr)
    panel(paint, 26, 16, (u, v) => canopy((2 * u - 1) * 0.97, mix(low, back - 0.24, v), 0.008))
  // Wing section and its moulded endplates.
  if (f40 || f50) {
    const height = f40 ? 1.068 : 1.086
    for (const s of [-1, 1]) {
      panel(paint, 28, 14, (u, v) => {
        const z = mix(tail + 0.053 + v * 0.016, tail + (f40 ? 0.451 : 0.648) - v * (f40 ? 0.166 : 0.39), u)
        return [
          s * (0.914 - v * (f40 ? 0.018 : 0.084) + 0.01 * Math.sin(u * pi)),
          mix(top(0.942, z)[1] - 0.021, height - 0.017, v),
          z,
        ]
      })
      line(paint, 0.027, 16, (v) => [
        s * (0.914 - v * (f40 ? 0.018 : 0.084)),
        mix(0.778, height - 0.016, v),
        tail + 0.053 + v * 0.016,
      ])
    }
    box(paint, [f40 ? 1.845 : 1.707, 0.054, 0.234], [0, height, tail + 0.174], 0.026, [-0.068, 0, 0])
    if (f40) box(carbon, [1.769, 0.012, 0.022], [0, height + 0.028, tail + 0.07], 0.004)
  }
  // Nose treatment and lamps.
  const inset = (mat, u0, u1, z0, z1, pad = 0.003) =>
    panel(mat, 12, 15, (u, v) => top(mix(u0, u1, u), mix(z0, z1, v), pad))
  const grille = b.classic ? 0.402 : modern ? 0.571 : 0.501
  const gy = b.classic ? 0.268 : 0.233
  if (b.classic) oval(black, [grille, 0.097, 0.048], [0, gy, nose - 0.005])
  else box(black, [2 * grille, 0.154, 0.046], [0, gy, nose + 0.009], 0.022)
  for (let i = -2; i <= 2; i++)
    box(
      b.classic ? silver : carbon,
      [grille * 1.76, 0.006, 0.012],
      [0, gy + i * 0.027, nose + 0.039 - i * i * 0.0016],
    )
  if (b.classic)
    for (let i = -4; i <= 4; i++) box(silver, [0.005, 0.152, 0.01], [i * 0.082, gy, nose + 0.043])
  for (const s of [-1, 1]) {
    if (gto || dino) {
      const p = top(s * 0.799, nose - 0.319, 0.003)
      oval(silver, [0.133, 0.063, 0.228], p, [0.5, 0, 0])
      oval(glass, [0.122, 0.061, 0.215], [p[0], p[1] + 0.01, p[2]], [0.5, 0, 0])
      oval(lamp, [0.083, 0.044, 0.041], [p[0], p[1] + 0.064, p[2] + 0.012], [-0.537, 0, 0])
      if (dino)
        box(silver, [0.447, 0.052, 0.068], [s * 0.548, 0.304, nose - 0.006], 0.024, [0, -s * 0.246, 0])
      else {
        oval(lamp, [0.071, 0.068, 0.026], [s * 0.508, 0.259, nose - 0.018])
        inset(black, s * 0.158, s * 0.336, 1.884, 1.969)
      }
    } else {
      const u = modern ? 0.726 : 0.602,
        v = modern ? 0.899 : 0.916
      const a = modern ? 1.35 : f50 ? 1.571 : 1.802,
        end = tr ? 2.154 : 2.053
      inset(black, s * u, s * v, a, end)
      if (tr) inset(paint, s * (u + 0.008), s * (v - 0.008), a + 0.005, end - 0.009, 0.006)
      else {
        inset(glass, s * (u + 0.01), s * (v - 0.01), a + 0.013, end - 0.016, 0.006)
        if (f40) {
          for (const z of [1.53, 1.775])
            line(black, 0.003, 12, (t) => top(s * mix(0.602, 0.916, t), z, 0.005))
          for (const h of [0.602, 0.916])
            line(black, 0.003, 14, (t) => top(s * h, mix(1.53, 1.775, t), 0.004))
          inset(amber, s * 0.833, s * 0.897, 1.838, 2.039, 0.012)
          inset(lamp, s * 0.653, s * 0.814, 1.918, 2.025, 0.014)
        } else if (modern)
          for (let j = 0; j < 9; j++)
            inset(lamp, s * 0.799, s * 0.842, a + 0.025 + j * 0.054, a + 0.044 + j * 0.054, 0.012)
        for (const q of modern ? [0.794] : [0.699, 0.819]) {
          oval(
            silver,
            [0.046, 0.011, 0.052],
            top(q * s, modern ? 1.93 : f40 ? 1.857 : 1.889, 0.016),
            [0.326, 0, 0],
          )
          oval(lamp, [0.033, 0.012, 0.042], top(q * s, modern ? 1.947 : f40 ? 1.861 : 1.91, 0.021))
        }
      }
      if (tr) box(amber, [0.286, 0.067, 0.064], [s * 0.607, 0.351, nose - 0.003], 0.019)
      if (f40 || f50) {
        const cut = (u, v) =>
          top(
            s * mix(0.192, 0.221 + (f40 ? 0.105 : 0.305) * (1 - v), u),
            mix(f40 ? 1.083 : 1.026, f40 ? 1.436 : 1.715, v),
            0.004,
          )
        panel(black, 8, 12, cut)
        line(carbon, 0.006, 10, (t) => cut(1, t))
        line(paint, 0.006, 10, (t) => cut(0, t))
      }
      if (!tr) box(black, [0.225, 0.094, 0.02], [s * 0.604, 0.232, nose - 0.008], 0.009, [0, s * 0.26, 0])
    }
  }
  if (gto) inset(black, -0.108, 0.108, 1.887, 1.979)
  if (!b.classic) {
    box(carbon, [width(nose) * 2 + 0.12, 0.043, 0.133], [0, 0.127, nose - 0.026], 0.02)
    for (const s of [-1, 1])
      line(carbon, 0.019, 15, (u) => flank(s, 0.132, mix(front + R + 0.053, nose - 0.03, u), 0.003))
  }
  inset(yellow, -0.036, 0.036, nose - 0.165, nose - 0.081, 0.008)
  inset(black, -0.013, 0.013, nose - 0.149, nose - 0.098, 0.01)
  // Tail and pipes are deliberately detailed for the chase view.
  if (b.classic) {
    // An upswept Kamm tail and rolled lower valance on the sixties cars.
    if (gto) {
      panel(paint, 44, 9, (u, v) => {
        const a = u * 2 - 1,
          [x, y] = top(a, tail)
        return [x * (1 + 0.065 * v), y + 0.086 * v * (1 - 0.61 * a * a), tail - 0.058 * v]
      })
      line(paint, 0.012, 38, (u) => {
        const a = u * 2 - 1,
          [x, y] = top(a, tail)
        return [x * 1.065, y + 0.086 * (1 - 0.61 * a * a), tail - 0.058]
      })
    }
    for (const s of [-1, 1]) {
      if (dino)
        box(silver, [0.47, 0.048, 0.065], [s * 0.465, 0.324, tail - 0.065], 0.021, [0, s * 0.067, 0])
      else {
        box(carbon, [0.336, 0.042, 0.062], [s * 0.348, 0.272, tail - 0.014], 0.019)
        line(silver, 0.008, 12, (t) => [s * (0.316 + 0.057 * t), 0.716 - 0.115 * t, tail - 0.018])
      }
      box(red, [0.076, 0.022, 0.016], [s * 0.407, 0.367, tail - 0.018], 0.006)
    }
  } else {
    box(black, [1.746, 0.29, 0.062], [0, 0.572, tail - 0.003], 0.029)
    box(carbon, [1.67, 0.179, 0.081], [0, 0.242, tail + 0.002], 0.029)
    for (let i = -8; i <= 8; i++) box(carbon, [1.707, 0.004, 0.01], [0, 0.571 + i * 0.015, tail - 0.036])
    for (let i = -4; i <= 4; i++) {
      if (Math.abs(i) === 1 && f40) continue
      box(black, [0.015, 0.137, 0.245], [i * 0.187, 0.188, tail + 0.014], 0.005, [0.17, 0, 0])
    }
    for (const s of [-1, 1]) {
      box(red, [0.169, 0.026, 0.017], [s * 0.669, 0.354, tail - 0.021], 0.007)
      box(black, [0.23, 0.046, 0.023], [s * 0.676, 0.312, tail - 0.011], 0.011)
      box(carbon, [0.2, 0.014, 0.018], [s * 0.676, 0.312, tail - 0.024], 0.006)
      if (f40 || f50)
        for (let i = 0; i < 3; i++) {
          box(carbon, [0.117, 0.024, 0.036], [s * 0.783, 0.195 + i * 0.04, tail - 0.038], 0.01)
        }
    }
  }
  for (const s of [-1, 1]) {
    if (tr) {
      box(red, [0.487, 0.165, 0.027], [s * 0.587, 0.567, tail - 0.045], 0.012)
      box(amber, [0.136, 0.164, 0.024], [s * 0.773, 0.567, tail - 0.05], 0.008)
    } else
      for (let i = 0; i < (modern ? 1 : 2); i++) {
        const x =
          s * ((gto ? 0.533 : dino ? 0.589 : modern ? 0.711 : 0.741) - i * (b.classic ? 0.136 : 0.203))
        const y = b.classic ? 0.548 : modern ? 0.703 : 0.573,
          r = b.classic ? 0.057 : modern ? 0.115 : 0.088
        const at = (mat, scale, z) =>
          add(
            new T.CylinderGeometry(scale * r, scale * r, 0.027, 32),
            mat,
            [x, y, tail - z],
            [pi / 2, 0, 0],
          )
        at(b.classic ? silver : carbon, 1.115, 0.048)
        at(i && f40 ? amber : red, 1, 0.065)
        at(i ? lamp : carbon, 0.51, 0.079)
        for (const k of [0.57, 0.82, 0.96])
          add(new T.TorusGeometry(r * k, 0.0023, 4, 32), k === 0.96 ? carbon : i && f40 ? amber : red, [
            x,
            y,
            tail - 0.079,
          ])
        if (!i) at(red, 0.421, 0.088)
      }
    for (const x of f40 || modern ? [0.107] : b.classic ? [0.45, 0.548] : [0.538, 0.649]) {
      const pos = [s * x, 0.237, tail - 0.055]
      add(
        new T.CylinderGeometry(b.classic ? 0.041 : 0.053, b.classic ? 0.041 : 0.053, 0.174, 26),
        silver,
        pos,
        [pi / 2, 0, 0],
      )
      add(
        new T.CylinderGeometry(b.classic ? 0.033 : 0.043, b.classic ? 0.033 : 0.043, 0.01, 26),
        black,
        [pos[0], 0.237, tail - 0.14],
        [pi / 2, 0, 0],
      )
    }
  }
  if (f40 || modern)
    for (const [mat, r, z] of [
      [silver, 0.042, 0.044],
      [black, 0.035, 0.127],
    ])
      add(
        new T.CylinderGeometry(r, r, 0.171, 24),
        mat,
        [0, 0.235, tail - z + (mat === black ? 0.074 : 0)],
        [pi / 2, 0, 0],
      )
  if (tr)
    for (let i = -4; i <= 4; i++) box(black, [1.722, 0.014, 0.021], [0, 0.565 + i * 0.025, tail - 0.079])
  add(
    new T.PlaneGeometry(0.42, 0.108),
    label(car.name.toUpperCase(), '#eee', '#101014'),
    [0, b.classic ? 0.414 : 0.366, tail - 0.067],
    [0, pi, 0],
  )
  add(
    new T.PlaneGeometry(0.218, 0.057),
    label(dino ? 'Dino' : 'Ferrari', '#eee', '#18181a'),
    [0, 0.592, tail - 0.055],
    [0, pi, 0],
  )
  // Small seals and rain gutters remain visible at grazing angles.
  for (const s of [-1, 1]) {
    line(carbon, 0.005, 22, (u) => canopy(s * 0.95, mix(low, back, u), 0.01))
    if (f40) {
      for (const z of [-0.36, -0.14])
        line(carbon, 0.006, 12, (t) => flankGlass(s, z, 0.32 + 0.47 * t, 0.01))
      for (const t of [0.32, 0.79])
        line(carbon, 0.006, 12, (u) => flankGlass(s, mix(-0.36, -0.14, u), t, 0.009))
    }
  }
  const body = build(),
    root = new T.Group(),
    wheels = []
  root.add(body)
  const wheelModel = wheel(b, gto, modern, { silver, alloy, tyre, black, yellow, carbon, disc })
  for (const z of [front, rear])
    for (const s of [-1, 1]) {
      const pivot = new T.Group(),
        w = wheelModel.clone()
      pivot.position.set(s * (width(z) - (b.classic ? 0.118 : 0.161)), R, z)
      w.scale.x = s
      pivot.add(w)
      root.add(pivot)
      wheels.push({ pivot, w, front: z === front })
    }
  return { root, body, paint, red, wheels }
}
