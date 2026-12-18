/* সেটিংস মডিউল — সব সেটিং S.set এ থাকে (localStorage + Firestore সিঙ্ক, তাই PC ও মোবাইলে একই)।
   app.js এর S, save, openModal, closeModal, bn ব্যবহার করে। */
const DEF = {
  fs: { ayah: 1.9, war: 1.5, wbn: .85, tr: 1, tf: 1.05 },                  // লেখার আকার (rem)
  col: { ayah: '#222222', war: '#222222', wbn: '#444444', tr: '#222222', tf: '#222222' }, // রং
  arFont: 'Amiri Quran', bnFont: 'Hind Siliguri',
  showW: true, showTr: true, hideLn: false,                                  // দেখাবে কি না
  types: ['mean', 'ar', 'match', 'tf', 'recall'], per: 10, untick: false,
  mf: 'PDMS Saleem', mScale: 1, reciter: 'Alafasy_128kbps', speed: 1, flip: true,
  dfont: 'Uthmani', dar: 1.9, dbn: 1.05,                                      // দোয়া ও জিকির কার্ড
  lh: 2.4, ws: 0, trans: 'mk', tafsir: 165,                                  // ফাঁক, অনুবাদ, তাফসীর       // কুরআন মাজীদ
};
const PARTS = { ayah: 'আয়াতের আরবি', war: 'শব্দের আরবি', wbn: 'শব্দের অর্থ', tr: 'আয়াতের অনুবাদ', tf: 'তাফসীর' };
const SIZE_RANGE = { ayah: [1.2, 3.2], war: [1, 2.6], wbn: [.6, 1.5], tr: [.8, 1.6], tf: [.8, 1.6] };
const AR_FONTS = [['Amiri Quran', 'Amiri Quran'], ['KFGQPC Uthmanic', 'KFGQPC Uthmanic Hafs (মদিনা)'], ['Scheherazade New', 'Scheherazade New'], ['Noto Naskh Arabic', 'Noto Naskh Arabic'], ['IndoPak Nastaleeq', 'ইন্দো-পাক (IndoPak)']];
const BN_FONTS = ['Hind Siliguri', 'Noto Sans Bengali', 'Tiro Bangla', 'Noto Serif Bengali', 'Anek Bangla', 'Baloo Da 2'];
const SWATCH = ['#222222', '#0f5132', '#1d4ed8', '#6f42c1', '#b91c1c', '#c2410c', '#0e7490', '#7c2d12', '#be185d', '#4b5563'];
const QT = { mean: 'অর্থ বাছো', ar: 'আরবি চেনো', match: 'জোড়া মেলাও', tf: 'সত্য/মিথ্যা', recall: 'মনে করো' };

// বর্তমান সেটিং (ডিফল্টের সাথে মিলিয়ে)
function cfg() {
  const s = S.set || {};
  return S.set = Object.assign({}, DEF, s, { fs: Object.assign({}, DEF.fs, s.fs), col: Object.assign({}, DEF.col, s.col) });
}
// সেটিং প্রয়োগ: CSS variable আর body class
function applySettings() {
  const c = cfg(), r = document.documentElement.style;
  for (const k in PARTS) { r.setProperty('--fs-' + k, c.fs[k] + 'rem'); r.setProperty('--c-' + k, c.col[k]); }
  r.setProperty('--mscale', c.mScale); r.setProperty('--d-ar', c.dar + 'rem'); r.setProperty('--d-bn', c.dbn + 'rem'); r.setProperty('--d-font', `'${DFONTS[c.dfont] || DFONTS.Uthmani}'`); r.setProperty('--lh', c.lh); r.setProperty('--ws', c.ws + 'em');
  r.setProperty('--ar-font', `'${c.arFont}'`); r.setProperty('--bn-font', `'${c.bnFont}'`);
  document.body.classList.toggle('noW', !c.showW); document.body.classList.toggle('noTr', !c.showTr);
  document.body.classList.toggle('hideLn', c.hideLn);
}
// বদল সাথে সাথে: CSS variable এ প্রয়োগ, প্যানেলের লেখা হালনাগাদ
const setVal = (fn) => { fn(cfg()); applySettings(); save(); if ($('#spanel') && panelOpen()) settingsPage($('#sbody')); };
const sw = (key, on) => `<label class="swt"><input type="checkbox" data-k="${key}"${on ? ' checked' : ''}><i></i></label>`;
const SAMPLE = `<div class="sample"><div class="ayah"><div class="at ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>
  <div class="w"><span class="ar">ٱللَّهِ</span><span class="bn">আল্লাহর</span></div><p class="tr">শুরু করছি আল্লাহর নামে যিনি পরম করুণাময়, অতি দয়ালু।</p></div>
  <p class="tf">এটি তাফসীরের নমুনা লেখা।</p></div>`;

// ---- প্রতিটা সেটিংয়ের পপআপ ----
const POPS = {
  size() {
    const c = cfg(), pct = k => bn(Math.round(c.fs[k] / DEF.fs[k] * 100)) + '%';
    openModal(`<h3>লেখার আকার</h3>${Object.entries(PARTS).map(([k, v]) => `<div class="sl">${v} <b data-p="${k}">${pct(k)}</b><div class="msz"><button data-m="${k}">–</button><input type="range" data-k="${k}" min="${SIZE_RANGE[k][0]}" max="${SIZE_RANGE[k][1]}" step=".05" value="${c.fs[k]}"><button data-pl="${k}">+</button></div></div>`).join('')}${SAMPLE}`);
    const set = (k, v) => { v = Math.max(SIZE_RANGE[k][0], Math.min(SIZE_RANGE[k][1], Math.round(v * 20) / 20)); setVal(c => c.fs[k] = v); $(`#mbody input[data-k="${k}"]`).value = v; $(`#mbody [data-p="${k}"]`).textContent = pct(k); };
    $('#mbody').oninput = e => e.target.dataset.k && set(e.target.dataset.k, +e.target.value);
    $('#mbody').onclick = e => { const d = e.target.dataset; if (d.m) set(d.m, cfg().fs[d.m] - .05); if (d.pl) set(d.pl, cfg().fs[d.pl] + .05); };
  },
  spacing() {
    const R = { lh: ['লাইনের ফাঁক', 1.6, 3.4, .1], ws: ['শব্দের ফাঁক', 0, .6, .02] }, c = cfg();
    openModal(`<h3>লাইন ও শব্দের ফাঁক</h3>${Object.entries(R).map(([k, [t, a, b, st]]) => `<div class="sl">${t} <b data-p="${k}">${bn(c[k])}</b><div class="msz"><button data-m="${k}">–</button><input type="range" data-k="${k}" min="${a}" max="${b}" step="${st}" value="${c[k]}"><button data-pl="${k}">+</button></div></div>`).join('')}${SAMPLE}`);
    const set = (k, v) => { const [, a, b] = R[k]; v = Math.max(a, Math.min(b, Math.round(v * 100) / 100)); setVal(c => c[k] = v); $(`#mbody input[data-k="${k}"]`).value = v; $(`#mbody [data-p="${k}"]`).textContent = bn(v); };
    $('#mbody').oninput = e => e.target.dataset.k && set(e.target.dataset.k, +e.target.value);
    $('#mbody').onclick = e => { const d = e.target.dataset; if (d.m) set(d.m, cfg()[d.m] - R[d.m][3]); if (d.pl) set(d.pl, cfg()[d.pl] + R[d.pl][3]); };
  },
  trans() {
    openModal(`<h3>অনুবাদ বাছাই</h3>${TRANS.map(([v, l]) => `<label class="fo"><input type="radio" name="tr" value="${v}"${v == cfg().trans ? ' checked' : ''}><span>${l}${v === 'mk' ? ' (ডিফল্ট)' : ''}</span></label>`).join('')}<p class="muted">মুহিউদ্দীন খান ছাড়া বাকিগুলো Quran.com থেকে অনলাইনে আসে, একবার পড়লে অফলাইনেও থাকে।</p>`);
    $('#mbody').onchange = e => { setVal(c => c.trans = e.target.value === 'mk' ? 'mk' : +e.target.value); if (location.hash.startsWith('#/s/')) render(); }; // পেছনের পাতায় নতুন অনুবাদ
  },
  tafsir() {
    openModal(`<h3>ডিফল্ট তাফসীর</h3>${TAFSIRS.map(([v, l]) => `<label class="fo"><input type="radio" name="tf" value="${v}"${v == cfg().tafsir ? ' checked' : ''}><span>${l}</span></label>`).join('')}`);
    $('#mbody').onchange = e => setVal(c => c.tafsir = +e.target.value);
  },
  font() {
    const c = cfg();
    openModal(`<h3>আরবি ফন্ট</h3><div class="fgrid">${AR_FONTS.map(([v, l]) => `<div class="fcard${v === c.arFont ? ' on' : ''}" data-ar="${v}"><div style="font-family:'${v}'">بِسْمِ اللّٰهِ</div><small>${l}</small></div>`).join('')}</div>
      <h3>বাংলা ফন্ট</h3>${BN_FONTS.map(v => `<label class="fo"><input type="radio" name="bnf" value="${v}"${v === c.bnFont ? ' checked' : ''}><span>${v}${v === DEF.bnFont ? ' (ডিফল্ট)' : ''}<span class="fs-bn" style="font-family:'${v}'">সমস্ত প্রশংসা আল্লাহর জন্য</span></span></label>`).join('')}`);
    $('#mbody').onclick = e => { const f = e.target.closest('[data-ar]'); if (!f) return; setVal(c => c.arFont = f.dataset.ar); document.querySelectorAll('[data-ar]').forEach(x => x.classList.toggle('on', x === f)); };
    $('#mbody').onchange = e => e.target.name === 'bnf' && setVal(c => c.bnFont = e.target.value);
  },
  color(part = 'ayah') {
    const c = cfg();
    openModal(`<h3>লেখার রং</h3><div class="chips">${Object.entries(PARTS).map(([k, v]) => `<button data-p="${k}" class="${k === part ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="row" style="margin:10px 0"><input type="color" id="cw" value="${c.col[part]}"><span class="muted">চাকা থেকে রং বাছুন</span></div>
      <div class="sws">${SWATCH.map(x => `<button data-c="${x}" style="background:${x}"></button>`).join('')}</div>
      <button class="btn l" id="cdef" style="margin-top:10px">ডিফল্টে ফেরত যান</button>${SAMPLE}`);
    const set = x => { setVal(c => c.col[part] = x); $('#cw').value = x; };
    $('#mbody').onclick = e => {
      if (e.target.dataset.p) return POPS.color(e.target.dataset.p);
      if (e.target.dataset.c) set(e.target.dataset.c);
      if (e.target.id === 'cdef') set(DEF.col[part]);
    };
    $('#cw').oninput = e => set(e.target.value);
  },
  show() {
    const c = cfg(), row = (k, t) => `<div class="li"><span>${t}</span>${sw(k, c[k])}</div>`;
    openModal(`<h3>দেখাবে কি না</h3>${row('showW', 'শব্দে শব্দে অর্থ')}${row('showTr', 'আয়াতের অনুবাদ')}${row('hideLn', 'শেখা শব্দের অর্থ লুকাও (ট্যাপ করলে দেখাবে)')}`);
    $('#mbody').onchange = e => setVal(c => c[e.target.dataset.k] = e.target.checked);
  },
  types() {
    const c = cfg();
    openModal(`<h3>কুইজের ধরন</h3>${Object.entries(QT).map(([k, v]) => `<label class="li"><span>${v}</span><input type="checkbox" value="${k}"${c.types.includes(k) ? ' checked' : ''}></label>`).join('')}
      <p id="terr" class="muted"></p><button class="btn" id="tsave" style="width:100%">✓ সেভ</button>`);
    $('#tsave').onclick = () => {
      const t = [...document.querySelectorAll('#mbody input:checked')].map(x => x.value);
      if (!t.length) return $('#terr').textContent = 'অন্তত একটা টিক দিতে হবে।';
      setVal(c => c.types = t); closeModal();
    };
  },
  per() {
    const c = cfg();
    openModal(`<h3>একবারে কয়টা শব্দ</h3><p class="muted">সব কুইজ আর রিভিশন সেশনে এতগুলো শব্দ আসবে।</p>
      ${[5, 10, 15, 20].map(n => `<label class="fo"><input type="radio" name="per" value="${n}"${n === c.per ? ' checked' : ''}><span>${bn(n)}টা শব্দ</span></label>`).join('')}`);
    $('#mbody').onchange = e => { setVal(c => c.per = +e.target.value); closeModal(); };
  },
  mfont() { mfontPop(); },
  msize() {
    const c = cfg();
    openModal(`<h3>কুরআন মাজীদের লেখার আকার</h3><input type="range" id="msz" min=".7" max="1.6" step=".05" value="${c.mScale}" style="width:100%;accent-color:var(--g)">
      <div class="mpage" dir="rtl" style="font-family:'${c.mf}'"><div class="ml">اَلۡحَمۡدُ لِلّٰهِ رَبِّ الۡعٰلَمِيۡنَ</div></div>`);
    $('#msz').oninput = e => setVal(c => c.mScale = +e.target.value);
  },
  dfont() { // দোয়া কার্ডের আরবি ফন্ট, আরবি ও বাংলা লেখার আকার
    const c = cfg(), L = { IndoPak: 'ইন্দো-পাক (হাফেজি)', Uthmani: 'উসমানি (মদিনা)', Amiri: 'আমিরি' };
    openModal(`<h3>দোয়া কার্ডের ফন্ট ও আকার</h3><div class="fgrid">${Object.keys(DFONTS).map(k => `<div class="fcard${k === c.dfont ? ' on' : ''}" data-df="${k}"><div style="font-family:'${DFONTS[k]}'">بِسْمِ اللَّهِ</div><small>${L[k]}</small></div>`).join('')}</div>
      ${[['dar', 'আরবির আকার', 1.2, 3.2], ['dbn', 'বাংলার আকার', .8, 1.6]].map(([k, t, a, b]) => `<div class="sl">${t}<div class="msz"><button data-m="${k}">–</button><input type="range" data-k="${k}" min="${a}" max="${b}" step=".05" value="${c[k]}"><button data-pl="${k}">+</button></div></div>`).join('')}
      <div class="dv dsample"><div class="dar">رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً</div><p class="dbn">হে আমাদের রব! আমাদের দুনিয়াতেও কল্যাণ দিন।</p></div>`);
    const set = (k, v) => { v = Math.max(+$(`#mbody input[data-k="${k}"]`).min, Math.min(+$(`#mbody input[data-k="${k}"]`).max, Math.round(v * 20) / 20)); setVal(c => c[k] = v); $(`#mbody input[data-k="${k}"]`).value = v; };
    $('#mbody').oninput = e => e.target.dataset.k && set(e.target.dataset.k, +e.target.value);
    $('#mbody').onclick = e => { const d = e.target.dataset, f = e.target.closest('[data-df]'); if (d.m) set(d.m, cfg()[d.m] - .05); if (d.pl) set(d.pl, cfg()[d.pl] + .05); if (f) { setVal(c => c.dfont = f.dataset.df); document.querySelectorAll('[data-df]').forEach(x => x.classList.toggle('on', x === f)); } };
  },
  reset() {
    if (!confirm('সব সেটিং ডিফল্টে ফেরত যাবে। নিশ্চিত?')) return;
    S.set = {}; applySettings(); save(); panelOpen() ? (settingsPage($('#sbody')), render()) : settingsPage();
  },
};

// ---- সেটিংস পাতা ----
// সেটিংস প্যানেল: যে পাতায় আছি তার উপরে ডান পাশ থেকে স্লাইড করে খোলে; ✕, বাইরে চাপ বা Back এ বন্ধ
const panelOpen = () => !$('#spanel').hidden;
function openSettings() {
  if (panelOpen()) return;
  settingsPage($('#sbody')); $('#spanel').hidden = false; requestAnimationFrame(() => $('#spanel').classList.add('open'));
  pushLayer(() => { $('#spanel').classList.remove('open'); setTimeout(() => $('#spanel').hidden = true, 200); });
}
function settingsPage(el = view) {
  const c = cfg();
  const ROWS = [['🔠', 'লেখার আকার', 'আরবি, শব্দার্থ, অনুবাদ ও তাফসীরের আকার', 'size'], ['↕', 'লাইন ও শব্দের ফাঁক', 'আয়াতের লাইনের আর শব্দের মাঝের ফাঁক', 'spacing'], ['🅰', 'ফন্ট', 'আরবি ও বাংলা ফন্ট বাছুন', 'font'],
    ['🎨', 'লেখার রং', 'আয়াত, শব্দ, অর্থ, অনুবাদ ও তাফসীরের রং', 'color'], ['🌐', 'অনুবাদ বাছাই', (TRANS.find(t => t[0] == c.trans) || TRANS[0])[1], 'trans'], ['📚', 'ডিফল্ট তাফসীর', (TAFSIRS.find(t => t[0] == c.tafsir) || TAFSIRS[1])[1], 'tafsir'], ['👁', 'দেখাবে কি না', 'শব্দার্থ, অনুবাদ, শেখা শব্দের অর্থ', 'show'],
    ['🧩', 'কুইজের ধরন', c.types.map(t => QT[t]).join(', '), 'types'], ['🤲', 'দোয়া কার্ডের ফন্ট ও আকার', 'দোয়া ও জিকিরের আরবি ফন্ট, আরবি ও বাংলার আকার', 'dfont'], ['🔢', 'একবারে কয়টা শব্দ', `এখন ${bn(c.per)}টা — কুইজ ও রিভিশনে`, 'per'],
    ['📜', 'কুরআন মাজীদের ফন্ট', (MFONT_LIST.find(f => f[0] === c.mf) || [, c.mf])[1], 'mfont'],
    ['🔍', 'কুরআন মাজীদের লেখার আকার', 'হাফেজি পাতার লেখা বড়/ছোট', 'msize'], ['📖', 'পাতা উল্টানোর অ্যানিমেশন', 'ছাপা পাতা মোডে বইয়ের মতো পাতা উল্টানো', null, 'flip'], ['↩', 'ভুল হলে টিক উঠে যাবে', 'কুইজে পরপর ২ বার ভুল হলে শব্দের টিক উঠে যাবে', null, 'untick'], ['♻', 'সব সেটিং ডিফল্টে ফেরত', 'সব সেটিং আগের মতো হবে', 'reset']];
  el.innerHTML = `<div class="card setl">${ROWS.map(([i, t, d, k, sk]) => `<div class="srow" data-p="${k || ''}"><span class="si">${i}</span>
    <span class="st"><b>${t}</b><small>${d}</small></span>${sk ? sw(sk, c[sk]) : ''}</div>`).join('')}</div>`;
  el.querySelector('.setl').onclick = e => { const r = e.target.closest('.srow'); if (r && r.dataset.p) POPS[r.dataset.p](); };
  el.querySelector('.setl').onchange = e => setVal(c => c[e.target.dataset.k] = e.target.checked);
}
