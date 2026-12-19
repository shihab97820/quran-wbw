/* দোয়া ও জিকির মডিউল — এলাকা → বিষয় → কার্ড (ডার্ক স্টোরি কার্ড)।
   কনটেন্ট: data/dua/index.json + data/dua/<এলাকা>.json (কোড না ছুঁয়েই নতুন বিষয় যোগ করা যায়)।
   কুরআনের আরবি কার্ডে "q" দিয়ে (সূরা:আয়াত[:শব্দ-শব্দ]) — অ্যাপের উসমানি ডেটা থেকে নেওয়া হয়।
   যাচাই ও রিভিউ: tools/check_duas.py → content-review.md; পরিকল্পনা: content-plan.md
   রুট: #/dua (এলাকা+সার্চ) → #/dua/fav (প্রিয়) → #/dua/<এলাকা> → #/dua/<এলাকা>/<বিষয়> (কার্ড) */
let DIDX = null; const DAREA = {};
const dIdx = () => DIDX || (DIDX = getJSON('data/dua/index.json'));
// ৩টা বড় ভাগ (index.areas), প্রতিটার ভেতরে কয়েকটা ফাইল (parts) — বিষয়গুলো একসাথে, ছোট শিরোনামে
const dFile = id => DAREA[id] || (DAREA[id] = getJSON(`data/dua/${id}.json`));
async function dArea(id) {
  const ix = await dIdx(), g = ix.areas.find(a => a.id === id);
  if (!g) return dFile(id);
  const parts = await Promise.all(g.parts.map(p => dFile(p).catch(() => ({ topics: [] }))));
  return { topics: parts.flatMap((d, i) => d.topics.map(t => Object.assign({ _part: ix.parts[g.parts[i]] }, t))) };
}
const D2 = n => bn(String(n).padStart(2, '0'));
const DFONTS = { IndoPak: 'IndoPak Nastaleeq', Uthmani: 'KFGQPC Uthmanic', Amiri: 'Amiri Quran Local' };
const dfav = () => S.fav || (S.fav = {}), dlast = () => S.dlast || (S.dlast = {});

async function duaPage(p) {
  $('#title').textContent = 'দোয়া ও জিকির';
  const idx = await dIdx();
  if (p[1] === 'fav') return duaFav(idx);
  if (!p[1]) return duaHome(idx);
  const area = idx.areas.find(a => a.id === p[1]);
  if (!area) { const g = idx.areas.find(a => (a.parts || []).includes(p[1])); return location.replace(g ? `#/dua/${g.id}${p[2] ? '/' + p[2] : ''}` : '#/dua'); } // পুরোনো লিংক
  const data = await dArea(area.id);
  if (!p[2]) return duaTopics(area, data);
  const t = data.topics.find(x => x.id === p[2]); if (!t) return location.replace('#/dua/' + area.id);
  t.kind === 'article' ? duaArticle(area, t) : duaViewer(area, t);
}

function duaHome(idx) {
  view.innerHTML = `<div class="dwrap"><div class="dhead"><h2>দোয়া ও জিকির</h2><p>কুরআন ও সহিহ হাদিস থেকে — প্রতিটা কার্ডে রেফারেন্স</p></div>
    <input type="search" id="dq" class="dsearch" placeholder="🔍 সব বিষয়ে খুঁজুন (বাংলায়)">
    <div id="dres"></div>
    <a class="dfavlink" href="#/dua/fav">♥ প্রিয় কার্ড (${bn(Object.keys(dfav()).length)})</a>
    <div class="dlist" id="dareas">${idx.areas.map(a => `<a class="ditem" href="#/dua/${a.id}"><span class="dic">${a.icon}</span><span><b>${a.title}</b><small>${a.hook}</small></span><i>›</i></a>`).join('')}</div></div>`;
  let tm; $('#dq').oninput = e => { clearTimeout(tm); tm = setTimeout(() => duaSearch(idx, e.target.value.trim()), 200); };
}

// বাংলায় সার্চ: বিষয়ের নাম, কার্ডের শিরোনাম/অর্থ/লেখা/তালিকা
async function duaSearch(idx, q) {
  const box = $('#dres'); if (!box) return;
  if (q.length < 2) { box.innerHTML = ''; $('#dareas').hidden = false; return; }
  $('#dareas').hidden = true;
  const res = [];
  for (const a of idx.areas) {
    let d; try { d = await dArea(a.id); } catch { continue; }
    d.topics.forEach(t => (t.cards || t.sections.map(x => ({ title: x.h, text: x.p.join(' ') }))).forEach((c, i) => {
      const txt = [t.title, c.title, c.badge, c.bn, c.text, c.hook, c.note, ...(c.items || []).map(x => x.bn || x)].filter(Boolean).join(' ');
      if (txt.includes(q)) res.push({ a, t, i, c, snip: (c.badge || c.title || t.title) });
    }));
  }
  box.innerHTML = res.length ? `<div class="dlist">${res.slice(0, 60).map(r => `<a class="ditem" data-go="${r.a.id}/${r.t.id}/${r.i}"><span class="dic" style="color:${r.t.color}">${r.t.icon}</span><span><b>${r.snip}</b><small>${r.t.title}</small></span><i>›</i></a>`).join('')}</div>`
    : '<p class="dmuted">কিছু পাওয়া যায়নি</p>';
  box.querySelectorAll('[data-go]').forEach(el => el.onclick = () => duaOpen(el.dataset.go));
}
// নির্দিষ্ট কার্ডে খোলা: "এলাকা/বিষয়/ক্রম"
function duaOpen(go) { const [a, t, i] = go.split('/'); dlast()[t] = +i; save(); location.hash = `#/dua/${a}/${t}`; }

async function duaFav(idx) {
  const keys = Object.keys(dfav()), rows = [];
  for (const k of keys) {
    const [a, t, i] = k.split('/'); let d; try { d = await dArea(a); } catch { continue; }
    const tp = d.topics.find(x => x.id === t), c = tp && (tp.cards ? tp.cards[+i] : { title: tp.title }); if (c) rows.push({ k, tp, c });
  }
  view.innerHTML = `<div class="dwrap"><div class="dhead"><h2>♥ প্রিয় কার্ড</h2></div>${rows.length ? `<div class="dlist">${rows.map(r => `<a class="ditem" data-go="${r.k}"><span class="dic" style="color:${r.tp.color}">${r.tp.icon}</span><span><b>${r.c.badge || r.c.title || r.tp.title}</b><small>${r.tp.title}</small></span><i>›</i></a>`).join('')}</div>`
    : '<p class="dmuted">এখনো কোনো প্রিয় কার্ড নেই — কার্ডের ♡ চাপুন।</p>'}</div>`;
  view.querySelectorAll('[data-go]').forEach(el => el.onclick = () => duaOpen(el.dataset.go));
}

function duaTopics(area, data) {
  view.innerHTML = `<div class="dwrap"><div class="dhead"><h2>${area.icon} ${area.title}</h2><p>${area.hook}</p></div>
    ${(() => { // ভাগের ভেতরে ছোট শিরোনামগুলো ভাঁজ করা — তালিকা ছোট দেখায়
      const row = t => `<a class="ditem" href="#/dua/${area.id}/${t.id}" style="--ac:${t.color}"><span class="dic tic">${t.icon}</span><span><b>${t.title}</b><small>${t.cards ? bn(t.cards.length) + 'টি কার্ড' : bn(t.sections.length) + 'টি অধ্যায় • বিস্তারিত ঘটনা'}${dlast()[t.id] ? ' • চালিয়ে যান' : ''}</small></span><i>›</i></a>`;
      const g = []; data.topics.forEach(t => { const k = t._part || ''; (g.find(x => x.k === k) || (g.push({ k, l: [] }), g[g.length - 1])).l.push(t); });
      if (g.length < 2) return `<div class="dlist">${data.topics.map(row).join('')}</div>`;
      const op = S.dgrp || {};
      return g.map(x => `<details class="dgrp" data-k="${x.k}"${op[x.k] ? ' open' : ''}><summary>${x.k}<small>${bn(x.l.length)}টি</small></summary><div class="dlist">${x.l.map(row).join('')}</div></details>`).join('');
    })()}
    ${data.topics.length ? '' : '<p class="dmuted">এই অংশের বিষয় শিগগির আসছে।</p>'}</div>`;
  view.querySelectorAll('.dgrp').forEach(d => d.ontoggle = () => { S.dgrp = S.dgrp || {}; S.dgrp[d.dataset.k] = d.open; save(); });
}

// ---------- নবীদের ঘটনা: ইতিহাসের মতো লম্বা পড়ার পাতা (অধ্যায় → অনুচ্ছেদ → আয়াত → শিক্ষা) ----------
async function duaArticle(area, t) {
  DV = null; const key = `${area.id}/${t.id}/0`;
  // বইয়ের মতো: নম্বর নেই, একটানা অনুচ্ছেদ; আরবি শুধু যেখানে দরকার (t.fewAr হলে শুধু showAr অধ্যায়ে)
  const showQ = x => x.q && (!t.fewAr || x.showAr), book = !!t.book;
  const secs = await Promise.all(t.sections.map(async (x, i) => `<section class="asec" data-i="${i}"><h3>${book ? '' : `<span>${bn(i + 1)}</span>`}${x.h}</h3>
    ${x.p.map(p => `<p>${p}</p>`).join('')}${showQ(x) ? `<blockquote class="dar">${(await Promise.all(x.q.map(qText))).join(' ')}</blockquote>` : ''}${(x.hd || []).filter(() => !t.fewAr || x.showAr).map(h => `<blockquote class="ahd"><div class="dar">${arF(h.ar)}</div>${h.bn ? `<p>${h.bn}</p>` : ''}<div class="aref">📜 ${h.ref}</div></blockquote>`).join('')}${x.ref ? `<div class="aref">${book ? '— ' : '📖 '}${x.ref}</div>` : ''}</section>`));
  const words = t.sections.reduce((n, x) => n + x.p.join(' ').split(/\s+/).length, 0), mins = Math.max(1, Math.round(words / 180));
  view.innerHTML = `<div class="dwrap art${book ? ' book' : ''}" style="--ac:${t.color}"><div class="ahero"><div class="dicon big">${t.icon}</div><h1>${t.title}</h1><p>${t.intro}</p>
      <div class="ameta">${book ? `📖 পড়তে প্রায় ${bn(mins)} মিনিট` : `${bn(t.sections.length)}টি অধ্যায়`} <button class="dheart" id="afav">${dfav()[key] ? '♥' : '♡'}</button><button class="daa" id="daa">Aa</button></div></div>
    <div class="aprog"><i id="aprog"></i></div>
    ${book ? `<details class="atocb"><summary>সূচিপত্র</summary><nav class="atoc">${t.sections.map((x, i) => `<a data-i="${i}">${x.h}</a>`).join('')}</nav></details>`
      : `<nav class="atoc">${t.sections.map((x, i) => `<a data-i="${i}">${bn(i + 1)}. ${x.h}</a>`).join('')}</nav>`}
    <div class="apaper">${secs.join('')}
    <section class="asec lesson"><h3>${book ? '' : '<span>💡</span>'}${book ? '💡 এই ঘটনার শিক্ষা' : 'শিক্ষা'}</h3><ul class="dcheck">${t.lesson.map(x => `<li>${x}</li>`).join('')}</ul>${t.refs ? `<div class="aref">সূত্র: ${t.refs}</div>` : ''}</section></div></div>`;
  $('#daa').onclick = () => POPS.dfont();
  $('#afav').onclick = e => { dfav()[key] ? delete dfav()[key] : (dfav()[key] = 1); save(); e.target.textContent = dfav()[key] ? '♥' : '♡'; };
  view.querySelectorAll('.atoc a').forEach(a => a.onclick = () => view.querySelector(`.asec[data-i="${a.dataset.i}"]`).scrollIntoView({ behavior: 'smooth' }));
  // শেষ পড়া অধ্যায় মনে রাখা + উপরের প্রগ্রেস বার
  DART = t.id;
  const at = dlast()[t.id]; if (at) setTimeout(() => view.querySelector(`.asec[data-i="${at}"]`)?.scrollIntoView(), 50); else scrollTo(0, 0);
}
let DART = null, DTM;
addEventListener('scroll', () => {
  const b = $('#aprog'); if (!b) return DART = null;
  b.style.width = Math.min(100, scrollY / (document.body.scrollHeight - innerHeight) * 100) + '%';
  clearTimeout(DTM); DTM = setTimeout(() => { // স্ক্রল থামলে: উপরের দিকে যে অধ্যায়, সেটাই "শেষ পড়া"
    let i = 0; view.querySelectorAll('.asec[data-i]').forEach(x => { if (x.getBoundingClientRect().top < 160) i = +x.dataset.i; });
    if (DART && dlast()[DART] !== i) { dlast()[DART] = i; localStorage.setItem('qwbw', JSON.stringify(S)); }
  }, 400);
}, { passive: true });

// ---------- কার্ড ভিউয়ার ----------
let DV = null;
function duaViewer(area, t) {
  DV = { area, t, i: Math.min(dlast()[t.id] || 0, t.cards.length - 1) };
  view.innerHTML = `<div class="dv" style="--ac:${t.color}">
    <div class="dtop"><span class="dpill">${t.icon} ${t.title}</span><button class="daa" id="daa" title="ফন্ট ও আকার">Aa</button><span class="dcnt" id="dcnt"></span></div>
    <div class="dbar"><i id="dbari"></i></div>
    <div class="dstage" id="dstage"></div>
    <div class="dnav"><button id="dprev">‹ আগের</button><button id="dfav" class="dheart">♡</button><button id="dnext">পরের ›</button></div></div>`;
  $('#dprev').onclick = () => duaGo(-1); $('#dnext').onclick = () => duaGo(1);
  $('#daa').onclick = () => POPS.dfont();
  $('#dfav').onclick = () => { const k = `${area.id}/${t.id}/${DV.i}`; dfav()[k] ? delete dfav()[k] : (dfav()[k] = 1); save(); duaHeart(); };
  let x0, y0; const st = $('#dstage');
  st.ontouchstart = e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
  st.ontouchend = e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dy) < 70) duaGo(dx < 0 ? 1 : -1); };
  st.onclick = e => { const ch = e.target.closest('.dchip[data-n]'); if (ch) tasbih(+ch.dataset.n, ch.dataset.ar); };
  duaDraw(0);
}
function duaGo(d) { const n = DV.i + d; if (n < 0 || n >= DV.t.cards.length) return; DV.i = n; dlast()[DV.t.id] = n; save(); duaDraw(d); }
const duaHeart = () => { const on = !!dfav()[`${DV.area.id}/${DV.t.id}/${DV.i}`]; $('#dfav').textContent = on ? '♥' : '♡'; $('#dfav').classList.toggle('on', on); };
addEventListener('keydown', e => { if (DV && location.hash.split('/').length === 4 && location.hash.startsWith('#/dua/') && !modalOpen) { if (e.key === 'ArrowRight') duaGo(1); if (e.key === 'ArrowLeft') duaGo(-1); } });

async function duaDraw(dir) {
  const { t, i } = DV, c = t.cards[i], n = t.cards.length;
  $('#dcnt').textContent = `${D2(i + 1)}/${D2(n)}`; $('#dbari').style.width = (i + 1) / n * 100 + '%';
  $('#dprev').disabled = i === 0; $('#dnext').disabled = i === n - 1; duaHeart();
  const st = $('#dstage'); st.innerHTML = `<div class="dcard ${dir > 0 ? 'inr' : dir < 0 ? 'inl' : 'inf'}">${await cardHtml(c)}</div>`;
}
// কুরআনের আরবি: অ্যাপের ডেটা থেকে (শব্দের সীমা সহ)
async function qText(spec) {
  const [s, a, r] = spec.split(':'), ws = (await loadSurah(+s)).find(x => x[0] === +a)[3];
  const [i, j] = r ? r.split('-').map(Number) : [1, ws.length];
  return ws.slice(i - 1, j).map(w => VOCAB[w[0]][0]).join(' ') + (j === ws.length ? ` ﴿${arNum(a)}﴾` : '');
}
const hl = (txt, words = []) => words.reduce((s, w) => s.split(w).join(`<b class="dhl">${w}</b>`), txt || '');
const chip = (n, ar) => n ? `<button class="dchip" data-n="${n}" data-ar="${(ar || '').replace(/"/g, '')}">${bn(n)} বার</button>` : '';
// আরবি কমা (،) কিছু কুরআনি ফন্টে বড় বিন্দু দেখায় → ওটুকু অন্য ফন্টে
const arF = t => (t || '').replace(/،/g, '<span class="acm">،</span>');
async function cardHtml(c) {
  const ref = c.ref ? `<div class="dref">${c.ref}</div>` : '', icon = c.icon ? `<div class="dicon">${c.icon}</div>` : '';
  const badge = c.badge ? `<div class="dbadge">${c.badge}</div>` : '', note = c.note ? `<p class="dnote">${c.note}</p>` : '';
  const qa = c.q ? `<div class="dar">${(await Promise.all(c.q.map(qText))).join(' ')}</div>` : '';
  switch (c.t) {
    case 'cover': return `<div class="dcover"><div class="dicon big">${DV.t.icon}</div><h2>${c.title}</h2><p>${c.hook}</p><small>সোয়াইপ করুন বা "পরের" চাপুন →</small></div>`;
    case 'dua': return `${icon}${badge}${c.ar ? `<div class="dar">${arF(c.ar)}</div>` : qa}<p class="dbn">${hl(c.bn, c.hl)}</p>${chip(c.count, c.ar)}${note}${ref}`;
    case 'zikr': return `${icon}${badge}${c.items.map(x => `<div class="dzk"><div class="dar sm">${arF(x.ar)}</div><p class="dbn">${x.bn}</p>${chip(x.count, x.ar)}</div>`).join('')}${note}${ref}`;
    case 'note': return `${icon}${badge}<h3>${c.title}</h3><p class="dbn">${c.text}</p>${ref}`;
    case 'steps': return `${icon}${badge}<ol class="dsteps">${c.items.map((x, k) => `<li><span>${bn(k + 1)}</span>${x}</li>`).join('')}</ol>${note}${ref}`;
    case 'story': return `<div class="dbadge">ঘটনা</div><h3>${c.title}</h3><p class="dbn story">${c.text}</p>${qa}${ref}`;
    case 'lesson': return `<div class="dicon">💡</div><h3>${c.title}</h3><ul class="dcheck">${c.items.map(x => `<li>${x}</li>`).join('')}</ul>${ref}`;
    case 'summary': return `<div class="dicon">✅</div><h3>সারসংক্ষেপ</h3><ul class="dcheck">${c.items.map(x => `<li>${x}</li>`).join('')}</ul><div class="dstart">${c.title || 'আজ থেকে শুরু করুন'}</div>`;
  }
  return '';
}

// তাসবিহ কাউন্টার: চাপলে গোনে, পূর্ণ হলে কম্পন
function tasbih(n, ar) {
  let k = 0;
  openModal(`<div class="tsb"><div class="dar sm">${ar}</div><button class="tsbtn" id="tsb"><b id="tsn">${bn(0)}</b><small>/ ${bn(n)}</small></button><p class="dmuted" id="tsm">চাপ দিয়ে গুনুন</p><button class="btn l sm" id="tsr">আবার শুরু</button></div>`, 'mini');
  $('#tsb').onclick = () => {
    if (k >= n) return; k++; $('#tsn').textContent = bn(k); navigator.vibrate?.(15);
    if (k === n) { navigator.vibrate?.([200, 100, 200]); $('#tsm').textContent = '✓ সম্পূর্ণ হয়েছে — মাশাআল্লাহ'; $('#tsb').classList.add('done'); }
  };
  $('#tsr').onclick = () => { k = 0; $('#tsn').textContent = bn(0); $('#tsm').textContent = 'চাপ দিয়ে গুনুন'; $('#tsb').classList.remove('done'); };
}
