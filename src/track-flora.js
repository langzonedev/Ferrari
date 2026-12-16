import { ClampToEdgeWrapping } from 'three'
import { Batch, canvasTexture, point, random } from './track-geometry.js'

// Four local tree silhouettes with irregular, sunlit leaf clusters. Generated
// once at load. Pairs of intersecting planes allow a continuous drive-by.
function treeAtlas() {
  const rand = random(858)
  const stamps = {}
  function stamp(tint) {
    if (stamps[tint]) return stamps[tint]
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')
    for (let i = 0; i < 180; i++) {
      const x = 4 + (rand() + rand()) * 27
      const y = 4 + (rand() + rand()) * 27
      ctx.fillStyle = tint
      ctx.fillRect(x, y, rand() * 5 + 1, rand() * 3 + 1)
      ctx.fillStyle = i % 3 === 0 ? '#140d0620' : '#f5f0cd18'
      ctx.fillRect(x + 1, y, rand() * 5 + 1, rand() * 3 + 1)
    }
    stamps[tint] = canvas
    return canvas
  }
  return canvasTexture(2048, 512, (ctx) => {
    function branch(x, y, endX, endY, r) {
      const dx = endX - x
      const dy = endY - y
      ctx.fillStyle = '#3a3128'
      ctx.beginPath()
      ctx.moveTo(x - r, y)
      ctx.lineTo(x + r, y)
      ctx.lineTo(x + dx * 0.45 + r, y + dy * 0.48)
      ctx.lineTo(endX + 0.25 * r, endY)
      ctx.lineTo(endX - 0.25 * r, endY)
      ctx.lineTo(x + dx * 0.45 - r * 0.7, y + dy * 0.48)
      ctx.closePath()
      ctx.fill()
    }
    for (let i = 0; i < 4; i++) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(i * 512 + 4, 4, 504, 508)
      ctx.clip()
      ctx.translate(i * 512, 0)
      const cypress = i === 0
      const pine = i === 1
      const olive = i === 2
      const palette = [
        ['#182520', '#1a2a21', '#223221', '#2b4028', '#46592b', '#586e36'],
        ['#1e2b20', '#263b21', '#2b4324', '#3d5429', '#546c2b', '#748237'],
        ['#32382b', '#354627', '#495634', '#56653b', '#697b4a', '#879259'],
        ['#20321e', '#293c1b', '#394823', '#4d6023', '#7a8a30', '#a5a747'],
      ][i]
      const clusters = []
      const tipX = 249 + rand() * 12
      const trunk = pine ? 273 : olive ? 398 : 406
      const girth = cypress ? 22 : pine ? 10 : 11
      branch(256, 512, tipX, trunk - 144, girth)
      for (let j = 0; j < (cypress ? 115 : 92); j++) {
        const t = (j + 0.5) / (cypress ? 115 : 92)
        const u = rand() * 2 - 1
        const spread = cypress ? Math.sqrt(t) * (1.5 - t) * 210 : 190
        const x = tipX + u * spread * (cypress ? 0.77 : 1)
        const top = cypress ? 31 : pine ? 64 : 79
        const y = cypress ? top + t * 400 : top + t * (trunk - top - 96) + u * u * 61
        const scale = cypress ? 0.35 + t : 1
        const r = (17 + rand() * 40) * scale
        if (j % 3 === 0) branch(256, trunk - 50 * rand(), x, y, 1.3 + rand() * 3)
        clusters.push({ x, y, r, tone: rand() })
      }
      clusters.sort((a, b) => b.y - a.y)
      for (const { x, y, r, tone } of clusters) {
        ctx.fillStyle = palette[Math.floor(tone * 2)]
        ctx.beginPath()
        ctx.arc(x, y, r * 0.41, 0, Math.PI * 2)
        ctx.fill()
        for (let n = 0; n < 93; n++) {
          const angle = rand() * 2 * Math.PI
          const reach = Math.sqrt(rand())
          const a = Math.cos(angle) * reach
          const b = Math.sin(angle) * reach
          const radius = (0.13 + rand() * 0.19) * r
          const light = tone + 0.2 - y / 512 + rand() * 0.83 - b * 0.59
          const tint = palette[Math.max(0, Math.min(5, Math.floor(1.55 + light * 1.82)))]
          ctx.drawImage(stamp(tint), x + a * r - radius, y + b * r - radius, radius * 2, radius * 2)
        }
      }
      ctx.restore()
    }
  })
}

const wave = (x, z) => Math.sin(x * 0.035 - z * 0.041) + Math.sin(x * 0.041 + z * 0.067) * 0.5
function foothills(hills) {
  const rand = random(20)
  for (let ring = 0; ring < 3; ring++) {
    const radius = 610 + ring * 245
    const n = 440
    const profile = []
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2
      const angle = a + 2.33 * ring
      const r = radius + Math.sin(a * 7 + ring) * 47
      const base = 29 + 66 * ring
      const height =
        base *
        (1 +
          Math.sin(angle * 4) * 0.21 +
          Math.cos(angle * 9) * 0.2 +
          Math.sin(angle * 24) * 0.12 +
          Math.cos(angle * 49) * 0.055 +
          rand() * 0.054)
      profile.push([287 + Math.sin(a) * r, height, 60 + Math.cos(a) * r])
    }
    for (let j = 0; j < n; j++) {
      const a = profile[j],
        b = profile[(j + 1) % n]
      const low = (v) => [287 + (v[0] - 287) * 0.84, -7, 60 + (v[2] - 60) * 0.84]
      hills.quad(low(a), low(b), b, a, [0x576b48, 0x5b6b61, 0x515f65][ring])
    }
  }
}

export function buildScenery(parent, track, shadows) {
  const atlas = treeAtlas()
  atlas.wrapT = ClampToEdgeWrapping
  const ground = new Batch(),
    trees = new Batch(),
    hills = new Batch()
  const rand = random(32)
  const field = (x, z) => {
    const p = track.nearest(x, z)
    const d = Math.hypot(p.x - x, p.z - z)
    const rise = Math.min(1, Math.max(0, (d - 36) / 65))
    return { d, y: p.y * (1 - rise) - 1.7 + rise * (5.5 + 3 * wave(x * 0.6, z * 0.7)) }
  }
  // Keep the landscape a little below the shoulders so the grass and gravel
  // surfaces stay clean, even through compression at the foot of a hill.
  let prev = []
  for (let x = -232; x < 850; x += 11) {
    const row = []
    for (let z = -483; z < 625; z += 11) {
      const i = row.length
      const v = [x, field(x, z).y, z]
      row.push(v)
      if (prev.length && i > 0) {
        ground.quad(prev[i - 1], prev[i], v, row[i - 1], wave(x, z) > 0 ? 0x708046 : 0x68773d)
      }
    }
    prev = row
  }
  function tree(x, y, z, species, height, angle) {
    const w = height * [0.245, 1.14, 0.96, 0.86][species]
    const base = { x, y, z, heading: angle }

    shadows.tree(atlas.image, x, z, height, w, species)
    const shade = 0.72 + rand() * 0.49
    const tint = [shade, shade, shade]
    for (let i = 0; i < 2; i++) {
      trees.quad(
        point(base, -w / 2),
        point(base, w / 2),
        point(base, w / 2, height),
        point(base, -w / 2, height),
        tint,
        (species + 0.006) / 4,
        0,
        (species + 0.994) / 4,
        1,
      )
      base.heading += Math.PI / 2
    }
  }
  for (let i = 0; i < 2200; i++) {
    const x = 290 + (rand() - 0.5) * 900
    const z = 60 + (rand() - 0.5) * 905
    if (x > -56 && x < 70 && z > -134 && z < 225) continue
    const { d, y } = field(x, z)
    if (d < 32 || (d < 89 && wave(x * 0.7, z) < 0.22)) continue
    tree(x, y - 1.7, z, Math.floor(rand() * 4), 9 + rand() * 17, rand() * 3.1)
  }
  for (let s = 0; s < 3000; s += 6 + rand() * 7) {
    const p = track.at(s)
    for (const dir of [-1, 1]) {
      if (s < 205 || s > 2850 || (Math.sin(s * 0.028 * dir + 1) < 0.17 && p.curvature * dir > 0)) continue
      const [x, y, z] = point(p, dir * (21 + rand() * 6), -2.1)
      tree(x, y, z, Math.floor(rand() * 4), 12 + rand() * 12, rand() * 3.1)
    }
  }

  // A cypress avenue identifies the home straight.
  for (let z = -120; z < 158; z += 10) {
    if (z <= 20 || z >= 60) tree(-19, -1, z, 0, 15 + rand() * 4, 0.65)
    if (z > 90) tree(19, -1, z, 1, 11 + rand() * 3, 0.7)
  }
  for (let z = 110; z < 295; z += 10) {
    tree(-26 - rand() * 15, -3, z, 3, 14 + rand() * 7, rand())
  }

  foothills(hills)
  ground.finish(parent, 'Rolling landscape')
  hills.finish(parent, 'Apennines', {}, true)
  trees.finish(parent, 'Grove', { map: atlas, alphaTest: 0.34 }, true)
}
