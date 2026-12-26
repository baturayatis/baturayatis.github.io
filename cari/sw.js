const C = 'cari-v15', KUTU = 'cari-lib-v1', S = new URL('./', self.location.href);
const SHELL = ['./', 'index.html', 'cari.js', 'bulut.js', 'faturalar.js', 'fatura-oku.js', 'pdf-fonts.js', 'manifest.json', 'ikon-192.png', 'ikon-180.png', 'ikon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('cari-') && k !== C && k !== KUTU) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  // Kendi dosyaları: önce ağ, yoksa önbellek. Sürümü sabit kütüphaneler: önce önbellek.
  if (u.origin === S.origin && u.pathname.startsWith(S.pathname)) e.respondWith((async () => { const c = await caches.open(C); try { const r = await fetch(e.request); if (r.ok) await c.put(e.request, r.clone()); return r; } catch { return await c.match(e.request, {ignoreSearch: true}) || (e.request.mode === 'navigate' && await c.match('index.html')) || Response.error(); } })());
  else if (u.href.startsWith('https://www.gstatic.com/firebasejs/') || u.href.startsWith('https://cdn.jsdelivr.net/npm/')) e.respondWith((async () => { const c = await caches.open(KUTU), m = await c.match(e.request); if (m) return m; const r = await fetch(e.request); if (r.ok) await c.put(e.request, r.clone()); return r; })());
});
