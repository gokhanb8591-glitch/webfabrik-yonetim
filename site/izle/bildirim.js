/* Bildirim: sunucu yalnız "haber ver" der, içerik göndermez. Dokununca oyuncunun son açtığı ödev sayfası açılır. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => e.waitUntil(self.registration.showNotification('Yeni taktik ödevin var', { body: 'Hocan yeni bir hareket gönderdi. Dokun ve izle.', icon: '/izle/ikon-192.png', badge: '/izle/ikon-192.png', tag: 'odev', renotify: true, lang: 'tr' })));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const c = await caches.open('btt-izle'), r = await c.match('/izle/son'), url = r ? await r.text() : '/izle/';
    for (const w of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) if (new URL(w.url).pathname.startsWith('/izle/')) { await w.navigate(url).catch(() => {}); return w.focus(); }
    return self.clients.openWindow(url);
  })());
});
