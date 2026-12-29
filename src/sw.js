// chorus service worker: caches the app so it opens instantly from the home screen,
// and shows push notifications.
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching'
import { clientsClaim } from 'workbox-core'

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

// a notification arrived from the server
self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { title: 'chorus', body: event.data?.text() } }
  event.waitUntil(
    self.registration.showNotification(data.title || 'chorus', {
      body: data.body || '',
      icon: '/pwa-192x192.png',
      badge: '/favicon.png',
      tag: data.tag,            // a newer notification with the same tag replaces the older one
      renotify: Boolean(data.tag),
      data: { url: data.url || '/' },
    })
  )
})

// tapping a notification opens chorus (or brings it to the front)
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data?.url || '/'
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const open = windows.find((w) => new URL(w.url).origin === self.location.origin)
    if (open) return open.focus()
    return self.clients.openWindow(url)
  })())
})
