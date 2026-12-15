#!/usr/bin/env python3
"""
Übernimmt die Reise-Navi als Navi-Teil in die Camper App (Kopie, die Reise-Navi selbst bleibt unverändert).

Aufruf:  python3 tools/navi_uebernehmen.py <Pfad zum Reise-Navi-Projekt>

Kopiert www/index.html und www/config.js nach app/src/main/assets/www/navi/ und passt die Kopie an:
  - Kartenprogramm und Schriften aus ../vendor/ (nichts von fremden Servern)
  - Farben: Blau statt Grün
  - Name „Camper App“
  - Anbindung: Ziel von der Camper-Karte übernehmen, Kachel „Camper-Karte“ im Menü, Android-Zurück-Taste
  - einzelne Neuerungen aus der WoMo Navi (tools/navi_extras.json): kompaktere Verkehrsmeldung, mehr Sprachbefehle zur Ankunft
Jede Änderung wird geprüft; passt eine Stelle nicht mehr (weil sich die Reise-Navi geändert hat), bricht das Skript ab.
Später erneut ausführen, um Verbesserungen aus der Reise-Navi zu übertragen.
"""
import re, sys, pathlib

src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '../reise-navi') / 'app/src/main/assets/www'
dst = pathlib.Path(__file__).resolve().parent.parent / 'app/src/main/assets/www/navi'
dst.mkdir(parents=True, exist_ok=True)
html = (src / 'index.html').read_text(encoding='utf-8')

def swap(pattern, repl, count=1, regex=False):
    global html
    n = len(re.findall(pattern, html)) if regex else html.count(pattern)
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

# Blau statt Grün (Knöpfe „Los“, „Als Ziel“ usw.)
swap('--go:#178049;', '--go:#1F7FDB;')
swap('--go:#2fae6b;', '--go:#4DB0FA;', count=0)
swap('#2bb06a', '#4DB0FA', count=0)
swap('#178049', '#1F7FDB', count=0)
swap('rgba(23,128,73,', 'rgba(21,93,166,', count=0)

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
  // Quellenangabe der Karte beim Fahren über die untere Navi-Leiste setzen (sonst verdeckt sie Ankunft/Dauer/Distanz)
  const attrPos = () => {
    const a = document.querySelector('.maplibregl-ctrl-bottom-right'), nb = document.getElementById('navBottom'); if (!a) return;
    if (document.body.classList.contains('navmode') && nb && nb.getBoundingClientRect().height) a.style.bottom = Math.max(0, Math.round(innerHeight - nb.getBoundingClientRect().top + 6)) + 'px';
    else a.style.bottom = '';
  };
  new MutationObserver(() => { attrPos(); setTimeout(attrPos, 350); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', attrPos);
  // Länder-, Orts- und Gewässernamen auf Deutsch – wie auf der Camper-Karte (dort unter „Kartenansicht“ abschaltbar)
  const DE_NAME = ['coalesce', ['get', 'name:de'], ['get', 'name_de'], ['get', 'name:latin'], ['get', 'name']];
  const deNames = () => {
    let de = true; try { de = JSON.parse(localStorage.getItem('camper.mapStyle') || '{}').de !== false; } catch (e) {}
    if (!de) return;
    try { for (const l of map.getStyle().layers) {
      if (l.type !== 'symbol' || !l['source-layer'] || !l.layout || !l.layout['text-field']) continue;
      const tf = JSON.stringify(l.layout['text-field']);
      if (/name/.test(tf) && !/ref|housenum/.test(tf)) map.setLayoutProperty(l.id, 'text-field', DE_NAME);
    } } catch (e) {}
  };
  map.on('style.load', deNames);
  try { if (map.isStyleLoaded()) deNames(); } catch (e) {}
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
print('Navi übernommen →', dst)
