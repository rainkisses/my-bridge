/* 티니핑 도감 서비스 워커 — 오프라인 캐시
   페이지(index.html) 옆에 두면 페이지 전체를 제어한다.
   assets/ 안에 있을 때는 페이지 주소가 한 단계 위(../)다. */
var CACHE = "tiniping-dex-v7-sync-calm";
var SCOPE = self.registration.scope;
var BASE = /\/assets\/$/.test(SCOPE) ? new URL("../", SCOPE).href : SCOPE;
var CORE = ["", "index.html", "manifest.webmanifest", "icon.svg"].map(function (p) { return BASE + p; });

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("tiniping-dex-") === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then(function (hit) {
    var net = fetch(e.request).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      }
      return res;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
