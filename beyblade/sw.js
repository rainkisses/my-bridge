/* beyblade service worker */
var CACHE="bey-dex-v8-english";
var CORE=["./","./index.html","./manifest.webmanifest","./icon.svg"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(CACHE).then(function(c){return Promise.all(CORE.map(function(u){return c.add(u).catch(function(){});}));}).then(function(){return self.skipWaiting();}));});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.map(function(x){return x===CACHE?null:caches.delete(x);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener("fetch",function(e){if(e.request.method!=="GET")return;var url=new URL(e.request.url);if(url.origin!==self.location.origin)return;e.respondWith(fetch(e.request).then(function(r){if(r.ok){var cp=r.clone();caches.open(CACHE).then(function(c){c.put(e.request,cp).catch(function(){});});}return r;}).catch(function(){return caches.match(e.request).then(function(m){return m||caches.match("./index.html");});}));});
