/* 포켓몬 도감 서비스 워커 — 오프라인 캐시
   페이지(index.html) 옆에 두면 페이지 전체를 제어한다.
   assets/ 안에 있을 때는 페이지 주소가 한 단계 위(../)다. */
var CACHE = "pokemon-dex-v7-forms";
var SCOPE = self.registration.scope;
var BASE = /\/assets\/$/.test(SCOPE) ? new URL("../", SCOPE).href : SCOPE;
var CORE = [
  "",
  "index.html",
  "manifest.webmanifest",
  "icon.svg"
].map(function (p) { return BASE + p; });

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      /* 핵심 파일만 먼저 담고, 그림 시트는 볼 때 하나씩 캐시한다 */
      return Promise.all(CORE.map(function (u) {
        return c.add(u).catch(function () { /* 한 개 실패해도 설치는 계속 */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        /* 같은 주소의 다른 도감 캐시는 건드리지 않는다 */
        return (k === CACHE || k.indexOf("pokemon-dex-") !== 0) ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* 외부 폰트 등은 브라우저에 맡김 */

  if (req.mode === "navigate") {
    /* 페이지는 네트워크 우선 — 새 버전이 있으면 바로 반영, 오프라인이면 캐시 */
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(BASE + "index.html", copy); });
        return res;
      }).catch(function () {
        return caches.match(BASE + "index.html").then(function (hit) {
          return hit || caches.match(BASE);
        });
      })
    );
    return;
  }

  /* 그림·아이콘은 캐시 우선 — 한 번 본 포켓몬은 오프라인에서도 보인다 */
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
