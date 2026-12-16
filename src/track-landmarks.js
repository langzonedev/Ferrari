import { Batch, canvasTexture, frame, point } from './track-geometry.js'

const red = 0xb90812,
  steel = 0x505760,
  white = 0xede9df
const tricolore = [0x11845d, white, 0xd80c1b]

function makeAtlas() {
  const regions = {}
  const texture = canvasTexture(2048, 1024, (ctx, w, h) => {
    const red = '#bc0c18'
    const white = '#fffdf5'
    const charcoal = '#17191c'
    function cell(id, x, y, width, height, bg, ink, text, size, font = 'bold') {
      regions[id] = [(x + 3) / w, 1 - (y + height - 3) / h, (x + width - 3) / w, 1 - (y + 3) / h]
      ctx.fillStyle = bg
      ctx.fillRect(x, y, width, height)
      ctx.fillStyle = ink
      ctx.font = font + ' ' + size + 'px Arial'
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      ctx.fillText(text, x + width / 2, y + height / 2 + size * 0.05)
    }
    cell('start', 0, 0, 2048, 216, red, white, 'P I S T A   D I   M O D E N A', 110, 'italic 900')
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#00945d', white, '#ee343e'][i]
      ctx.fillRect((w * i) / 3, 203, w / 3, 13)
    }
    for (const x of [113, 1935]) {
      for (let i = -1; i < 2; i++) {
        const dx = x + i * 37
        ctx.fillStyle = white
        ctx.beginPath()
        ctx.moveTo(dx - 35, 145)
        ctx.lineTo(dx - 8, 145)
        ctx.lineTo(dx + 34, 62)
        ctx.lineTo(dx + 7, 62)
        ctx.fill()
      }
    }
    cell('prova', 0, 216, 1024, 192, red, white, 'P R O V A', 155, 'italic 900')
    cell('works', 1024, 216, 1024, 192, charcoal, white, 'OFFICINA   •   MODENA', 72, '900')
    cell('modena', 0, 408, 1024, 192, charcoal, white, 'P I S T A   D I   M O D E N A', 63, 'italic 900')
    cell('test', 1024, 408, 1024, 192, '#f6be19', charcoal, 'C O L L A U D O', 82, 'italic 900')
    for (let i = 0; i < 4; i++) {
      cell(String(50 * (i + 1)), i * 512, 600, 512, 248, white, charcoal, String(50 * (i + 1)), 209, '900')
    }
    for (let i = 0; i < 10; i++) cell('bay' + i, i * 128, 848, 128, 176, red, white, '0' + i, 92, '900')
    for (let i = 0; i < 2; i++) {
      const x = 1280 + i * 384
      cell('turn' + i, x, 848, 384, 176, '#ffce21', charcoal, '', 72)
      for (let j = 0; j < 3; j++) {
        const dx = x + 66 + 126 * j,
          sign = i === 1 ? -1 : 1
        ctx.beginPath()
        ctx.moveTo(dx - sign * 58, 848)
        ctx.lineTo(dx + sign * 13, 848)
        ctx.lineTo(dx + sign * 58, 936)
        ctx.lineTo(dx + sign * 13, 1024)
        ctx.lineTo(dx - sign * 58, 1024)
        ctx.lineTo(dx - sign * 9, 936)
        ctx.fill()
      }
    }
  })
  const panels = new Batch()
  return {
    sign(p, id, x, y, z, w, h) {
      panels.quad(
        point(p, x + w / 2, y - h / 2, z),
        point(p, x - w / 2, y - h / 2, z),
        point(p, x - w / 2, y + h / 2, z),
        point(p, x + w / 2, y + h / 2, z),
        0xffffff,
        ...regions[id],
      )
    },
    finish(parent) {
      panels.finish(parent, 'Circuit lettering', { map: texture, toneMapped: false }, true)
    },
  }
}

function bridge(track, arch, sign) {
  const p = track.at(32)
  for (const d of [-1, 1]) {
    const x = 10.78 * d
    arch.box(p, x, 0.7, 0, 1.4, 1.9, 2.5, 0x929493)
    arch.box(p, x, 3.97, 0, 1.07, 5.1, 2.05, red)
    arch.box(p, x, 3.75, -1.04, 0.62, 3.82, 0.06, 0x700a0a)
    arch.box(p, x, 4, -1.075, 0.22, 2.97, 0.03, white)
  }
  arch.box(p, 0, 6.73, 0, 22.65, 2.4, 2.13, 0x72252b)
  arch.box(p, 0, 5.46, 0, 22.65, 0.16, 2.25, steel)
  arch.box(p, 0, 7.98, 0, 22.65, 0.15, 2.25, white)
  sign(p, 'start', 0, 6.73, -1.08, 22.65, 2.4)
  sign(frame(p, 0, 0, 0, Math.PI), 'start', 0, 6.73, -1.08, 22.65, 2.4)
  arch.box(p, 0, 5.03, 0, 3.16, 0.84, 0.43, 0x19191c)
  for (let i = -2; i <= 2; i++) {
    arch.box(p, i * 0.61, 5.04, -0.225, 0.51, 0.57, 0.05, 0x39383b)
    arch.box(p, i * 0.61, 5.04, -0.264, 0.31, 0.33, 0.05, 0x381519)
  }
}

function flag(batch, p, h) {
  batch.box(p, 0, h * 0.5, 0, 0.074, h, 0.074, 0xb0b0ac)
  for (let i = 0; i < 12; i++) {
    const wave = (j) => 0.23 * Math.sin(p.z + j * 0.8) - (0.5 * j) / 12
    const edge = (j, v) => point(p, -j * 0.275, h - 0.14 - v - j * 0.022, wave(j))
    batch.quad(edge(i, 1.92), edge(i + 1, 1.92), edge(i + 1, 0), edge(i, 0), tricolore[i >> 2])
  }
}

function garages(track, arch, sign) {
  const p = frame(track.at(0), 25, 0, 2, Math.PI / 2)
  arch.box(p, 0, -0.32, 0, 155, 0.76, 29.8, 0x93918a)
  arch.box(p, 0, 2.42, 7, 92, 4.86, 14, 0x8f9293)
  arch.box(p, 0, 4.62, -0.85, 94, 0.78, 3.14, red)
  arch.box(p, 0, 4.15, -0.95, 94, 0.17, 3.05, 0x30343c)
  arch.box(p, 0, 0.047, -4.9, 151, 0.014, 0.13, white)
  arch.box(p, 0, 0.047, -5.3, 151, 0.014, 0.23, red)
  for (let i = -4; i <= 4; i++) {
    const x = i * 10
    arch.box(p, x, 2.03, -0.03, 8.7, 4, 0.14, 0x39373a)
    arch.box(p, x, 1.99, -0.13, 8.36, 3.71, 0.08, i === 2 || i === -2 ? 0x18181e : 0x767e87)
    for (let j = 0; j < 5; j++) {
      arch.box(p, x, 0.5 + j * 0.68, -0.19, 8.36, 0.046, 0.04, 0x515862)
    }
    arch.box(p, x, 2.53, -0.2, 8.36, 0.56, 0.05, 0x31424f)
    arch.box(p, x + 4.9, 2.05, -0.34, 0.88, 4.12, 0.69, white)
    sign(p, 'bay' + (5 - i), x + 4.9, 3.2, -0.72, 0.84, 1.12)
    arch.box(p, x, 4.03, -1.1, 3.6, 0.07, 0.31, white)
  }
  arch.box(p, 0, 6.75, 6.8, 78, 3.76, 14.8, 0x33434e)
  arch.box(p, 0, 7.82, 6.8, 78.16, 0.94, 14.92, 0x516576)
  arch.box(p, 0, 8.74, 6.3, 81, 0.36, 16.74, 0xc2c6be)
  arch.box(p, 0, 8.42, 6.3, 79.5, 0.27, 16.53, 0x2c3437)
  for (let i = -13; i <= 13; i++) arch.box(p, i * 3, 6.82, -0.73, 0.13, 3.74, 0.17, 0x899091)
  for (const x of [-23, 0, 23]) {
    sign(p, x === 0 ? 'works' : 'prova', x, 6.74, -0.86, 10.6, 1.98)
  }
  const tower = frame(p, -53, 0, 2)
  arch.box(tower, 0, 6.7, 0, 6.8, 14.15, 5.2, 0xe0dfdb)
  arch.box(tower, 0, 10.64, 0, 8.57, 2.3, 6.22, 0x334453)
  arch.box(tower, 0, 11.94, 0, 9.16, 0.3, 6.57, red)
  arch.box(tower, 0, 13.48, 0, 9.82, 0.75, 6.87, white)
  arch.box(tower, 0, 5.02, 0, 7.45, 1.95, 5.85, red)
  sign(tower, 'modena', 0, 7.5, -2.67, 6.7, 1.24)
  for (const side of [-1, 1]) {
    const end = frame(tower, side * 3.4, 0, 0, (-side * Math.PI) / 2)
    for (let j = 0; j < 3; j++) {
      arch.box(end, 1.12 - j * 1.12, 2.05, -0.06, 1.12, 3.62, 0.11, tricolore[j])
      arch.box(end, 1.35 - j * 1.35, 7.36, -0.06, 1.15, 2.35, 0.11, 0x354655)
    }
  }
  flag(arch, frame(tower, 0, 13.7, 0, -Math.PI / 2), 5.38)

  for (const s of [-86, -72, -58, 47, 61, 75, 89, 103]) {
    const mast = frame(track.at(s), 13)
    flag(arch, mast, 7.4)
  }
}

// A small rural testing office with a terracotta roof and scarlet shutters.
function farmhouse(batch, p) {
  batch.box(p, 0, 2.8, 4.5, 21, 12.4, 9, 0xcbc6b7)
  batch.box(p, 0, 4.16, -0.05, 21.1, 0.47, 0.19, red)
  for (const x of [-8, -4, 0, 4, 8]) {
    for (const y of [2.16, 6.29]) {
      if (x === 0 && y === 2.16) continue
      batch.box(p, x, y, -0.08, 1.62, 2.35, 0.2, white)
      batch.box(p, x, y, -0.19, 1.32, 2.06, 0.12, 0x22313a)
      batch.box(p, x, y, -0.265, 0.08, 2.06, 0.06, white)
      for (const side of [-1, 1]) batch.box(p, x + 1.16 * side, y, -0.17, 0.71, 2.29, 0.17, red)
      batch.box(p, x, y - 1.21, -0.17, 1.97, 0.18, 0.46, 0x877961)
    }
  }
  batch.box(p, 0, 1.78, -0.17, 2.44, 3.6, 0.38, 0x4a2b19)
  batch.box(p, 0, 3.61, -0.58, 3.44, 0.24, 1.51, 0x7f2e23)
  batch.box(p, 0, 8.64, 4.5, 22.6, 0.65, 10.5, 0x753722)
  for (const z of [-0.86, 9.86]) {
    batch.quad(
      point(p, -11.5, 8.9, z),
      point(p, 11.5, 8.9, z),
      point(p, 8.54, 11.21, 4.5),
      point(p, -8.54, 11.21, 4.5),
      0xbd5d32,
    )
  }
  for (const d of [-1, 1]) {
    const ridge = point(p, 8.54 * d, 11.21, 4.5)
    batch.quad(point(p, 11.5 * d, 8.9, -0.86), point(p, 11.5 * d, 8.9, 9.86), ridge, ridge, 0x95442e)
  }
  batch.box(p, -6.48, 10.2, 3.8, 0.91, 4.67, 1.1, 0xbba694)
  batch.box(p, -6.48, 12.6, 3.8, 1.13, 0.23, 1.27, 0x7c4131)
}

function observationPost(batch, p) {
  batch.box(p, 0, 0.87, 0, 3.5, 2.55, 2.86, 0xc8c4b9)
  batch.box(p, 0, 2.6, 0, 3.45, 1.5, 2.8, 0x395161)
  batch.box(p, 0, 3.45, 0, 4.23, 0.29, 3.33, red)
  batch.box(p, 0, 1.81, 0, 3.62, 0.28, 2.94, red)
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) batch.box(p, side * 1.72, 2.61, end * 1.39, 0.11, 1.49, 0.11, white)
  }
  batch.box(p, 1.56, 5.2, 1.24, 0.09, 4.11, 0.09, steel)
  batch.box(p, 1.56, 7.24, 1.19, 0.42, 0.23, 0.57, 0xddd9d2)
}

export function buildLandmarks(parent, track, railDistance, shade) {
  const arch = new Batch()
  const { sign, finish } = makeAtlas()
  bridge(track, arch, sign)
  garages(track, arch, sign)
  shade.architecture(arch)
  farmhouse(arch, frame(track.at(55), -32, 0, 0, -Math.PI / 2))
  farmhouse(arch, frame(track.at(1720), -54, 1, 0, -Math.PI / 2 + 0.84))
  farmhouse(arch, frame(track.at(1054), 43, -3, 0, Math.PI / 2 - 0.8))

  for (const [s, side] of [
    [244, 1],
    [684, -1],
    [1010, -1],
    [1378, 1],
    [1670, 1],
    [2010, 1],
    [2370, -1],
    [2684, 1],
  ]) {
    observationPost(arch, frame(track.at(s), 18.3 * side, 0, 0, side * 0.79))
  }

  // Marker boards give a consistent braking reference at corner entry.
  for (const [entry, side, max] of [
    [322, -1, 200],
    [689, 1, 100],
    [962, -1, 50],
    [1254, -1, 100],
    [1688, 1, 100],
    [1995, -1, 100],
    [2509, 1, 100],
    [2670, -1, 50],
  ]) {
    for (let d = 50; d <= max; d += 50) {
      const s = entry - d
      const p = frame(track.at(s), (railDistance(s) + 0.25) * side)
      arch.box(p, 0, 1.1, 0, 0.09, 2.25, 0.12, steel)
      arch.box(p, 0, 2.05, 0, 2.72, 1.31, 0.2, 0x393c39)
      sign(p, String(d), 0, 2.05, -0.11, 2.59, 1.22)
    }
  }
  for (const [s, turn] of [
    [376, 1],
    [757, -1],
    [999, 1],
    [1308, 1],
    [1758, -1],
    [2056, 1],
    [2558, -1],
    [2716, 1],
  ]) {
    for (const shift of [-24, 0, 24]) {
      const p = frame(track.at(s + shift), -turn * 17.1, 0, 0, -turn * 1.14)
      arch.box(p, 0, 1.7, 0, 3.84, 1.72, 0.18, 0x2d302e)
      sign(p, turn > 0 ? 'turn1' : 'turn0', 0, 1.7, -0.098, 3.69, 1.58)
    }
  }
  const labels = ['prova', 'modena', 'test']
  for (const [s, side] of [
    [0, -1],
    [185, 1],
    [435, -1],
    [536, -1],
    [826, 1],
    [1084, -1],
    [1456, -1],
    [1634, -1],
    [1868, 1],
    [2190, -1],
    [2320, -1],
    [2430, 1],
    [2810, -1],
  ]) {
    for (let j = -1; j <= 1; j++) {
      const pos = track.at(s + j * 12)
      const p = frame(pos, (railDistance(pos.s) + 0.36) * side, 0, 0, side * Math.PI * 0.5)
      arch.box(p, 0, 2.12, 0, 11.9, 2.25, 0.22, steel)
      for (const x of [-4.22, 4.22]) arch.box(p, x, 0.52, 0, 0.19, 1.34, 0.26, steel)
      sign(p, labels[j + 1], 0, 2.12, -0.128, 11.84, 2.18)
    }
  }
  arch.finish(parent, 'Officina and race control')
  finish(parent)
}
