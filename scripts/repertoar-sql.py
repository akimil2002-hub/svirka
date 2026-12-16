# Pravi SQL za uvoz repertoara iz Akijeve liste (samo naslovi i tonaliteti).
import re, sys, unicodedata

KEY = re.compile(r'\s+([A-Ha-h])(m)?(-1)?$')
FLAT_DOWN = {'C':'H','C#':'C','D':'C#','Eb':'D','E':'Eb','F':'E','F#':'F','G':'F#','Ab':'G','A':'Ab','Bb':'A','H':'Bb'}

def fold(s):
    s = s.lower().replace('đ', 'dj')
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')

def parse(line):
    t = re.sub(r'^\d+\.\s*', '', line.strip()).strip()
    key = None
    if t.lower().endswith(' e dur'):
        return t[:-6].strip(), 'E'
    m = KEY.search(t)
    if m:
        root = m.group(1).upper()
        minor = 'm' if m.group(2) or m.group(1).islower() else ''
        if m.group(3):
            root = FLAT_DOWN[root]
        key = root + minor
        t = t[:m.start()].strip()
    return t, key

songs, seen, block = [], set(), None
for line in open(sys.argv[1], encoding='utf-8'):
    s = line.strip()
    if s.startswith('## '):
        block = s[3:]
        continue
    if not s or s.startswith('#') or block is None or s.startswith('Samo naslovi'):
        continue
    title, key = parse(s.lstrip('- '))
    f = fold(title)
    if f in seen:
        # dupla pjesma: zadrži prvu, ali preuzmi tonalitet ako ga prva nema
        i = next(i for i, x in enumerate(songs) if fold(x[0]) == f)
        if key and not songs[i][1]:
            songs[i] = (songs[i][0], key, songs[i][2])
        continue
    seen.add(f)
    songs.append((title, key, block))

q = lambda v: 'null' if v is None else "'" + v.replace("'", "''") + "'"
print('-- Uvoz Akijevog repertoara (bez teksta). Duple pjesme samo jednom.')
print('insert into public.songs (title, key) values')
print(',\n'.join(f'  ({q(t)}, {q(k)})' for t, k, _ in songs) + ';')
print(f'-- ukupno {len(songs)}', file=sys.stderr)
for t,k,b in songs:
    if k: print(f'{b}: {t} -> {k}', file=sys.stderr)
