#!/usr/bin/env python3
"""
Baut die Sprachpakete der Reise Navi aus den Übersetzungen der Camper App (eine Quelle für beide Apps).

Aufruf:  python3 tools/sprachpakete_reise_navi.py <Pfad zum Reise-Navi-Projekt>

Sammelt die Texte der Reise Navi (index.html, geschichten.js, panne.js, netz.js, config.js), nimmt aus
tools/i18n/<code>.json die passenden Übersetzungen und dazu die Texte, die erst beim Ablauf zusammengesetzt
werden (tools/i18n/laufzeit.json, z. B. Windrichtungen, Spurhinweise, Stunden und Minuten).
Ergebnis: <Reise Navi>/app/src/main/assets/www/lang/<code>.js. Kopiert außerdem www/i18n.js (gleiche Datei in beiden Apps).
Texte, die in einem Paket noch fehlen, werden angezeigt – dann in der Camper App übersetzen und neu bauen.
"""
import json, sys, pathlib, subprocess, shutil, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
I18 = ROOT / 'tools/i18n'
rn = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '../reise-navi').resolve()
W = rn / 'app/src/main/assets/www'
files = [str(W / n) for n in ('index.html', 'geschichten.js', 'panne.js', 'netz.js', 'config.js') if (W / n).exists()]
tmp = I18 / '.reise-navi-texte.json'
try:
    subprocess.run(['node', 'texte_sammeln.js', str(tmp), *files], cwd=I18, check=True, capture_output=True)
except Exception as e:
    sys.exit('Fehler beim Sammeln der Texte (vorher in tools/i18n: npm install acorn acorn-walk htmlparser2): ' + str(e))
keys = {x['s'] for x in json.loads(tmp.read_text(encoding='utf-8'))}
tmp.unlink()
keys |= set(json.loads((I18 / 'laufzeit.json').read_text(encoding='utf-8')))
out = W / 'lang'; out.mkdir(exist_ok=True)
for f in sorted(I18.glob('*.json')):
    if f.stem in ('de', 'package', 'package-lock', 'laufzeit'): continue
    d = json.loads(f.read_text(encoding='utf-8'))
    p = {k: v for k, v in d.items() if k in keys}
    miss = [k for k in keys if k not in d and re.search(r'[a-zäöüß]{3}', k) and not re.match(r'^[a-zäöü ,#]+$', k)]
    js = (f'/* Reise Navi – Sprachpaket „{f.stem}“ (erzeugt von tools/sprachpakete_reise_navi.py der Camper App aus deren tools/i18n/{f.name} – dort ändern) */\n'
          'I18N.add(' + json.dumps(p, ensure_ascii=False, indent=0, sort_keys=True) + ');\n')
    (out / (f.stem + '.js')).write_text(js, encoding='utf-8')
    print(f'{f.stem}: {len(p)} Texte, nicht übersetzt (meist Namen): {len(miss)}')
shutil.copyfile(ROOT / 'app/src/main/assets/www/i18n.js', W / 'i18n.js')
print('Sprachpakete und i18n.js →', out.parent)
