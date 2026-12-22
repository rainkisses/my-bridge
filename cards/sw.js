/* 카드 실적 체크 v1.3 서비스 워커 — 앱 셸은 network-first(항상 네트워크 최신본 → 실패 시 캐시) */
const CACHE = 'cards-tracker-v1.3';
const ASSETS = [
  './',
  './index.html',
  './style.css?v=1.3',
  './app.js?v=1.3',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

/* 앱 셸 경로(HTML·CSS·JS·manifest) — 이 요청들은 network-first로 처리 */
const SHELL = new Set(
  ['', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest']
    .map((p) => new URL(p, self.registration.scope).pathname)
);

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      /* HTTP 캐시를 건너뛰고 네트워크에서 새 파일을 받아 초기 캐시를 채움 */
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      /* 이 앱의 이전 캐시(cards-tracker-*)만 정리 — 같은 도메인의 다른 앱(vocal-archive-*, vocal-routine-* 등) 캐시는 건드리지 않음 */
      .then((keys) => Promise.all(
        keys.filter((k) => k.indexOf('cards-tracker-') === 0 && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

/* 캐시 키에서 쿼리스트링(?v=1.3)을 뗀 정규 URL — 버전이 바뀌어도 같은 칸을 갱신 */
function cacheKeyOf(reqUrl) {
  const u = new URL(reqUrl);
  u.search = '';
  u.hash = '';
  return u.href;
}

/* 앱 셸: 항상 네트워크에서 최신본을 받아 캐시를 갱신하고, 오프라인일 때만 캐시 사용 */
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const key = cacheKeyOf(req.url);
  let res;
  try {
    /* GitHub Pages·브라우저 HTTP 캐시(수 분~10분)까지 무시하고 서버 최신본을 받음 */
    res = await fetch(req, { cache: 'no-store' });
  } catch (err) {
    const hit = await cache.match(key, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const shell = await cache.match('./index.html', { ignoreSearch: true });
      if (shell) return shell;
    }
    return new Response('offline', { status: 503, statusText: 'offline' });
  }
  if (res && res.status === 200) {
    try { await cache.put(key, res.clone()); } catch (err) { /* 캐시 저장 실패해도 응답은 그대로 */ }
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Pretendard CDN 등 외부 요청은 그대로 통과

  if (req.mode === 'navigate' || SHELL.has(url.pathname)) {
    e.respondWith(networkFirst(req));
    return;
  }

  /* 아이콘 등 앱 셸 외 정적 자원은 캐시 우선, 없으면 네트워크에서 받아 캐시 */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then(async (res) => {
        if (res && res.status === 200) {
          try {
            const c = await caches.open(CACHE);
            await c.put(cacheKeyOf(req.url), res.clone());
          } catch (err) { /* noop */ }
        }
        return res;
      }).catch(() => new Response('offline', { status: 503, statusText: 'offline' }));
    })
  );
});
