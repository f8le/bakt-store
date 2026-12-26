// إشعارات الجوال فقط. لا يحفظ صفحات ولا يعترض أي طلب
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'بكت', { body: d.body || '', icon: '/icon-192.png', badge: '/badge-96.png', tag: d.tag, renotify: !!d.tag, dir: 'rtl', lang: 'ar', data: { url: d.url || '/' } }),
    self.clients.matchAll({ type: 'window' }).then((l) => l.forEach((c) => c.postMessage('bakt-notice'))),
  ]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data.url, self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (l) => {
    const c = l.find((x) => x.visibilityState === 'visible') || l[0];
    if (c) { await c.focus(); c.postMessage({ open: url.pathname + url.search }); return; }
    return self.clients.openWindow(url.href);
  }));
});
