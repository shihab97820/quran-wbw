/* Service worker — অফলাইন। ভার্সন আসে sw.js?v=... থেকে; প্রতিটা ভার্সনের আলাদা ক্যাশ।
   ইউজারের প্রগ্রেস এখানে থাকে না (localStorage/Firestore), তাই আপডেটে কিছু মোছে না। */
const V = new URL(location).searchParams.get('v') || '0';
const CACHE = 'qwbw-' + V, EXT = 'qwbw-ext'; // EXT: ফন্ট ও Firebase CDN
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'grammar.js', 'settings.js', 'fonts/UthmanicHafs.woff2', 'manifest.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'data/index.json', 'data/vocab.json', 'data/lex.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u =>
    fetch(u, { cache: 'reload' }).then(r => c.put(u, r))))).then(() => { if (!self.registration.active) self.skipWaiting(); }));
});
self.addEventListener('message', e => e.data === 'skip' && self.skipWaiting()); // "এখনই আপডেট"
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== EXT).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.endsWith('version.json')) return; // version.json সবসময় নেট থেকে
  const ext = /fonts\.(googleapis|gstatic)\.com|gstatic\.com\/firebasejs|api\.quran\.com\/api\/v4\/tafsirs/.test(u.href);
  if (u.origin !== location.origin && !ext) return; // Firestore/Auth কল ক্যাশ হবে না
  if (e.request.mode === 'navigate') return e.respondWith(caches.match('index.html').then(r => r || fetch(e.request)));
  e.respondWith(caches.match(e.request, { ignoreSearch: !ext }).then(r => r || fetch(e.request).then(res => {
    if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(ext ? EXT : CACHE).then(c => c.put(e.request, cp)); }
    return res;
  })));
});
