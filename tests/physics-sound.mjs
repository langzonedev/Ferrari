// Optional browser test. Offline rendering uses no speakers or microphone.
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'

const browser = await chromium.launch(existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.route('https://audio.test/**', async (route) => {
    const file = new URL(route.request().url()).pathname.slice(1)
    if (!file) return route.fulfill({ body: '<!doctype html>', contentType: 'text/html' })
    if (!['audio.js', 'cars.js', 'physics.js'].includes(file)) return route.abort()
    const body = await readFile(new URL('../src/' + file, import.meta.url))
    return route.fulfill({ body, contentType: 'application/javascript' })
  })
  await page.goto('https://audio.test/')
  const results = await page.evaluate(async () => {
    const { EngineAudio } = await import('/audio.js')
    const { cars } = await import('/cars.js')
    const { createCar, stepCar } = await import('/physics.js')
    const output = []
    for (const config of cars) {
      const sampleRate = 44100
      const context = new OfflineAudioContext(2, 9 * sampleRate, sampleRate)
      // Schedule parameter automation in advance, before rendering the graph.
      let time = 0
      Object.defineProperty(context, 'currentTime', { get: () => time })
      const car = createCar(config)
      const audio = new EngineAudio()
      audio.ctx = context
      audio.start()
      for (let tick = 0; tick < 9 * 120; tick++) {
        time = tick / 120
        const input =
          time < 1
            ? {}
            : time < 6
              ? { throttle: 1 }
              : time < 7
                ? { steer: 1, brake: 1 }
                : { steer: 1, handbrake: true }
        stepCar(car, input, 1 / 120, time > 8 ? 'gravel' : 'road')
        if (tick % 2 === 0) audio.update(car)
      }
      const buffer = await context.startRendering()
      const samples = buffer.getChannelData(0)
      const rms = (second) => {
        let energy = 0
        for (let i = second * sampleRate; i < (second + 1) * sampleRate; i++) {
          energy += samples[i] ** 2
        }
        return Math.sqrt(energy / sampleRate)
      }
      let peak = 0
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
      output.push({ car: config.name, idle: rms(0), load: rms(4), offroad: rms(8), peak })
    }
    return output
  })
  console.table(results)
  for (const { car, idle, load, offroad, peak } of results) {
    assert.ok(peak < 0.95 && load > idle && idle > 0.001 && offroad > 0.001, car)
  }
} finally {
  await browser.close()
}
