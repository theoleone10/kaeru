"""Build the word dictionary behind press-and-hold (assets/dictionary/words.json.gz).

  pip download jamdict-data --no-deps -d /tmp/jamdict      # JMdict, compiled by jamdict
  tar xzf /tmp/jamdict/jamdict_data-*.tar.gz -C /tmp/jamdict
  xz -dk /tmp/jamdict/jamdict_data-*/jamdict_data/jamdict.db.xz
  python3 -I scripts/make-dictionary.py /tmp/jamdict/jamdict_data-*/jamdict_data/jamdict.db

Keeps JMdict's common words (news1, ichi1, spec1/2, gai1) plus every entry whose written
form turns up in Kaeru's own content (lessons, sentence feedback, the starter deck), so the
words in the app's sentences can be looked up even when they're rare. English only, the first
few senses, glosses trimmed.

JMdict is by the Electronic Dictionary Research and Development Group, used under CC BY-SA
(https://www.edrdg.org/edrdg/licence.html). The app credits it in Help and about.

Output, one array per entry: [written forms, readings, senses, classes, rank, flags]
  written forms  "食べる|喰べる" ('' for kana-only words)
  readings       "たべる"; a reading limited to some forms is "かた@0,2" (form indexes)
  senses         ["to eat", "to live on (e.g. a salary), to live off"]
  classes        word classes for deinflection, space separated: v1 v5u v5k v5k-s v5g v5s
                 v5t v5n v5b v5m v5r v5r-i v5aru vk vs vs-i vs-s adj-i adj-ix
  rank           lower is more common: nf01..nf48 -> 1..48, other common words 50, rest 99
  flags          'k' usually written in kana
"""
import glob, gzip, json, os, re, sqlite3, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'assets', 'dictionary', 'words.json.gz')

COMMON = {'news1', 'ichi1', 'spec1', 'spec2', 'gai1'}
POS = {
    'Ichidan verb': 'v1',
    "Godan verb with 'u' ending": 'v5u',
    "Godan verb with 'u' ending (special class)": 'v5u',
    "Godan verb with 'ku' ending": 'v5k',
    'Godan verb - Iku/Yuku special class': 'v5k-s',
    "Godan verb with 'gu' ending": 'v5g',
    "Godan verb with 'su' ending": 'v5s',
    "Godan verb with 'tsu' ending": 'v5t',
    "Godan verb with 'nu' ending": 'v5n',
    'irregular nu verb': 'v5n',
    "Godan verb with 'bu' ending": 'v5b',
    "Godan verb with 'mu' ending": 'v5m',
    "Godan verb with 'ru' ending": 'v5r',
    "Godan verb with 'ru' ending (irregular verb)": 'v5r-i',
    'Godan verb - -aru special class': 'v5aru',
    'Kuru verb - special class': 'vk',
    'noun or participle which takes the aux. verb suru': 'vs',
    'suru verb - included': 'vs-i',
    'suru verb - special class': 'vs-s',
    'adjective (keiyoushi)': 'adj-i',
    'adjective (keiyoushi) - yoi/ii class': 'adj-ix',
    'auxiliary adjective': 'adj-i',
}
# Forms and readings JMdict marks as irregular or outdated go last (still matched).
ODD = re.compile(r'irregular|out-dated|obsolete|ateji')
SENSES, GLOSSES, GLOSS_CHARS = 3, 3, 60
KANJI = re.compile(r'[㐀-鿿豈-﫿々]')
KANA_END = re.compile(r'[ぁ-ゟ]+$')


def content_text():
    """All Japanese text in Kaeru's content, as one string."""
    parts = []

    def walk(v):
        if isinstance(v, str):
            parts.append(v)
        elif isinstance(v, list):
            for x in v:
                walk(x)
        elif isinstance(v, dict):
            for x in v.values():
                walk(x)

    for path in glob.glob(os.path.join(ROOT, 'content', '**', '*.json'), recursive=True):
        with open(path, encoding='utf-8') as f:
            walk(json.load(f))
    return re.sub(r'\{([^{}|]+)\|[^{}|]+\}', r'\1', '\n'.join(parts))


def in_content(form, text, inflects):
    """A written form with kanji that the content uses: as is, or (verbs and adjectives) its stem."""
    if not KANJI.search(form):
        return False
    if form in text:
        return True
    stem = KANA_END.sub('', form)
    return inflects and stem != form and KANJI.search(stem[-1]) is not None and stem in text


def main(db_path):
    c = sqlite3.connect(db_path)
    text = content_text()
    kanji = {}
    for kid, idseq, t in c.execute('SELECT ID, idseq, text FROM Kanji ORDER BY ID'):
        kanji.setdefault(idseq, []).append((kid, t))
    kana = {}
    for kid, idseq, t, nokanji in c.execute('SELECT ID, idseq, text, nokanji FROM Kana ORDER BY ID'):
        kana.setdefault(idseq, []).append((kid, t, nokanji))
    pri = {}
    for table, ref in (('KJP', 'Kanji'), ('KNP', 'Kana')):
        for idseq, t in c.execute(f'SELECT {ref}.idseq, {table}.text FROM {table} JOIN {ref} ON {ref}.ID = {table}.kid'):
            pri.setdefault(idseq, set()).add(t)
    odd_k = {kid for (kid,) in c.execute("SELECT kid FROM KJI")}
    odd_r = {kid for (kid,) in c.execute("SELECT kid FROM KNI")}
    restr = {}
    for kid, t in c.execute('SELECT kid, text FROM KNR'):
        restr.setdefault(kid, []).append(t)
    senses = {}
    for sid, idseq in c.execute('SELECT ID, idseq FROM Sense ORDER BY ID'):
        senses.setdefault(idseq, []).append(sid)
    gloss = {}
    for sid, t in c.execute("SELECT sid, text FROM SenseGloss WHERE lang = 'eng' ORDER BY rowid"):
        gloss.setdefault(sid, []).append(t)
    pos = {}
    for sid, t in c.execute('SELECT sid, text FROM pos'):
        pos.setdefault(sid, set()).add(t)
    uk = set()
    for sid, t in c.execute('SELECT sid, text FROM misc'):
        if t == 'word usually written using kana alone':
            uk.add(sid)

    out = []
    for (idseq,) in c.execute('SELECT idseq FROM Entry ORDER BY idseq'):
        tags = pri.get(idseq, set())
        ks = kanji.get(idseq, [])
        common = bool(tags & COMMON)
        sids = senses.get(idseq, [])
        classes = sorted({POS[p] for sid in sids for p in pos.get(sid, ()) if p in POS})
        inflects = any(cl.startswith(('v1', 'v5', 'vk', 'adj')) for cl in classes)
        if not common and not any(in_content(t, text, inflects) for _, t in ks):
            continue
        glosses = []
        for sid in sids:
            g = [x for x in gloss.get(sid, []) if x][:GLOSSES]
            if not g:
                continue
            s = ', '.join(g)
            glosses.append(s if len(s) <= GLOSS_CHARS else s[: GLOSS_CHARS - 1].rstrip() + '…')
            if len(glosses) == SENSES:
                break
        if not glosses:
            continue
        ks_sorted = sorted(ks, key=lambda k: k[0] in odd_k)
        k_index = {t: i for i, (_, t) in enumerate(ks_sorted)}
        readings = []
        for kid, t, nokanji in sorted(kana.get(idseq, []), key=lambda r: r[0] in odd_r):
            only = [k_index[x] for x in restr.get(kid, []) if x in k_index]
            if nokanji and ks_sorted:
                readings.append(f'{t}@-')  # never written with these kanji
            elif only:
                readings.append(f"{t}@{','.join(map(str, only))}")
            else:
                readings.append(t)
        nf = [int(t[2:]) for t in tags if t.startswith('nf')]
        rank = min(nf) if nf else (50 if common else 99)
        flags = 'k' if sids and sids[0] in uk else ''
        out.append(['|'.join(t for _, t in ks_sorted), '|'.join(readings), glosses, ' '.join(classes), rank, flags])

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    data = json.dumps({'source': 'JMdict (EDRDG), CC BY-SA; via jamdict-data 1.5', 'entries': out}, ensure_ascii=False, separators=(',', ':'))
    with gzip.GzipFile(OUT, 'wb', compresslevel=9, mtime=0) as f:
        f.write(data.encode('utf-8'))
    print(f'{len(out)} entries, {len(data) / 1e6:.2f} MB json, {os.path.getsize(OUT) / 1e6:.2f} MB gz -> {os.path.relpath(OUT, ROOT)}')


if __name__ == '__main__':
    main(sys.argv[1])
