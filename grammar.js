/* ব্যাকরণ পপআপ মডিউল — Quranic Arabic Corpus morphology (data/s/*.json এর প্রতিটা শব্দে [রূপ, POS, ফিচার]) থেকে বাংলায় ব্যাখ্যা।
   পরে বদলাতে চাইলে শুধু এই ফাইলটা বদলালেই হবে। ব্যবহার: Grammar.html(segments, lex, wordAr, wordBn) */
window.Grammar = (() => {
  // শব্দের ধরন / উপধরন (corpus tag → বাংলা)
  const TAG = {
    PN: 'নামবাচক বিশেষ্য', ADJ: 'বিশেষণ', PRON: 'সর্বনাম', DEM: 'ইঙ্গিতবাচক সর্বনাম', REL: 'সম্বন্ধবাচক সর্বনাম',
    T: 'কালবাচক', LOC: 'স্থানবাচক', P: 'অব্যয় (preposition)', CONJ: 'সংযোজক অব্যয়', NEG: 'না-বোধক অব্যয়',
    INTG: 'প্রশ্নবোধক', VOC: 'সম্বোধনসূচক', ACC: 'নিশ্চয়তাবোধক', COND: 'শর্তবাচক', EMPH: 'জোরদারক',
    RES: 'সীমাবদ্ধকারী', SUB: 'অধীনস্থ সংযোজক', INC: 'সূচনাসূচক', CERT: 'নিশ্চয়তাবোধক', FUT: 'ভবিষ্যৎসূচক',
    PRO: 'নিষেধসূচক', ANS: 'উত্তরসূচক', AMD: 'সংশোধনসূচক', EXP: 'ব্যতিক্রমসূচক', EXL: 'ব্যাখ্যাসূচক',
    INL: 'কুরআনিক বর্ণমালা', SUP: 'অতিরিক্ত', SUR: 'বিস্ময়সূচক', RET: 'প্রত্যাহারসূচক', CIRC: 'অবস্থাসূচক',
  };
  const POS = { N: 'বিশেষ্য (ইসম)', V: 'ক্রিয়া (ফে\'ল)', P: 'অব্যয় (হরফ)' };
  // উপসর্গ (lemma অনুযায়ী) — ছোট বাংলা অর্থ
  const PREF = { 'ال': 'নির্দিষ্টকারক (the)', 'ب': 'দিয়ে / -এ / সাথে', 'ل': 'জন্য / -এর', 'و': 'এবং', 'ف': 'অতঃপর / তাই',
    'ك': 'মতো', 'س': 'শীঘ্রই (ভবিষ্যৎ)', 'أ': 'কি? (প্রশ্ন)', 'ي': 'হে (সম্বোধন)', 'ت': 'শপথ' };
  // সর্বনাম প্রত্যয় (person/gender/number)
  const PRON = { '1S': 'আমার / আমাকে', '1P': 'আমাদের / আমরা', '2MS': 'তোমার (পুং)', '2FS': 'তোমার (স্ত্রী)', '2D': 'তোমাদের দুজনের',
    '2MP': 'তোমাদের (পুং)', '2FP': 'তোমাদের (স্ত্রী)', '3MS': 'তার (পুং)', '3FS': 'তার (স্ত্রী)', '3D': 'তাদের দুজনের',
    '3MD': 'তাদের দুজনের', '3FD': 'তাদের দুজনের', '2MD': 'তোমাদের দুজনের', '3MP': 'তাদের (পুং)', '3FP': 'তাদের (স্ত্রী)' };
  const GEN = { M: 'পুংলিঙ্গ', F: 'স্ত্রীলিঙ্গ' }, NUM = { S: 'একবচন', D: 'দ্বিবচন', P: 'বহুবচন' };
  const PERSON = { 1: '১ম পুরুষ', 2: '২য় পুরুষ', 3: '৩য় পুরুষ' };
  const ASPECT = { PERF: 'অতীত (মাদি)', IMPF: 'বর্তমান/ভবিষ্যৎ (মুদারি)', IMPV: 'আদেশ (আমর)' };

  const parse = feat => {
    const f = { tags: [] };
    for (const t of feat.split('|')) {
      const [k, v] = t.split(':');
      if (v !== undefined) f[k] = v; else f.tags.push(k);
      const m = !v && /^([123])?([MF])?([SDP])?$/.exec(k);
      if (m && k) { f.per = m[1]; f.gen = m[2]; f.num = m[3]; f.pgn = k; }
    }
    return f;
  };
  const row = (k, v) => `<div class="g-row"><span>${k}</span><b>${v}</b></div>`;

  function html(segs, lex, ar, bnMean) {
    if (!segs || !segs.length) return `<p class="muted">এই শব্দের ব্যাকরণ তথ্য পাওয়া যায়নি।</p>`;
    const S = segs.map(([form, pos, feat]) => ({ form, pos, f: parse(feat) }));
    const stem = S.find(s => !s.f.tags.includes('PREF') && !s.f.tags.includes('SUFF')) || S[0];
    const f = stem.f, sub = f.tags.map(t => TAG[t]).filter(Boolean)[0];
    let out = row('ধরন', POS[stem.pos] + (sub ? ` — ${sub}` : ''));

    // উপসর্গ/প্রত্যয় আলাদা করে
    if (S.length > 1) {
      const parts = S.map(s => {
        const isPre = s.f.tags.includes('PREF'), isSuf = s.f.tags.includes('SUFF') || (s !== stem && s.f.tags.includes('PRON'));
        const g = isPre ? (PREF[s.f.LEM] || TAG[s.f.tags[0]] || 'উপসর্গ') : isSuf ? (PRON[s.f.pgn] || 'প্রত্যয়') : 'মূল শব্দ';
        return `<div class="g-part"><span class="ar">${s.form}</span><small>${g}</small></div>`;
      });
      out += `<div class="g-sec">গঠন</div><div class="g-parts">${parts.join('<i>+</i>')}</div><div class="g-eq">= ${bnMean}</div>`;
    }
    // মূল অক্ষর ও একই মূলের শব্দ
    if (f.ROOT) {
      out += row('মূল অক্ষর', `<span class="ar">${[...f.ROOT].join(' ')}</span>`);
      const rel = (lex.roots[f.ROOT] || []).filter(r => r[0] !== f.LEM && r[1] !== ar).slice(0, 3);
      if (rel.length) out += `<div class="g-sec">একই মূলের শব্দ</div>` +
        rel.map(r => `<div class="g-row"><span class="ar">${r[1]}</span><b>${r[2]}</b></div>`).join('');
    }
    if (stem.pos === 'V') {
      const asp = f.tags.find(t => ASPECT[t]) || 'PERF';
      out += row('এই রূপ', [ASPECT[asp], PERSON[f.per], GEN[f.gen], NUM[f.num]].filter(Boolean).join(' • '));
      const v = lex.verbs[f.LEM] || {};
      out += `<table class="g-tab"><tr><th>রূপ</th><th>আরবি</th><th>অর্থ</th></tr>` +
        ['PERF', 'IMPF', 'IMPV'].map(k => `<tr${k === asp ? ' class="cur"' : ''}><td>${ASPECT[k]}</td>` +
          (v[k] ? `<td class="ar">${v[k][0]}</td><td>${v[k][1]}</td>` : `<td>—</td><td>—</td>`) + '</tr>').join('') + '</table>';
    } else if (stem.pos === 'N') {
      if (f.num) out += row('বচন', NUM[f.num]);
      if (f.gen) out += row('লিঙ্গ', GEN[f.gen]);
    }
    return out;
  }
  return { html };
})();
