import './style.css'
import './hud.css'
import { telemetry } from './report.js'
import {
  createIcons,
  Volume2,
  VolumeX,
  Gamepad2,
  Settings,
  ArrowRight,
  ArrowLeft,
  SlidersHorizontal,
  Rotate3d,
  Check,
  X,
  Pause,
  ChevronLeft,
  ChevronRight,
  MoveHorizontal,
} from 'lucide'
import { cars, paints, configure } from './cars.js'
import { EngineAudio } from './audio.js'

const $ = (id) => document.getElementById(id)
const icons = () =>
  createIcons({
    icons: {
      Volume2,
      VolumeX,
      Gamepad2,
      Settings,
      ArrowRight,
      ArrowLeft,
      SlidersHorizontal,
      Rotate3d,
      Check,
      X,
      Pause,
      ChevronLeft,
      ChevronRight,
      MoveHorizontal,
    },
  })
document.body.style.setProperty(
  '--room',
  'url("' + new URL('./public/garage.webp', document.baseURI).href + '")',
)
const audio = new EngineAudio()
const dialog = $('dialog'),
  content = $('content'),
  canvas = $('scene')
const read = (key, def) => {
  try {
    return JSON.parse(localStorage.getItem('prova.v1.' + key)) ?? def
  } catch {
    return def
  }
}
const save = (key, obj) => {
  try {
    localStorage.setItem('prova.v1.' + key, JSON.stringify(obj))
  } catch {}
}
const prefs = read('settings', { sound: true, manual: false, camera: 0, line: true, map: true, quality: 1 })
const tune = read('tune', {}),
  paint = read('paint', {}),
  records = read('times', {})
let current = cars[0],
  mode = 'garage',
  renderer,
  room,
  drive,
  yaw = 1,
  elevation = 0.158,
  zoom = 1,
  drag = null,
  install
const mask = () => tune[current.id] || 0
const finish = () => paint[current.id] ?? current.paint
const config = () => configure(current, mask())
const recordId = () => current.id + '-' + mask()
const reference = () => records[recordId()]
const pad = (x) => String(x).padStart(2, '0')
function clock(t) {
  if (t == null) return '–:––.–––'
  const ms = Math.round(t * 1000)
  return (
    Math.floor(ms / 60000) +
    ':' +
    pad(Math.floor(ms / 1000) % 60) +
    '.' +
    String(ms % 1000).padStart(3, '0')
  )
}
function lapDone(lap) {
  if (!lap.valid || reference()?.time <= lap.time) return false
  records[recordId()] = {
    id: current.id,
    mask: mask(),
    time: lap.time,
    splits: lap.splits,
    trace: lap.trace,
  }
  save('times', records)
  return true
}
function modal(title, html, wide = false) {
  $('heading').textContent = title
  content.innerHTML = html
  content.scrollTop = 0
  dialog.classList.toggle('wide', wide)
  if (!dialog.open) dialog.showModal()
}
function dismiss() {
  dialog.close()
  if (mode === 'paused') resume()
}
$('close').onclick = dismiss
dialog.oncancel = (e) => {
  e.preventDefault()
  dismiss()
}
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return
  const r = dialog.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dismiss()
})
function sound(enabled) {
  prefs.sound = enabled
  save('settings', prefs)
  audio.mute(!enabled)
  $('sound').title = enabled ? 'Mute sound' : 'Enable sound'
  $('sound').setAttribute('aria-label', $('sound').title)
  $('sound').innerHTML = '<i data-lucide="' + (enabled ? 'volume-2' : 'volume-x') + '"></i>'
  icons()
}
$('sound').onclick = () => sound(!prefs.sound)

function select(car) {
  current = car
  const selected = config()
  $('year').textContent = car.year
  $('model').textContent = car.name
  $('model').className = car.name.length > 9 ? 'long xlong' : car.name.length > 4 ? 'long' : ''
  $('engine').textContent =
    (selected.turbo && !car.turbo ? car.engine.replace('flat-12', 'twin-turbo flat-12') : car.engine) +
    (mask() ? ' · Modified' : '')
  $('power').innerHTML = selected.power + ' <em>CV</em>'
  $('speed').innerHTML =
    (selected.over && !selected.finalDrive ? '&gt;' : '') +
    Math.round(selected.topSpeed / (selected.finalDrive || 1)) +
    ' <em>km/h</em>'
  $('weight').innerHTML = selected.weight.toLocaleString('en-US') + ' <em>kg</em>'
  $('setup').classList.toggle('modified', !!mask())
  const i = cars.indexOf(car)
  Array.from($('lineup').children).forEach((tile, j) => {
    tile.setAttribute('aria-pressed', String(i === j))
    $('portrait').children[j].style.opacity = i === j ? 1 : 0
  })
  $('lineup').children[i].scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' })
}
cars.forEach((car) => {
  const tile = document.createElement('button')
  tile.className = 'tile'
  tile.innerHTML =
    '<i data-lucide="check"></i><img alt="" src="./public/thumbs/' +
    car.id +
    '.webp"><div class="label"><strong>' +
    car.name +
    '</strong><span>' +
    car.year +
    '</span></div>'
  tile.onclick = () => select(car)
  $('lineup').append(tile)
  const image = new Image()
  image.alt = car.year + ' Ferrari ' + car.name
  image.src = './public/portraits/' + car.id + '.webp'
  image.style.opacity = 0
  $('portrait').append(image)
})
select(current)
sound(prefs.sound)

function toggle(id, checked, label, detail = '') {
  return (
    '<label class="choice"><div><b>' +
    label +
    '</b>' +
    (detail ? '<span>' + detail + '</span>' : '') +
    '</div><input id="' +
    id +
    '" type="checkbox" ' +
    (checked ? 'checked' : '') +
    '></label>'
  )
}
$('setup').onclick = () => {
  let chosen = mask()
  modal(
    current.name + ' setup',
    '<p>' +
      current.story +
      '</p><div class="tag">Period-inspired modifications</div>' +
      current.mods.map(([name, info], i) => toggle('mod' + i, chosen & (1 << i), name, info)).join('') +
      '<div class="row" id="setupstats"></div><div class="note">Simulated upgrades. Figures for modified cars are estimates. Paint is available in 3D view.</div>' +
      '<button id="apply" class="primary">Apply setup</button><button class="secondary" id="stock">Restore stock setup</button>',
  )
  const stats = () => {
    const c = configure(current, chosen)
    $('setupstats').innerHTML =
      '<b>' + c.power + ' CV</b> <span>' + c.weight + ' kg dry</span><span>' + c.gears + ' gears</span>'
  }
  current.mods.forEach(
    (_, i) =>
      ($('mod' + i).onchange = () => {
        chosen ^= 1 << i
        stats()
      }),
  )
  $('stock').onclick = () => {
    chosen = 0
    current.mods.forEach((_, i) => ($('mod' + i).checked = false))
    stats()
  }
  $('apply').onclick = () => {
    tune[current.id] = chosen
    save('tune', tune)
    select(current)
    dismiss()
  }
  stats()
}
$('keys').onclick = () => {
  const actions = [
    ['Accelerate', 'W', '↑'],
    ['Brake, hold to reverse', 'S', '↓'],
    ['Steer', 'A D', '← →'],
    ['Handbrake', 'Space'],
    ['Manual shift down / up', 'Q E'],
    ['Change camera', 'C'],
    ['Reset to circuit', 'R'],
    ['Sound', 'M'],
    ['Pause', 'Esc', 'P'],
  ]
  modal(
    'Controls',
    '<p>Use WASD or the arrow keys. The timer starts when you move. Keep the car on the asphalt or kerbs for a clean lap.</p>' +
      actions
        .map(
          ([label, ...keys]) =>
            '<div class="row">' +
            label +
            ' <span>' +
            keys.map((k) => '<kbd>' + k + '</kbd>').join(' or ') +
            '</span></div>',
        )
        .join('') +
      '<div class="note">On a touchscreen, hold the pedals and steering buttons. Change camera or gearbox in Settings.</div>',
  )
}
const selectBox = (id, label, options) =>
  '<label class="row">' +
  label +
  '<select id="' +
  id +
  '">' +
  options
    .map(
      (v, i) => '<option value="' + i + '" ' + (prefs[id] === i ? 'selected' : '') + '>' + v + '</option>',
    )
    .join('') +
  '</select></label>'
function settings() {
  modal(
    'Settings',
    selectBox('camera', 'Camera', ['Chase', 'Wide chase', 'Bonnet', 'Cockpit']) +
      selectBox('quality', 'Graphics', ['Performance', 'Balanced', 'High']) +
      toggle('manual', prefs.manual, 'Manual gears', 'Use Q and E to change gear.') +
      toggle('line', prefs.line, 'Braking guide', 'Follow the markers. Red means slow down.') +
      toggle('map', prefs.map, 'Circuit map') +
      toggle('audio', prefs.sound, 'Engine sound') +
      (install ? '<button id="install" class="secondary">Install Prova</button>' : '') +
      '<div class="note">Independent fan game. No affiliation with Ferrari. Garage portraits show the original paint. Setups and lap records are saved in this browser.</div>' +
      '<button class="primary" id="done">Done</button>',
  )
  for (const id of ['manual', 'line', 'map', 'camera', 'quality'])
    $(id).onchange = (e) => {
      prefs[id] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value)
      save('settings', prefs)
    }
  $('audio').onchange = (e) => sound(e.target.checked)
  if ($('install'))
    $('install').onclick = async () => {
      await install.prompt()
      install = null
      $('install')?.remove()
    }
  $('done').onclick = dismiss
}
$('settings').onclick = settings
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  install = e
})
$('board').onclick = () => {
  const rows = Object.values(records).sort((a, b) => a.time - b.time)
  modal(
    'Lap board',
    '<p>Pista di Modena · 3.00 km<br>Fastest clean lap for each car and setup on this device.</p>' +
      (rows.length
        ? rows
            .map((rec) => {
              const c = cars.find((c) => c.id === rec.id)
              const mods = c.mods
                .filter((_, i) => rec.mask & (1 << i))
                .map((m) => m[0])
                .join(', ')
              return (
                '<div class="record lap"><b>' +
                c.name +
                '</b><span class="extra">' +
                (mods || 'Stock') +
                '</span><b>' +
                clock(rec.time) +
                '</b><button data-load="' +
                recordIdFor(rec) +
                '">Load setup</button></div>'
              )
            })
            .join('')
        : '<div class="row">No clean laps yet.</div>') +
      (rows.length ? '<button class="secondary" id="compare">Compare telemetry</button>' : '') +
      '<button class="primary" id="boardDrive">Test drive ' +
      current.name +
      '</button>',
    true,
  )
  function recordIdFor(r) {
    return r.id + '-' + r.mask
  }
  content.querySelectorAll('[data-load]').forEach(
    (button) =>
      (button.onclick = () => {
        const r = records[button.dataset.load]
        tune[r.id] = r.mask
        save('tune', tune)
        select(cars.find((c) => c.id === r.id))
        dismiss()
      }),
  )
  if (rows.length) $('compare').onclick = () => report(rows)
  $('boardDrive').onclick = start
}
function report(rows) {
  modal('Lap comparison', '', true)
  telemetry(content, rows, cars, clock, () => $('board').click())
}
let archive
const safe = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
$('archive').onclick = async () => {
  modal(
    'Ferrari catalogue',
    '<div class="search"><input type="search" id="query" placeholder="Search cars" aria-label="Search models"><select id="category" aria-label="Category"><option>All cars</option><option>Driveable</option><option>Road</option><option>Race</option><option>F1</option></select></div><div id="count" class="note">Opening catalogue…</div><div id="result"></div>',
    true,
  )
  $('query').focus()
  try {
    archive ??= await fetch('./public/catalogue.json').then((r) => r.json())
  } catch {
    if ($('count')) $('count').textContent = 'Catalogue unavailable. Try again when connected.'
    return
  }
  if (!$('query')) return
  function search() {
    const normal = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
    const q = normal($('query').value),
      cat = $('category').value
    const playable = (id) => cars.find((c) => c.id === id)
    const matches = archive.filter(
      (c) =>
        (cat === 'All cars' || cat === c.category || (cat === 'Driveable' && playable(c.id))) &&
        normal([c.name, c.year, c.engine].join(' ')).includes(q),
    )
    $('count').textContent =
      matches.length +
      ' of ' +
      archive.length +
      ' entries · ' +
      cars.length +
      ' driveable cars · Unverified values shown as dashes.'
    $('result').innerHTML =
      matches
        .map(
          (c) =>
            '<div class="record"><span>' +
            c.year +
            '</span><b>' +
            safe(c.name) +
            '<br><small>' +
            safe(c.category) +
            ' · ' +
            safe(c.engine || '–') +
            '</small></b><span class="extra">' +
            (c.power ? c.power + ' CV' : '–') +
            '</span><span class="extra">' +
            (c.speed ? (c.over ? '&gt;' : '') + c.speed + ' km/h' : '–') +
            '</span><a target="_blank" rel="noopener noreferrer" href="' +
            safe(c.url) +
            '">Source ↗</a>' +
            (playable(c.id)
              ? '<button data-car="' + c.id + '">Select</button>'
              : '<small>Archive</small>') +
            '</div>',
        )
        .join('') || '<p>No matching models.</p>'
    $('result').scrollTop = 0
  }
  $('result').onclick = (e) => {
    if (e.target.dataset.car) {
      select(playableCar(e.target.dataset.car))
      dismiss()
    }
  }
  function playableCar(id) {
    return cars.find((c) => c.id === id)
  }
  $('query').oninput = search
  $('category').onchange = search
  search()
}

function setMode(next) {
  mode = next
  $('garage').hidden = next !== 'garage'
  $('viewer').hidden = next !== 'viewer'
  $('cockpit').hidden = next !== 'driving' && next !== 'paused'
  canvas.hidden = next === 'garage'
}
function resize() {
  if (!renderer) return
  const max = [1150, 1850, 2750][prefs.quality]
  const scale = Math.min(devicePixelRatio, max / Math.max(innerWidth, innerHeight))
  renderer.setSize(Math.floor(innerWidth * scale), Math.floor(innerHeight * scale), false)
  if (mode === 'viewer') room.draw(yaw, elevation, zoom)
  if (mode === 'driving') drive.resize()
}
window.addEventListener('resize', resize)
async function load(destination) {
  dialog.close()
  $('loadText').textContent = destination === 'viewer' ? 'Opening 3D view…' : 'Preparing the circuit…'
  $('loading').hidden = false
  try {
    if (!renderer) {
      const { createRenderer, studio } = await import('./studio.js')
      renderer = createRenderer(canvas)
      room = studio(renderer)
    }
    if (destination === 'driving' && !drive) {
      const { session } = await import('./drive.js')
      drive = session({
        renderer,
        prefs,
        audio,
        reference,
        lapDone,
        clock,
        pause,
        saveCamera: () => save('settings', prefs),
      })
    }
    await room.ready
    const mesh = room.select(current, finish())
    if (destination === 'driving') {
      await drive.start(config(), mesh)
      setMode('driving')
    } else {
      yaw = 0.935
      elevation = 0.137
      zoom = 0.83
      $('showName').textContent = current.name
      updatePaint()
      setMode('viewer')
    }
    resize()
    if (destination === 'driving') drive.run()
  } catch (err) {
    console.error(err)
    garage()
    modal(
      'Couldn’t open 3D',
      '<p>Check that WebGL 2 and hardware acceleration are enabled. If this is your first visit, stay online until the game finishes loading.</p>',
    )
  } finally {
    $('loading').hidden = true
  }
}
function updatePaint() {
  $('colourName').textContent = paints[finish()][0]
  Array.from($('colours').children).forEach((btn, i) => btn.setAttribute('aria-pressed', i === finish()))
}
paints.forEach(([name, hex], i) => {
  const btn = document.createElement('button')
  btn.title = name
  btn.setAttribute('aria-label', name)
  btn.style.setProperty('--paint', '#' + hex.toString(16).padStart(6, '0'))
  btn.onclick = () => {
    paint[current.id] = i
    save('paint', paint)
    updatePaint()
    room.select(current, i)
    room.draw(yaw, elevation, zoom)
  }
  $('colours').append(btn)
})
$('inspect').onclick = () => load('viewer')
canvas.onpointerdown = (e) => {
  if (mode !== 'viewer') return
  drag = [e.clientX, e.clientY]
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  if (!drag || mode !== 'viewer') return
  yaw -= (e.clientX - drag[0]) * 0.009
  elevation = Math.min(0.71, Math.max(-0.015, elevation + (e.clientY - drag[1]) * 0.002))
  drag = [e.clientX, e.clientY]
  room.draw(yaw, elevation, zoom)
}
canvas.onlostpointercapture = () => (drag = null)
canvas.onwheel = (e) => {
  if (mode !== 'viewer') return
  zoom = Math.min(1.3, Math.max(0.54, zoom - e.deltaY * 0.00055))
  room.draw(yaw, elevation, zoom)
}
function garage() {
  drive?.leave()
  audio.stop()
  dialog.close()
  setMode('garage')
  select(current)
}
function start() {
  if (!$('loading').hidden) return
  audio.start()
  load('driving')
}
function pause() {
  if (mode !== 'driving') return
  drive.stop()
  audio.stop()
  setMode('paused')
  modal(
    'Paused',
    '<div class="tag">' +
      current.name +
      ' · Pista di Modena</div><p>' +
      drive.summary() +
      '</p><button id="resume" class="primary">Resume</button><button class="secondary" id="recover">Reset to circuit</button><button class="secondary" id="restart">Restart session</button><button class="secondary" id="adjust">Settings</button><button class="secondary" id="leave">Return to garage</button>',
  )
  $('resume').onclick = resume
  $('recover').onclick = () => {
    drive.recover()
    resume()
  }
  $('restart').onclick = start
  $('leave').onclick = garage
  $('adjust').onclick = settings
}
function resume() {
  dialog.close()
  setMode('driving')
  resize()
  audio.start()
  drive.run()
}
$('back').onclick = garage
$('home').onclick = garage
$('drive').onclick = start
$('fromView').onclick = start
$('pause').onclick = pause
window.addEventListener('keydown', (e) => {
  if (dialog.open || !$('loading').hidden || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.code === 'KeyM' && !e.repeat) sound(!prefs.sound)
  if (mode === 'garage') {
    const shift = ['ArrowLeft', 'KeyA'].includes(e.code)
      ? -1
      : ['ArrowRight', 'KeyD'].includes(e.code)
        ? 1
        : 0
    if (shift) {
      e.preventDefault()
      select(cars[(cars.indexOf(current) + shift + cars.length) % cars.length])
    }
    if (
      e.code === 'Enter' &&
      (e.target === document.body || e.target.classList.contains('tile')) &&
      !e.repeat
    ) {
      e.preventDefault()
      start()
    }
  } else if (mode === 'viewer' && e.code === 'Escape') garage()
  else if (mode === 'driving') {
    if (['Escape', 'KeyP'].includes(e.code) && !e.repeat) {
      e.preventDefault()
      pause()
    } else drive.key(e)
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('blur', pause)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(console.error)
}
