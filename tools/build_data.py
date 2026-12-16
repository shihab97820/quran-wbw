"""একবার চালানোর ডেটা স্ক্রিপ্ট: python tools/build_data.py
সোর্স:
  - কুরআন উসমানি টেক্সট, শব্দে শব্দে বাংলা অর্থ, আয়াতের বাংলা অনুবাদ (Taisirul Quran, id 161):
      Quran.com API v4  https://api.quran.com/api/v4
  - আয়াতের বাংলা অনুবাদ: মুহিউদ্দীন খান — fawazahmed0/quran-api (ben-muhiuddinkhan)
      https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/ben-muhiuddinkhan.json
  - শব্দার্থ সংশোধন: fix() নিয়ম + tools/wbw_fix.json (হাতে ঠিক করা, key = "সূরা:আয়াত:শব্দ")
  - Morphology (শব্দের ধরন, root, lemma, ক্রিয়ার রূপ): Quranic Arabic Corpus (corpus.quran.com) v0.4,
      আরবি লিপির কপি: https://github.com/mustafa0x/quran-morphology
আউটপুট: data/index.json, data/vocab.json, data/lex.json, data/s/<n>.json
"""
import json, os, re, urllib.request, collections
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data')
API = 'https://api.quran.com/api/v4'
MORPH = 'https://raw.githubusercontent.com/mustafa0x/quran-morphology/master/quran-morphology.txt'

BN_NAMES = """আল-ফাতিহা,আল-বাকারা,আলে-ইমরান,আন-নিসা,আল-মায়িদা,আল-আনআম,আল-আরাফ,আল-আনফাল,আত-তাওবা,ইউনুস,হুদ,ইউসুফ,আর-রাদ,ইবরাহীম,আল-হিজর,আন-নাহল,বনী ইসরাঈল,আল-কাহফ,মারইয়াম,ত্বা-হা,আল-আম্বিয়া,আল-হাজ্জ,আল-মুমিনূন,আন-নূর,আল-ফুরকান,আশ-শুআরা,আন-নামল,আল-কাসাস,আল-আনকাবূত,আর-রূম,লুকমান,আস-সাজদা,আল-আহযাব,সাবা,ফাতির,ইয়াসীন,আস-সাফফাত,সোয়াদ,আয-যুমার,আল-মুমিন,হা-মীম আস-সাজদা,আশ-শূরা,আয-যুখরুফ,আদ-দুখান,আল-জাসিয়া,আল-আহকাফ,মুহাম্মাদ,আল-ফাতহ,আল-হুজুরাত,ক্বাফ,আয-যারিয়াত,আত-তূর,আন-নাজম,আল-কামার,আর-রাহমান,আল-ওয়াকিআ,আল-হাদীদ,আল-মুজাদালা,আল-হাশর,আল-মুমতাহিনা,আস-সাফ,আল-জুমুআ,আল-মুনাফিকূন,আত-তাগাবুন,আত-তালাক,আত-তাহরীম,আল-মুলক,আল-কলম,আল-হাক্কা,আল-মাআরিজ,নূহ,আল-জিন,আল-মুযযাম্মিল,আল-মুদ্দাসসির,আল-কিয়ামা,আদ-দাহর,আল-মুরসালাত,আন-নাবা,আন-নাযিআত,আবাসা,আত-তাকভীর,আল-ইনফিতার,আল-মুতাফফিফীন,আল-ইনশিকাক,আল-বুরূজ,আত-তারিক,আল-আলা,আল-গাশিয়া,আল-ফাজর,আল-বালাদ,আশ-শামস,আল-লাইল,আদ-দুহা,আল-ইনশিরাহ,আত-তীন,আল-আলাক,আল-কদর,আল-বাইয়্যিনা,আয-যিলযাল,আল-আদিয়াত,আল-কারিআ,আত-তাকাসুর,আল-আসর,আল-হুমাযা,আল-ফীল,কুরাইশ,আল-মাউন,আল-কাওসার,আল-কাফিরূন,আন-নাসর,আল-লাহাব,আল-ইখলাস,আল-ফালাক,আন-নাস""".split(',')


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'qwbw-build'}), timeout=60) as r:
        return r.read().decode('utf-8')


def chapter(n):
    verses, page = [], 1
    while page:
        d = json.loads(get(f'{API}/verses/by_chapter/{n}?words=true&word_fields=text_uthmani'
                           f'&language=bn&word_translation_language=bn&translations=161&fields=text_uthmani&per_page=50&page={page}'))
        verses += d['verses']
        page = d['pagination']['next_page']
    return verses


def key(w):
    # ওয়াকফ চিহ্ন বাদ দিয়ে শব্দের রূপ
    return re.sub(r'[\u06D6-\u06DC\s]', '', w['text_uthmani'])


# Quran.com এর শব্দার্থে আরবি ক্রমের ভুল ঠিক করার নিয়ম ("জন্যে আল্লাহর" → "আল্লাহর জন্য")
WORDS = [('অধিপতির', 'মালিকের'), ('অধিপতি', 'মালিক'), ('আল্লাহ (র)', 'আল্লাহর'), ('জন্যে', 'জন্য'), ("হ'তে", 'হতে'), ('নি কি', 'কি না'), ('প্রতিপালক', 'রব')]
POST = 'জন্য উপর থেকে হতে সম্পর্কে দিয়ে সাথে প্রতি কাছে মধ্যে দিকে বিরুদ্ধে নিকট'.split()
GEN = {'সে': 'তার', 'তা': 'তার', 'তারা': 'তাদের', 'আমরা': 'আমাদের', 'তোমরা': 'তোমাদের', 'আমি': 'আমার', 'তুমি': 'তোমার', 'তিনি': 'তাঁর'}
SUBJ = {'আমরা', 'তারা', 'তোমরা', 'সে', 'আমি', 'তুমি', 'তিনি'}
CONJ = set('এবং ও যখন যদি অতঃপর অথচ কিন্তু যে যাতে নিশ্চয়ই অথবা তবে আর বরং'.split())


def fix(t):
    for a, b in WORDS: t = t.replace(a, b)
    w = t.split()
    if len(w) == 2 and w[0] in POST: w = [GEN.get(w[1], w[1]), w[0]]          # উপর তাদের → তাদের উপর
    elif len(w) >= 3 and w[-1] in SUBJ and w[0] not in CONJ: w = [w[-1]] + w[:-1]  # সৃষ্টি করি আমরা → আমরা সৃষ্টি করি
    return ' '.join(w)


def clean(t):
    return re.sub(r'<sup[^>]*>.*?</sup>|<[^>]+>', '', t or '').strip(' "\'“”')


def main():
    os.makedirs(os.path.join(OUT, 's'), exist_ok=True)
    global MANUAL
    MANUAL = json.load(open(os.path.join(ROOT, 'tools', 'wbw_fix.json'), encoding='utf-8'))
    mk = json.loads(get('https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/ben-muhiuddinkhan.json'))['quran']
    MK = {(x['chapter'], x['verse']): x['text'] for x in mk}
    chapters = json.loads(get(f'{API}/chapters?language=bn'))['chapters']
    with ThreadPoolExecutor(8) as ex:
        allv = list(ex.map(chapter, range(1, 115)))

    # morphology: "s:a:w:seg \t form \t POS \t features"
    morph = collections.defaultdict(list)
    for line in get(MORPH).splitlines():
        p = line.split('\t')
        if len(p) < 4: continue
        s, a, w, _ = p[0].split(':')
        morph[f'{s}:{a}:{w}'].append([p[1], p[2], p[3]])

    # শব্দভান্ডার: একই রূপ (text_uthmani) = একই শব্দ
    freq, means = collections.Counter(), collections.defaultdict(collections.Counter)
    for verses in allv:
        for v in verses:
            for w in v['words']:
                if w['char_type_name'] != 'word': continue
                k = key(w); freq[k] += 1
                w['bn'] = MANUAL.get(f"{v['verse_key']}:{w['position']}") or fix(clean(w['translation']['text']))
                means[k][w['bn']] += 1
    keys = [k for k, _ in freq.most_common()]
    wid = {k: i for i, k in enumerate(keys)}
    vocab = [[k, means[k].most_common(1)[0][0], freq[k]] for k in keys]

    # lemma/root পরিসংখ্যান (lex.json এর জন্য)
    lem_root, lem_cnt = {}, collections.Counter()
    vgrid = collections.defaultdict(collections.Counter)    # (lemma, কাল, pgn) -> রূপ
    nounf = collections.defaultdict(collections.Counter)    # (lemma, লিঙ্গ+বচন) -> রূপ
    locs = collections.defaultdict(list)                    # শব্দ id -> [(সূরা, আয়াত, অবস্থান)]
    vforms = collections.defaultdict(collections.Counter)   # (lemma, PERF/IMPF/IMPV) -> word key
    index = []
    for n, verses in enumerate(allv, 1):
        ch, ayahs, uniq = chapters[n - 1], [], []
        for v in verses:
            ws = []
            for w in v['words']:
                if w['char_type_name'] != 'word': continue
                k, m = key(w), morph.get(f"{v['verse_key']}:{w['position']}", [])
                i = wid[k]; locs[i].append((n, v['verse_number'], len(ws))); ws.append([i, m, w['bn']] if w['bn'] != vocab[i][1] else [i, m]); uniq.append(i)
                stems = [s for s in m if 'PREF' not in s[2] and 'SUFF' not in s[2]]
                if len(stems) != 1: continue
                f = dict(x.split(':', 1) if ':' in x else (x, True) for x in stems[0][2].split('|'))
                lem = f.get('LEM')
                if not lem: continue
                lem_cnt[lem] += 1
                if f.get('ROOT'): lem_root[lem] = f['ROOT']
                pgn = next((x for x in f if x and re.fullmatch(r'[123]?[MF]?[SDP]?', x)), None)
                # পুরুষ/মহিলা ছক (ক্রিয়া): উপসর্গ-প্রত্যয় ছাড়া, কর্তৃবাচ্য
                if stems[0][1] == 'V' and pgn and 'PASS' not in f and 'IMPV' not in f and \
                        all(x is stems[0] or (x[2].endswith('|' + pgn) and 'SUFF' in x[2]) for x in m):  # কর্তা-প্রত্যয় চলবে (قَالُ+وا)
                    a2 = 'IMPF' if 'IMPF' in f else 'PERF'
                    vgrid[(lem, a2, pgn)][k] += 10 if f.get('MOOD', 'IND') == 'IND' else 1
                # বিশেষ্য/বিশেষণ: একবচন/বহুবচন, পুরুষ/মহিলা
                if stems[0][1] == 'N' and pgn and not {'PN', 'PRON', 'DEM', 'REL'} & set(f) and \
                        (len(m) == 1 or (len(m) == 2 and m[0][2].startswith('DET'))):
                    g = ''.join(c for c in pgn if c in 'MF') + (''.join(c for c in pgn if c in 'SDP') or 'S')
                    if len(g) == 2: nounf[(lem, g)][k] += 5 if len(m) == 1 else 1
                if stems[0][1] == 'V':
                    asp = 'IMPV' if 'IMPV' in f else 'IMPF' if 'IMPF' in f else 'PERF'
                    pref = ('2MS' if asp == 'IMPV' else '3MS') in f   # পছন্দ: ৩য় পুরুষ একবচন
                    vforms[(lem, asp)][k] += 10 if pref and len(m) == 1 else 1
            ayahs.append([v['verse_number'], v['text_uthmani'], MK[(n, v['verse_number'])], ws, v['ruku_number']])
        with open(os.path.join(OUT, 's', f'{n}.json'), 'w', encoding='utf-8') as fp:
            json.dump(ayahs, fp, ensure_ascii=False, separators=(',', ':'))
        index.append({'n': n, 'ar': ch['name_arabic'], 'bn': BN_NAMES[n - 1], 'm': ch['translated_name']['name'],
                      't': 'মাক্কী' if ch['revelation_place'] == 'makkah' else 'মাদানী',
                      'a': ch['verses_count'], 'w': sorted(set(uniq))})

    verbs = {}
    for (lem, asp), c in vforms.items():
        k = c.most_common(1)[0][0]
        verbs.setdefault(lem, {})[asp] = [k, vocab[wid[k]][1]]
    for (lem, asp, pgn), c in vgrid.items():
        k = c.most_common(1)[0][0]; verbs.setdefault(lem, {}).setdefault('g', {}).setdefault(asp, {})[pgn] = [k, vocab[wid[k]][1]]
    nouns = {}
    for (lem, g), c in nounf.items():
        k = c.most_common(1)[0][0]; nouns.setdefault(lem, {})[g] = [k, vocab[wid[k]][1]]
    nouns = {l: x for l, x in nouns.items() if len(x) > 1}  # একাধিক রূপ থাকলেই দেখাবে
    # অন্য জায়গা: আলাদা সূরা থেকে সর্বোচ্চ ৪টা (ছোট সূরা আগে, দ্রুত লোডের জন্য)
    loc = []
    for i in range(len(vocab)):
        seen, out = set(), []
        for s_, a, p in sorted(locs[i], key=lambda x: -x[0]):
            if s_ not in seen: seen.add(s_); out.append(f'{s_}:{a}:{p}')
            if len(out) == 4: break
        loc.append(out if len(locs[i]) > 1 else [])

    dump = lambda name, obj: json.dump(obj, open(os.path.join(OUT, name), 'w', encoding='utf-8'),
                                       ensure_ascii=False, separators=(',', ':'))
    dump('index.json', index); dump('vocab.json', vocab); dump('lex.json', {'verbs': verbs, 'nouns': nouns}); dump('loc.json', loc)
    print('words', len(vocab), 'total', sum(freq.values()))


def mushaf():
    """কুরআন মাজীদ পাতা: IndoPak ১৫ লাইন (৬১০ পাতা) — Quran.com QDC API, mushaf=6 (সাথে text_indopak)।
    আউটপুট: data/mushaf.json (পারা/সূরা শুরুর পাতা), data/m/<পারা>.json = {পাতা: [[লাইন, [[সূরা, আয়াত, লেখা|null(আয়াত-চিহ্ন)]...]]...]}"""
    def ch(n):
        out, page = [], 1
        while page:
            d = json.loads(get(f'https://api.qurancdn.com/api/qdc/verses/by_chapter/{n}?mushaf=6&words=true'
                               f'&word_fields=text_indopak,line_number,page_number&per_page=50&page={page}'))
            out += d['verses']; page = d['pagination']['next_page']
        return out
    with ThreadPoolExecutor(8) as ex: allv = list(ex.map(ch, range(1, 115)))
    pages, pjuz, sstart = collections.defaultdict(lambda: collections.defaultdict(list)), {}, []
    for n, verses in enumerate(allv, 1):
        sstart.append(verses[0]['words'][0]['page_number'])
        for v in verses:
            for w in v['words']:
                pg = w['page_number']; pjuz.setdefault(pg, v['juz_number'])
                pages[pg][w['line_number']].append([n, v['verse_number'], None if w['char_type_name'] == 'end' else w['text_indopak'].replace('\u200f', '')])
    jstart = [min(p for p, j in pjuz.items() if j == k) for k in range(1, 31)]
    os.makedirs(os.path.join(OUT, 'm'), exist_ok=True)
    for k in range(1, 31):
        obj = {p: sorted(pages[p].items()) for p in sorted(pages) if pjuz[p] == k}
        json.dump(obj, open(os.path.join(OUT, 'm', f'{k}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump({'total': max(pages), 'juz': jstart, 'surah': sstart, 'pjuz': [pjuz[p] for p in range(1, max(pages) + 1)]},
              open(os.path.join(OUT, 'mushaf.json'), 'w', encoding='utf-8'), separators=(',', ':'))
    print('pages', max(pages), 'juz start', jstart)


if __name__ == '__main__':
    import sys
    mushaf() if '--mushaf' in sys.argv else main()
