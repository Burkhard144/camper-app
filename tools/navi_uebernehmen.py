#!/usr/bin/env python3
"""
Übernimmt die Reise-Navi als Navi-Teil in die Camper App (Kopie, die Reise-Navi selbst bleibt unverändert).

Aufruf:  python3 tools/navi_uebernehmen.py <Pfad zum Reise-Navi-Projekt>

Kopiert www/index.html, www/config.js sowie geschichten.js, panne.js und netz.js nach app/src/main/assets/www/navi/ und passt die Kopie an:
  - Kartenprogramm und Schriften aus ../vendor/ (nichts von fremden Servern)
  - Farben: Blau statt Grün
  - Name „Camper App“
  - Anbindung: Ziel von der Camper-Karte übernehmen, Kachel „Camper-Karte“ im Menü, Android-Zurück-Taste
  - einzelne Neuerungen aus der WoMo Navi (tools/navi_extras.json) – derzeit leer, weil die Reise-Navi sie seit 1.1.9/1.1.10 selbst enthält
  - ohne Fadenkreuz; deutsche Kartenbeschriftung folgt der Einstellung der großen Camper-Karte
  - Overpass gebündelt, doppelter Server (kumi = private.coffee) und Blau statt Grün: seit Reise-Navi 1.1.12 dort selbst
    enthalten – solche Stellen werden übersprungen („schon in der Reise-Navi“)
Jede Änderung wird geprüft; passt eine Stelle nicht mehr (weil sich die Reise-Navi geändert hat), bricht das Skript ab.
Später erneut ausführen, um Verbesserungen aus der Reise-Navi zu übertragen.
"""
import re, sys, pathlib

src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '../reise-navi') / 'app/src/main/assets/www'
dst = pathlib.Path(__file__).resolve().parent.parent / 'app/src/main/assets/www/navi'
dst.mkdir(parents=True, exist_ok=True)
html = (src / 'index.html').read_text(encoding='utf-8')

def swap(pattern, repl, count=1, regex=False, done=None, optional=False):
    global html
    if done and done in html:
        print('schon in der Reise-Navi:', done[:60]); return
    n = len(re.findall(pattern, html)) if regex else html.count(pattern)
    if n == 0 and optional:
        return
    if n == 0 or (count and n != count):
        sys.exit(f'Fehler: Stelle nicht eindeutig gefunden ({n}×): {pattern[:80]}')
    html = re.sub(pattern, repl, html) if regex else html.replace(pattern, repl)

# Bibliotheken aus der Camper App
swap(r'<link rel="stylesheet" href="https://unpkg\.com/maplibre-gl@[^"]+/dist/maplibre-gl\.css">', '<link rel="stylesheet" href="../vendor/maplibre-gl.css">', regex=True)
swap(r'<link rel="preconnect" href="https://fonts\.googleapis\.com">\n?', '', regex=True)
swap(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com/css2\?[^"]+">', '<link rel="stylesheet" href="../vendor/fonts/fonts.css">', regex=True)
swap(r'<script src="https://unpkg\.com/maplibre-gl@[^"]+/dist/maplibre-gl\.js"></script>', '<script src="../vendor/maplibre-gl.js"></script>', regex=True)
for tag in ('<link rel="manifest" href="manifest.json">\n', '<link rel="icon" href="favicon.png">\n', '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n'):
    swap(tag, '')
swap('<title>Reise Navi</title>', '<title>Camper App – Navigation</title>')
swap('<meta name="apple-mobile-web-app-title" content="Reise Navi">', '<meta name="apple-mobile-web-app-title" content="Camper App">')
if re.search(r'unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com', html):
    sys.exit('Fehler: es sind noch externe Bibliotheken eingebunden')

# Navi-Teil der Camper App: ohne Fadenkreuz (die große Karte hat ein eigenes)
swap("  const el=$('#poiCross'), on=!$('#poiPanel').hidden && pois.length>0;",
     "  const el=$('#poiCross'), on=false;   // Camper App: Fadenkreuz im Navi-Teil abgeschaltet")
# Schneller: private.coffee und kumi.systems sind derselbe Dienst – nur einmal fragen
swap("  const n=SRV.overpass.length; let last='';",
     "  const OV=SRV.overpass.filter(u=>!(/kumi\\.systems/.test(u)&&SRV.overpass.some(x=>/private\\.coffee/.test(x)))), n=OV.length; let last='';",
     done="const OV=SRV.overpass.filter(")
swap("const r=await fetch(SRV.overpass[k],{method:'POST'", "const r=await fetch(OV[k],{method:'POST'", done="fetch(OV[k],{method:'POST'")
# Schneller: „Unterwegs finden“ fragt Overpass gebündelt (2 Abfragen statt einer je Kategorie)
swap("""function overpassCat(k, ctx){
  if (!POI[k].f) return Promise.resolve(null);
  return overpass(catQuery(k,ctx),'quick').then(j=>sortItems((j.elements||[]).map(el=>toItem(el,k,ctx)).filter(p=>p.ll[0]!=null && (!POI[k].filter || POI[k].filter(p.t))), ctx).slice(0,60)).catch(()=>null);
}""", """// Camper App: Overpass gebündelt – statt einer Abfrage je Kategorie zwei für die ganze Übersicht.
// Zuerst die Kategorien, die nur Overpass kennt (LPG, Stellplatz bis 15 €, WoMo-Parkplatz), danach die übrigen (Preise und Details zu den Photon-Treffern).
const OVB=new Map();
function ovBatchQuery(ks, ctx){
  const poly = ctx.onRoute ? polyStr(samplePts(ctx.ahead, ctx.ahead+ctx.range, 800)) : null;
  return `[out:json][timeout:${Math.min(45,15+4*ks.length)}];`+ks.map(k=>{ const c=POI[k]; return `nwr${c.f}(${ctx.onRoute?`around:${c.r},${poly}`:bboxAround(ctx.center[0],ctx.center[1],c.ov)});out center tags 150;`; }).join('');
}
function ovBatchStart(ctx){
  const ks=OV_PRIO.filter(k=>POI[k]&&POI[k].f&&!OVB.has(ctx.key+'|'+k)&&!cacheGet('c'+k+ctx.key, k==='fuel'?180000:600000));
  if (ks.length<2) return;
  const only=ks.filter(k=>!PH_TAGS[k]), rest=ks.filter(k=>PH_TAGS[k]);
  const run=(list,fast)=>list.length ? overpass(ovBatchQuery(list,ctx),fast).then(j=>{ const m=new Map(); (j.elements||[]).forEach(el=>m.set(el.type+el.id,el)); return [...m.values()]; }) : Promise.resolve([]);
  const pA=run(only,'quick'), pB=pA.catch(()=>{}).then(()=>run(rest,true));
  const reg=(list,pr)=>{ list.forEach(k=>OVB.set(ctx.key+'|'+k,pr)); pr.catch(()=>list.forEach(k=>OVB.delete(ctx.key+'|'+k))); };
  reg(only,pA); reg(rest,pB);
  setTimeout(()=>ks.forEach(k=>OVB.delete(ctx.key+'|'+k)),600000);
}
function overpassCat(k, ctx){
  if (!POI[k].f) return Promise.resolve(null);
  const els = OVB.get(ctx.key+'|'+k) || overpass(catQuery(k,ctx),'quick').then(j=>j.elements||[]);
  return els.then(list=>sortItems(list.filter(el=>POI[k].test(el.tags||{})).map(el=>toItem(el,k,ctx)).filter(p=>p.ll[0]!=null && (!POI[k].filter || POI[k].filter(p.t))), ctx).slice(0,60)).catch(()=>null);
}""", done="function ovBatchStart(ctx)")
swap("  const queue=OV_PRIO.slice();\n", "  const queue=OV_PRIO.slice();\n  ovBatchStart(ctx);   // Camper App: Overpass gebündelt\n", done="  ovBatchStart(ctx);")

# Blau statt Grün (Knöpfe „Los“, „Als Ziel“ usw.)
swap('--go:#178049;', '--go:#1F7FDB;', done='--go:#1F7FDB;')
swap('--go:#2fae6b;', '--go:#4DB0FA;', count=0, optional=True)
swap('#2bb06a', '#4DB0FA', count=0, optional=True)
swap('#178049', '#1F7FDB', count=0, optional=True)
swap('rgba(23,128,73,', 'rgba(21,93,166,', count=0, optional=True)

# Deutsche Kartenbeschriftung: in der Camper App gilt die Einstellung der großen Karte („Kartenansicht“), der Schalter der Reise-Navi wird ausgeblendet
swap("  let de = S.deNames !== false;",
     "  let de = true; try { de = JSON.parse(localStorage.getItem('camper.mapStyle') || '{}').de !== false; } catch (e) {}   // Camper App: Einstellung der großen Karte")
swap('<label class="toggle"><span>Kartenbeschriftung auf Deutsch<small>', '<label class="toggle" style="display:none"><span>Kartenbeschriftung auf Deutsch<small>')

# Anbindung an die Camper App – am Ende des Hauptskripts (dort sind alle Funktionen der Navi erreichbar)
GLUE = r"""
// ===== Camper App: Anbindung (eingefügt von tools/navi_uebernehmen.py) =====
(() => {
  const toCamper = () => { location.href = '../index.html' + (location.search || ''); };
  // Kachel „Camper-Karte“ im Menü
  const home = $('#mv-home');
  if (home) {
    const b = document.createElement('button'); b.type = 'button'; b.id = 'btnCamper';
    b.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg><b>Camper-Karte</b><span>Plätze, Entdecken, Listen</span>';
    b.addEventListener('click', e => { e.stopPropagation(); toCamper(); });
    home.insertBefore(b, home.firstChild);
  }
  // runder Knopf „Camper-Karte“ (verschiebbar wie die anderen Knöpfe, während der Fahrt ausgeblendet)
  document.head.insertAdjacentHTML('beforeend', '<style>#fabCamper{right:max(12px,env(safe-area-inset-right,0px));top:calc(env(safe-area-inset-top,0px) + 272px);background:linear-gradient(180deg,#4DB0FA,#1F7FDB);color:#fff}</style>');
  const fab = document.createElement('button'); fab.id = 'fabCamper'; fab.className = 'flt glass'; fab.setAttribute('aria-label', 'Zur Camper-Karte');
  fab.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg>';
  $('#fabVeh').after(fab);
  makeFab(fab, 'fabCamper', toCamper);
  // Ziel von der Camper-Karte übernehmen (wartet kurz auf GPS, damit der Start stimmt)
  let t = null;
  try { t = JSON.parse(localStorage.getItem('camperNaviTarget') || 'null'); localStorage.removeItem('camperNaviTarget'); } catch (e) {}
  if (t && isFinite(t.lat) && isFinite(t.lon)) {
    const h = { lat: +t.lat, lon: +t.lon, name: String(t.name || 'Ziel'), sub: String(t.sub || '') };
    const go = () => { try { closeMenu(); closeSearch(); $('#poiPanel').hidden = true; document.body.classList.remove('poi-open'); q.value = h.name; $('#qClear').hidden = false; vias = []; setDest(h); } catch (e) { console.error(e); } };
    const t0 = Date.now();
    const wait = () => { if (pos || Date.now() - t0 > 8000) go(); else setTimeout(wait, 300); };
    if (map.loaded()) wait(); else map.once('load', wait);
  }
  // Quellenangabe beim Fahren und deutsche Kartenbeschriftung: seit Reise-Navi 1.1.9 bzw. 1.1.12 dort selbst enthalten
  // Android-Zurück-Taste: erst Fenster schließen, dann zurück zur Camper-Karte
  window.camperBack = () => {
    const vis = s => { const el = $(s); return !!el && !el.hidden; };
    if (vis('#settings')) { $('#settings').hidden = true; return true; }
    if (vis('#menu')) { closeMenu(); return true; }
    if (vis('#planUI') || vis('#addrPanel') || !res.hidden) { closeSearch(); return true; }
    if (vis('#poiPanel')) { $('#poiPanel').hidden = true; document.body.classList.remove('poi-open'); return true; }
    if (nav.on) { toast('Die Navigation läuft – zum Verlassen bitte erst beenden'); return true; }
    toCamper(); return true;
  };
})();
"""
end = '\n})();\n</script>\n</body>'
if html.count(end) != 1:
    sys.exit('Fehler: Ende des Hauptskripts nicht gefunden')
html = html.replace(end, GLUE + end)
# Einzelne Neuerungen aus der WoMo Navi nur für die Camper App (tools/navi_extras.json).
# Steht eine davon später schon in der Reise-Navi, wird sie übersprungen; passt eine nicht mehr, gibt es nur einen Hinweis.
import json
for x in json.loads((pathlib.Path(__file__).resolve().parent / 'navi_extras.json').read_text(encoding='utf-8')):
    if x['old'] in html: html = html.replace(x['old'], x['new'], 1); print('Extra:', x['desc'])
    elif x['new'] in html: print('Extra schon enthalten:', x['desc'])
    else: print('HINWEIS – Extra passt nicht mehr, bitte prüfen:', x['desc'])

(dst / 'index.html').write_text(html, encoding='utf-8')

cfg = (src / 'config.js').read_text(encoding='utf-8')
if "window.NAVI_APPNAME = 'Reise Navi';" not in cfg:
    sys.exit('Fehler: NAVI_APPNAME in config.js nicht gefunden')
cfg = cfg.replace("window.NAVI_APPNAME = 'Reise Navi';", "window.NAVI_APPNAME = 'Camper App';")
cfg = cfg.replace('// Reise Navi – Ausgabe zum Weitergeben', '// Camper App (Navi-Teil, Kopie der Reise Navi) – Ausgabe zum Weitergeben')
(dst / 'config.js').write_text(cfg, encoding='utf-8')
# Gemeinsame Bausteine unverändert übernehmen (nutzt auch die große Camper-Karte):
# Ortsgeschichten, Panne (Pannen-Zettel, Hilfe in der Nähe), Netz (Messung, Starlink-Sicht)
for name in ('geschichten.js', 'panne.js', 'netz.js'):
    if (src / name).exists():
        (dst / name).write_text((src / name).read_text(encoding='utf-8'), encoding='utf-8')
print('Navi übernommen →', dst)
