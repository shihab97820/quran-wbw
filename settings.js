/* সেটিংস মডিউল — সব সেটিং S.set এ থাকে (localStorage + Firestore সিঙ্ক, তাই PC ও মোবাইলে একই)।
   app.js এর S, save, openModal, closeModal, bn ব্যবহার করে। */
const DEF = {
  fs: { ayah: 1.9, war: 1.5, wbn: .85, tr: 1, tf: 1.05 },                  // লেখার আকার (rem)
  col: { ayah: '#222222', war: '#222222', wbn: '#444444', tr: '#222222', tf: '#222222' }, // রং
  arFont: 'Amiri Quran', bnFont: 'Hind Siliguri',
  showW: true, showTr: true, hideLn: false,                                  // দেখাবে কি না
  types: ['mean', 'ar', 'match', 'tf', 'recall'], per: 10, untick: false,
  mFont: 'IndoPak', mScale: 1, reciter: 'Alafasy_128kbps', speed: 1,       // কুরআন মাজীদ
};
const PARTS = { ayah: 'আয়াতের আরবি', war: 'শব্দের আরবি', wbn: 'শব্দের অর্থ', tr: 'আয়াতের অনুবাদ', tf: 'তাফসীর' };
const SIZE_RANGE = { ayah: [1.2, 3.2], war: [1, 2.6], wbn: [.6, 1.5], tr: [.8, 1.6], tf: [.8, 1.6] };
const AR_FONTS = [['Amiri Quran', 'Amiri Quran'], ['KFGQPC Uthmanic', 'KFGQPC Uthmanic (মক্কা কুরআনের মতো)'], ['Scheherazade New', 'Scheherazade New']];
const BN_FONTS = ['Hind Siliguri', 'Noto Sans Bengali', 'Tiro Bangla'];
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
  r.setProperty('--mscale', c.mScale);
  r.setProperty('--ar-font', `'${c.arFont}'`); r.setProperty('--bn-font', `'${c.bnFont}'`);
  document.body.classList.toggle('noW', !c.showW); document.body.classList.toggle('noTr', !c.showTr);
  document.body.classList.toggle('hideLn', c.hideLn);
}
const setVal = (fn) => { fn(cfg()); applySettings(); save(); };
const sw = (key, on) => `<label class="swt"><input type="checkbox" data-k="${key}"${on ? ' checked' : ''}><i></i></label>`;
const SAMPLE = `<div class="sample"><div class="ayah"><div class="at ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>
  <div class="w"><span class="ar">ٱللَّهِ</span><span class="bn">আল্লাহর</span></div><p class="tr">শুরু করছি আল্লাহর নামে যিনি পরম করুণাময়, অতি দয়ালু।</p></div>
  <p class="tf">এটি তাফসীরের নমুনা লেখা।</p></div>`;

// ---- প্রতিটা সেটিংয়ের পপআপ ----
const POPS = {
  size() {
    const c = cfg();
    openModal(`<h3>লেখার আকার</h3>${Object.entries(PARTS).map(([k, v]) => `<label class="sl">${v}<input type="range" data-k="${k}" min="${SIZE_RANGE[k][0]}" max="${SIZE_RANGE[k][1]}" step=".05" value="${c.fs[k]}"></label>`).join('')}${SAMPLE}`);
    $('#mbody').oninput = e => e.target.dataset.k && setVal(c => c.fs[e.target.dataset.k] = +e.target.value);
  },
  font() {
    const c = cfg(), opt = (name, val, label, cur, cls, sample) => `<label class="fo"><input type="radio" name="${name}" value="${val}"${val === cur ? ' checked' : ''}>
      <span>${label}<span class="${cls}" style="font-family:'${val}'">${sample}</span></span></label>`;
    openModal(`<h3>আরবি ফন্ট</h3>${AR_FONTS.map(([v, l]) => opt('ar', v, l, c.arFont, 'fs-ar', 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ')).join('')}
      <h3>বাংলা ফন্ট</h3>${BN_FONTS.map(v => opt('bnf', v, v + (v === DEF.bnFont ? ' (ডিফল্ট)' : ''), c.bnFont, 'fs-bn', 'সমস্ত প্রশংসা আল্লাহর জন্য')).join('')}`);
    $('#mbody').onchange = e => setVal(c => c[e.target.name === 'ar' ? 'arFont' : 'bnFont'] = e.target.value);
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
  mfont() {
    const c = cfg();
    openModal(`<h3>কুরআন মাজীদের ফন্ট</h3>${[['IndoPak', 'IndoPak (ডিফল্ট)'], ['KFGQPC', 'KFGQPC Uthmanic Hafs (মদিনা)'], ['Amiri Quran', 'Amiri Quran'], ['Scheherazade New', 'Scheherazade New']]
      .map(([v, l]) => `<label class="fo"><input type="radio" name="mf" value="${v}"${v === c.mFont ? ' checked' : ''}><span>${l}<span class="fs-ar" style="font-family:'${MFONTS[v]}'">اَلۡحَمۡدُ لِلّٰهِ رَبِّ الۡعٰلَمِيۡنَ</span></span></label>`).join('')}`);
    $('#mbody').onchange = e => setVal(c => c.mFont = e.target.value);
  },
  msize() {
    const c = cfg();
    openModal(`<h3>কুরআন মাজীদের লেখার আকার</h3><input type="range" id="msz" min=".7" max="1.6" step=".05" value="${c.mScale}" style="width:100%;accent-color:var(--g)">
      <div class="mpage" dir="rtl" style="font-family:'${MFONTS[c.mFont]}'"><div class="ml">اَلۡحَمۡدُ لِلّٰهِ رَبِّ الۡعٰلَمِيۡنَ</div></div>`);
    $('#msz').oninput = e => setVal(c => c.mScale = +e.target.value);
  },
  reset() {
    if (!confirm('সব সেটিং ডিফল্টে ফেরত যাবে। নিশ্চিত?')) return;
    S.set = {}; applySettings(); save(); settingsPage();
  },
};

// ---- সেটিংস পাতা ----
function settingsPage() {
  const c = cfg();
  const ROWS = [['🔠', 'লেখার আকার', 'আরবি, শব্দার্থ, অনুবাদ ও তাফসীরের আকার', 'size'], ['🅰', 'ফন্ট', 'আরবি ও বাংলা ফন্ট বাছুন', 'font'],
    ['🎨', 'লেখার রং', 'আয়াত, শব্দ, অর্থ, অনুবাদ ও তাফসীরের রং', 'color'], ['👁', 'দেখাবে কি না', 'শব্দার্থ, অনুবাদ, শেখা শব্দের অর্থ', 'show'],
    ['🧩', 'কুইজের ধরন', c.types.map(t => QT[t]).join(', '), 'types'], ['🔢', 'একবারে কয়টা শব্দ', `এখন ${bn(c.per)}টা — কুইজ ও রিভিশনে`, 'per'],
    ['📜', 'কুরআন মাজীদের ফন্ট', { IndoPak: 'IndoPak', KFGQPC: 'KFGQPC Uthmanic Hafs' }[c.mFont] || c.mFont, 'mfont'],
    ['🔍', 'কুরআন মাজীদের লেখার আকার', 'হাফেজি পাতার লেখা বড়/ছোট', 'msize'], ['↩', 'ভুল হলে টিক উঠে যাবে', 'কুইজে পরপর ২ বার ভুল হলে শব্দের টিক উঠে যাবে', null], ['♻', 'সব সেটিং ডিফল্টে ফেরত', 'সব সেটিং আগের মতো হবে', 'reset']];
  view.innerHTML = `<div class="card setl">${ROWS.map(([i, t, d, k]) => `<div class="srow" data-p="${k || ''}"><span class="si">${i}</span>
    <span class="st"><b>${t}</b><small>${d}</small></span>${k ? '' : sw('untick', c.untick)}</div>`).join('')}</div>`;
  view.querySelector('.setl').onclick = e => { const r = e.target.closest('.srow'); if (r && r.dataset.p) POPS[r.dataset.p](); };
  view.querySelector('.setl').onchange = e => setVal(c => c.untick = e.target.checked);
}
