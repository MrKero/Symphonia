// Symphonia – offline verfügbar. App-Dateien kommen, wenn möglich, frisch aus dem Netz.
const V = 'symphonia-8', D = ['./', 'index.html', 'stil.css', 'app.js', 'bild.js', 'klang.js', 'eingabe.js', 'gehoer.js', 'midi.js', 'noten.js', 'leiste.js', 'ueben.js', 'aufnahme.js', 'stuecke.js', 'fluegel.bin', 'instrumente.bin', 'regler.js', 'roland.js', 'werke.js', 'glaetten.js', 'editor.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(D)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('symphonia-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const ablage = () => caches.match(e.request, { ignoreSearch: true });
  if (/\.(bin|png)$/.test(new URL(e.request.url).pathname)) return e.respondWith(ablage().then(r => r || fetch(e.request)));
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; }).catch(async () => (await ablage()) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
