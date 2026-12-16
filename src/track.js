import * as THREE from 'three'
import { staticShade } from './track-geometry.js'
import { buildLandmarks } from './track-landmarks.js'
import { buildSurface } from './track-surface.js'
import { buildScenery } from './track-flora.js'

// This is an original layout. The uniform cubic B-spline keeps steering smooth
// when a straight blends into a bend. Control points are [x, z] in plan view.
const control = [
  [0, 0],
  [0, 160],
  [0, 354],
  [0, 491],
  [121, 520],
  [232, 409],
  [120, 240],
  [164, 146],
  [264, 175],
  [284, 269],
  [316, 395],
  [420, 438],
  [545, 418],
  [719, 386],
  [749, 256],
  [684, 119],
  [480, 121],
  [381, 26],
  [435, -88],
  [663, -71],
  [770, -150],
  [700, -301],
  [562, -330],
  [460, -349],
  [340, -269],
  [257, -192],
  [165, -223],
  [115, -338],
  [0, -306],
  [0, -160],
]
const length = 3000
const width = 13
const step = 2
const count = length / step
const elevations = [
  [0, 0],
  [240, 0],
  [520, 4],
  [780, 0],
  [1100, 12],
  [1460, -1.2],
  [1600, 3],
  [1910, 0],
  [2280, 11],
  [2440, 8],
  [2820, 0],
  [length, 0],
]

function height(s) {
  const i = elevations.findIndex(([u]) => u > s)
  if (i < 1) return 0
  const [u, a] = elevations[i - 1]
  const [v, b] = elevations[i]
  return a + (b - a) * (1 - Math.cos((Math.PI * (s - u)) / (v - u))) * 0.5
}

function sampleArc() {
  const poly = []
  const n = control.length
  let distance = 0
  for (let i = 0; i <= n * 128; i++) {
    const j = Math.floor(i / 128)
    const t = (i % 128) / 128
    const weights = [(1 - t) ** 3, 4 - 6 * t * t + 3 * t ** 3, 1 + 3 * t + 3 * t * t - 3 * t ** 3, t ** 3]
    let x = 0,
      z = 0
    weights.forEach((w, k) => {
      const p = control[(j + k - 1 + n) % n]
      x += (p[0] * w) / 6
      z += (p[1] * w) / 6
    })
    if (i) distance += Math.hypot(x - poly[i - 1].x, z - poly[i - 1].z)
    poly.push({ x, z, distance })
  }

  let i = 1
  const scale = length / distance
  const points = Array.from({ length: count }, (_, k) => {
    const s = step * k
    const d = s / scale
    while (poly[i].distance < d) i++
    const a = poly[i - 1],
      b = poly[i]
    const t = (d - a.distance) / (b.distance - a.distance)
    return { x: (a.x + (b.x - a.x) * t) * scale, y: height(s), z: (a.z + (b.z - a.z) * t) * scale, s }
  })
  for (let k = 0; k < count; k++) {
    const a = points[(k + count - 1) % count],
      b = points[(k + 1) % count]
    const p = points[k]
    p.heading = Math.atan2(b.x - a.x, b.z - a.z)
    p.pitch = Math.atan2(b.y - a.y, step * 2)
  }
  for (let k = 0; k < count; k++) {
    const a = points[(k + count - 1) % count],
      b = points[(k + 1) % count]
    points[k].curvature = Math.sin(b.heading - a.heading) / (step * 2)
  }
  return points
}
const points = sampleArc()
const wrap = (s) => ((s % length) + length) % length

function at(distance) {
  const s = wrap(distance)
  const i = Math.floor(s / step)
  const a = points[i],
    b = points[(i + 1) % count]
  const t = s / step - i
  const dh = b.heading - a.heading
  return {
    s,
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    heading: a.heading + Math.atan2(Math.sin(dh), Math.cos(dh)) * t,
    pitch: a.pitch + (b.pitch - a.pitch) * t,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
  }
}

function railDistance(s) {
  const pit = Math.min(s, length - s)
  return pit < 110 ? 10 : 10 + 6 * Math.min(1, (pit - 110) / 70)
}

function nearest(x, z) {
  let best = Infinity,
    i = 0
  for (let j = 0; j < count; j++) {
    const p = points[j]
    const d = (x - p.x) ** 2 + (z - p.z) ** 2
    if (d < best) {
      best = d
      i = j
    }
  }
  const p = points[i]
  const d = (x - p.x) * Math.sin(p.heading) + (z - p.z) * Math.cos(p.heading)
  // At a given offset the inner arc is shorter than the centreline. Correct
  // the local projection, staying on the nearest segment near a tight apex.
  const factor = 1 - p.curvature * ((x - p.x) * Math.cos(p.heading) - (z - p.z) * Math.sin(p.heading))
  const q = at(p.s + Math.max(-step, Math.min(step, d / Math.max(0.05, factor))))
  q.offset = (x - q.x) * Math.cos(q.heading) - (z - q.z) * Math.sin(q.heading)
  q.edge = width * 0.5 - Math.abs(q.offset)
  q.barrier = railDistance(q.s) - Math.abs(q.offset)
  return q
}

export const track = { points, length, width, at, nearest }

export function buildTrack() {
  const group = new THREE.Group()
  buildSurface(group, track, railDistance)
  const shade = staticShade()
  buildScenery(group, track, shade)
  buildLandmarks(group, track, railDistance, shade)
  shade.apply(group)
  return group
}
