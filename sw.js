/* Tứ Chiếu: service worker tối giản để cài được lên màn hình.
   Luôn lấy bản mới từ mạng trước (không giữ bản cũ khi vừa cập nhật web); mất mạng mới dùng bản đã lưu. Không đụng tới /api. */
const C = 'tuchieu-v1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== C) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request);
      if (r.ok) { const c = await caches.open(C); c.put(e.request, r.clone()); }
      return r;
    } catch (err) {
      const hit = await caches.match(e.request, { ignoreSearch: u.pathname === '/' });
      if (hit) return hit;
      throw err;
    }
  })());
});

// Thông báo mỗi sáng / tối (api/push-send.js gửi)
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Tứ Chiếu', { body: d.body || '', icon: '/assets/icons/icon-192.png', badge: '/assets/icons/icon-192.png', tag: 'tuchieu-ngay', renotify: true, data: { url: d.url || '/#homnay' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/#homnay', self.location.origin).href;
  e.waitUntil((async () => {
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = all.find(c => new URL(c.url).origin === self.location.origin);
    if (w) { await w.focus(); w.postMessage({ kind: 'open', hash: new URL(url).hash }); return; }
    await clients.openWindow(url);
  })());
});
