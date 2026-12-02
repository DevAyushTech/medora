/* MEDORA offline shell. Authenticated data and API responses are never cached. */
const CACHE_NAME = 'medora-shell-v2'
const APP_SHELL = [
  '/',
  '/login',
  '/manifest.webmanifest',
  '/icons/medora-icon.svg',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('medora-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (/\/(auth|rest|storage|functions)\/v1\//.test(url.pathname)) return

  if (url.pathname.startsWith('/anatomy/')) {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
        }
        return response
      }).catch(async () => (await caches.match(request)) || Response.error()),
    )
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then((response) => {
        // Do not cache authenticated navigations under the public login key.
        // The static shell is pre-cached during install; API and user data stay network-only.
        return response
      }).catch(async () => {
        const cached = await caches.match(request)
        return cached || await caches.match('/login') || Response.error()
      }),
    )
    return
  }

  if (['script', 'style', 'font', 'image'].includes(request.destination)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
        }
        return response
      })),
    )
  }
})
