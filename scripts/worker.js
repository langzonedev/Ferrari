// Namespace caches by registration scope. GitHub Pages projects share an origin.
const prefix = 'prova:' + self.registration.scope + ':'
const cacheName = prefix + version
const index = new URL('index.html', self.registration.scope).href
const urls = new Set(assets.map((f) => new URL(f, self.registration.scope).href))
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll([...urls].map((url) => new Request(url, { cache: 'reload' })))),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  url.search = ''
  const key = url.href === self.registration.scope ? index : url.href
  if (!urls.has(key)) return
  event.respondWith(
    caches.open(cacheName).then(async (cache) => (await cache.match(key)) || fetch(event.request)),
  )
})
