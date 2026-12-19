"""দোয়া ও জিকির কনটেন্ট যাচাই: python tools/check_duas.py
- হাদিসের আরবি (card.ar / zikr items) → মূল হাদিসের আরবিতে হুবহু (হরকতসহ) আছে কিনা মিলিয়ে দেখে।
  সোর্স: fawazahmed0/hadith-api (jsDelivr) — sunnah.com এর মতো নম্বর; মুসলিমের ক্ষেত্রে এই ডেটাসেটের ক্রমিক নম্বর src এ।
- কুরআনের আরবি (card.q = "সূরা:আয়াত[:শব্দ-শব্দ]") → data/s থেকে বের করে দেখায়, শব্দের সীমা ঠিক কিনা যাচাই।
- content-review.md বানায়: প্রতিটা কার্ড, আরবি, রেফারেন্স ও যাচাইয়ের ফল।
"""
import json, os, re, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data', 'dua')
CACHE = os.path.join(ROOT, 'tools', '.hcache'); os.makedirs(CACHE, exist_ok=True)
VOC = json.load(open(os.path.join(ROOT, 'data', 'vocab.json'), encoding='utf-8'))
SUR = {}


def hadith(src):
    b, n = src.split(':'); f = os.path.join(CACHE, f'{b}-{n}.json')
    if not os.path.exists(f):
        url = f'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-{b}/{n}.json'
        get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'curl/8.0'}), timeout=120).read()
        try: data = get(url)
        except Exception:  # কিছু একক ফাইল আটকে যায় → পুরো সংকলন থেকে নেওয়া
            full = json.loads(get(f'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-{b}.min.json'))
            data = json.dumps({'hadiths': [h for h in full['hadiths'] if str(h['hadithnumber']) == n]}, ensure_ascii=False).encode()
        open(f, 'wb').write(data)
    return json.load(open(f, encoding='utf-8'))['hadiths'][0]


import unicodedata  # হরকতের ক্রম (শাদ্দা+ফাতহা) এক করতে NFC
norm = lambda t: re.sub(r'\s+', ' ', re.sub(r'[\u200f\u200e"“”‏،,.؛:‏\-]', ' ', unicodedata.normalize('NFC', t))).strip()


def quran(spec):
    p = spec.split(':'); s, a = int(p[0]), int(p[1])
    if s not in SUR: SUR[s] = json.load(open(os.path.join(ROOT, 'data', 's', f'{s}.json'), encoding='utf-8'))
    ws = [x for x in SUR[s] if x[0] == a][0][3]
    i, j = (map(int, p[2].split('-')) if len(p) > 2 else (1, len(ws)))
    assert 1 <= i <= j <= len(ws), f'শব্দের সীমা ভুল: {spec}'
    return ' '.join(VOC[w[0]][0] for w in ws[i - 1:j])


# নবীদের ঘটনা: tools/stories/*.json (একটা ফাইলে একজন নবী) → data/dua/prophets.json
import glob
# পড়ার পাতাগুলো: tools/<ফোল্ডার>/*.json → data/dua/<এলাকা>.json
for folder, area in (('stories', 'prophets'), ('basics', 'basics'), ('seerah', 'seerah'), ('kissa', 'kissa')):
    SD = os.path.join(ROOT, 'tools', folder)
    if os.path.isdir(SD):
        tops = [json.load(open(f, encoding='utf-8')) for f in sorted(glob.glob(os.path.join(SD, '*.json')))]
        if folder != 'basics':  # ঘটনা/জীবনী: বইয়ের মতো; আরবি শুধু ১–২ জায়গায় (দোয়া বা বিখ্যাত উক্তি)
            for tp in tops:
                tp['book'] = tp['fewAr'] = True
                if any(x.get('showAr') for x in tp['sections']): continue  # হাতে বাছা থাকলে সেটাই
                cand = [x for x in tp['sections'] if (x.get('q') or x.get('hd')) and any(k in x['h'] for k in ('দোয়া', 'তওবা', '"', 'ডাক', 'আমিই'))]
                if not cand: cand = [x for x in tp['sections'] if x.get('q') or x.get('hd')][:1]
                for x in tp['sections']: x.pop('showAr', None)
                for x in cand[:2]: x['showAr'] = True
        json.dump({'topics': tops}, open(os.path.join(D, area + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)

out, bad, total = ['# দোয়া ও জিকির — কনটেন্ট রিভিউ', '', 'স্বয়ংক্রিয়ভাবে বানানো (tools/check_duas.py)। ✅ = আরবি মূল সোর্সের সাথে হুবহু মিলেছে; 📖 = কুরআনের আরবি অ্যাপের ডেটা (Quran.com উসমানি) থেকে; ℹ️ = শব্দে নয়, অর্থে আছে (যেমন "৩৩ বার তাসবিহ")।', ''], 0, 0
IX = json.load(open(os.path.join(D, 'index.json'), encoding='utf-8'))
for pid, ptitle in IX['parts'].items():
    area = {'id': pid, 'title': ptitle}
    fp = os.path.join(D, area['id'] + '.json')
    if not os.path.exists(fp): continue
    out.append(f"## {area['title']}")
    for t in json.load(open(fp, encoding='utf-8'))['topics']:
        if t.get('kind') == 'article':  # ঘটনা: অধ্যায় + আয়াত
            out.append(f"### {t['title']} ({len(t['sections'])} অধ্যায়) — সূত্র: {t.get('refs', '')}")
            for k, x in enumerate(t['sections'], 1):
                total += 1
                hl = []
                for h in x.get('hd', []):  # অধ্যায়ের ভেতরের হাদিস: হুবহু মিল যাচাই
                    ok = norm(h['ar']) in norm(hadith(h['src'])['text']); bad += 0 if ok else 1
                    hl.append(f"\n   - {'✅' if ok else '❌'} {h['ar']}  [{h['ref']}]")
                out.append(f"{k}. **{x['h']}** — {x.get('ref', '')}" + ''.join(f"\n   - 📖 {quran(q)}  [{q}]" for q in x.get('q', [])) + ''.join(hl))
            out.append(''); continue
        out.append(f"### {t['title']} ({len(t['cards'])} কার্ড)")
        for k, c in enumerate(t['cards'], 1):
            total += 1; head = c.get('badge') or c.get('title') or c['t']; lines = []
            ht = norm(hadith(c['src'])['text']) if c.get('src') else ''
            for ar in ([c['ar']] if c.get('ar') else []) + [x['ar'] for x in c.get('items', []) if isinstance(x, dict)]:
                ok = norm(ar) in ht
                if not ok and c['t'] != 'zikr': bad += 1
                lines.append(f"{'✅' if ok else ('ℹ️' if c['t'] == 'zikr' else '❌')} {ar}")
            for q in c.get('q', []): lines.append(f"📖 {quran(q)}  [{q}]")
            out.append(f"{k}. **{head}** — {c.get('ref', '')}" + ''.join(f'\n   - {x}' for x in lines))
        out.append('')
open(os.path.join(ROOT, 'content-review.md'), 'w', encoding='utf-8').write('\n'.join(out))
print('cards', total, 'mismatch', bad)
