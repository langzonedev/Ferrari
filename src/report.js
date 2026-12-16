import './report.css'

// Compare at equal distances. A time-aligned chart puts the two cars on
// different bends after just a few seconds.
export function telemetry(host, rows, cars, clock, back) {
  const $ = (s) => host.querySelector(s)
  const options = rows
    .map((r, i) => {
      const c = cars.find((c) => c.id === r.id)
      const mods = c.mods
        .filter((_, j) => r.mask & (1 << j))
        .map((m) => m[0])
        .join(' + ')
      return '<option value="' + i + '">' + c.name + ' · ' + (mods || 'Stock') + '</option>'
    })
    .join('')
  const compare = rows.length > 1
  host.innerHTML =
    '<div class="traces"><select aria-label="First lap">' +
    options +
    '</select>' +
    (compare ? '<select aria-label="Second lap">' + options + '</select>' : '') +
    '</div><div id="details"></div><div id="chart"></div><div class="scrub"><span>Start</span><input aria-label="Distance in metres" type="range" min="0" max="3000" step="25" value="1000"><span>3 km</span></div><div id="readout"></div>' +
    '<div id="sectors"></div>' +
    (compare ? '' : '<p>Save a clean lap with a different setup or car to overlay a second trace.</p>') +
    '<button id="returnBoard" class="secondary">Back to lap board</button>'
  $('#returnBoard').onclick = back
  const selectors = Array.from(host.querySelectorAll('select'))
  if (compare) selectors[1].value = '1'
  const range = $('input')
  function draw() {
    const laps = selectors.map((s) => rows[s.value])
    const x = (i) => 41 + i * 5.35
    const scale = Math.ceil(Math.max(...laps.map((lap) => lap.trace.peak)) / 50) * 50
    const y = (v) => 162 - (151 * v) / scale
    const labels = laps.map(
      (lap, i) =>
        '<div><strong>' +
        clock(lap.time) +
        '</strong><br>' +
        (lap.trace.rolling ? 'Rolling start' : 'Standing start') +
        ' · ' +
        Math.round(lap.trace.peak) +
        ' km/h peak · ' +
        lap.trace.g.toFixed(2) +
        ' g lateral</div>',
    )
    $('#details').innerHTML = labels.join('')
    let svg =
      '<svg viewBox="0 0 690 176" role="img" aria-label="Speed in kilometres per hour against distance">'
    for (let speed = 0; speed <= scale; speed += 50)
      svg +=
        '<text x="30" y="' +
        (y(speed) + 4) +
        '" fill="#aaa" font-size="12" text-anchor="end">' +
        speed +
        '</text><path d="M41 ' +
        y(speed) +
        'H683" stroke="#ffffff1d"/>'
    laps.forEach((lap, i) => {
      const points = lap.trace.speeds.map((v, j) => x(j) + ',' + y(v)).join(' ')
      svg +=
        '<polyline points="' +
        points +
        '" stroke="' +
        (i ? '#71d1ff' : '#ff5450') +
        '" stroke-width="2.6" fill="none"/>'
    })
    $('#chart').innerHTML =
      svg + '<path id="ruler" stroke="white" stroke-width="1.5" stroke-dasharray="3 3"/></svg>'
    range.oninput = () => {
      const j = range.value / 25
      $('#ruler').setAttribute('d', 'M' + x(j) + ' 6V165')
      $('#readout').innerHTML =
        '<span>' +
        range.value +
        ' m</span>' +
        laps.map((lap) => '<b>' + lap.trace.speeds[j] + ' km/h</b>').join('')
    }
    range.oninput()
    $('#sectors').innerHTML = [0, 1, 2]
      .map((k) => {
        const splits = laps.map((lap) => lap.splits[10 * k + 9] - (lap.splits[10 * k - 1] || 0))
        return (
          '<div><span>Sector ' +
          (k + 1) +
          '</span>' +
          splits.map((t) => '<b>' + t.toFixed(3) + ' s</b>').join('') +
          '</div>'
        )
      })
      .join('')
  }
  selectors.forEach((s) => (s.onchange = draw))
  $('#chart').onpointerdown = (e) => {
    const r = $('#chart').getBoundingClientRect()
    range.value = ((((e.clientX - r.left) * 690) / r.width - 41) / 642) * 3000
    range.oninput()
  }
  draw()
}
