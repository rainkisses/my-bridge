/* beyblade service worker */
var CACHE="bey-dex-v3";
var CORE=["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./img0.js", "./img1.js", "./img2.js", "./img3.js", "./img4.js", "./img5.js", "./img6.js", "./img7.js", "./img8.js", "./img9.js", "./img10.js"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(CACHE).then(function(c){return Promise.all(CORE.map(function(u){return c.add(u).catch(function(){});}));}).then(function(){return self.skipWaiting();}));});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.map(function(x){return x===CACHE?null:caches.delete(x);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener("fetch",function(e){if(e.request.method!=="GET")return;e.respondWith(fetch(e.request).then(function(r){var cp=r.clone();caches.open(CACHE).then(function(c){c.put(e.request,cp);});return r;}).catch(function(){return caches.match(e.request).then(function(m){return m||caches.match("./index.html");});}));});
