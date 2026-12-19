/* Service worker — অফলাইন। ভার্সন আসে sw.js?v=... থেকে; প্রতিটা ভার্সনের আলাদা ক্যাশ।
   ইউজারের প্রগ্রেস এখানে থাকে না (localStorage/Firestore), তাই আপডেটে কিছু মোছে না। */
const V = new URL(location).searchParams.get('v') || '0';
const CACHE = 'qwbw-' + V, EXT = 'qwbw-ext'; // EXT: ফন্ট ও Firebase CDN
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'grammar.js', 'settings.js', 'mushaf.js', 'dua.js', 'fonts/AmiriQuran.woff2', 'data/dua/index.json', 'fonts/IndoPak.woff2', 'fonts/PDMS_Saleem.ttf', 'data/mushaf.json', 'fonts/UthmanicHafs.woff2', 'manifest.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'data/index.json', 'data/vocab.json', 'data/lex.json', ...Array.from({ length: 30 }, (_, i) => `data/m/${i + 1}.json`)]; // কুরআন মাজীদের পাতা অফলাইনে

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u =>
    fetch(u, { cache: 'reload' }).then(r => c.put(u, r))))
    // দোয়া ও জিকিরের সব এলাকা-ফাইল অফলাইনের জন্য (index.json এর তালিকা থেকে)
    .then(() => fetch('data/dua/index.json', { cache: 'reload' }).then(r => r.json()).then(ix => Promise.all(Object.keys(ix.parts || {}).map(id => ({ id })).map(a =>
      fetch(`data/dua/${a.id}.json`, { cache: 'reload' }).then(r => r.ok && c.put(`data/dua/${a.id}.json`, r))))).catch(() => { })))
    .then(() => { if (!self.registration.active) self.skipWaiting(); }));
});
self.addEventListener('message', e => e.data === 'skip' && self.skipWaiting()); // "এখনই আপডেট"
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== EXT && k !== 'qwbw-audio' && k !== 'qwbw-pages').map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.endsWith('version.json')) return; // version.json সবসময় নেট থেকে
  // তিলাওয়াতের অডিও: পুরো ফাইল (range ছাড়া) ক্যাশে রাখা, পরে অফলাইনে চলবে
  if (u.hostname === 'everyayah.com') return e.respondWith(caches.match(u.href).then(r => r || fetch(u.href, { mode: 'cors' }).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open('qwbw-audio').then(c => c.put(u.href, cp)); }
    return res;
  })));
  // ছাপা পাতার ছবি: আলাদা স্থায়ী ক্যাশ (আপডেটে মোছে না), একবার দেখা পাতা অফলাইনে
  if (u.origin === location.origin && u.pathname.includes('/pages/') && u.pathname.endsWith('.webp'))
    return e.respondWith(caches.open('qwbw-pages').then(c => c.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
  const ext = /fonts\.(googleapis|gstatic)\.com|gstatic\.com\/firebasejs|api\.quran\.com\/api\/v4\/tafsirs|api\.quran\.com\/api\/v4\/quran\/translations/.test(u.href);
  if (u.origin !== location.origin && !ext) return; // Firestore/Auth কল ক্যাশ হবে না
  if (e.request.mode === 'navigate') return e.respondWith(caches.match('index.html').then(r => r || fetch(e.request)));
  e.respondWith(caches.match(e.request, { ignoreSearch: !ext }).then(r => r || fetch(e.request).then(res => {
    if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(ext ? EXT : CACHE).then(c => c.put(e.request, cp)); }
    return res;
  })));
});
