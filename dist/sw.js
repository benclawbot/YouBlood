// Bump the release when changing the app shell. Activate without
// reloading the page or interrupting an open player.
const prefix = 'youblood-shell-'
const release = prefix + 'v4'
const files = [
  '/', '/app.css', '/app.mjs', '/core.mjs', '/icons.mjs',
  '/youtube.mjs', '/visual.mjs', '/liquid.mjs', '/install.mjs', '/mark.svg',
  '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png',
  '/icons/maskable-512.png', '/icons/apple-touch-icon.png',
  '/fonts/geist-regular.ttf', '/fonts/geist-bold.ttf', '/fonts/serif-title.ttf',
  '/art/c01.jpg', '/art/c02.jpg', '/art/c03.jpg', '/art/c09.jpg',
  '/art/c13.jpg', '/art/c16.jpg', '/art/hero.webp',
  ...Array.from({length:6}, (_,i) => '/art/cover-' + i + '.webp')
]
const shell = new Set(files)

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(release)
    await cache.addAll(files.map(path => new Request(new URL(path, self.location.origin), {cache:'reload'})))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== release)
      .map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

// Fetch the real navigation when online. Hosts can redirect index.html to /.
// A response with a redirect history cannot fulfill a manual-redirect navigation,
// so use a fresh response for the saved home page when launching offline.
async function openPage(req) {
  let reply
  try {
    reply = await fetch(req)
    if (reply.status < 500) return reply
  } catch {}
  const cached = await caches.match('/', {cacheName:release}).catch(() => undefined)
  if (!cached) return reply || Response.error()
  const headers = new Headers(cached.headers)
  headers.delete('content-length')
  headers.delete('content-encoding')
  return new Response(cached.body, {headers})
}

// Cache only bundled assets. No media streams, user URLs or third-party requests.
self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || req.headers.has('range')) return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (req.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith(openPage(req))
    return
  }
  if (url.pathname === '/' || !shell.has(url.pathname)) return
  if (url.search && url.search !== '?v=4') return
  event.respondWith((async () => {
    const cached = await caches.match(url.pathname, {cacheName:release}).catch(() => undefined)
    return cached || fetch(req)
  })())
})
