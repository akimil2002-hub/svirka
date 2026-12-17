# Pravi SQL za set liste "I blok" i "Drugi blok" iz Akijeve liste.
# Duple pjesme ostaju samo u prvom bloku; rezerve idu na kraj Drugog bloka.
import importlib.util, sys
spec = importlib.util.spec_from_file_location('r', __file__.replace('setliste-sql.py', 'repertoar-sql.py'))
src = open(spec.origin).read().split('songs, seen, block')[0]
ns = {}; exec(src, ns)
parse, fold = ns['parse'], ns['fold']

blocks, seen, block = {'I blok': [], 'Drugi blok': []}, set(), None
for line in open(sys.argv[1], encoding='utf-8'):
    s = line.strip()
    if s.startswith('## '):
        b = s[3:]
        block = 'Drugi blok' if b == 'Bez bloka' else b
        continue
    if not s or s.startswith('#') or block is None or s.startswith('Samo naslovi'):
        continue
    title, _ = parse(s.lstrip('- '))
    if fold(title) in seen:
        continue
    seen.add(fold(title))
    blocks[block].append(title)

q = lambda v: "'" + v.replace("'", "''") + "'"
for pos, (name, titles) in enumerate(blocks.items()):
    arr = ', '.join(q(t) for t in titles)
    print(f"insert into public.setlists (name, position, song_ids) select {q(name)}, {pos}, array(\n"
          f"  select s.id from unnest(array[{arr}]) with ordinality as t(title, n)\n"
          f"  join public.songs s on s.title = t.title order by t.n);")
    print(f'-- {name}: {len(titles)}', file=sys.stderr)
