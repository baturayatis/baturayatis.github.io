const CACHE='izlerim-v3-shell',POSTERS='izlerim-v3-posters';
const SCOPE=new URL('./',self.location.href);
const SHELL=['./','index.html','manifest.json','icon-180.png','icon-192.png','icon-512.png','film.css?v=3','film-app.mjs?v=3','film-model.mjs?v=3'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const names=await caches.keys();await Promise.all(names.filter(k=>k.startsWith('izlerim-')&&k!==CACHE&&k!==POSTERS).map(k=>caches.delete(k)));await self.clients.claim()})())});
async function own(req){const cache=await caches.open(CACHE);try{const r=await fetch(req);if(r.ok)await cache.put(req,r.clone());return r}catch{const cached=await cache.match(req);if(cached)return cached;if(req.mode==='navigate')return await cache.match(new URL('index.html',SCOPE))||Response.error();return Response.error()}}
async function poster(req){const cache=await caches.open(POSTERS),found=await cache.match(req);if(found)return found;try{const r=await fetch(req);if(r.ok||r.type==='opaque'){await cache.put(req,r.clone());const keys=await cache.keys();if(keys.length>220)await Promise.all(keys.slice(0,keys.length-220).map(k=>cache.delete(k)))}return r}catch{return Response.error()}}
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin===SCOPE.origin&&u.pathname.startsWith(SCOPE.pathname))e.respondWith(own(e.request));else if(u.protocol==='https:'&&u.hostname==='image.tmdb.org')e.respondWith(poster(e.request))});
