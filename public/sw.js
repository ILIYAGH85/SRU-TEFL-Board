const key = 'tefl-shell-v2'
const shell = [
  '/',
  '/index.html',
  '/style.css',
  '/almanac.css',
  '/main.js',
  '/domain.js',
  '/interaction.js',
  '/week.js',
  '/model.js',
  '/ui.js',
  '/views.js',
  '/admin.js',
  '/personal.js',
  '/reader.js',
  '/icons.js',
  '/fa.js',
  '/fraunces.woff2',
  '/manrope.woff2',
  '/vazirmatn.woff2',
  '/boot.js',
  '/almanac.js',
  '/campus.svg',
  '/icon192.png',
  '/icon512.png',
  '/app.webmanifest',
]
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((c) => c.addAll(shell.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith('tefl-shell-') && name !== key) await caches.delete(name)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (
    url.origin === location.origin &&
    ['/pdf.min.mjs', '/pdf.worker.min.mjs', '/pdf.renderer.min.mjs'].includes(url.pathname)
  )
    e.respondWith(fetch(e.request).catch(() => caches.match(url.pathname)))
  if (url.origin === location.origin && shell.includes(url.pathname) && e.request.method === 'GET')
    e.respondWith(
      caches
        .open(key)
        .then((c) => c.match(url.pathname))
        .then((hit) => hit || fetch(e.request)),
    )
})
