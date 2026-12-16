// Original instrument artwork. Paint the markings once and upload only
// when a needle, numeral or shift light visibly changes.
const W = 1024,
  H = 384
const tau = 2 * Math.PI
const start = Math.PI * 0.73,
  sweep = Math.PI * 1.54
const point = (x, y, a, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r]
function surface() {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  return canvas
}

export function instruments(config) {
  const canvas = surface(),
    face = surface()
  const ctx = canvas.getContext('2d', { alpha: false })
  const g = face.getContext('2d', { alpha: false })
  const id = config.id
  const gto = id === '250-gto',
    dino = id === 'dino-246-gt'
  const tr = id === 'testarossa',
    modern = id === '458-italia'
  const ink = tr ? '#ffb261' : gto || dino ? '#fff8de' : '#f6f9ff'
  const needle = gto || dino ? '#fffbe6' : tr ? '#ff6d29' : '#ff4221'
  const sans = 'Arial, sans-serif'
  const digits = modern ? 'Arial, sans-serif' : '"Arial Narrow", Arial, sans-serif'
  const line = (c, a, b, width, color) => {
    c.beginPath()
    c.moveTo(...a)
    c.lineTo(...b)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  const circle = (c, x, y, r, color) => {
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    c.fillStyle = color
    c.fill()
  }
  const box = (c, x, y, w, h, color, radius = 3) => {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x - w / 2, y - h / 2, w, h, radius)
    c.fill()
  }
  const label = (c, value, x, y, px, color = ink, weight = 600, font = digits) => {
    c.font = weight + ' ' + px + 'px ' + font
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(value, x, y)
  }
  const metal = (y, r, shiny) => {
    const grad = g.createLinearGradient(0, y - r, 0, y + r)
    const colors = shiny
      ? ['#fffeed', '#8f8b84', '#504d48', '#e4e1d8', '#68655f']
      : ['#8b8e90', '#343536', '#080909', '#4a4b4b', '#222425']
    colors.forEach((color, i) => grad.addColorStop(i / 4, color))
    return grad
  }
  function bezel(x, y, r, yellow = false) {
    circle(g, x, y + 4, r + 3, '#050507')
    circle(g, x, y, r, metal(y, r, dino || gto || modern))
    circle(g, x, y, r * 0.96, '#050609')
    const glass = g.createRadialGradient(x, y + r * 0.22, 0, x, y, r * 0.94)
    glass.addColorStop(0, yellow ? '#ffe96a' : gto ? '#45474a' : '#23262a')
    glass.addColorStop(0.85, yellow ? '#ffbb12' : gto ? '#323335' : '#0b0d0f')
    glass.addColorStop(1, yellow ? '#ca7700' : '#020304')
    circle(g, x, y, r * 0.93, glass)
  }
  const pointers = []
  let speed, revs
  function dial(kind, x, y, r, maximum, step) {
    const tach = kind === 'rpm'
    const yellow = modern && tach
    const color = yellow ? '#201d16' : ink
    const factor = tach && !modern ? 0.01 : tach ? 0.001 : 1
    bezel(x, y, r, yellow)
    const red = '#ff341d'
    if (tach) {
      g.beginPath()
      g.arc(x, y, r * 0.847, start + (sweep * config.redline) / maximum, start + sweep)
      g.strokeStyle = yellow ? '#c61b02' : '#c52219'
      g.lineWidth = r * 0.108
      g.stroke()
    }
    const marks = (maximum / step) * 4
    for (let i = 0; i <= marks; i++) {
      const angle = start + (i / marks) * sweep
      const major = i % 4 === 0
      const tint = tach && (i / marks) * maximum >= config.redline ? '#fff' : color
      line(
        g,
        point(x, y, angle, r * 0.89),
        point(x, y, angle, r * (major ? 0.765 : 0.833)),
        major ? 4.5 : 2,
        tint,
      )
      if (major) {
        const [tx, ty] = point(x, y, angle, r * 0.637)
        label(
          g,
          Math.round((factor * i * step) / 4),
          tx,
          ty,
          r * (tach ? 0.167 : 0.154),
          tach && (i / marks) * maximum >= config.redline ? (yellow ? '#b02000' : red) : color,
          700,
        )
      }
    }
    if (!modern)
      label(
        g,
        gto || dino || !tach ? 'VEGLIA' : 'VEGLIA  BORLETTI',
        x,
        y - r * 0.375,
        r * (gto || dino ? 0.115 : 0.083),
        color,
        600,
        sans,
      )
    label(g, tach ? (modern ? 'RPM × 1000' : 'GIRI × 100') : 'km/h', x, y - r * 0.22, r * 0.108, color, 600)
    const pointer = { kind, x, y, r, maximum, begin: start, arc: sweep }
    pointers.push(pointer)
    if (tach) revs = pointer
    else speed = pointer
  }
  function small(x, y, r, name, labels, fraction) {
    bezel(x, y, r)
    const begin = Math.PI * 0.88,
      arc = Math.PI * 1.24
    for (let i = 0; i <= 12; i++) {
      const a = begin + (i / 12) * arc
      line(g, point(x, y, a, r * 0.85), point(x, y, a, r * (i % 3 ? 0.78 : 0.71)), i % 3 ? 1.6 : 3.3, ink)
      if (i % 6 === 0) {
        label(g, labels[i / 6], ...point(x, y, a, r * 0.55), r * 0.225, ink)
      }
    }
    label(g, name, x, y + r * 0.45, r * 0.198, ink)
    pointers.push({ kind: 'aux', x, y, r, fraction, begin, arc })
  }
  const water = (x, y, r) => small(x, y, r, 'ACQUA', ['60', '90', '120'], 0.5)
  const oil = (x, y, r) => small(x, y, r, 'OLIO', ['0', '6', '12'], 'pressure')
  const temp = (x, y, r) => small(x, y, r, '°C OLIO', ['40', '100', '160'], 0.48)
  const fuel = (x, y, r) => small(x, y, r, 'BENZ.', ['0', '½', '1'], 0.76)
  function clock(x, y, r) {
    bezel(x, y, r)
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12
      line(g, point(x, y, a, r * 0.86), point(x, y, a, r * 0.72), 2, ink)
      if (i % 3 === 0) label(g, (i + 3) % 12 || 12, ...point(x, y, a, r * 0.54), r * 0.23)
    }
    line(g, [x, y], point(x, y, 3.72, r * 0.52), 4, needle)
    line(g, [x, y], point(x, y, 5.75, r * 0.77), 3, needle)
    circle(g, x, y, 5, '#888')
  }

  // Each fascia has its own arrangement. Auxiliary temperature, clock,
  // fuel and battery markings are decorative for the fixed test session.
  box(g, 512, 192, W, H, '#090a0b', 0)
  box(g, 512, 192, 1012, 372, metal(192, 450, false), 28)
  box(g, 512, 192, 1000, 360, dino ? metal(192, 470, true) : tr ? '#130f0c' : '#141619', 24)
  let lampX = 512,
    lampY = 61
  switch (id) {
    case '250-gto':
      dial('rpm', 512, 192, 174, 10000, 1000)
      oil(207, 103, 81)
      small(207, 280, 81, 'BENZ.', ['0', '½', '1'], 0.57)
      water(817, 103, 81)
      temp(817, 280, 81)
      lampX = 340
      lampY = 92
      break
    case 'dino-246-gt':
      clock(74, 192, 57)
      dial('speed', 267, 192, 130, 280, 40)
      water(441, 115, 62)
      fuel(441, 270, 62)
      oil(583, 115, 62)
      temp(583, 270, 62)
      dial('rpm', 757, 192, 130, 9000, 1000)
      small(950, 192, 57, 'AMP', ['−', '0', '+'], 0.53)
      break
    case 'testarossa':
      dial('speed', 248, 192, 169, 320, 40)
      oil(512, 104, 78)
      water(512, 280, 78)
      dial('rpm', 776, 192, 169, 10000, 1000)
      lampX = 612
      lampY = 71
      break
    case 'f50':
      fuel(84, 110, 65)
      oil(226, 110, 65)
      temp(84, 266, 65)
      water(226, 266, 65)
      dial('rpm', 460, 192, 158, 10000, 1000)
      dial('speed', 827, 192, 158, 360, 40)
      lampX = 644
      lampY = 86
      break
    case '458-italia':
      box(g, 176, 192, 307, 270, '#030608', 12)
      label(g, 'SPORT', 176, 91, 23, '#ffc52a', 800)
      water(101, 191, 65)
      temp(249, 191, 65)
      for (let i = 0; i < 16; i++) box(g, 63 + i * 15, 292, 11, 14, i < 12 ? '#f2f2f2' : '#313337', 1)
      dial('rpm', 512, 192, 175, 10000, 1000)
      dial('speed', 849, 192, 145, 360, 40)
      lampX = 685
      lampY = 66
      break
    default: // F40
      water(105, 192, 83)
      dial('speed', 348, 192, 154, 360, 40)
      dial('rpm', 676, 192, 154, 10000, 1000)
      small(919, 192, 83, 'TURBO', ['0', '1', '2'], 'boost')
  }
  for (const x of [42, 982])
    for (const y of [44, 340]) {
      circle(g, x, y, 9, '#060606')
      circle(g, x, y, 7, metal(y, 7, false))
      line(g, [x - 4, y + 3], [x + 4, y - 3], 2, '#070707')
    }
  for (const { x, y, r } of pointers) {
    const reflection = g.createLinearGradient(x, y - r, x, y)
    reflection.addColorStop(0, '#ffffff24')
    reflection.addColorStop(1, '#ffffff00')
    circle(g, x, y, r * 0.914, reflection)
  }

  function hand({ kind, x, y, r, begin, arc }, fraction) {
    const angle = begin + arc * Math.min(1, Math.max(0, fraction))
    const width = kind === 'aux' ? 2.9 : 4.6
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.beginPath()
    ctx.moveTo(-r * 0.16, -width)
    ctx.lineTo(r * 0.88, -1.5)
    ctx.lineTo(r * 0.88, 1.5)
    ctx.lineTo(-r * 0.16, width)
    ctx.closePath()
    ctx.fillStyle = modern && kind === 'rpm' ? '#231f1d' : needle
    ctx.fill()
    ctx.restore()
    circle(ctx, x, y, r * 0.113, '#000')
    circle(ctx, x, y, r * 0.085, '#595b5e')
    circle(ctx, x, y, r * 0.068, '#202124')
  }
  function digital(gauge, value, isGear) {
    const { x, y, r } = gauge
    const cy = y + r * 0.37
    const w = r * (isGear ? 0.335 : 0.53)
    box(ctx, x, cy, w + 4, r * 0.33 + 4, '#636262')
    box(ctx, x, cy, w, r * 0.33, '#050505')
    label(ctx, value, x, cy + 1, r * (isGear ? 0.288 : 0.244), modern ? '#fff' : tr ? ink : '#ffcf88', 700)
  }
  let last
  function draw(car) {
    const rpm = Math.round(car.rpm / 10) * 10
    const velocity = Math.round(Math.abs(car.speed) * 3.6)
    const boost = Math.round((car.boost || 0) * 90)
    const shift = car.gear > 0 && car.gear < config.gears && rpm >= car.redline * 0.923
    if (
      last &&
      last.rpm === rpm &&
      last.velocity === velocity &&
      last.boost === boost &&
      last.gear === car.gear &&
      last.shift === shift
    )
      return false
    last = { rpm, velocity, boost, gear: car.gear, shift }
    ctx.drawImage(face, 0, 0)
    for (const gauge of pointers) {
      const f =
        gauge.kind === 'speed'
          ? velocity / gauge.maximum
          : gauge.kind === 'rpm'
            ? rpm / gauge.maximum
            : gauge.fraction === 'pressure'
              ? 0.18 + (0.4 * rpm) / car.redline
              : gauge.fraction === 'boost'
                ? 0.36 + 0.0058 * boost
                : gauge.fraction
      hand(gauge, f)
    }
    digital(revs, car.gear < 0 ? 'R' : car.gear, true)
    if (speed) digital(speed, velocity, false)
    else {
      box(ctx, 512, 316, 120, 36, '#070708')
      label(ctx, velocity + ' km/h', 512, 317, 23, ink)
    }
    circle(ctx, lampX, lampY, 17, '#070708')
    circle(ctx, lampX, lampY, 13, shift ? '#ff3413' : '#4b100d')
    circle(ctx, lampX - 3, lampY - 4, 5, shift ? '#fff2ab' : '#96382a')
    if (shift) {
      const glow = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, 43)
      glow.addColorStop(0, '#ff87328c')
      glow.addColorStop(1, '#ff250000')
      circle(ctx, lampX, lampY, 43, glow)
    }
    return true
  }
  return { canvas, draw }
}
