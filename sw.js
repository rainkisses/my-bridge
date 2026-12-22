/* 브릿지 Service Worker
 * 목적: 안드로이드 Chrome / 삼성 인터넷에서 '앱 설치'(독립 창 실행)가 가능하도록 등록.
 * 원칙: 캐시로 인한 구버전 고착을 만들지 않는다 → 네트워크 우선, 오프라인일 때만 최소 껍데기 사용.
 */
const VERSION = 'bridge-v2';
const SHELL = new URL('./index.html', self.location.href).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(VERSION);
      // 설치 시점의 최신 index.html만 담아 둔다(오프라인 최소 대응용).
      const res = await fetch(SHELL, { cache: 'reload' });
      if (res && res.ok) await cache.put(SHELL, res.clone());
    } catch (e) { /* 오프라인이어도 설치는 계속 */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('bridge-') && n !== VERSION).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // GET 외(업로드 등)와 교차 출처(Supabase API·Storage) 요청은 손대지 않고 그대로 통과.
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 이동(navigation)은 네트워크 우선 + no-store로 항상 최신 앱을 받는다.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(req, { cache: 'no-store' });
      } catch (e) {
        const cached = await caches.match(SHELL);
        if (cached) return cached;
        throw e;
      }
    })());
    return;
  }

  // 그 밖의 동일 출처 GET(아이콘·매니페스트 등)은 네트워크 우선, 실패 시 캐시.
  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') {
        const cache = await caches.open(VERSION);
        cache.put(req, res.clone());
      }
      return res;
    } catch (e) {
      const cached = await caches.match(req);
      if (cached) return cached;
      throw e;
    }
  })());
});
