# Copies prices/names from SHIRTS in index.html into the Worker catalog. Run from the repo root: python3 worker/sync.py
import re, json
s = open('index.html').read()
a = s.index('const SHIRTS=['); b = s.index('\n];', a)
rows = re.findall(r"\{id:'([^']+)',d:'[^']+',(?:set:'[^']+',)?sw:'[^']+',name:'([^']+)',col:'([^']+)',price:(\d+)", s[a:b])
cat = {i: {"name": n, "col": c, "price": int(p)} for i, n, c, p in rows}
w = open('worker/worker.js').read()
i = w.index('// CATALOG-START\n') + len('// CATALOG-START\n'); j = w.index('// CATALOG-END')
open('worker/worker.js', 'w').write(w[:i] + 'const CATALOG = ' + json.dumps(cat, ensure_ascii=False, separators=(',', ':')) + ';\n' + w[j:])
print(len(cat), 'pieces synced')
