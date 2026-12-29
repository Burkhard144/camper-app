#!/usr/bin/env python3
"""
Baut die Sprachpakete der Camper App: tools/i18n/<code>.json („deutscher Text → Übersetzung“) → app/src/main/assets/www/lang/<code>.js

Aufruf:  python3 tools/sprachpaket_bauen.py            (alle Sprachen)
         python3 tools/sprachpaket_bauen.py --fehlend en  (zeigt Texte der App, die im Paket noch fehlen)

Texte der App sammeln (für neue Texte oder eine neue Sprache):
  cd tools/i18n && npm install acorn acorn-walk htmlparser2
  node texte_sammeln.js de.json ../../app/src/main/assets/www/index.html ../../app/src/main/assets/www/*.js \\
       ../../app/src/main/assets/www/navi/index.html ../../app/src/main/assets/www/navi/*.js
Platzhalter: {0} {1} … für Zahlen und Namen; {1|s} = „s“, wenn {1} nicht leer ist (Mehrzahl), {1|a|b} = sonst „b“; ∅ = leer.
"""
import json, sys, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, DST = ROOT / 'tools/i18n', ROOT / 'app/src/main/assets/www/lang'
if len(sys.argv) > 2 and sys.argv[1] == '--fehlend':
    d = json.loads((SRC / (sys.argv[2] + '.json')).read_text(encoding='utf-8'))
    de = json.loads((SRC / 'de.json').read_text(encoding='utf-8'))
    miss = [x['s'] for x in de if x['s'] not in d]
    print(len(miss), 'fehlen'); [print(' ', m) for m in miss]; sys.exit()
DST.mkdir(exist_ok=True)
for f in sorted(SRC.glob('*.json')):
    if f.stem in ('de', 'package', 'package-lock', 'laufzeit'): continue
    d = json.loads(f.read_text(encoding='utf-8'))
    for k, v in d.items():
        a = sorted(set(re.findall(r'\{(\d+)\}', k))); b = sorted(set(re.findall(r'\{(\d+)(?:[|#][^}]*)?\}', v)))
        if a != b: print(f'Hinweis {f.stem}: Platzhalter passen nicht:', k[:60], '→', v[:60])
    js = (f'/* Camper App – Sprachpaket „{f.stem}“ (erzeugt von tools/sprachpaket_bauen.py aus tools/i18n/{f.name} – dort ändern) */\n'
          'I18N.add(' + json.dumps(d, ensure_ascii=False, indent=0, sort_keys=True) + ');\n')
    (DST / (f.stem + '.js')).write_text(js, encoding='utf-8')
    print(f.stem, len(d), 'Texte →', (DST / (f.stem + '.js')).relative_to(ROOT))
