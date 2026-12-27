/* 보컬 연습 아카이브 v3.3.1 서비스 워커 — 오프라인 캐시 (network-first) */
const CACHE = 'vocal-archive-v3.3.1';
const PIANO_NOTES = ['A1','C2','Ds2','Fs2','A2','C3','Ds3','Fs3','A3','C4','Ds4','Fs4','A4','C5','Ds5','Fs5','A5','C6'];
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './songs/wildflower.js',
  './songs/firstsnow.js',
  './songs/byeol.js',
  './songs/saenggak.js',
  './songs/lovewinsall.js',
  './songs/oetori.js'
].concat(PIANO_NOTES.map((n) => './samples/piano/' + n + '.mp3'));

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // 이 앱의 이전 캐시(vocal-archive-*)만 정리 — 보컬루틴(vocal-routine-*) 캐시는 보존
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('vocal-archive-') === 0 && k !== CACHE).map((k) => caches.delete(k))))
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
      } catch (err) { /* 오프인이면 다음에 */ }
    }));
  } catch (err) { /* noop */ }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // 외부 요청(web3forms 등)은 그대로 통과

  // network-first: 새 배포가 있으면 즉시 새 파일을 쓰고, 캐시에도 갱신해 둔다
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        if (req.mode === 'navigate') ensureShell();
      }
      return res;
    }).catch(() =>
      caches.match(req, { ignoreSearch: true }).then((hit) => {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('offline', { status: 503, statusText: 'offline' });
      })
    )
  );
});
