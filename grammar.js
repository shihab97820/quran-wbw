/* ব্যাকরণ পপআপ মডিউল — Quranic Arabic Corpus morphology থেকে সহজ বাংলায়।
   ডেটা: শব্দের segments [রূপ, POS, ফিচার] (data/s/*.json) + lex.json (ক্রিয়ার কাল/পুরুষ-মহিলা রূপ, বিশেষ্যের রূপ)।
   পরে বদলাতে চাইলে শুধু এই ফাইল। ব্যবহার: Grammar.html(segments, lex, wordAr, wordBn) */
window.Grammar = (() => {
  const SUB = { PN: 'নামবাচক বিশেষ্য', ADJ: 'বিশেষণ', PRON: 'সর্বনাম', DEM: 'ইঙ্গিতবাচক শব্দ', REL: 'সম্বন্ধবাচক শব্দ',
    T: 'কালবাচক শব্দ', LOC: 'স্থানবাচক শব্দ', CONJ: 'সংযোজক অব্যয়', NEG: 'না-বোধক অব্যয়', INTG: 'প্রশ্নবোধক',
    VOC: 'সম্বোধনসূচক', ACC: 'নিশ্চয়তাবোধক অব্যয়', COND: 'শর্তবাচক অব্যয়', EMPH: 'জোরদারক', RES: 'সীমাবদ্ধকারী',
    SUB: 'সংযোজক অব্যয়', FUT: 'ভবিষ্যৎসূচক', PRO: 'নিষেধসূচক', EXP: 'ব্যতিক্রমসূচক', INL: 'কুরআনিক বর্ণ' };
  const POS = { N: 'বিশেষ্য', V: 'ক্রিয়া', P: 'অব্যয়' };
  const PREF = { 'ال': 'নির্দিষ্টকারক (the)', 'ب': 'দিয়ে / -এ / সাথে', 'ل': 'জন্য / -এর', 'و': 'এবং', 'ف': 'অতঃপর / তাই',
    'ك': 'মতো', 'س': 'শীঘ্রই (ভবিষ্যৎ)', 'أ': 'কি? (প্রশ্ন)', 'ي': 'হে (সম্বোধন)', 'ت': 'শপথ' };
  // পুরুষ+বচন → সহজ সর্বনাম
  const WHO = { '3S': 'সে', '3D': 'তারা দুজন', '3P': 'তারা সবাই', '2S': 'তুমি', '2D': 'তোমরা দুজন', '2P': 'তোমরা সবাই', '1S': 'আমি', '1P': 'আমরা' };
  const GEN = { M: 'পুরুষ', F: 'মহিলা' }, NUM = { S: 'একবচন', D: 'দ্বিবচন', P: 'বহুবচন' };
  const TENSE = { PERF: 'অতীত কাল', IMPF: 'বর্তমান/ভবিষ্যৎ কাল', IMPV: 'আদেশ' };
  const ASPECT = { PERF: 'অতীত (মাদি)', IMPF: 'বর্তমান/ভবিষ্যৎ (মুদারি)', IMPV: 'আদেশ (আমর)' };

  const parse = feat => {
    const f = { tags: [] };
    for (const t of feat.split('|')) {
      const [k, v] = t.split(':');
      if (v !== undefined) f[k] = v; else f.tags.push(k);
      const m = !v && k && /^([123])?([MF])?([SDP])?$/.exec(k);
      if (m) { f.per = m[1]; f.gen = m[2]; f.num = m[3]; f.pgn = k; }
    }
    return f;
  };
  const cell = (x, cur) => x ? `<td${cur ? ' class="cur"' : ''}><div class="ar">${x[0]}</div><small>${x[1]}</small></td>` : '<td>—</td>';

  // পুরুষ ও মহিলা রূপ (ক্রিয়া) — ট্যাব: অতীত | বর্তমান/ভবিষ্যৎ
  function genderGrid(g, asp, pgn) {
    const rows = [['সে', '3MS', '3FS'], ['তারা দুজন', '3MD', '3FD'], ['তারা সবাই', '3MP', '3FP'],
      ['তুমি', '2MS', '2FS'], ['তোমরা দুজন', '2MD', '2FD'], ['তোমরা সবাই', '2MP', '2FP'], ['আমি | আমরা', '1S', '1P']];
    const get = (t, k) => t[k] || (k[2] === 'D' && t[k[0] + 'D']); // দ্বিবচন কখনো শুধু "2D"
    const isCur = (a, k) => a === asp && (k === pgn || (pgn && pgn.length === 2 && pgn[1] === 'D' && k[0] === pgn[0] && k[2] === 'D'));
    const tabs = ['PERF', 'IMPF'].filter(a => g[a]);
    if (!tabs.length) return '';
    const open = tabs.includes(asp) ? asp : tabs[0];
    return `<div class="g-sec">পুরুষ ও মহিলা রূপ</div><div class="g-tabs">${tabs.map(a => `<button class="${a === open ? 'on' : ''}" onclick="Grammar.tab(this,'${a}')">${a === 'PERF' ? 'অতীত' : 'বর্তমান/ভবিষ্যৎ'}</button>`).join('')}</div>` +
      tabs.map(a => `<table class="g-grid" data-a="${a}"${a === open ? '' : ' hidden'}><tr><th></th><th>পুরুষ</th><th>মহিলা</th></tr>` +
        rows.filter(([, m, f]) => get(g[a], m) || get(g[a], f)).map(([w, m, f]) => `<tr><th>${w}</th>${cell(get(g[a], m), isCur(a, m))}${cell(get(g[a], f), isCur(a, f))}</tr>`).join('') + '</table>').join('');
  }

  // বিশেষ্য/বিশেষণ: একবচন/বহুবচন × পুরুষ/মহিলা (কুরআনে থাকলে)
  function nounGrid(lex, lem, gen, num) {
    const base = lem.replace(/َ?ة$/, ''), t = Object.assign({}, lex.nouns[base], lex.nouns[base + 'َة'], lex.nouns[base + 'ة']);
    if (Object.keys(t).length < 2) return '';
    return `<div class="g-sec">একবচন ও বহুবচন</div><table class="g-grid"><tr><th></th><th>পুরুষ</th><th>মহিলা</th></tr>` +
      ['S', 'D', 'P'].filter(n => t['M' + n] || t['F' + n]).map(n => `<tr><th>${NUM[n]}</th>${cell(t['M' + n], gen === 'M' && num === n)}${cell(t['F' + n], gen === 'F' && num === n)}</tr>`).join('') + '</table>';
  }

  function html(segs, lex, ar, bnMean) {
    if (!segs || !segs.length) return `<p class="muted">এই শব্দের ব্যাকরণ তথ্য পাওয়া যায়নি।</p>`;
    const S = segs.map(([form, pos, feat]) => ({ form, pos, f: parse(feat) }));
    const stem = S.find(s => !s.f.tags.includes('PREF') && !s.f.tags.includes('SUFF')) || S[0];
    const f = stem.f, num = f.num || (stem.pos === 'N' && f.gen ? 'S' : '');
    const asp = f.tags.find(t => TENSE[t]);
    // এক লাইনে পরিচয়: ক্রিয়া • অতীত কাল • পুরুষ • বহুবচন (তারা সবাই)
    const type = f.tags.map(t => SUB[t]).find(Boolean) || POS[stem.pos];
    const who = f.per && WHO[f.per + num];
    const intro = [stem.pos === 'V' ? 'ক্রিয়া' : type, stem.pos === 'V' && TENSE[asp || 'PERF'], f.tags.includes('PASS') && 'কর্মবাচ্য',
      GEN[f.gen], num && NUM[num] + (who ? ` (${who})` : '')].filter(Boolean).join(' • ');
    let out = `<p class="g-intro">${intro}</p>`;

    if (S.length > 1) { // উপসর্গ/প্রত্যয় আলাদা করে
      const parts = S.map(s => {
        const g = s.f.tags.includes('PREF') ? (PREF[s.f.LEM] || SUB[s.f.tags[0]] || 'উপসর্গ')
          : s !== stem && s.f.tags.includes('PRON') ? (WHO[s.f.per + (s.f.num || 'S')] || 'সর্বনাম') : 'মূল শব্দ';
        return `<div class="g-part"><span class="ar">${s.form}</span><small>${g}</small></div>`;
      });
      out += `<div class="g-parts">${parts.join('<i>+</i>')}</div>`;
    }
    if (f.ROOT) out += `<div class="g-row"><span>মূল অক্ষর</span><b class="ar">${[...f.ROOT].join(' ')}</b></div>`;

    if (stem.pos === 'V') {
      const v = lex.verbs[f.LEM] || {}, a = asp || 'PERF';
      out += `<table class="g-tab"><tr><th>রূপ</th><th>আরবি</th><th>অর্থ</th></tr>` +
        ['PERF', 'IMPF', 'IMPV'].map(k => `<tr${k === a ? ' class="cur"' : ''}><td>${ASPECT[k]}</td>` +
          (v[k] ? `<td class="ar">${v[k][0]}</td><td>${v[k][1]}</td>` : `<td>—</td><td>—</td>`) + '</tr>').join('') + '</table>';
      if (v.g && !f.tags.includes('PASS')) out += genderGrid(v.g, a, f.pgn);
    } else if (stem.pos === 'N' && f.LEM && lex.nouns) out += nounGrid(lex, f.LEM, f.gen, num);
    return out;
  }
  // শব্দার্থ টেবিলের ছোট নোট (বহুবচন/দ্বিবচন/স্ত্রীলিঙ্গ/ইশারা/না-বোধক) — corpus morphology থেকে
  function note(segs, lex) {
    if (!segs || !segs.length) return '';
    const S = segs.map(([form, pos, feat]) => ({ form, pos, f: parse(feat) }));
    const st = S.find(x => !x.f.tags.includes('PREF') && !x.f.tags.includes('SUFF')) || S[0], f = st.f, t = f.tags;
    if (t.includes('DEM')) return S.some(x => x.f.tags.includes('DIST') || x.f.tags.includes('ADDR')) ? '[দূরত্ব বুঝাতে ইশারা]' : '[কাছের কিছু বুঝাতে ইশারা]';
    if (t.includes('NEG')) return '[না-বোধক]';
    if (t.includes('PRO')) return '[নিষেধ বুঝাতে]';
    if (st.pos !== 'N' || t.includes('PRON') || t.includes('PN')) return '';
    if (f.num === 'P') { const one = ((lex.nouns || {})[f.LEM] || {})[(f.gen || 'M') + 'S']; return `(${one ? one[0] : f.LEM} এর বহুবচন)`; }
    if (f.num === 'D') return '(দ্বিবচন)';
    if (f.gen === 'F') return '(স্ত্রীলিঙ্গ)';
    return '';
  }
  // ক্রিয়া বিশ্লেষণ কার্ড: অর্থ, এক লাইনে পরিচয় ("অতীত কাল • সে (পুরুষ) • একবচন"), তিন রূপ এক সারিতে
  function verbCard(segs, lex, ar, mean) {
    const S = (segs || []).map(([form, pos, feat]) => ({ form, pos, f: parse(feat) }));
    const st = S.find(x => !x.f.tags.includes('PREF') && !x.f.tags.includes('SUFF'));
    if (!st || st.pos !== 'V') return '';
    const f = st.f, asp = f.tags.find(t => TENSE[t]) || 'PERF', who = f.per && WHO[f.per + (f.num || 'S')];
    const intro = [TENSE[asp], f.tags.includes('PASS') && 'কর্মবাচ্য', who && who + (f.gen ? ` (${GEN[f.gen]})` : ''), NUM[f.num || 'S']].filter(Boolean).join(' • ');
    const v = lex.verbs[f.LEM] || {};
    return `<div class="vcard"><div class="vh"><span class="ar">${ar}</span><b>${mean}</b></div><p class="g-intro">${intro}</p>
      <div class="vforms">${['PERF', 'IMPF', 'IMPV'].map(k => `<div${k === asp ? ' class="cur"' : ''}><small>${{ PERF: 'অতীত', IMPF: 'বর্তমান/ভবিষ্যৎ', IMPV: 'আদেশ' }[k]}</small>${v[k] ? `<b class="ar">${v[k][0]}</b><span>${v[k][1]}</span>` : '<b>—</b>'}</div>`).join('')}</div></div>`;
  }
  // ট্যাব বদল
  function tab(btn, a) {
    const box = btn.closest('#mbody');
    box.querySelectorAll('.g-tabs button').forEach(b => b.classList.toggle('on', b === btn));
    box.querySelectorAll('.g-grid[data-a]').forEach(t => t.hidden = t.dataset.a !== a);
  }
  return { html, tab, note, verbCard };
})();
