// Deterministic offline build. Each row represents a model or named variant.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { cars } from '../src/cars.js'

const references = {
  rosso: 'https://rossoautomobili.com/pages/ferrari-list',
  made: 'https://made-in-maranello.fr/en/models/comparison',
  '125c': 'https://en.wikipedia.org/wiki/Ferrari_125_C',
  166: 'https://it.wikipedia.org/wiki/Ferrari_166_MM',
  california:
    'https://www.carcollectorinternational.com/research/buyers-guides/ferrari/250-gt-california-spider',
  '365gtc':
    'https://www.adac.de/rund-ums-fahrzeug/autokatalog/marken-modelle/ferrari/365-gtc-4/1generation/350338/',
  '330gts': 'https://www.privategarage.com/Sotheby%27scatalogMI0250_Ferrari.pdf#page=128',
  ppg: 'https://www.forza-mag.com/issues/225/articles/stranger-in-a-strange-land',
  millechili: 'https://www.wired.com/2007/12/the-millechili/',
  calt: 'https://xr793.com/wp-content/uploads/2022/01/2014-Ferrari-California.pdf#page=71',
  testarossa:
    'https://sbraceengineering.co.uk/ferrari-specialists/ferrari-models-1980-to-1989/ferrari-testarossa/',
  412: 'https://made-in-maranello.fr/en/model/ferrari-412',
  f40lm: 'https://it.wikipedia.org/wiki/Ferrari_F40#F40_Competizione',
  '512tr': 'https://www.fantasycars.com/ferrari/512-tr',
  456: 'https://www.sportwagen.de/marken/ferrari/456/',
  flat12: 'https://www.ferrarimotorcarsales.com/models/ferrari/ferrari-model-ferrari-ferrari-testarossa',
  '488ch': 'https://classicandcompetitioncar.com/wp-content/uploads/2020/04/CCC76-January-2017.pdf#page=8',
  '499p': 'https://www.fiawec.com/en/news/la-ferrari-499p/7470',
  '488gt':
    'https://www.quattroruote.it/news/nuovi-modelli/2020/11/25/ferrari_488_gt_modificata_corse_motore_potenza_caratteristiche_immagini_video.html',
  '499pm': 'https://cdn.ferrari.com/cms/network/media/pdf/Ferrari_499P_Modificata_it.pdf#page=5',
  sf90xx:
    'https://cdn.ferrari.com/cms/network/media/pdf/CS_SF90XXStradale_SF90XXSpider_ita_new.pdf#page=11',
  '296s': 'https://cdn.ferrari.com/cms/network/media/pdf/CS_296_Speciale_gbr.pdf',
  '296sa': 'https://cdn.ferrari.com/cms/network/media/pdf/CS_296_Speciale_A_gbr.pdf#page=13',
  '849spider': 'https://cdn.ferrari.com/cms/network/media/pdf/CS_849_Testarossa_Spider_gbr.pdf#page=13',
  '296evo': 'https://www.ferrariclubespana.com/clubferrari/resources/source/revistas/ferrari53.pdf#page=45',
  luce: 'https://www.ansa.it/documents/1779739603646_Scheda_Tecnica_Ferrari_Luce.pdf',
  f2004: 'https://rarecararchive.com/cars/ferrari/f2004',
  challenge:
    'https://www.ansa.it/canale_motori/notizie/novita_anticipazione/2026/11/23/ferrari-presenta-le-nuove-296-challenge-stradale-e-challenge-evo_1e2a1da4-6e92-4356-8543-2d9fa16653f7.html',
}

function referenceURL(key) {
  assert.match(key, /^[$@+]?[a-z0-9-]+$/)
  if (key.startsWith('@')) return references[key.slice(1)]
  if (key.startsWith('$')) return 'https://sportscarfacts.com/cars/ferrari/' + key.slice(1)
  if (key.startsWith('+')) return 'https://made-in-maranello.fr/en/model/ferrari-' + key.slice(1)
  return 'https://www.tuttelerosse.com/model/' + key + '/'
}

const input = new URL('./catalogue.tsv', import.meta.url)
const output = new URL('../public/catalogue.json', import.meta.url)
const [header, ...lines] = readFileSync(input, 'utf8').trim().split(/\r?\n/)
assert.equal(header, 'year\tcategory\tname\tengine\tcv\tkmh\treference')
const seen = new Set()
const catalogue = lines.map((line, index) => {
  const fields = line.split('\t')
  assert.equal(fields.length, 7, 'Check the columns on line ' + (index + 2))
  const [date, category, name, engine, cv, kmh, reference] = fields
  const id = name
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-$/, '')
  const year = Number(date)
  const url = referenceURL(reference)
  assert(id && !seen.has(id), 'Missing or duplicate model id for ' + name)
  seen.add(id)
  assert(['Road', 'Race', 'F1'].includes(category), name)
  assert(Number.isInteger(year) && year >= 1947 && year <= 2026, name)
  assert.equal(new URL(url).protocol, 'https:')
  const car = { id, name, year, category, url }
  if (engine) car.engine = engine
  if (cv) {
    assert(/^\d+$/.test(cv) && +cv > 0 && +cv < 2000, name)
    car.power = +cv
  }
  if (kmh) {
    assert(/^>?\d{3}$/.test(kmh), name)
    car.speed = Number(kmh.replace(/^>/, ''))
    assert(car.speed >= 100 && car.speed < 500, name)
    if (kmh.startsWith('>')) car.over = true
  }
  return car
})

// The stock garage and archive share public figures. Tuning stays in the garage.
for (const { id, year, power, topSpeed, over } of cars) {
  const car = catalogue.find((item) => item.id === id)
  assert(car?.engine, 'Incomplete garage record for ' + id)
  assert.deepEqual([car.year, car.power, car.speed, !!car.over], [year, power, topSpeed, !!over], id)
}
for (let year = 1947; year <= 2026; year++) {
  assert(
    catalogue.some((car) => car.year === year),
    'Missing year ' + year,
  )
}
const json = '[\n' + catalogue.map((car) => JSON.stringify(car)).join(',\n') + '\n]\n'
if (process.argv.includes('--check')) {
  assert(
    readFileSync(output, 'utf8').replace(/\r\n/g, '\n') === json,
    'Catalogue changed. Rebuild with node scripts/catalogue.mjs',
  )
} else {
  writeFileSync(output, json)
}
const count = (predicate) => catalogue.filter(predicate).length
console.log(catalogue.length, 'records', {
  road: count((c) => c.category === 'Road'),
  race: count((c) => c.category === 'Race'),
  f1: count((c) => c.category === 'F1'),
  engines: count((c) => c.engine),
  power: count((c) => c.power),
  speed: count((c) => c.speed),
})
