/* কুরআন মাজীদ পাতা — হাফেজি কুরআনের মতো ১৫ লাইনের পাতা + তিলাওয়াত প্লেয়ার + মুখস্থ যাচাই + ছাপা পাতা মোড।
   ডেটা: data/mushaf.json, data/m/<পারা>.json — IndoPak ১৫ লাইন (৬১০ পাতা) লেআউট, সোর্স: Quran.com QDC API (mushaf=6, text_indopak)।
   অডিও: everyayah.com এর আয়াতভিত্তিক mp3 (CORS খোলা; service worker একবার শোনা আয়াত ক্যাশে রাখে)।
   ছাপা পাতা: ব্যবহারকারীর দেওয়া "ইমদাদিয়া হাফেজি কুরআন" PDF (৬১১ পাতা; ০ = কভার) থেকে pages/<পাতা>.webp
     (PyMuPDF দিয়ে 200dpi ধূসর, WebP q50)। PDF এর n নং পাতা = এই লেআউটের n নং পাতা — তাই offset 0।
   অন্য ছবি/PDF ব্যবহার করতে "pages" ফোল্ডারে রাখুন:
     pages/config.json = {"type":"img","ext":"webp","offset":0}  → pages/<পাতা+offset>.webp
     অথবা {"type":"pdf","file":"quran.pdf","offset":0}           → PDF এর (পাতা+offset) নম্বর পাতা (pdf.js দিয়ে) */
const RECITERS = [['Alafasy_128kbps', 'মিশারি রাশিদ আল-আফাসি'], ['Abdurrahmaan_As-Sudais_192kbps', 'আব্দুর রহমান আস-সুদাইস'],
  ['Yasser_Ad-Dussary_128kbps', 'ইয়াসির আদ-দাওসারি'], ['Hani_Rifai_192kbps', 'হানি আর-রিফাই'], ['Nasser_Alqatami_128kbps', 'নাসের আল-কাতামি'],
  ['MaherAlMuaiqly128kbps', 'মাহের আল-মুয়াইকিলি'], ['Ghamadi_40kbps', 'সাদ আল-গামিদি'], ['Saood_ash-Shuraym_128kbps', 'সাউদ আশ-শুরাইম'],
  ['Abdul_Basit_Murattal_192kbps', 'আব্দুল বাসিত আব্দুস সামাদ'], ['Minshawy_Murattal_128kbps', 'মুহাম্মদ সিদ্দিক আল-মিনশাভি'],
  ['Husary_128kbps', 'মাহমুদ খলিল আল-হুসারি'], ['Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net', 'আহমাদ আল-আজমি'],
  ['Abdullah_Basfar_192kbps', 'আব্দুল্লাহ বাসফার'], ['Abu_Bakr_Ash-Shaatree_128kbps', 'আবু বকর আশ-শাতরি'], ['Fares_Abbad_64kbps', 'ফারেস আব্বাদ']];
// কুরআন মাজীদের ফন্ট (শুধু এই পাতার জন্য) — সব ফ্রি:
//  PDMS Saleem QuranFont: PDMS/quran.mursil.com এর ফ্রিওয়্যার (কপি: github.com/rizaumami/quran-epub)
//  IndoPak Nastaleeq ও Me Quran: QUL/Quran.com (github.com/quran/quran.com-frontend-next)
//  KFGQPC Uthmanic Hafs: King Fahd Complex; Amiri Quran, Scheherazade New, Lateef, Noto Naskh Arabic: Google Fonts (OFL)
const MFONT_LIST = [['PDMS Saleem', 'PDMS Saleem (হাফেজি)'], ['IndoPak Nastaleeq', 'IndoPak Nastaleeq (QUL)'],
  ['KFGQPC Uthmanic', 'KFGQPC Uthmanic Hafs (মদিনা)'], ['Amiri Quran', 'Amiri Quran'], ['Scheherazade New', 'Scheherazade New'], ['Lateef', 'Lateef'], ['Noto Naskh Arabic', 'Noto Naskh Arabic']];
const MFONTS = Object.fromEntries(MFONT_LIST.map(([v]) => [v, v])); // সেটিংস পাতার নমুনার জন্য
const pad3 = n => String(n).padStart(3, '0');
const audUrl = (f, s, a) => `https://everyayah.com/data/${f}/${pad3(s)}${pad3(a)}.mp3`;
let MI = null, MJ = {}, PCONF; // mushaf index, পারা ক্যাশ, ছাপা পাতার কনফিগ
const AUD = new Audio(), SMP = new Audio(); AUD.preservesPitch = true;
let PL = { q: [], i: 0 }, memo = false, zoomed = false;
const MP = () => S.mp || (S.mp = { page: 1, mode: 'text' });
const pageJuz = p => MI.pjuz[p - 1];

// ---------- পাতা ----------
async function mushafPage() {
  MI = MI || await getJSON('data/mushaf.json');
  const c = cfg(), mp = MP();
  view.innerHTML = `<div class="mtop"><h2>কুরআন মাজীদ</h2><p class="muted">হাফেজি কুরআনের মতো পাতা উল্টে পড়ুন</p>
    <div class="seg"><button data-m="text">লেখা</button><button data-m="img">ছাপা পাতা</button></div></div>
    <div class="card mctl"><select id="msur">${INDEX.map(s => `<option value="${s.n}">${bn(s.n)}. ${s.bn} — ${s.ar}</option>`).join('')}</select>
      <select id="mjuz">${MI.juz.map((p, i) => `<option value="${i + 1}">পারা ${bn(i + 1)}</option>`).join('')}</select>
      <div class="row mgo"><input type="number" id="gj" min="1" max="30" placeholder="পারা"><input type="number" id="gp" min="1" max="25" placeholder="পাতা"><button class="btn" id="gbtn">যান</button></div>
      <div class="row"><button class="btn l sm" id="memo">মুখস্থ যাচাই: বন্ধ</button><button class="btn l sm" id="fs">⛶ পূর্ণ স্ক্রিন</button><button class="btn l sm" id="mfb">🅰 ফন্ট</button>
      <span id="memob" hidden><button class="btn l sm" id="mopen">সব খুলুন</button><button class="btn l sm" id="mclose2">আবার ঢাকুন</button></span></div></div>
    <div class="card player"><button class="pbtn" id="pp">▶</button><button class="rsel" id="rsel"></button>
      <label class="spd"><input type="range" id="spd" min=".5" max="2" step=".05" value="${c.speed}"><b id="spdv"></b></label></div>
    <div class="mstage" id="mstage"><button class="marr l" id="nextp" title="পরের পাতা">‹</button><div id="mpg"></div><button class="marr r" id="prevp" title="আগের পাতা">›</button></div>
    <div class="pslide" id="pslide" hidden><div class="pswrap"><b id="pbub" hidden></b><input type="range" id="prange" min="1" max="${MI.total}" dir="rtl"></div><span id="psl"></span></div>`;
  view.querySelectorAll('.seg button').forEach(b => b.onclick = () => { MP().mode = b.dataset.m; save(); stopAudio(); drawPage(); if (b.dataset.m === 'img') setTimeout(() => $('#mstage').scrollIntoView({ behavior: 'smooth' }), 100); });
  $('#msur').onchange = e => goPage(MI.surah[e.target.value - 1]);
  $('#mjuz').onchange = e => goPage(MI.juz[e.target.value - 1]);
  $('#gbtn').onclick = () => { const j = +$('#gj').value, p = +$('#gp').value; if (j >= 1 && j <= 30 && p >= 1) goPage(Math.min(MI.juz[j - 1] + p - 1, j < 30 ? MI.juz[j] - 1 : MI.total)); };
  $('#memo').onclick = () => { memo = !memo; drawPage(); };
  $('#mopen').onclick = () => view.querySelectorAll('.ml').forEach(l => l.classList.add('open'));
  $('#mclose2').onclick = () => view.querySelectorAll('.ml').forEach(l => l.classList.remove('open'));
  $('#fs').onclick = () => { const st = $('#mstage'); st.requestFullscreen?.().then(() => pushLayer(() => document.fullscreenElement && document.exitFullscreen())); };
  $('#nextp').onclick = () => step(1); $('#prevp').onclick = () => step(-1);
  // পাতা-স্লাইডার: টানার সময় "পারা ৫ • পৃষ্ঠা ৮", ছাড়লে ওই পাতায়
  $('#prange').oninput = e => { const b = $('#pbub'); b.hidden = false; b.textContent = pjLabel(+e.target.value); };
  $('#prange').onchange = e => { $('#pbub').hidden = true; goPage(+e.target.value); };
  // ছাপা পাতা: কিনারায় চাপলে উল্টানো (বাম = পরের, ডান = আগের); ডাবল ট্যাপে জুম
  $('#mstage').onclick = e => {
    if (MP().mode !== 'img' || zoomed || !e.target.closest('.book')) return;
    const r = $('.book').getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    if (x < .15) step(1); else if (x > .85) step(-1);
  };
  $('#mstage').ondblclick = e => {
    if (MP().mode !== 'img') return;
    if (zoomed) return history.back();
    zoomed = true; $('#mstage').classList.add('zoom'); pushLayer(() => { zoomed = false; $('#mstage')?.classList.remove('zoom'); });
  };
  $('#pp').onclick = () => AUD.src && !AUD.paused ? AUD.pause() : (AUD.src && PL.i < PL.q.length ? AUD.play() : playFrom(null));
  $('#rsel').onclick = reciterPop; $('#mfb').onclick = mfontPop;
  $('#spd').oninput = e => { setSpeed(+e.target.value); };
  setSpeed(c.speed, false); updRecBtn();
  // swipe: আঙুল বাম→ডানে টানলে পরের পাতা (কুরআনের মতো), ডান→বামে আগের পাতা
  let x0, y0;
  const bk = () => view.querySelector('.book');
  $('#mstage').ontouchstart = e => { if (e.touches.length > 1) return x0 = null; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
  $('#mstage').ontouchmove = e => { // টানার সাথে সাথে পাতা নড়বে
    if (zoomed || x0 == null || e.touches.length > 1 || !bk()) return;
    const dx = e.touches[0].clientX - x0; bk().style.transform = `translateX(${dx * .5}px) rotateY(${dx / 25}deg)`;
  };
  $('#mstage').ontouchend = e => {
    if (bk()) bk().style.transform = '';
    if (zoomed || x0 == null || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 80) step(dx > 0 ? 1 : -1);
  };
  drawPage();
  if (MP().mode === 'img') setTimeout(() => $('#mstage')?.scrollIntoView(), 300);
}
function setSpeed(v, store = true) {
  AUD.playbackRate = AUD.defaultPlaybackRate = v; if ($('#spdv')) $('#spdv').textContent = bn(v.toFixed(2)) + 'x';
  if (store) setVal(c => c.speed = v);
}
function goPage(p, dir) {
  p = Math.max(1, Math.min(MI.total, p)); if (p === MP().page && !dir) return drawPage();
  if (p === MP().page) return;
  MP().page = p; save(); stopAudio(); drawPage(dir);
}
addEventListener('keydown', e => {
  if (!location.hash.startsWith('#/mushaf') || /INPUT|SELECT/.test(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') step(1); if (e.key === 'ArrowRight') step(-1);
});

// PC তে ছাপা পাতা = খোলা বইয়ের মতো দুই পাতা (ডানে বিজোড়/আগের, বামে পরের) → এক ধাপে ২ পাতা
const spread = () => MP().mode === 'img' && innerWidth > 900;
function step(d) { const p = MP().page, n = spread() ? (p - ((p - 1) % 2)) + 2 * d : p + d; goPage(n, d > 0 ? 'L' : 'R'); }
const surahOf = p => MI.surah.reduce((s, st, i) => st <= p ? i + 1 : s, 1);
const pjLabel = p => { const j = pageJuz(p); return `পারা ${bn(j)} • পৃষ্ঠা ${bn(p - MI.juz[j - 1] + 1)}`; };
async function pageData(p) { const j = pageJuz(p); return (await (MJ[j] || (MJ[j] = getJSON(`data/m/${j}.json`))))[p]; }

async function drawPage(dir) {
  const mp = MP(), p = mp.page, box = $('#mpg'); if (!box) return;
  $('#mstage').classList.toggle('imgm', mp.mode === 'img'); // ছাপা পাতা: বই পুরো জায়গা জুড়ে
  if (mp.mode === 'img') { // ছাপা পাতা: টেক্সট ডেটা লাগে না
    view.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.m === 'img'));
    $('#memo').hidden = $('#memob').hidden = true; $('#pslide').hidden = false;
    return drawBook(dir);
  }
  $('#pslide').hidden = true;
  const lines = await pageData(p), first = lines[0][1][0], s0 = INDEX[first[0] - 1], j = pageJuz(p);
  view.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.m === mp.mode));
  $('#msur').value = first[0]; $('#mjuz').value = j;
  $('#memo').hidden = mp.mode === 'img'; $('#memo').textContent = 'মুখস্থ যাচাই: ' + (memo ? 'চালু' : 'বন্ধ');
  $('#memob').hidden = !memo || mp.mode === 'img'; $('#memo').classList.toggle('on', memo);
  const foot = `<div class="mfoot">পারা ${bn(j)} • পৃষ্ঠা ${bn(p - MI.juz[j - 1] + 1)}</div>`;
  const head = `<div class="mhead"><span>${s0.bn}</span><span class="ar">${s0.ar}</span></div>`;
  {
    let html = '';
    for (const [ln, ws] of lines) {
      const [s] = ws[0];
      if (isSurahStart(lines, ln, s))
        html += `<div class="sbox"><span>সূরা ${INDEX[s - 1].bn}</span><b class="ar">سُورَةُ ${INDEX[s - 1].ar}</b></div>` + (s !== 1 && s !== 9 ? `<div class="ml bism">بِسۡمِ اللّٰهِ الرَّحۡمٰنِ الرَّحِيۡمِ</div>` : '');
      html += `<div class="ml${ws.length < 4 ? ' c' : ''}"><span class="mfit">${ws.map(([s, a, t]) => t === null
        ? `<span class="mw end" data-k="${s}:${a}"><i>${arNum(a)}</i></span>` : `<span class="mw" data-k="${s}:${a}">${t}</span>`).join(' ')}</span></div>`;
    }
    box.innerHTML = `<div class="mpage${memo ? ' memo' : ''}" dir="rtl" style="font-family:'${cfg().mf}'">${head}<div class="mlines${p <= 2 ? ' first' : ''}">${html}</div>${foot}</div>`;
    fitLines(); bindWords();
  }
  if (dir) { box.classList.remove('flipL', 'flipR'); void box.offsetWidth; box.classList.add('flip' + dir); }
}
// সূরার শুরু (আয়াত ১ এর প্রথম শব্দ এই লাইনে)
const isSurahStart = (lines, ln, s) => { const l = lines.find(x => x[0] === ln)[1]; return l[0][0] === s && l[0][1] === 1 && !lines.some(x => x[0] < ln && x[1].some(w => w[0] === s)); };
// fit-to-width: শব্দের মাঝে ফাঁক না বাড়িয়ে প্রতি লাইনের ফন্ট-সাইজ + হালকা horizontal scale দিয়ে পুরো চওড়া ভরানো
async function fitLines() {
  await document.fonts.ready;
  const it = [...view.querySelectorAll('.mlines .ml .mfit')].map(f => { f.style.fontSize = ''; f.style.transform = ''; return { f, l: f.parentElement }; });
  it.forEach(x => { x.W = x.l.clientWidth; x.r = x.W / (x.f.offsetWidth || 1); });
  const rs = it.filter(x => !x.l.classList.contains('bism')).map(x => x.r).sort((a, b) => a - b);
  if (!rs.length) return;
  // পুরো পাতায় এক মাপের লেখা: মাঝের (median) লাইন অনুযায়ী; প্রথম দুই পাতার (ফাতিহা/বাকারার শুরু) লাইন ছোট, তাই সীমা কম
  const m = Math.min(rs[rs.length >> 1], MP().page <= 2 ? 1.45 : 2.4), fs = parseFloat(getComputedStyle(it[0].f).fontSize);
  it.forEach(({ f, l, W, r }) => {
    f.style.fontSize = fs * m + 'px';
    if (l.classList.contains('bism') || l.classList.contains('c') || (r > m * 1.3 && MP().page > 2)) { if (f.offsetWidth > W) f.style.transform = `scaleX(${W / f.offsetWidth})`; return; } // ছোট লাইন: মাঝখানে
    f.style.transform = `scaleX(${Math.min(MP().page <= 2 ? 1.4 : 1.2, W / f.offsetWidth)})`; // বাকি সামান্য পার্থক্য horizontal scale দিয়ে
  });
}
// ফন্ট পপআপ: প্রতিটা ফন্টের কার্ডে নমুনা; চাপলে সাথে সাথে বদল + লেখার আকার
function mfontPop() {
  const cur = cfg().mf;
  openModal(`<h3>কুরআন মাজীদের ফন্ট</h3><div class="msz"><button id="mszm">–</button><input type="range" id="msz" min=".7" max="1.6" step=".05" value="${cfg().mScale}"><button id="mszp">+</button></div>
    ${MFONT_LIST.map(([v, l]) => `<div class="fcard${v === cur ? ' on' : ''}" data-f="${v}"><small>${l}</small><div style="font-family:'${v}'">بِسۡمِ اللّٰهِ الرَّحۡمٰنِ الرَّحِيۡمِ<br>اَلۡحَمۡدُ لِلّٰهِ رَبِّ الۡعٰلَمِيۡنَ</div></div>`).join('')}`);
  const sz = v => { v = Math.max(.7, Math.min(1.6, Math.round(v * 20) / 20)); $('#msz').value = v; setVal(c => c.mScale = v); drawPage(); };
  $('#msz').oninput = e => sz(+e.target.value);
  $('#mszm').onclick = () => sz(cfg().mScale - .05); $('#mszp').onclick = () => sz(cfg().mScale + .05);
  $('#mbody').onclick = e => {
    const c = e.target.closest('.fcard'); if (!c) return;
    setVal(x => x.mf = c.dataset.f); document.querySelectorAll('.fcard').forEach(x => x.classList.toggle('on', x === c)); drawPage();
  };
}
function bindWords() {
  const pg = view.querySelector('.mlines'); let t, long = false;
  pg.onpointerdown = e => { const w = e.target.closest('.mw'); long = false; if (w && !memo) t = setTimeout(() => { long = true; wbwPop(w.dataset.k); }, 550); };
  pg.onpointerup = pg.onpointerleave = pg.onpointercancel = () => clearTimeout(t);
  pg.oncontextmenu = e => { const w = e.target.closest('.mw'); if (w && !memo) { e.preventDefault(); clearTimeout(t); if (!long) wbwPop(w.dataset.k); long = true; } };
  pg.onclick = e => {
    if (memo) { const l = e.target.closest('.ml'); if (l) l.classList.toggle('open'); return; }
    const w = e.target.closest('.mw'); if (!w || long) return;
    playFrom(w.dataset.k);
  };
}
function wbwPop(k) {
  const [s, a] = k.split(':');
  openModal(`<button class="btn" id="gowbw" style="width:100%">📖 এই আয়াতের শব্দার্থ দেখুন</button><p class="muted" style="text-align:center">${bn(s)}:${bn(a)}</p>`, 'mini');
  $('#gowbw').onclick = () => { closeModal(); setTimeout(() => location.hash = `#/s/${s}/${a}`, 80); };
}

// ---------- ছাপা পাতা ----------
async function drawBook(dir) {
  if (PCONF === undefined) PCONF = await fetch('pages/config.json').then(r => r.ok ? r.json() : null).catch(() => null);
  const box = $('#mpg'); if (!box) return;
  if (!PCONF) return box.innerHTML = `<div class="mpage"><p class="muted" style="padding:20px">ছাপা পাতার ছবি এখনো যোগ করা হয়নি।</p></div>`;
  let p = MP().page; const two = spread(); if (two) p -= (p - 1) % 2;
  const src = i => `pages/${i + (PCONF.offset || 0)}.${PCONF.ext || 'webp'}`, s = INDEX[surahOf(p) - 1];
  $('#msur').value = s.n; $('#mjuz').value = pageJuz(p); $('#prange').value = p;
  $('#psl').textContent = `${pjLabel(p)} — ${s.bn}`; $('#title').textContent = 'সূরা ' + s.bn; // উপরের বারে এখনকার সূরা
  const img = i => i >= 1 && i <= MI.total ? `<img src="${src(i)}" alt="পাতা ${bn(i)}" draggable="false">` : '';
  // পুরোনো পাতার কপি — উল্টানোর অ্যানিমেশনের জন্য
  const old = dir && cfg().flip !== false && box.querySelector(dir === 'L' ? '.pg.left, .pg.one' : '.pg.right, .pg.one');
  const oldR = old && old.getBoundingClientRect(), clone = old && old.cloneNode(true);
  box.innerHTML = `<div class="book${two ? ' two' : ''}">${two ? `<div class="pg left">${img(p + 1)}</div><div class="pg right">${img(p)}</div>` : `<div class="pg one">${img(p)}</div>`}</div>`;
  if (clone) { // বইয়ের মতো পাতা উল্টানো: পরের পাতা = বাম থেকে ডানে (ভাঁজ বরাবর ঘুরে), ০.৪৫ সেকেন্ড
    const b = box.querySelector('.book').getBoundingClientRect();
    clone.classList.add('turning');
    Object.assign(clone.style, { left: oldR.left - b.left + 'px', top: oldR.top - b.top + 'px', width: oldR.width + 'px', height: oldR.height + 'px', transformOrigin: (dir === 'L') === two ? 'right center' : (dir === 'L' ? 'right center' : 'left center') });
    box.querySelector('.book').append(clone);
    clone.animate([{ transform: 'perspective(1800px) rotateY(0)', filter: 'brightness(1)' },
      { transform: `perspective(1800px) rotateY(${dir === 'L' ? 165 : -165}deg)`, filter: 'brightness(.6)' }], { duration: 450, easing: 'cubic-bezier(.4,.1,.3,1)' }).onfinish = () => clone.remove();
  }
  for (let i = p - 3; i <= p + 4; i++) if (i >= 1 && i <= MI.total) new Image().src = src(i); // আগে-পরে ২-৩ পাতা আগেভাগে
}

// ---------- তিলাওয়াত ----------
function pageKeys() { return [...new Set([...view.querySelectorAll('.mw')].map(w => w.dataset.k))]; }
async function playFrom(k) {
  let keys;
  if (MP().mode === 'img') keys = [...new Set((await pageData(MP().page)).flatMap(l => l[1].map(w => w[0] + ':' + w[1])))];
  else keys = pageKeys();
  PL = { q: keys, i: Math.max(0, k ? keys.indexOf(k) : 0) };
  playCur();
}
function playCur() {
  view.querySelectorAll('.mw.hl').forEach(w => w.classList.remove('hl'));
  if (PL.i >= PL.q.length) return stopAudio(); // পাতার শেষ আয়াতে থামবে
  const k = PL.q[PL.i], [s, a] = k.split(':');
  if (MP().mode === 'text') view.querySelectorAll(`.mw[data-k="${k}"]`).forEach(w => w.classList.add('hl'));
  AUD.src = audUrl(cfg().reciter, s, a); AUD.playbackRate = AUD.defaultPlaybackRate = cfg().speed; AUD.play().catch(() => { });
}
AUD.onended = () => { PL.i++; playCur(); };
AUD.onplay = AUD.onpause = () => { if ($('#pp')) $('#pp').textContent = AUD.paused ? '▶' : '⏸'; };
function stopAudio() { AUD.pause(); AUD.removeAttribute('src'); PL = { q: [], i: 0 }; document.querySelectorAll('.mw.hl').forEach(w => w.classList.remove('hl')); if ($('#pp')) $('#pp').textContent = '▶'; }
function reciterPop() {
  const cur = cfg().reciter;
  openModal(`<h3>ক্বারী বাছাই</h3>${RECITERS.map(([f, n]) => `<div class="rc${f === cur ? ' on' : ''}" data-f="${f}"><button class="rs" data-s="${f}" title="নমুনা">▶</button><span>${n}</span>${f === cur ? '<b>✓</b>' : ''}</div>`).join('')}`);
  $('#mbody').onclick = e => {
    if (e.target.dataset.s) { SMP.src = audUrl(e.target.dataset.s, 1, 1); SMP.play(); clearTimeout(SMP.t); SMP.t = setTimeout(() => SMP.pause(), 5000); return; }
    const r = e.target.closest('.rc'); if (!r) return;
    SMP.pause(); setVal(c => c.reciter = r.dataset.f); updRecBtn(); closeModal();
    if (PL.q.length) playCur();
  };
}
function updRecBtn() { if ($('#rsel')) $('#rsel').textContent = '🎙 ' + (RECITERS.find(r => r[0] === cfg().reciter) || RECITERS[0])[1] + ' ▾'; }
