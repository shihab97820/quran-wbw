/* শব্দে শব্দে কুরআন — মূল অ্যাপ (সাধারণ JS, কোনো framework নেই)
   ডেটা: data/ (tools/build_data.py দিয়ে বানানো; সোর্স Quran.com API v4 + Quranic Arabic Corpus) */

// ================= ১. Firebase কনফিগ — Voice-Notes অ্যাপের একই প্রজেক্ট (voice-notes-6dca6) =================
// এই অ্যাপের সব ডেটা শুধু quranApp/{uid}/data/state এ — Voice-Notes এর users/... তে কখনো হাত দেয় না
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAqAUT9stra0LuM55tkO7ZS6t_sbcnPp4k',
  authDomain: 'voice-notes-6dca6.firebaseapp.com',
  projectId: 'voice-notes-6dca6',
  storageBucket: 'voice-notes-6dca6.firebasestorage.app',
  messagingSenderId: '710710626172',
  appId: '1:710710626172:web:142c12b3c472b5dcc086f9',
};
const stateDoc = () => db.collection('quranApp').doc(user.uid).collection('data').doc('state');

// ================= ২. সাধারণ সাহায্যকারী =================
const $ = s => document.querySelector(s);
const view = $('#view');
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DAY = 864e5, INTERVALS = [1, 3, 7, 15, 30]; // spaced repetition (দিন)
const getJSON = u => fetch(u).then(r => r.json());

// ================= ৩. ডেটা =================
let INDEX = [], VOCAB = [], LEX = null, TOTAL = 0;
const SURAH = {}; // লোড করা সূরা ক্যাশ
const loadSurah = n => SURAH[n] || (SURAH[n] = getJSON(`data/s/${n}.json`));
const loadLex = () => LEX || (LEX = getJSON('data/lex.json'));

// ================= ৪. স্টেট (localStorage + Firestore সিঙ্ক) =================
// learned: {wordId:1}, srs: {wordId:[stage,dueMs]}, wrong: {wordId:সঠিকের ধারা}, last: {s,a}, upd: সময়
let S = Object.assign({ learned: {}, srs: {}, wrong: {}, last: null, upd: 0 }, JSON.parse(localStorage.getItem('qwbw') || '{}'));
let db = null, user = null, pushTimer = null, firstSnap = true;

function save(sync = true) {
  S.upd = Date.now();
  localStorage.setItem('qwbw', JSON.stringify(S));
  if (sync && db && user) { clearTimeout(pushTimer); pushTimer = setTimeout(push, 1500); }
}
// ক্লাউডে লেখা: অবস্থা দেখায় (চলছে / হয়েছে / অফলাইন / সমস্যা) — আগে এরর চুপচাপ হারিয়ে যেত
function push() {
  if (!db || !user) return;
  setSync(navigator.onLine ? 'busy' : 'off');
  stateDoc().set({ d: JSON.stringify(S), upd: S.upd }).then(syncDone).catch(syncErr);
}
// ---- সিঙ্কের অবস্থা: অ্যাকাউন্ট পাতা + হেডারের বিন্দু ----
let SYNC = { st: 'none', msg: '' };
const syncDone = () => { localStorage.setItem('syncAt', Date.now()); setSync('ok'); };
function syncErr(e) {
  console.warn('sync', e);
  const c = e && e.code || '';
  if (c === 'unavailable' || !navigator.onLine) return setSync('off');
  setSync('err', c === 'permission-denied' ? 'অনুমতি নেই — Firebase এর Firestore rules এ quranApp এর নিয়ম বসানো হয়নি বা Publish হয়নি।'
    : c === 'unauthenticated' ? 'লগইন মেয়াদ শেষ — আবার লগইন করুন।' : 'সিঙ্ক করা যায়নি (' + (c || e.message || 'অজানা') + ')।');
}
function setSync(st, msg = '') {
  SYNC = { st, msg };
  const d = $('#sdot'); if (d) { d.className = 'sdot ' + (user ? st : 'none'); d.title = { ok: 'সিঙ্ক ঠিক আছে', busy: 'সিঙ্ক হচ্ছে', err: 'সিঙ্কে সমস্যা', off: 'অফলাইন' }[st] || ''; }
  if ($('#syncSt')) $('#syncSt').innerHTML = syncHtml(), $('#sretry') && ($('#sretry').onclick = () => { firstSnap = true; listen(); push(); });
}
function syncHtml() {
  const t = +localStorage.getItem('syncAt'), tm = t ? bn(new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) : '';
  return { busy: '<span class="spin1"></span> সিঙ্ক হচ্ছে...', ok: `<b class="okc">✓</b> সিঙ্ক হয়েছে${tm ? ' • ' + tm : ''}`,
    off: '<b class="offc">●</b> অফলাইন — নেট এলে সিঙ্ক হবে', none: 'সিঙ্ক শুরু হচ্ছে...',
    err: `<b class="errc">✕</b> ${SYNC.msg}<br><button class="btn sm" id="sretry">আবার চেষ্টা করুন</button>` }[SYNC.st];
}
addEventListener('offline', () => user && setSync('off'));
addEventListener('online', () => user && push());

function toggleLearn(id, on) {
  if (on) { S.learned[id] = 1; S.srs[id] = S.srs[id] || [0, Date.now() + DAY]; }
  else { delete S.learned[id]; delete S.srs[id]; }
  save();
  document.querySelectorAll(`[data-w="${id}"]`).forEach(el => { el.classList.toggle('ln', on); const c = el.querySelector('input'); if (c) c.checked = on; });
}

// ভুলের তালিকা: ভুল হলে যোগ, পরপর ৩ বার সঠিক হলে বাদ
// সেটিং চালু থাকলে কুইজে পরপর ২ বার ভুল হলে টিক উঠে যায় (S.miss = পরপর ভুলের সংখ্যা)
function markAnswer(id, ok) {
  S.miss = S.miss || {};
  if (!ok) {
    S.wrong[id] = 0; S.miss[id] = (S.miss[id] || 0) + 1;
    if (cfg().untick && S.miss[id] >= 2 && S.learned[id]) { delete S.miss[id]; toggleLearn(id, false); }
  } else { delete S.miss[id]; if (id in S.wrong && ++S.wrong[id] >= 3) delete S.wrong[id]; }
}

// Firebase চালু (কনফিগ থাকলে)
function initFirebase() {
  if (!FIREBASE_CONFIG.apiKey || typeof firebase === 'undefined') return;
  firebase.initializeApp(FIREBASE_CONFIG);
  db = firebase.firestore();
  db.enablePersistence({ synchronizeTabs: true }).catch(() => {}); // অফলাইন persistence
  firebase.auth().onAuthStateChanged(u => {
    user = u; firstSnap = true; listen(); setSync(u ? (navigator.onLine ? 'busy' : 'off') : 'none');
    if (location.hash.startsWith('#/account')) render();
  });
}
let unsub = null;
function listen() { // নিজের ডকুমেন্ট শোনা: অন্য ডিভাইসের বদল এখানে আসে
  if (unsub) unsub(), unsub = null;
  if (!user) return;
  unsub = stateDoc().onSnapshot({ includeMetadataChanges: true }, snap => {
      if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) syncDone(); // সার্ভারের সাথে মিলেছে
      if (snap.metadata.hasPendingWrites) return;
      if (!snap.exists && snap.metadata.fromCache) return; // সার্ভারের উত্তরের অপেক্ষা
      const R = snap.exists ? JSON.parse(snap.data().d) : null;
      if (firstSnap) { // প্রথমবার: লোকাল আর ক্লাউড মিলিয়ে নেওয়া (কিছু হারাবে না)
        firstSnap = false;
        // প্রথমবার লগইন: এই ডিভাইসের ডেটা অ্যাকাউন্টের সাথে মিশে যায় (টিক, রিভিশন, ভুলের তালিকা — দুই দিকের সব)
        if (R) for (const k of ['learned', 'srs', 'wrong', 'miss', 'fav', 'dlast']) S[k] = Object.assign({}, S[k], R[k]);
        if (R) for (const k of ['set', 'last', 'mp']) if (R[k]) S[k] = R[k]; // সেটিং, চালিয়ে যান, কুরআন মাজীদের পাতা: অ্যাকাউন্টেরটা
        save(); push(); render(); return;
      }
      if (R && R.upd > S.upd) { S = R; localStorage.setItem('qwbw', JSON.stringify(S)); render(); }
    }, syncErr);
}

// ================= ৫. রাউটিং ও Back বাটন =================
// রুট: #/ (হোম), #/s/N/A (সূরা), #/quiz, #/quiz/run, #/progress, #/account
// পপআপ খুললে history.pushState — Back চাপলে আগে পপআপ বন্ধ হয়।
// স্তর (পপআপ, পূর্ণ স্ক্রিন, জুম): খুললে history তে একটা ধাপ; Back চাপলে সবার উপরেরটা বন্ধ হয়
const LAYERS = [];
function pushLayer(close) { LAYERS.push(close); history.pushState({ l: LAYERS.length }, ''); }
addEventListener('popstate', () => { if (LAYERS.length && (history.state?.l || 0) < LAYERS.length) LAYERS.pop()(); });
let modalOpen = false;
function openModal(html, cls = '') {
  $('#mbody').innerHTML = html; $('#modal').hidden = false; $('#modal').className = 'modal ' + cls; $('.sheet').style.height = '';
  if (!modalOpen) { modalOpen = true; pushLayer(() => { modalOpen = false; $('#modal').hidden = true; }); }
}
const closeModal = () => modalOpen && history.back();
$('#mclose').onclick = closeModal;
$('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
addEventListener('hashchange', render);

async function render() {
  if (!INDEX.length) return;
  const p = location.hash.slice(2).split('/');
  applySettings();
  const tab = { s: 'home', '': 'home', mushaf: 'mushaf', dua: 'dua', quiz: 'quiz', progress: 'progress', settings: 'settings', account: 'account' }[p[0]] || 'home';
  document.querySelectorAll('[data-tab]').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  $('#title').textContent = { home: 'সূরা', mushaf: 'কুরআন মাজীদ', dua: 'দোয়া ও জিকির', quiz: 'কুইজ', progress: 'অগ্রগতি', settings: 'সেটিংস', account: 'অ্যাকাউন্ট' }[tab];
  $('#av').textContent = user ? (user.displayName || user.email || '?')[0].toUpperCase() : '👤';
  if (tab !== 'mushaf' && typeof stopAudio === 'function') stopAudio();
  if (p[0] === 'mushaf') return mushafPage();
  if (p[0] === 'dua') return duaPage(p);
  if (p[0] === 's') return surahPage(+p[1], +p[2] || 0);
  if (p[0] === 'quiz') return p[1] === 'run' ? quizRun() : quizSetup();
  if (p[0] === 'progress') return progressPage();
  if (p[0] === 'account') return accountPage();
  if (p[0] === 'settings') return settingsPage();
  homePage();
}

// ================= ৬. হোম: রিভিশন + সূরা তালিকা =================
let REV = null, FOCUS_Q = false;
document.querySelectorAll('[data-tab="settings"]').forEach(a => a.onclick = e => { e.preventDefault(); openSettings(); });
$('#spx').onclick = () => history.back();
$('#spanel').onclick = e => { if (e.target.id === 'spanel') history.back(); };
$('#srch').onclick = () => { FOCUS_Q = true; location.hash === '#/' ? render() : location.hash = '#/'; }; // রিভিশন সেশন {q:[ids], ans}
const surahLearned = s => s.w.reduce((c, id) => c + (S.learned[id] ? 1 : 0), 0);

function homePage() {
  const last = S.last && INDEX[S.last.s - 1];
  view.innerHTML = `<div class="bsm ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>${last ? `<a class="resume card" href="#/s/${S.last.s}/${S.last.a}"><b>▶ চালিয়ে যান</b><span>সূরা ${last.bn} • আয়াত ${bn(S.last.a)}</span></a>` : ''}
    <div id="rev"></div>
    <div class="card"><input type="search" id="q" placeholder="সূরার নাম বা নম্বর খুঁজুন"></div>
    <div class="grid" id="list"></div>`;
  const list = $('#list'), draw = q => {
    list.innerHTML = INDEX.filter(s => !q || String(s.n) === q || bn(s.n) === q || (s.bn + s.m + s.ar).includes(q)).map(s => {
      const l = surahLearned(s), t = s.w.length;
      return `<a class="card" href="#/s/${s.n}" style="text-decoration:none;color:inherit">
        <div class="sc"><div class="num">${bn(s.n)}</div><div class="nm"><b>${s.bn}</b><span class="muted">${s.m} • ${s.t} • ${bn(s.a)} আয়াত</span></div><div class="ar">${s.ar}</div></div>
        <div class="pg"><div class="bar"><i style="width:${l / t * 100}%"></i></div><b>${bn(Math.round(l / t * 100))}%</b></div><div class="muted">${bn(t)}টার মধ্যে ${bn(l)}টা শব্দ শেখা</div></a>`;
    }).join('');
  };
  $('#q').oninput = e => draw(e.target.value.trim());
  if (FOCUS_Q) { FOCUS_Q = false; $('#q').focus(); }
  draw('');
  revision();
}

function revision() {
  const box = $('#rev'); if (!box) return;
  const due = () => Object.keys(S.srs).filter(id => S.srs[id][1] <= Date.now()).map(Number);
  if (!REV) REV = { q: shuffle(due()).slice(0, cfg().per) };
  if (!REV.q.length) {
    const more = due().length;
    box.innerHTML = more ? `<div class="card rev done">এই সেশন শেষ ✓ <button class="btn" id="rmore" style="margin-left:8px">আরো ${bn(Math.min(more, cfg().per))}টা</button></div>`
      : `<div class="card rev done">আজকের রিভিশন শেষ ✓</div>`;
    if (more) $('#rmore').onclick = () => { REV = null; revision(); };
    return;
  }
  const id = REV.q[0], [ar, mean] = VOCAB[id];
  const opts = shuffle([mean, ...distractors(id, 3)]);
  box.innerHTML = `<div class="card rev"><h3>আজকের রিভিশন <span class="muted">(বাকি ${bn(REV.q.length)}টি)</span></h3>
    <div class="big ar">${ar}</div><div class="opts">${opts.map(o => `<button class="opt">${o}</button>`).join('')}</div><div id="rfb"></div></div>`;
  box.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    const ok = b.textContent === mean, st = S.srs[id];
    box.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (x.textContent === mean) x.classList.add('ok'); });
    if (!ok) b.classList.add('no');
    REV.q.shift();
    if (st) {
      if (ok) { st[0] = Math.min(st[0] + 1, INTERVALS.length - 1); st[1] = Date.now() + INTERVALS[st[0]] * DAY; }
      else { st[0] = 0; st[1] = Date.now(); REV.q.splice(Math.min(3, REV.q.length), 0, id); } // ভুল হলে শিগগির আবার
      save();
    }
    $('#rfb').innerHTML = `<p class="fb">${ok ? '✅ সঠিক' : '❌ ভুল — সঠিক: ' + mean}</p><button class="btn" id="rnext">পরবর্তী</button>`;
    $('#rnext').onclick = revision;
  });
}

// ভুল অপশন: অন্য অর্থওয়ালা র‍্যান্ডম শব্দ (বেশি-আসা শব্দ থেকে)
function distractors(id, n, field = 1) {
  const out = new Set(), own = VOCAB[id];
  while (out.size < n) { const v = VOCAB[Math.random() * 3000 | 0]; if (v[1] !== own[1] && v[0] !== own[0]) out.add(v[field]); }
  return [...out];
}

// ================= ৭. সূরা পাতা (শব্দে শব্দে) =================
async function surahPage(n, goAyah) {
  const s = INDEX[n - 1]; if (!s) return location.replace('#/');
  view.innerHTML = '<p class="muted">লোড হচ্ছে…</p>';
  const ayahs = await loadSurah(n);
  if (!location.hash.startsWith(`#/s/${n}`)) return;
  $('#title').textContent = 'সূরা ' + s.bn;
  const hidden = localStorage.getItem('hideMean') === '1', TR = await loadTrans(n);
  if (!location.hash.startsWith(`#/s/${n}`)) return;
  // অংশ ভাগ: ২০ আয়াতের কম হলে পুরো সূরা একটাই; নইলে প্রতি রুকু শেষে (রুকু না থাকলে প্রতি ১০ আয়াত)
  const short = ayahs.length < 20, start = [0];
  const secEnd = i => i === ayahs.length - 1 || (!short && (ayahs[i][4] ? ayahs[i][4] !== ayahs[i + 1][4] : (i + 1) % 10 === 0));
  const quizCard = i => {
    const from = start[start.length - 1]; start.push(i + 1);
    const label = short ? `সূরা ${s.bn}` : `আয়াত ${bn(ayahs[from][0])}–${bn(ayahs[i][0])}`;
    return `<div class="card qcard"><h3>📝 কুইজ — ${label}</h3><button class="btn o sq" data-f="${from}" data-t="${i}">▶ কুইজ শুরু করুন</button></div>`;
  };
  view.innerHTML = `<div class="card sh"><div class="ar">${s.ar}</div><div>সূরা ${s.bn}</div>
      <button class="btn l" id="hideBtn">${hidden ? 'অর্থ দেখাও' : 'অর্থ লুকাও'}</button></div>
    <div id="ayahs" class="${hidden ? 'hide' : ''}">${ayahs.map(([a, text, tr, ws], i) => `<div class="card ayah" data-a="${a}">
      <span class="badge">${bn(n)}:${bn(a)}</span><div class="at ar">${text} ﴿${arNum(a)}﴾</div>
      <div class="words">${ws.map((w, i, _, id = w[0]) => `<div class="w${S.learned[id] ? ' ln' : ''}" data-w="${id}" data-i="${i}">
        <input type="checkbox"${S.learned[id] ? ' checked' : ''}><span class="ar">${VOCAB[id][0]}</span><span class="bn">${w[2] || VOCAB[id][1]}</span></div>`).join('')}</div>
      <p class="tr"><b>অর্থ:</b> ${TR ? TR[i] : tr}</p>
      <div class="atabs"><button data-t="w">শব্দার্থ</button><button data-t="v">ক্রিয়া বিশ্লেষণ</button><button data-t="t">তাফসীর</button></div><div class="apanel"></div></div>${secEnd(i) ? quizCard(i) : ''}`).join('')}</div>`;

  $('#hideBtn').onclick = e => {
    const h = $('#ayahs').classList.toggle('hide');
    localStorage.setItem('hideMean', h ? '1' : '0'); e.target.textContent = h ? 'অর্থ দেখাও' : 'অর্থ লুকাও';
    document.querySelectorAll('.w.show').forEach(w => w.classList.remove('show'));
  };
  $('#ayahs').onclick = e => {
    if (e.target.classList.contains('sq')) { // এই অংশের টিক দেওয়া শব্দ, না থাকলে অংশের সব শব্দ
      const ids = [...new Set(ayahs.slice(+e.target.dataset.f, +e.target.dataset.t + 1).flatMap(a => a[3].map(w => w[0])))], learned = ids.filter(id => S.learned[id]);
      return startQuiz(learned.length ? learned : ids, 'mix');
    }
    const tb = e.target.closest('.atabs button'); // আয়াতের নিচের ট্যাব
    if (tb) { const a = +tb.closest('.ayah').dataset.a; return ayahTab(tb, n, ayahs.find(x => x[0] === a)); }
    const wc = e.target.closest('.wcl'); // শব্দার্থ টেবিলের আরবি শব্দ → পপআপ
    if (wc) { const ay = ayahs.find(x => x[0] === +wc.closest('.ayah').dataset.a), w = ay[3][+wc.dataset.i]; return wordPopup(w[0], w[1], w[2], n, ay[0]); }
    const w = e.target.closest('.w'); if (!w) return;
    const id = +w.dataset.w;
    if (e.target.tagName === 'INPUT') return toggleLearn(id, e.target.checked);
    if (($('#ayahs').classList.contains('hide') || (cfg().hideLn && w.classList.contains('ln'))) && !w.classList.contains('show')) return w.classList.add('show'); // প্রথম ট্যাপে অর্থ দেখাও
    const a = +w.closest('.ayah').dataset.a;
    const ws = ayahs.find(x => x[0] === a)[3][+w.dataset.i];
    wordPopup(id, ws[1], ws[2], n, a);
  };
  // শেষ পড়া আয়াত মনে রাখা
  const obs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { S.last = { s: n, a: +e.target.dataset.a }; localStorage.setItem('qwbw', JSON.stringify(S)); }
  }), { rootMargin: '0px 0px -70% 0px' });
  document.querySelectorAll('.ayah').forEach(el => obs.observe(el));
  if (goAyah > 1) document.querySelector(`.ayah[data-a="${goAyah}"]`)?.scrollIntoView();
  else scrollTo(0, 0);
}

// ================= ৮. শব্দের পপআপ (ব্যাকরণ — grammar.js) =================
async function wordPopup(id, segs, occMean, s0, a0) {
  const lex = await loadLex(), ar = VOCAB[id][0], mean = occMean || VOCAB[id][1];
  const btn = () => `<button class="btn ${S.learned[id] ? '' : 'l'}" id="lbtn" style="width:100%;margin-top:12px">${S.learned[id] ? '✓ শিখেছি' : '☐ শিখেছি'}</button>`;
  openModal(`<div class="g-head"><div class="ar">${ar}</div><b>${mean}</b></div>${Grammar.html(segs, lex, ar, mean)}<div id="lb">${btn()}</div>`);
  $('#lb').onclick = () => { toggleLearn(id, !S.learned[id]); $('#lb').innerHTML = btn(); };
}

// ================= ৮খ. আয়াতের নিচের ট্যাব: শব্দার্থ | ক্রিয়া বিশ্লেষণ | তাফসীর =================
// একটাই ট্যাব খোলা থাকে; একই ট্যাবে আবার চাপলে বা Back চাপলে বন্ধ হয়
let OPENTAB = null;
const closeTabDom = () => { if (OPENTAB) { OPENTAB.btn.classList.remove('on'); OPENTAB.panel.innerHTML = ''; OPENTAB = null; } };
async function ayahTab(btn, n, ay) {
  if (OPENTAB && OPENTAB.btn === btn) return history.back();
  const had = !!OPENTAB; closeTabDom();
  const panel = btn.parentElement.nextElementSibling; OPENTAB = { btn, panel }; btn.classList.add('on');
  if (!had) pushLayer(closeTabDom);
  const t = btn.dataset.t, lex = await loadLex(), [a, , , ws] = ay;
  const card = (title, body, extra = '') => `<div class="pcard"><div class="ph"><b>${title}</b>${extra}</div><div class="pb">${body}</div></div>`;
  if (t === 'w') panel.innerHTML = card('শব্দার্থ', `<table class="wt"><tr><th>ক্রম</th><th>আরবি শব্দ</th><th>বাংলা অর্থ</th></tr>${ws.map((w, i) => {
    const nt = Grammar.note(w[1], lex);
    return `<tr><td>${bn(i + 1)}</td><td class="ar wcl" data-i="${i}">${VOCAB[w[0]][0]}</td><td>${w[2] || VOCAB[w[0]][1]}${nt ? ` <small class="nt">${nt}</small>` : ''}</td></tr>`;
  }).join('')}</table>`);
  else if (t === 'v') panel.innerHTML = card('ক্রিয়া বিশ্লেষণ', ws.map(w => Grammar.verbCard(w[1], lex, VOCAB[w[0]][0], w[2] || VOCAB[w[0]][1])).join('') || '<p class="muted">এই আয়াতে কোনো ক্রিয়া নেই</p>');
  else {
    const sel = () => `<select class="tsel">${TAFSIRS.map(([id, nm]) => `<option value="${id}"${id == cfg().tafsir ? ' selected' : ''}>${nm}</option>`).join('')}</select>`;
    const draw = async () => {
      const id = cfg().tafsir, nm = TAFSIRS.find(x => x[0] == id)[1];
      panel.innerHTML = sel() + card(nm, '<div class="tf">লোড হচ্ছে…</div>');
      panel.querySelector('.tsel').onchange = e => { setVal(c => c.tafsir = +e.target.value); draw(); };
      const html = await tafsirHtml(id, n, a);
      if (panel.querySelector('.tf')) panel.querySelector('.tf').innerHTML = html;
    };
    draw();
  }
}
// তাফসীর: Quran.com API v4 (বাংলা) — অনলাইনে লোড, service worker একবার পড়া তাফসীর ক্যাশে রাখে
const TAFSIRS = [[164, 'তাফসীরে ইবনে কাসীর'], [165, 'তাফসীর আহসানুল বয়ান'], [166, 'তাফসীর আবু বকর যাকারিয়া'], [381, 'তাফসীর ফাতহুল মাজীদ']];
async function tafsirHtml(id, s, a) {
  let txt = '';
  try { txt = (await getJSON(`https://api.quran.com/api/v4/tafsirs/${id}/by_ayah/${s}:${a}`)).tafsir.text || ''; } catch { }
  txt = txt.replace(/<\/(p|h\d|div)>|<br\s*\/?>/g, '\n').replace(/<[^>]*>/g, '');
  txt = new DOMParser().parseFromString(txt, 'text/html').body.textContent.trim(); // &amp; ইত্যাদি ঠিক করা
  const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const A = '\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF'; // বাংলার মাঝে আরবি → আয়াতের ফন্টে, একটু বড়
  return txt ? esc(txt).replace(new RegExp(`[${A}](?:[${A}\\s]*[${A}])?`, 'g'), m => `<span class="ari" dir="rtl">${m}</span>`)
    : 'এই আয়াতের তাফসীর পাওয়া যায়নি (প্রথমবার পড়তে ইন্টারনেট লাগবে)।';
}
// অনুবাদ বাছাই: মুহিউদ্দীন খান (অ্যাপে রাখা) বা Quran.com এর বাংলা অনুবাদ (অনলাইন, পরে ক্যাশ)
const TRANS = [['mk', 'মুহিউদ্দীন খান'], [161, 'তাইসীরুল কুরআন'], [213, 'আবু বকর যাকারিয়া'], [162, 'আল-বায়ান']];
async function loadTrans(n) {
  const id = cfg().trans; if (!id || id === 'mk') return null;
  try { return (await getJSON(`https://api.quran.com/api/v4/quran/translations/${id}?chapter_number=${n}`)).translations.map(t => t.text.replace(/<sup[^>]*>.*?<\/sup>|<[^>]+>/g, '')); }
  catch { return null; } // অফলাইনে না থাকলে মুহিউদ্দীন খান
}

// ================= ৯. কুইজ =================
const QTYPES = { mean: 'অর্থ বাছো', ar: 'আরবি চেনো', match: 'জোড়া মেলাও', tf: 'সত্য/মিথ্যা', recall: 'মনে করো', mix: 'মিশ্র' };
let Q = null; // চলমান কুইজ
let QSET = { src: 'all', type: 'mix' };

function quizSetup() {
  const learnedN = Object.keys(S.learned).length, wrongN = Object.keys(S.wrong).length;
  view.innerHTML = `<div class="card"><h3>কোন শব্দ দিয়ে?</h3>
    <select id="src"><option value="all">সব শেখা শব্দ (${bn(learnedN)}টি)</option><option value="wrong">শুধু ভুলগুলো (${bn(wrongN)}টি)</option>
    ${INDEX.map(s => `<option value="${s.n}">সূরা ${bn(s.n)}. ${s.bn} (${bn(surahLearned(s))}টি শেখা)</option>`).join('')}</select>
    <h3>কুইজের ধরন</h3><div class="types">${Object.entries(QTYPES).filter(([k]) => k === 'mix' || cfg().types.includes(k)).map(([k, v]) => `<button data-t="${k}" class="${QSET.type === k ? 'on' : ''}">${v}</button>`).join('')}</div>
    <button class="btn o" id="go" style="width:100%">▶ কুইজ শুরু করুন</button><p id="qerr" class="muted"></p></div>
    ${wrongN ? `<div class="card"><h3>ভুলের তালিকা</h3>${Object.keys(S.wrong).map(id => `<div class="li"><span class="ar">${VOCAB[id][0]}</span><span>${VOCAB[id][1]}</span></div>`).join('')}</div>` : ''}`;
  $('#src').value = QSET.src;
  if (QSET.type !== 'mix' && !cfg().types.includes(QSET.type)) QSET.type = 'mix';
  document.querySelectorAll('.types button').forEach(b => b.onclick = () => {
    QSET.type = b.dataset.t; document.querySelectorAll('.types button').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#go').onclick = () => {
    QSET.src = $('#src').value;
    const ids = QSET.src === 'all' ? Object.keys(S.learned) : QSET.src === 'wrong' ? Object.keys(S.wrong)
      : INDEX[QSET.src - 1].w.filter(id => S.learned[id]);
    if (!ids.length) return $('#qerr').textContent = 'এখানে এখনো কোনো শব্দ নেই — আগে সূরা পাতায় শব্দে টিক দিন।';
    startQuiz(ids.map(Number), QSET.type);
  };
}

function startQuiz(ids, type) {
  if (type === 'match' && ids.length < 5) return alert('জোড়া মেলাতে অন্তত ৫টা শব্দ লাগবে।');
  const due = id => S.srs[id] && S.srs[id][1] <= Date.now();
  const pool = [...shuffle(ids.filter(id => id in S.wrong)), ...shuffle(ids.filter(id => !(id in S.wrong) && due(id))),
    ...shuffle(ids.filter(id => !(id in S.wrong) && !due(id)))];
  Q = { pool, type, off: 0 };
  makeBatch();
  location.hash = '#/quiz/run';
}
// পরের সেশন: pool থেকে সেটিংসের সংখ্যক শব্দ
function makeBatch() {
  const per = cfg().per, types = cfg().types, pool = Q.pool;
  if (Q.off >= pool.length) { Q.off = 0; Q.pool = shuffle(pool); }
  const batch = Q.pool.slice(Q.off, Q.off + per);
  Q.qs = batch.map(id => {
    let t = Q.type === 'mix' ? shuffle(types)[0] : Q.type;
    if (t === 'match' && pool.length < 5) t = types.find(x => x !== 'match') || 'mean';
    return t === 'match' ? { t, ids: [id, ...shuffle(pool.filter(x => x !== id)).slice(0, 4)] } : { t, id };
  });
  Object.assign(Q, { i: 0, score: 0, wrong: [] });
}

function quizRun() {
  if (!Q) return location.replace('#/quiz');
  if (Q.i >= Q.qs.length) return quizResult();
  const q = Q.qs[Q.i], n = Q.qs.length;
  const head = `<div class="qh"><span>প্রশ্ন ${bn(Q.i + 1)}/${bn(n)}</span><span>স্কোর: ${bn(Q.score)}</span></div>
    <div class="bar"><i style="width:${Q.i / n * 100}%"></i></div><p class="muted" style="text-align:center">${QTYPES[q.t]}</p>`;
  const done = (ok, id, correctTxt) => { // উত্তর শেষে
    if (ok) Q.score++; else if (id != null) Q.wrong.push(id);
    save();
    $('#fb').innerHTML = `<p class="fb">${ok ? '✅ সঠিক' : '❌ ভুল' + (correctTxt ? ' — সঠিক: ' + correctTxt : '')}</p><button class="btn" id="nx" style="width:100%">পরবর্তী</button>`;
    $('#nx').onclick = () => { Q.i++; quizRun(); };
  };
  const choice = (opts, right, isAr, id) => {
    view.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      const ok = b.dataset.v === right;
      view.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (x.dataset.v === right) x.classList.add('ok'); });
      if (!ok) b.classList.add('no');
      markAnswer(id, ok); done(ok, id, ok ? '' : right);
    });
  };
  const optHtml = (opts, isAr) => `<div class="opts">${opts.map(o => `<button class="opt${isAr ? ' ar' : ''}" data-v="${o.replace(/"/g, '&quot;')}">${o}</button>`).join('')}</div>`;

  if (q.t === 'mean' || q.t === 'ar') {
    const [ar, mean] = VOCAB[q.id], isAr = q.t === 'ar', right = isAr ? ar : mean;
    const opts = shuffle([right, ...distractors(q.id, 3, isAr ? 0 : 1)]);
    view.innerHTML = `<div class="card">${head}<div class="qbig ${isAr ? 'bnq' : 'ar'}">${isAr ? mean : ar}</div>${optHtml(opts, isAr)}<div id="fb"></div></div>`;
    choice(opts, right, isAr, q.id);
  } else if (q.t === 'tf') {
    const [ar, mean] = VOCAB[q.id], truth = Math.random() < .5, shown = truth ? mean : distractors(q.id, 1)[0];
    view.innerHTML = `<div class="card">${head}<div class="qbig ar">${ar}</div><p class="fb" style="font-size:1.3rem">= ${shown}</p>
      <div class="opts"><button class="opt" data-v="1">সত্য</button><button class="opt" data-v="0">মিথ্যা</button></div><div id="fb"></div></div>`;
    view.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      const ok = (b.dataset.v === '1') === truth;
      view.querySelectorAll('.opt').forEach(x => { x.disabled = true; if ((x.dataset.v === '1') === truth) x.classList.add('ok'); });
      if (!ok) b.classList.add('no');
      markAnswer(q.id, ok); done(ok, q.id, ok ? '' : mean);
    });
  } else if (q.t === 'recall') {
    const [ar, mean] = VOCAB[q.id];
    view.innerHTML = `<div class="card">${head}<div class="qbig ar">${ar}</div><div id="rc" style="text-align:center"><button class="btn" id="show">অর্থ দেখাও</button></div><div id="fb"></div></div>`;
    $('#show').onclick = () => {
      $('#rc').innerHTML = `<p class="fb" style="font-size:1.3rem">${mean}</p><div class="opts"><button class="opt ok" id="y">পেরেছি</button><button class="opt no" id="n">পারিনি</button></div>`;
      $('#y').onclick = () => { markAnswer(q.id, true); $('#rc').innerHTML = ''; done(true, q.id); };
      $('#n').onclick = () => { markAnswer(q.id, false); $('#rc').innerHTML = `<p class="fb">${mean}</p>`; done(false, q.id); };
    };
  } else { // জোড়া মেলাও
    const L = shuffle(q.ids), R = shuffle(q.ids), bad = new Set(); let sel = null, left = 5;
    view.innerHTML = `<div class="card">${head}<div class="match">
      <div>${L.map(id => `<button class="opt ar" data-l="${id}" style="width:100%;margin-bottom:8px">${VOCAB[id][0]}</button>`).join('')}</div>
      <div>${R.map(id => `<button class="opt" data-r="${id}" style="width:100%;margin-bottom:8px">${VOCAB[id][1]}</button>`).join('')}</div></div><div id="fb"></div></div>`;
    view.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { view.querySelectorAll('[data-l]').forEach(x => x.classList.remove('sel')); sel = b; b.classList.add('sel'); });
    view.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
      if (!sel) return;
      const l = +sel.dataset.l, r = +b.dataset.r;
      if (l === r || VOCAB[l][1] === VOCAB[r][1]) {
        [sel, b].forEach(x => { x.classList.remove('sel'); x.classList.add('ok', 'done'); x.disabled = true; });
        markAnswer(l, !bad.has(l)); sel = null;
        if (--left === 0) { bad.forEach(id => Q.wrong.push(id)); done(bad.size === 0, null, bad.size ? `${bn(bad.size)}টা ভুল জোড়া` : ''); }
      } else { bad.add(l); b.classList.add('no'); setTimeout(() => b.classList.remove('no'), 600); }
    });
  }
}

function quizResult() {
  const n = Q.qs.length, wr = [...new Set(Q.wrong)];
  view.innerHTML = `<div class="card stat"><h3>ফলাফল</h3><div class="n">${bn(Q.score)}/${bn(n)}</div>
    <p>${Q.score === n ? 'চমৎকার! সব সঠিক 🎉' : 'আরও অনুশীলন করুন'}</p>
    <div class="row" style="justify-content:center"><button class="btn o" id="again">আরো ${bn(cfg().per)}টা</button><a class="btn l" href="#/quiz" style="text-decoration:none">কুইজ পাতা</a></div></div>
    ${wr.length ? `<div class="card"><h3>ভুলগুলো</h3>${wr.map(id => `<div class="li"><span class="ar">${VOCAB[id][0]}</span><span>${VOCAB[id][1]}</span></div>`).join('')}</div>` : ''}`;
  $('#again').onclick = () => { Q.off += cfg().per; makeBatch(); quizRun(); };
}

// ================= ১০. অগ্রগতি =================
function progressPage() {
  const ids = Object.keys(S.learned), cover = ids.reduce((c, id) => c + VOCAB[id][2], 0);
  const top = []; for (let i = 0; i < VOCAB.length && top.length < 20; i++) if (!S.learned[i]) top.push(i);
  view.innerHTML = `<div class="card stat"><div class="n">${bn(ids.length)}</div><div>টা শব্দ শেখা হয়েছে</div>
      <div class="n" style="margin-top:10px">${bn((cover / TOTAL * 100).toFixed(1))}%</div><div>কুরআনের মোট শব্দের (বারবার আসা ধরে)</div>
      <div class="bar"><i style="width:${cover / TOTAL * 100}%"></i></div></div>
    <div class="card"><h3>বেশি আসা শব্দ আগে শিখুন</h3><div id="top">${top.map(id => `<label class="li" data-w="${id}"><span class="ar">${VOCAB[id][0]}</span><span>${VOCAB[id][1]}</span><input type="checkbox"></label>`).join('')}</div></div>
    <div class="card"><h3>সূরাভিত্তিক</h3>${INDEX.map(s => { const l = surahLearned(s); return `<a class="li" href="#/s/${s.n}" style="text-decoration:none;color:inherit"><span>${bn(s.n)}. ${s.bn}</span><span class="muted">${bn(l)}/${bn(s.w.length)}</span></a>`; }).join('')}</div>`;
  $('#top').onchange = e => toggleLearn(+e.target.closest('[data-w]').dataset.w, e.target.checked);
}

// ================= ১১. অ্যাকাউন্ট, ব্যাকআপ =================
function accountPage() {
  const fb = db ? (user
    ? `<p>ইমেইল: <b>${user.email}</b></p><p id="syncSt" class="sst">${syncHtml()}</p><p class="muted">সব প্রগ্রেস ও সেটিং নিজে থেকে সিঙ্ক হয়; অফলাইনে বদলালে নেট এলে সিঙ্ক হবে।</p><button class="btn l" id="out">লগআউট</button>`
    : `<button class="btn gbtn" id="gin" style="width:100%">G&nbsp; Google দিয়ে লগইন</button><p class="muted" style="text-align:center">অথবা</p>
       <input type="email" id="em" placeholder="ইমেইল"><br><br><input type="password" id="pw" placeholder="পাসওয়ার্ড (অন্তত ৬ অক্ষর)"><br><br>
       <div class="row"><button class="btn" id="in">লগইন</button><button class="btn l" id="up">নতুন অ্যাকাউন্ট</button></div><p id="aerr" class="muted"></p>`)
    : `<p class="muted">Firebase কনফিগ এখনো বসানো হয়নি (app.js এর উপরে)। ততক্ষণ প্রগ্রেস শুধু এই ডিভাইসে সেভ থাকবে।</p>`;
  view.innerHTML = `<div class="card"><h3>অ্যাকাউন্ট ও সিঙ্ক</h3>${fb}</div>
    <div class="card"><h3>ব্যাকআপ</h3><div class="row"><button class="btn" id="exp">Export (JSON)</button>
    <label class="btn l">Import<input type="file" id="imp" accept=".json" hidden></label></div></div>
    <p class="muted" style="text-align:center">ভার্সন ${localStorage.getItem('ver') || ''}</p>`;
  const err = e => $('#aerr').textContent = 'সমস্যা: ' + e.message;
  if ($('#in')) {
    $('#in').onclick = () => firebase.auth().signInWithEmailAndPassword($('#em').value, $('#pw').value).catch(err);
    $('#up').onclick = () => firebase.auth().createUserWithEmailAndPassword($('#em').value, $('#pw').value).catch(err);
    $('#gin').onclick = () => { // Google: popup, না চললে (মোবাইল/PWA) redirect
      const pr = new firebase.auth.GoogleAuthProvider();
      firebase.auth().signInWithPopup(pr).catch(e => /popup|operation-not-supported/.test(e.code) ? firebase.auth().signInWithRedirect(pr) : err(e));
    };
  }
  if ($('#out')) $('#out').onclick = () => firebase.auth().signOut();
  setSync(SYNC.st, SYNC.msg);
  $('#exp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = `quran-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
  $('#imp').onchange = async e => {
    try { const d = JSON.parse(await e.target.files[0].text()); if (!d.learned) throw 0; S = Object.assign(S, d); save(); REV = null; alert('ব্যাকআপ Import হয়েছে ✓'); }
    catch { alert('ফাইলটা সঠিক ব্যাকআপ নয়।'); }
  };
}

// ================= ১২. আপডেট পপআপ ও Service Worker =================
// version.json বদলালে (push করলে) অ্যাপ খুলতেই পপআপ আসবে। sw.js?v=ভার্সন — নতুন ভার্সনে নতুন service worker।
// প্রগ্রেস localStorage/Firestore এ থাকে, ক্যাশ বদলালেও মোছে না।
async function checkUpdate() {
  if (!('serviceWorker' in navigator)) return;
  let cur = localStorage.getItem('ver'), remote = null;
  try { remote = (await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).version; } catch { }
  if (!cur) { cur = remote || '0'; localStorage.setItem('ver', cur); }
  navigator.serviceWorker.register('sw.js?v=' + cur);
  if (!remote || remote === cur) return;
  openModal(`<div style="text-align:center"><h3>🔔 নতুন আপডেট এসেছে</h3><p class="muted">ভার্সন ${remote}</p>
    <div class="row" style="justify-content:center"><button class="btn" id="un">এখনই আপডেট</button><button class="btn l" id="ul">পরে</button></div></div>`);
  $('#ul').onclick = closeModal; // পরে — পরের বার খুললে আবার জিজ্ঞেস করবে
  $('#un').onclick = async () => {
    $('#un').textContent = 'আপডেট হচ্ছে…';
    const finish = () => { localStorage.setItem('ver', remote); location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', finish);
    setTimeout(finish, 15000); // কোনো কারণে আটকে গেলে
    const reg = await navigator.serviceWorker.register('sw.js?v=' + remote);
    const skip = w => w.postMessage('skip');
    if (reg.waiting) return skip(reg.waiting);
    const w = reg.installing || await new Promise(r => reg.addEventListener('updatefound', () => r(reg.installing), { once: true }));
    w.addEventListener('statechange', () => w.state === 'installed' && skip(w));
  };
}

// ================= ১৩. শুরু =================
(async () => {
  if (location.hash.length > 2) history.replaceState(null, '', '#/'); // সবসময় হোম থেকে শুরু, যাতে Back চাপলে বের হয়
  initFirebase();
  [INDEX, VOCAB] = await Promise.all([getJSON('data/index.json'), getJSON('data/vocab.json')]);
  TOTAL = VOCAB.reduce((c, v) => c + v[2], 0);
  render();
  checkUpdate();
})();
