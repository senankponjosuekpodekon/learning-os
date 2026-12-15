const CACHE_NAME = "learning-os-v3"
const STATIC_ASSETS = ["/", "/about", "/pricing", "/domains", "/contact", "/legal", "/privacy"]

const OFFLINE_PAGE = "/"

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  )
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  )
  self.clients.claim()
})

self.addEventListener("push", (event) => {
  const data = event.data?.json() ?? { title: "Learning OS", message: "Nouvelle notification" }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.message,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: data.link ? { url: data.link } : undefined,
    })
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const url = event.notification.data?.url || "/dashboard/notifications"
  event.waitUntil(self.clients.openWindow(url))
})

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return
  // Ignore les schemes non-http(s) — chrome-extension://, moz-extension://…
  // cache.put() crasherait dessus ("Request scheme is unsupported").
  if (!event.request.url.startsWith("http")) return
  if (event.request.url.includes("/api/")) return

  const url = new URL(event.request.url)
  const isStaticAsset = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icon") || url.pathname.endsWith(".svg") || url.pathname.endsWith(".woff2")

  // Assets immutables (hash dans le nom) : cache-first safe.
  if (isStaticAsset) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached
        return fetch(event.request).then((response) => {
          const clone = response.clone()
          if (response.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone))
          }
          return response
        })
      })
    )
    return
  }

  // HTML/pages : network-first — toujours la version fraîche, cache en fallback offline.
  // EXCEPTION /admin : les pages d'édition embarquent solutions et tests cachés —
  // les mettre en cache les exposerait à un utilisateur ultérieur du même navigateur.
  const isAdminPage = new URL(event.request.url).pathname.startsWith("/admin")
  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.status === 200 && !isAdminPage) {
        const clone = response.clone()
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone))
      }
      return response
    }).catch(() => caches.match(event.request).then((cached) => cached || caches.match(OFFLINE_PAGE)))
  )
})
