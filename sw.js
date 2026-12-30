/* service worker ของแอปนิสิตช่วยงาน — สร้างอัตโนมัติโดย scripts/build-app.mjs (30 ธ.ค. 2569 14:40) */
const CACHE = 'ssc-app-202612300740';
const PRECACHE = ["./","index.html","manifest.webmanifest","assets/css/features.css","assets/css/home-features.css","assets/css/style.css","assets/images/app-icon-192.png","assets/images/app-icon-512.png","assets/images/app-icon-maskable-512.png","assets/images/apple-touch-icon.png","assets/images/gallery/01.jpg","assets/images/gallery/02.jpg","assets/images/gallery/03.jpg","assets/images/gallery/04.jpg","assets/images/gallery/05.jpg","assets/images/gallery/06.jpg","assets/images/hero-sm.jpg","assets/images/hero.jpg","assets/images/ssc-logo-sm.jpg","assets/images/ssc-logo.png","assets/images/swu-logo.jpg","assets/js/client/backends.js","assets/js/client/store.js","assets/js/config.js","assets/js/content.js","assets/js/core/m-applications.js","assets/js/core/m-attendance.js","assets/js/core/m-certs.js","assets/js/core/m-chat.js","assets/js/core/m-incidents.js","assets/js/core/m-jobs.js","assets/js/core/m-members.js","assets/js/core/m-notify.js","assets/js/core/m-offdays.js","assets/js/core/m-officers.js","assets/js/core/m-roster.js","assets/js/core/m-sci.js","assets/js/core/m-swaps.js","assets/js/core/util.js","assets/js/manual-videos.js","assets/js/ui/app.js","assets/js/ui/chat.js","assets/js/ui/dashboard.js","assets/js/ui/geo-pick.js","assets/js/ui/home-features.js","assets/js/ui/incidents.js","assets/js/ui/install.js","assets/js/ui/manual-data.js","assets/js/ui/manual.js","assets/js/ui/member-delete.js","assets/js/ui/off-days.js","assets/js/ui/officers.js","assets/js/ui/password-reset.js","assets/js/ui/profile.js","assets/js/ui/push.js","assets/js/ui/roster-pdf.js","assets/js/ui/sci.js","assets/js/ui/stickers.js","assets/js/ui/work.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE))); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ssc-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });
/* แจ้งเตือนแบบ push (ส่งจาก gas/Push.js) */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'ระบบนิสิตช่วยงาน', {
    body: d.body || '', icon: 'assets/images/app-icon-192.png', badge: 'assets/images/app-icon-192.png', lang: 'th', data: { link: d.link || '#/' }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || '#/', scope = self.registration.scope;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(w => w.url.startsWith(scope));
    if (c) { c.postMessage({ type: 'open', link }); return c.focus(); }
    return clients.openWindow(new URL(link, scope).href);
  }));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  /* ระบบจดจำใบหน้า (face-api เวอร์ชันล็อกไว้ ~7 MB) เก็บในเครื่องถาวร แยกจากแคชของแอป → สแกนหน้าไม่ต้องโหลดใหม่ทุกครั้ง */
  if (req.method === 'GET' && url.href.startsWith('https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.13/')) {
    e.respondWith(caches.open('ssc-face-1.7.13').then(c => c.match(req).then(r => r || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }))));
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin) return;   // API (Apps Script), ฟอนต์, CDN → ผ่านอินเทอร์เน็ตตามปกติ
  if (req.mode === 'navigate') { e.respondWith(caches.match('index.html').then(r => r || fetch(req))); return; }
  if (url.pathname.endsWith('/version.json')) return;                  // ข้อมูลเวอร์ชันล่าสุด: ถามจากเว็บทุกครั้ง
  if (url.pathname.includes('/assets/manual/video/')) return;           // วิดีโอคู่มือ: ไม่เก็บในเครื่อง
  e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
