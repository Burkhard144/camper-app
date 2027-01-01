#!/usr/bin/env python3
"""
Übernimmt die Reise-Navi als Navi-Teil in die Camper App (Kopie, die Reise-Navi selbst bleibt unverändert).

Aufruf:  python3 tools/navi_uebernehmen.py <Pfad zum Reise-Navi-Projekt>

Kopiert www/index.html, www/config.js sowie geschichten.js, panne.js und netz.js nach app/src/main/assets/www/navi/ und passt die Kopie an:
  - Kartenprogramm und Schriften aus ../vendor/ (nichts von fremden Servern)
  - Farben: Blau statt Grün
  - Name „Camper App“
  - Anbindung: Ziel von der Camper-Karte übernehmen, Kachel „Camper-Karte“ im Menü, Android-Zurück-Taste
  - einzelne Neuerungen nur für die Camper App (tools/navi_extras.json), derzeit die sieben Navi-Erweiterungen vom Januar 2027:
    lange Strecken in Teilen, Ziel an der nächsten befahrbaren Straße, Höhen-/Gewichtsgrenzen nur auf befahrenen Wegen,
    Zwischenstopp in der Suche und durch langes Drücken, Spritpreise Frankreich/Österreich, Maut und Mautbox je Land,
    Kontakte (vCard) und Kartenlinks in der Suche. Seit Reise-Navi 1.1.22 dort selbst enthalten – werden übersprungen.
  - Herausgeberangaben (NAVI_OWNER, NAVI_CONTACT, NAVI_AUTHORITY) der bisherigen Camper-config.js bleiben erhalten
  - ohne Fadenkreuz; deutsche Kartenbeschriftung folgt der Einstellung der großen Camper-Karte
  - Sprachen: ../i18n.js (Sprache der Camper App), Ansagen, Zahlen/Datum, Kartenbeschriftung, Wikipedia und Ortsgeschichten in dieser Sprache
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
    # Sprach-Anpassungen sind seit Reise-Navi 1.1.x dort selbst enthalten (ohne „Camper App:“ im Kommentar)
    if not regex and len(repl) > 40 and (repl in html or repl.replace('// Camper App: ', '// ') in html):
        return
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

# Sprachen: Sprache der Camper App (../i18n.js, Sprachwahl beim ersten Start) gilt auch im Navi-Teil.
# Die Oberfläche übersetzt i18n.js beim Anzeigen; hier nur, was im Code steckt: Ansagen, Zahlen und Datum, Kartenbeschriftung, Wikipedia.
if '<script src="i18n.js" data-key="reisenavi.lang"></script>' in html:   # Reise Navi bringt i18n.js selbst mit
    swap('<script src="i18n.js" data-key="reisenavi.lang"></script>', '<script src="../i18n.js"></script>')
else:
    swap('<meta charset="utf-8">\n', '<meta charset="utf-8">\n<script src="../i18n.js"></script>\n')
if html.count('<script src="../i18n.js"></script>') != 1:
    sys.exit('Fehler: i18n.js nicht eingebunden')
html = re.sub(r"(toLocale(?:Date|Time)?String|Intl\.NumberFormat|Intl\.DateTimeFormat)\('de-DE'", r"\1(I18N.loc", html)
swap("const DE_NAME = ['coalesce', ['get','name:de'], ['get','name_de'], ['get','name:latin'], ['get','name']];",
     "const DE_NAME = I18N.code!=='de' ? I18N.nameExpr() : ['coalesce', ['get','name:de'], ['get','name_de'], ['get','name:latin'], ['get','name']];   // Camper App: Namen in der Sprache der App")
swap("if (AndroidBridge.speakV) AndroidBridge.speakV(text,'de',1.0,vv); else AndroidBridge.speak(text,'de',1.0);",
     "const tx=I18N.t(text), lg=I18N.code; if (AndroidBridge.speakV) AndroidBridge.speakV(tx,lg,1.0,vv); else AndroidBridge.speak(tx,lg,1.0);")
swap("AndroidBridge.speak(text, lang==='de'?'de':'en', 1.0)", "AndroidBridge.speak(text, lang, 1.0)", done="AndroidBridge.speak(text, lang, 1.0)")
# Name des ersten Fahrzeugs in der Sprache der App
# Spurhinweise einzeln übersetzen (sonst bleiben sie im Ansagesatz deutsch)
swap("say((m.verbal_pre_transition_instruction||m.instruction)+(lh?' '+lh+'.':''));",
     "say((window.I18N?I18N.t(m.verbal_pre_transition_instruction||m.instruction):(m.verbal_pre_transition_instruction||m.instruction))+(lh?' '+lh+'.':''));")
swap("say('In '+spokenDist(dm)+': '+(m.verbal_transition_alert_instruction||m.verbal_pre_transition_instruction||m.instruction)+(lh?' '+lh+'.':''));",
     "{ const sx='In '+spokenDist(dm)+': '+(m.verbal_transition_alert_instruction||m.verbal_pre_transition_instruction||m.instruction); say((window.I18N?I18N.t(sx):sx)+(lh?' '+lh+'.':'')); }")
swap("function laneHintFor(mi){ const info=R&&R.lanes&&R.lanes.get(mi); if (!info) return ''; return laneText(info, laneValid(info)); }",
     "function laneHintFor(mi){ const info=R&&R.lanes&&R.lanes.get(mi); if (!info) return ''; const s=laneText(info, laneValid(info)); return window.I18N ? I18N.t(s) : s; }")
swap("const DEF = { name:'Mein Wohnmobil',", "const DEF = { name:(window.I18N ? I18N.t('Mein Wohnmobil') : 'Mein Wohnmobil'),")
swap("  const langs = ['DE','AT','CH','LI','LU'].includes(country||'DE') ? ['de'] : ['de','en'];",
     "  const WL = I18N.wp;   // Camper App: Wikipedia zuerst in der Sprache der App\n  const langs = WL!=='de' ? [...new Set([WL,'en'])] : ['DE','AT','CH','LI','LU'].includes(country||'DE') ? ['de'] : ['de','en'];")
swap("      if (p.wiki.lang!=='de' && [...found.values()].some(o=>o.wiki.lang==='de' && hav(o.ll,p.ll)<80)) return;",
     "      if (p.wiki.lang!==WL && [...found.values()].some(o=>o.wiki.lang===WL && hav(o.ll,p.ll)<80)) return;")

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
    if x['new'] in html: print('Extra schon enthalten:', x['desc'])   # zuerst prüfen: bei Einfügungen steht 'old' auch in 'new'
    elif x['old'] in html: html = html.replace(x['old'], x['new'], 1); print('Extra:', x['desc'])
    else: print('HINWEIS – Extra passt nicht mehr, bitte prüfen:', x['desc'])

(dst / 'index.html').write_text(html, encoding='utf-8')

cfg = (src / 'config.js').read_text(encoding='utf-8')
if "window.NAVI_APPNAME = 'Reise Navi';" not in cfg:
    sys.exit('Fehler: NAVI_APPNAME in config.js nicht gefunden')
cfg = cfg.replace("window.NAVI_APPNAME = 'Reise Navi';", "window.NAVI_APPNAME = 'Camper App';")
cfg = cfg.replace('// Reise Navi – Ausgabe zum Weitergeben', '// Camper App (Navi-Teil, Kopie der Reise Navi) – Ausgabe zum Weitergeben')
# Herausgeberangaben der Camper App behalten (in der Reise Navi stehen sie absichtlich leer und kommen erst beim Bauen dazu)
alt = (dst / 'config.js').read_text(encoding='utf-8') if (dst / 'config.js').exists() else ''
for k in ('NAVI_OWNER', 'NAVI_CONTACT', 'NAVI_AUTHORITY'):
    m = re.search(r"^window\.%s = '(.+)';$" % k, alt, re.M)
    if m and ("window.%s = '';" % k) in cfg:
        cfg = cfg.replace("window.%s = '';" % k, m.group(0), 1); print('Herausgeber behalten:', k)
        cfg = re.sub(r"^// Hier absichtlich leer:.*\n(// Wer das Projekt kopiert \(Fork\), trägt hier seine eigenen Angaben ein)[^\n]*", r"\1.", cfg, flags=re.M)
(dst / 'config.js').write_text(cfg, encoding='utf-8')
# Gemeinsame Bausteine unverändert übernehmen (nutzt auch die große Camper-Karte):
# Ortsgeschichten, Panne (Pannen-Zettel, Hilfe in der Nähe), Netz (Messung, Starlink-Sicht)
# Ortsgeschichten in der Sprache der App: Wikipedia und Wikivoyage dieser Sprache, englische Stichwörter, Sagen (Wikisource) nur auf Deutsch
GESCH = [
    ("'use strict';\n", "'use strict';\n// Camper App: Sprache der App (i18n.js)\nconst LG = window.I18N ? I18N.code : 'de', WL = window.I18N ? I18N.wp : 'de', T = s => window.I18N ? I18N.t(s) : s;\nconst VL = ['de', 'en', 'fr', 'es', 'it', 'nl', 'pl', 'pt', 'ru', 'sv', 'fi'].includes(WL) ? WL : null;   // ohne Wikivoyage in dieser Sprache: kein Reiseführer-Text\nconst HIST = { de: '#Geschichte', en: '#History', fr: '#Histoire', it: '#Storia', nl: '#Geschiedenis', da: '#Historie', sv: '#Historia', no: '#Historie', es: '#Historia', pt: '#História', fi: '#Historia', hr: '#Povijest', pl: '#Historia', cs: '#Historie', ru: '#История' };\n"),
    ("async function voyage(q) {\n  let title = null;", "async function voyage(q) {\n  let title = null; if (!VL) return null;"),
    ("const WP = 'https://de.wikipedia.org/w/api.php?' + Q, WV = 'https://de.wikivoyage.org/w/api.php?' + Q,", "const WP = `https://${WL}.wikipedia.org/w/api.php?` + Q, WV = `https://${VL}.wikivoyage.org/w/api.php?` + Q,"),
    (".replace(/(\\d)\\s*[–—]\\s*(\\d)/g, '$1 bis $2')", ".replace(/(\\d)\\s*[–—]\\s*(\\d)/g, '$1 ' + (LG === 'de' ? 'bis' : T('bis')) + ' $2')"),
    ("return m ? (m[1] ? m[2] + ' v. Chr.' : m[2]) : '';", "return m ? (m[1] ? m[2] + ' ' + T('v. Chr.') : m[2]) : '';"),
    ("const KW = /(Burg|", "const KW = /(linna|linnoitus|kirkko|katedraali|kappeli|luostari|torni|silta|mylly|majakka|vesiputous|luola|vanha kaupunki|raatihuone|rauniot|dvorac|utvrda|tvrđava|samostan|katedrala|crkva|kapela|bazilika|toranj|\\bkula\\b|\\bmost\\b|\\bmlin|svjetionik|\\bslap\\b|špilja|pećina|stari grad|vijećnica|ruševine|muzej|zamek|twierdza|forteca|klasztor|opactwo|katedra|kościół|kaplica|bazylika|wieża|młyn|latarnia|wodospad|jaskinia|stare miasto|\\brynek|ratusz|ruiny|muzeum|pałac|\\bdwór|\\bhrad\\b|zámek|pevnost|klášter|opatství|katedrála|kostel|kaple|věž|mlýn|maják|vodopád|jeskyně|staré město|náměstí|radnice|zřícenina|palác|замок|крепост|монастыр|аббатств|собор|церков|часовн|базилик|башн|мост|мельниц|маяк|водопад|пещер|старый город|ратуш|руины|музе|дворец|усадьб|кремл|slott|fästning|festning|kloster|domkyrka|kyrka|stavkirke|kapell|\\bbro\\b|\\bbru\\b|kvarn|\\bfyr\\b|grotta|grotte|vattenfall|\\bfoss|gamla stan|gamlebyen|castillo|alcázar|fortaleza|abadía|monasterio|catedral|iglesia|capilla|basílica|puente|molino|cueva|casco antiguo|ayuntamiento|ruinas|castelo|mosteiro|abadia|igreja|capela|museu|moinho|farol|gruta|centro histórico|câmara municipal|ruínas|château|forteresse|abbaye|cathédrale|église|chapelle|basilique|\\btour\\b|\\bpont\\b|musée|moulin|phare|grotte|cascade|gorges|vieille ville|hôtel de ville|ruines|castello|rocca|fortezza|abbazia|monastero|cattedrale|duomo|chiesa|cappella|torre|ponte|museo|mulino|faro|grotta|cascata|centro storico|municipio|rovine|kasteel|burcht|vesting|abdij|klooster|kathedraal|\\bkerk|kapel|toren|\\bbrug|\\bmolen|vuurtoren|waterval|stadhuis|ruïne|\\bslot\\b|\\bborg\\b|fæstning|domkirke|kirke|tårn|mølle|fyrtårn|vandfald|rådhus|castle|palace|ruins?\\b|fortress|\\bfort\\b|roman|abbey|monastery|priory|cathedral|minster|church|chapel|basilica|synagogue|tower|\\bgate\\b|city wall|town wall|bridge|viaduct|monument|memorial|windmill|watermill|\\bmill\\b|old town|market square|town hall|museum|half-timbered|villa|manor|hillfort|barrow|viewpoint|waterfall|gorge|canyon|\\bcaves?\\b|vineyard|lighthouse|\\block\\b|\\bmine\\b|saltworks|Burg|"),
    ("const BAD = /(Bahnhof|", "const BAD = /(rautatieasema|moottoritie|koulu\\b|yritys|sairaala|luettelo|lentoasema|lentokenttä|kolodvor|autocesta|škola|tvrtka|poduzeće|bolnica|popis\\b|zračna luka|stacja kolejowa|dworzec|autostrada|szkoła|przedsiębiorstwo|szpital|port lotniczy|lotnisko|železniční stanice|nádraží|dálnice|společnost|nemocnice|seznam\\b|letiště|железнодорожн|вокзал|станция|автомагистрал|шоссе|школа|компани|предприяти|больниц|стадион|список|аэропорт|järnvägsstation|jernbanestasjon|estación|estação|motorväg|motorvei|autopista|autovía|autoestrada|skola|escuela|escola|företag|empresa|sjukhus|sykehus|stadion|estadio|estádio|lista över|lista de|flygplats|lufthavn|aeropuerto|aeroporto|gare\\b|stazione|ferrovia|autoroute|autostrada|snelweg|motorvej|école|scuola|skole|entreprise|azienda|bedrijf|virksomhed|hôpital|ospedale|ziekenhuis|sygehus|stade\\b|stadio|liste des|elenco|lijst van|liste over|railway station|train station|railway line|motorway|\\bschool|university|company|constituency|list of|nature reserve|airport|transmitter|power station|hospital|stadium|\\bhotel|restaurant|Bahnhof|"),
    ("const PLACE_OK = /\\b(Stadt|", "const PLACE_OK = /(?:город|село|деревн|посёлок|поселок|станиц|коммуна|община)|\\b(kaupunki|kunta|kylä|taajama|grad|općina|opcina|naselje|selo|miasto|gmina|wieś|wies|město|mesto|obec|vesnice|městys|tätort|småort|kommun|köping|tettsted|ciudad|pueblo|municipio|localidad|cidade|vila|aldeia|município|freguesia|ville|bourg|comune|città|paese|gemeente|plaats|stad|dorp|kommune|landsby|købstad|town|city|village|municipality|commune|market town|spa town|Stadt|"),
    ("const PLACE_SUB = /(Ortsteil|", "const PLACE_SUB = /(kaupunginosa|gradska četvrt|četvrt|zaselak|dzielnica|część miasta|osiedle|przysiółek|osada|část obce|městská část|čtvrť|район|часть города|микрорайон|квартал|хутор|stadsdel|barrio|pedanía|bairro|quartier|hameau|lieu-dit|frazione|quartiere|località|wijk|buurtschap|gehucht|bydel|district of|quarter of|neighbou?rhood|borough of|suburb|hamlet|Ortsteil|"),
    ("const PLACE_DESC = /^(?:\\S+\\s)?(Stadt|", "const PLACE_DESC = /^(?:\\S+\\s)?(?:город|коммуна|село|деревня|посёлок|поселок|населённый пункт|населенный пункт|община)|^(?:\\S+\\s)?(kaupunki|kunta|kylä|taajama|grad|općina|opcina|naselje|selo|miasto|gmina|wieś|wies|město|mesto|obec|vesnice|městys|tätort|småort|ort i|stad i|tettsted|ciudad|municipio|localidad|pueblo|cidade|município|vila|freguesia|aldeia|ville|comune|città|paese|gemeente|plaats|stad|dorp|kommune|by i|landsby|købstad|town|city|village|municipality|commune|Stadt|"),
    ("sitefilter=dewikivoyage`); const e = j.entities && j.entities[q]; title = e && e.sitelinks && e.sitelinks.dewikivoyage && e.sitelinks.dewikivoyage.title;",
     "sitefilter=${VL}wikivoyage`); const e = j.entities && j.entities[q], sl = e && e.sitelinks && e.sitelinks[VL + 'wikivoyage']; title = sl && sl.title;"),
    ("bg = paras(sectionText(secs, /^Hintergrund/i));", "bg = paras(sectionText(secs, /^(Hintergrund|Understand|Comprendre|Da sapere|Achtergrond|Förstå|Entender|Comprender|Entenda|Compreender|Conheça|Ymmärrä|Charakterystyka|Понять)/i));"),
    ('SERVICE wikibase:label { bd:serviceParam wikibase:language "de". }', 'SERVICE wikibase:label { bd:serviceParam wikibase:language "${WL},en". }'),
    ("out.push({ title: 'Erste Erwähnung', text: `${name} wurde ${y} zum ersten Mal urkundlich erwähnt.` });",
     "out.push({ title: 'Erste Erwähnung', text: LG === 'de' ? `${name} wurde ${y} zum ersten Mal urkundlich erwähnt.` : I18N.fmt('{0} wurde {1} zum ersten Mal urkundlich erwähnt.', name, y) });"),
    ("text: `In ${name} wurde ${y ? y + ' ' : ''}${n} geboren${ds ? ', ' + ds.replace(/\\s*\\(.*\\)$/, '') : ''}.` });",
     "text: LG === 'de' ? `In ${name} wurde ${y ? y + ' ' : ''}${n} geboren${ds ? ', ' + ds.replace(/\\s*\\(.*\\)$/, '') : ''}.` : I18N.fmt(y ? 'In {0} wurde {1} {2} geboren{3}.' : 'In {0} wurde {2} geboren{3}.', name, y, n, ds ? ', ' + ds.replace(/\\s*\\(.*\\)$/, '') : '') });"),
    ("const MEM = new Map(), LS = 'ortsg.cache.v1',", "const MEM = new Map(), LS = 'ortsg.cache.v1' + (WL === 'de' ? '' : '.' + WL),"),
    ("const wpUrl = t => 'https://de.wikipedia.org/wiki/' + enc(t.replace(/ /g, '_'));", "const wpUrl = t => `https://${WL}.wikipedia.org/wiki/` + enc(t.replace(/ /g, '_'));"),
    ("const legend = pages.find(p => /\\b(Sage|Legende)\\b/i.test(", "const legend = pages.find(p => /легенд|предани|\\b(Sage|Legende|legend|légende|leggenda|legende|sagn|sägen|sägner|leyenda|lenda|legenda|legendy|taru|predaja|pověst|povest|podanie)\\b/i.test("),
    ("town && opt.sagen !== false ? sage(town.title)", "town && opt.sagen !== false && WL === 'de' ? sage(town.title)"),
    ("url: 'https://de.wikivoyage.org/wiki/' + enc(rVoy.title.replace(/ /g, '_'))", "url: `https://${VL}.wikivoyage.org/wiki/` + enc(rVoy.title.replace(/ /g, '_'))"),
    ("const secs = sectionsOf(rTown[town.title]), hist = paras(sectionText(secs, /^Geschichte/i));", "const secs = sectionsOf(rTown[town.title]), hist = paras(sectionText(secs, /^(Geschichte|History|Histoire|Storia|Geschiedenis|Historie|Historik|Historia|História|Povijest|Dějiny|История)/i));"),
    ("url: wpUrl(town.title) + (hist ? '#Geschichte' : '')", "url: wpUrl(town.title) + (hist ? (HIST[WL] || '') : '')"),
    ("if (it.kind === 'Wussten Sie schon?') return 'Wussten Sie schon? ' + it.text;", "if (it.kind === 'Wussten Sie schon?') return T('Wussten Sie schon?') + ' ' + it.text;"),
    ("const pre = it.kind === 'Sage' ? 'Eine Sage: ' : it.kind === 'Geschichte' ? 'Aus der Geschichte von ' : '';",
     "const pre = it.kind === 'Sage' ? T('Eine Sage:') + ' ' : it.kind === 'Geschichte' ? T('Aus der Geschichte von') + ' ' : '';"),
    ("const r = nb.speakV ? nb.speakV(t, 'de', 1.0, vol()) : nb.speak(t, 'de', 1.0);", "const r = nb.speakV ? nb.speakV(t, LG, 1.0, vol()) : nb.speak(t, LG, 1.0);"),
]
for name in ('geschichten.js', 'panne.js', 'netz.js'):
    if (src / name).exists():
        code = (src / name).read_text(encoding='utf-8')
        if name == 'geschichten.js':
            for a, b in GESCH:
                if b in code or b.replace('// Camper App: ', '// ') in code: pass   # schon in der Reise-Navi
                elif code.count(a) == 1: code = code.replace(a, b)
                else: print('HINWEIS – Ortsgeschichten: Sprach-Anpassung passt nicht mehr, bitte prüfen:', a[:70])
        # Zahlen und Datum in der Sprache der App; Pannen-Zettel übersetzt (die Oberfläche übersetzt i18n.js selbst)
        code = re.sub(r"(toLocale(?:Date|Time)?String|Intl\.NumberFormat|Intl\.DateTimeFormat)\('de-DE'", r"\1(I18N.loc", code)
        if name == 'panne.js':
            a = "  if (x.phone) L.push('Rückruf: ' + x.phone);\n  return L.join('\\n');"
            if 'return L.map(l => window.I18N ? I18N.t(l) : l)' in code: pass   # schon in der Reise-Navi
            elif code.count(a) == 1: code = code.replace(a, "  if (x.phone) L.push('Rückruf: ' + x.phone);\n  return L.map(l => window.I18N ? I18N.t(l) : l).join('\\n');   // Camper App: in der Sprache der App")
            else: print('HINWEIS – Pannen-Zettel: Sprach-Anpassung passt nicht mehr, bitte prüfen')
        (dst / name).write_text(code, encoding='utf-8')
print('Navi übernommen →', dst)
