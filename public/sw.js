const CACHE_NAME = 'medora-shell-v3'
const APP_SHELL = ['/', '/login', '/manifest.webmanifest', '/icons/medora-icon.svg']
const STATIC_PATH = /^\/(?:assets\/|icons\/|anatomy\/)/
const PRIVATE_API_PATH = /\/(?:auth|rest|storage|functions)\/v1\//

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
  if (url.origin !== self.location.origin || PRIVATE_API_PATH.test(url.pathname)) return

  // Only explicit public app-shell assets may enter Cache Storage. Never cache
  // arbitrary same-origin images, documents, navigations, or user-generated files.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match('/login')) || Response.error()),
    )
    return
  }

  if (STATIC_PATH.test(url.pathname) && ['script', 'style', 'font', 'image'].includes(request.destination)) {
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
