/* 카드 실적 체크 v1.1 서비스 워커 — 오프라인 앱 셸 캐시 */
const CACHE = 'cards-tracker-v1.1';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // 이 앱의 이전 캐시(cards-tracker-*)만 정리 — 같은 도메인의 다른 앱(vocal-archive-*, vocal-routine-* 등) 캐시는 건드리지 않음
      .then((keys) => Promise.all(
        keys.filter((k) => k.indexOf('cards-tracker-') === 0 && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

/* 같은 도메인 다른 앱의 서비스 워커가 캐시를 비웠을 때를 대비해 앱 셸을 조용히 다시 채웁니다 */
async function ensureShell() {
  try {
    const c = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async (u) => {
      const hit = await c.match(u, { ignoreSearch: true });
      if (hit) return;
      try {
        const res = await fetch(u);
        if (res && res.ok) await c.put(u, res);
      } catch (err) { /* 오프라인이면 다음에 */ }
    }));
  } catch (err) { /* noop */ }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Pretendard CDN 등 외부 요청은 그대로 통과

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          ensureShell();
        }
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => new Response('offline', { status: 503, statusText: 'offline' }));
    })
  );
});
