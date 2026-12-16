// Exercise the committed static build at its actual Pages subpath.
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { track } from '../src/track.js'
import { createCar, stepCar } from '../src/physics.js'
import { cars } from '../src/cars.js'
import { driver } from './physics-driver.mjs'

const remote = process.env.PROVA_URL
const types = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname.slice('/Ferrari/'.length) || 'index.html'
  if (
    !url.pathname.startsWith('/Ferrari/') ||
    !path.match(/^(public\/|build\/|index\.html$|sw\.js$|manifest\.webmanifest$)/)
  )
    return res.writeHead(404).end()
  try {
    const data = await readFile(path)
    res
      .writeHead(200, { 'Content-Type': types[path.split('.').at(-1)] || 'application/octet-stream' })
      .end(data)
  } catch {
    res.writeHead(404).end()
  }
})
if (!remote) await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = remote || 'http://127.0.0.1:' + server.address().port + '/Ferrari/'
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
function observe(page) {
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url() + ': ' + r.status())
  })
  page.on('requestfailed', (r) => console.log('Network failure', r.url(), r.failure()))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300) + ' ' + m.location().url)
  })
}
async function installed(page) {
  await page.goto(url)
  await page.waitForSelector('#lineup button')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys()
    const store = await caches.open(keys.find((s) => s.startsWith('prova:')))
    return (await store.keys()).length
  })
  assert(cached > 30)
  await page.context().setOffline(true)
  await page.reload()
  await page.waitForSelector('#lineup button')
  assert.equal(await page.locator('.tile').count(), 6)
  console.log('Offline boot with', cached, 'cached files')
}
const photo = async (page, name) => {
  if (process.env.PROVA_SHOTS) await page.screenshot({ path: 'tmp/' + name + '.jpg', quality: 94 })
}
async function exercise() {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  observe(page)
  await installed(page)
  await page.evaluate(() => document.fonts.ready)
  await photo(page, 'release')
  for (let i = 0; i < 6; i++) {
    await page.locator('.tile').nth(i).click()
    assert.equal(await page.locator('#model').textContent(), cars[i].name)
  }
  await page.click('#archive')
  await page.waitForSelector('#result .record')
  assert.equal(await page.locator('#result .record').count(), 507)
  await page.selectOption('#category', 'Driveable')
  assert.equal(await page.locator('#result .record').count(), 6)
  await page.fill('#query', 'F40')
  await page.locator('#result button').click()
  await page.click('#setup')
  await page.check('#mod0')
  await page.click('#apply')
  assert.match(await page.innerText('#power'), /590/)
  await page.click('#inspect')
  await page.click('[title="Giallo Modena"]')
  await page.mouse.move(520, 420)
  await page.mouse.down()
  await page.mouse.move(730, 410)
  await page.mouse.up()
  await page.click('#fromView')
  await page.waitForSelector('#cockpit:visible')
  await page.keyboard.down('w')
  await page.waitForFunction(() => Number(document.querySelector('#velocity').innerText) > 15)
  await page.keyboard.down('a')
  await page.waitForTimeout(350)
  await page.keyboard.up('a')
  await page.keyboard.up('w')
  await page.keyboard.press('r')
  await page.waitForFunction(() => document.querySelector('#delta').innerText.includes('Invalid'))
  await page.keyboard.press('Escape')
  await page.click('#restart')
  await page.waitForSelector('#brief:visible')
  await page.keyboard.press('Escape')
  await page.click('#leave')
  await page.click('#setup')
  await page.click('#stock')
  await page.click('#apply')
  assert.match(await page.innerText('#power'), /478/)
  await page.click('#settings')
  await page.check('#manual')
  await page.selectOption('#camera', '3')
  await page.click('#done')
  for (let i = 0; i < 6; i++) {
    await page.locator('.tile').nth(i).click()
    await page.click('#drive')
    await page.waitForSelector('#cockpit:visible')
    await page.keyboard.down('w')
    await page.waitForFunction(() => Number(document.querySelector('#velocity').innerText) > 6)
    await page.keyboard.up('w')
    await page.keyboard.press('e')
    await page.waitForFunction(() => document.querySelector('#gear').textContent === '2')
    if (i === 0 || i === 5) await photo(page, 'cluster' + i)
    await page.keyboard.press('c')
    await page.waitForSelector('#rev:visible')
    if (i === 1) await photo(page, 'track')
    await page.click('#pause')
    await page.click('#leave')
    if (i < 5) {
      await page.click('#settings')
      await page.selectOption('#camera', '3')
      await page.click('#done')
    }
  }
  console.log('Garage, archive, mods, paint, camera, controls, all six cars offline OK')
  await page.close()
}
async function phone() {
  const page = await browser.newPage({
    viewport: { width: 360, height: 640 },
    isMobile: true,
    hasTouch: true,
  })
  observe(page)
  await page.goto(url)
  await page.tap('#settings')
  await page.selectOption('#camera', '3')
  await page.check('#manual')
  await page.tap('#done')
  await page.tap('#drive')
  await page.waitForSelector('#cockpit:visible')
  const box = await page.locator('[data-key="KeyW"]').boundingBox()
  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: box.x + 8, y: box.y + 12 }],
  })
  await page.waitForFunction(() => Number(document.querySelector('#velocity').innerText) > 10)
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await photo(page, 'phone')
  await page.tap('#pause')
  await page.tap('#recover')
  await page.waitForFunction(() => document.querySelector('#delta').innerText.includes('Invalid'))
  await page.tap('#pause')
  await page.tap('#leave')
  console.log('Touch drive and reset OK')
  await page.close()
}
// Make repeatable keypresses from a separate copy of the simulation. The
// game is only operated through DOM controls, key events and the frame clock.
function commands(config) {
  const car = createCar(config),
    keys = []
  let prev = 0
  for (let n = 0; n < 1500; n++) {
    const input = driver(car, track)
    keys.push([input.throttle, input.brake, input.steer < 0, input.steer > 0])
    for (let j = 0; j < 15; j++) {
      const road = track.nearest(car.x, car.z)
      stepCar(car, input, 1 / 120, 'road', road.pitch * Math.cos(car.heading - road.heading))
      if (prev > 2900 && road.s < 100) return keys
      prev = road.s
    }
  }
  throw Error('No lap')
}
async function fullLap() {
  const page = await browser.newPage({ viewport: { width: 480, height: 300 } })
  observe(page)
  await page.goto(url)
  await page.click('#settings')
  await page.selectOption('#quality', '0')
  await page.uncheck('#audio')
  await page.click('#done')
  for (const car of [cars[0], cars[5]]) {
    await page.locator('.tile').nth(cars.indexOf(car)).click()
    const keys = commands(car)
    await page.evaluate(() => {
      const frames = new Map()
      let now = performance.now(),
        token = 0
      const old = [requestAnimationFrame, cancelAnimationFrame, performance.now]
      window.requestAnimationFrame = (f) => {
        frames.set(++token, f)
        return token
      }
      window.cancelAnimationFrame = (id) => frames.delete(id)
      performance.now = () => now
      window.advance = () => {
        now += 125
        const callbacks = [...frames.values()]
        frames.clear()
        callbacks.forEach((f) => f(now))
      }
      window.restore = () => {
        ;[window.requestAnimationFrame, window.cancelAnimationFrame, performance.now] = old
      }
      document.getElementById('drive').click()
    })
    await page.waitForFunction(() => !document.getElementById('cockpit').hidden, null, { polling: 100 })
    const result = await page.evaluate(async (keys) => {
      const buttons = ['KeyW', 'KeyS', 'KeyA', 'KeyD']
      let prior = []
      for (const [i, command] of keys.entries()) {
        command.forEach((down, j) => {
          if (prior[j] !== down)
            window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: buttons[j] }))
        })
        prior = command
        window.advance()
        if (i % 45 === 0) await new Promise((r) => setTimeout(r, 1))
      }
      const best = document.getElementById('best').textContent
      document.getElementById('pause').click()
      window.restore()
      return best
    }, keys)
    assert.match(result, /^\d+:\d\d\.\d{3}$/)
    console.log(car.name, 'browser lap', result)
    await page.click('#leave')
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.reload()
  await page.click('#board')
  await page.click('#compare')
  assert.equal(await page.locator('#chart polyline').count(), 2)
  await page.click('#chart')
  await photo(page, 'lap-comparison')
  await page.click('#returnBoard')
  await page.locator('[data-load]').first().click()
  await page.close()
}
try {
  if (process.argv.includes('--lap')) await fullLap()
  else {
    await exercise()
    await phone()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
