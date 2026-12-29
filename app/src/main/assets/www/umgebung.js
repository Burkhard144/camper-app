// Camper App – Rund um den Ort (Knöpfe in der Ort-Karte)
//  • Luftbild: kurz aufs Satellitenbild und nah heran; „Zurück“ stellt Karte, Ausschnitt und Ort-Karte wieder her
//  • Lärm-Check: Entfernung zu Autobahn, Bundesstraße, Bahn, Industrie, Flugplatz, Disco, Kirche (OpenStreetMap)
//  • Sehenswertes: Wikipedia-Artikel bis 10 km mit Bild und Entfernung, als Liste und als Punkte auf der Karte
//  • park4night: Ort an park4night oder Search for Sites übergeben (fremdapps.js)
//  • Ebene „Straßenansicht-Fotos“: Tipp auf eine blaue Linie zeigt die Mapillary-Fotos an dieser Stelle
(() => {
const A = window.App, { esc, toast, $ } = A, map = A.map;
if (!map) return;
const KEYS = A.KEYS || {};   // eigene Schlüssel (schluessel.js), sonst leer
const BLUE = '#1F7FDB', ORANGE = '#E65100', RED = '#D32F2F', COL = [BLUE, ORANGE, RED];
const dTxt = m => m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`;
// Platzarten, bei denen Lärm-Check und Sehenswertes angeboten werden (Luftbild gibt es überall)
const STAY = /^(stell|cheap|camp|womopark|rast|park|hof|mine|place|imp:)/;
const SIGHT = /^(sight|museum|castle|zoo|pool|lake|dog|fish)$/;

document.head.insertAdjacentHTML('beforeend', `<style>
.ux{margin:14px 0 2px;padding:10px 12px 12px;border-radius:18px;background:linear-gradient(180deg,rgba(154,212,255,.28),rgba(77,176,250,.12));border:1px solid rgba(255,255,255,.9);box-shadow:inset 0 1px 0 #fff}
.ux .uxh{font-size:12.5px;font-weight:800;letter-spacing:.3px;color:var(--deep);margin:0 2px 8px;text-transform:uppercase}
.ux .uxb{display:flex;flex-wrap:wrap;gap:9px}
.ux .uxb .b3{display:flex;align-items:center;gap:6px;padding:9px 13px;font-weight:700;color:var(--deep);font-size:14px}
.ux .uxb .b3.on{color:#fff}
.ux .uxb .b3 .ms{font-size:19px}
.ux .uxo{margin-top:10px}
.nzh{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:14px;color:#fff;font-size:16px;background:var(--c);box-shadow:inset 0 -3px 0 rgba(0,0,0,.15),0 3px 8px rgba(0,0,0,.12)}
.nzh .ms{font-size:24px}
.nz .lines{margin-top:9px}
.nz .lines b{color:var(--deep)}
.nz p{margin:8px 2px 0}
#airBar{position:fixed;left:50%;top:calc(var(--st) + 12px);transform:translateX(-50%);z-index:9;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:24px;max-width:calc(100vw - 24px);
  background:linear-gradient(180deg,rgba(255,255,255,.88),rgba(226,240,253,.82));backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid #fff;box-shadow:0 8px 22px rgba(21,93,166,.3)}
#airBar[hidden]{display:none}
#airBar .t{min-width:0;color:var(--deep);line-height:1.2}
#airBar .t b{display:block;font-size:15px}
#airBar .t small{display:block;font-size:12px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46vw}
#airBar>.ms{color:var(--acc);font-size:24px}
#airBar .b3{display:flex;align-items:center;gap:5px;padding:9px 12px;font-weight:800;font-size:14px;color:var(--deep);flex:none}
#airBar .b3.on{color:#fff}
#airPin{width:34px;height:44px;pointer-events:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,.45))}
.wkrow .th{width:58px;height:58px;border-radius:12px;flex:none;object-fit:cover;background:#dbe9f6;display:grid;place-items:center;color:var(--acc)}
.wkrow .th .ms{font-size:26px}
.wkrow .tx span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
</style>`);

// ---------- Knöpfe in der Ort-Karte ----------
let cur = null;   // {lat, lon, k, name, reopen}
A.cardExtras = o => {
  const body = $('#card .body'); if (!body || body.querySelector('.ux')) return;
  cur = o; const k = String(o.k || '');
  const stay = STAY.test(k), sight = stay || SIGHT.test(k);
  const h = `<div class="ux"><div class="uxh">Rund um den Ort</div><div class="uxb">
    <button class="b3" data-ux="air"><span class="ms">satellite_alt</span>Luftbild</button>
    ${stay ? '<button class="b3" data-ux="noise"><span class="ms">hearing</span>Lärm-Check</button>' : ''}
    ${sight ? '<button class="b3" data-ux="wiki"><span class="ms">travel_explore</span>Sehenswertes</button>' : ''}
    ${sight && A.appPick ? '<button class="b3" data-ux="p4n"><span class="ms">open_in_new</span>park4night</button>' : ''}</div><div class="uxo" hidden></div></div>`;
  const acts = body.querySelector('.acts');
  if (acts) acts.insertAdjacentHTML('afterend', h); else body.insertAdjacentHTML('beforeend', h);
};
$('#card').addEventListener('click', e => {
  const b = e.target.closest('[data-ux]'); if (!b || !cur) return;
  const o = cur, w = b.dataset.ux;
  if (w === 'air') airOn(o);
  else if (w === 'noise') noiseShow(o, b);
  else if (w === 'wiki') wikiPage({ lat: o.lat, lon: o.lon, name: o.name });
  else if (w === 'p4n' && A.appPick) A.appPick({ lat: o.lat, lon: o.lon, name: o.name });
});
$('#card').addEventListener('click', e => { if (e.target.closest('[data-wklist]')) wikiPage(null); });

// ---------- Luftbild ----------
let air = null, airPin = null;
function airTargets() {
  if (KEYS.mtKey) return ['mt-hybrid', 'mt-sat'];
  if (KEYS.myKey) return ['mapy-hybrid', 'mapy-hybrid'];
  return ['sat', 'sat'];
}
function airOn(o) {
  const [withNames] = airTargets();
  if (!air) { const c = map.getCenter(); air = { prev: A.styleId(), c: [c.lng, c.lat], z: map.getZoom(), b: map.getBearing(), p: map.getPitch(), o, names: true }; A.store.set('airPrev', air.prev); }
  else air.o = o;
  A.closeCard();
  if (A.styleId() !== withNames) A.setStyleId(withNames);
  if (!airPin) { const el = document.createElement('div'); el.innerHTML = '<svg id="airPin" viewBox="0 0 34 44"><path d="M17 43s14-14.6 14-26A14 14 0 0 0 3 17c0 11.4 14 26 14 26z" fill="#D32F2F" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="17" r="5.5" fill="#fff"/></svg>'; airPin = new maplibregl.Marker({ element: el.firstChild, anchor: 'bottom' }); }
  airPin.setLngLat([o.lon, o.lat]).addTo(map);
  // ohne eigenen Schlüssel gibt es nur das freie Sentinel-2-Satellitenbild (10 m je Bildpunkt): nicht so nah heran, sonst nur Brei
  const free = withNames === 'sat';
  map.flyTo({ center: [o.lon, o.lat], zoom: free ? 15 : 18, bearing: 0, pitch: 0, duration: 1400 });
  if (free && !A.store.get('airFreeHint')) { A.store.set('airFreeHint', 1); setTimeout(() => toast('Freies Satellitenbild: zeigt die Umgebung grob. Scharf bis aufs Dach mit eigenem MapTiler-Schlüssel (Kartenansicht → Eigene Schlüssel).', 6500), 1500); }
  airBar(true);
}
function airOff(reopen = true) {
  if (!air) return; const a = air; air = null; A.store.set('airPrev', null);
  airBar(false); if (airPin) airPin.remove();
  if (A.styleId() !== a.prev) A.setStyleId(a.prev);
  map.jumpTo({ center: a.c, zoom: a.z, bearing: a.b, pitch: a.p });
  if (reopen && a.o.reopen) setTimeout(() => { try { a.o.reopen(); } catch (e) {} }, 120);
}
function airBar(on) {
  let el = $('#airBar');
  if (!el) {
    document.body.insertAdjacentHTML('beforeend', `<div id="airBar" hidden><span class="ms">satellite_alt</span><div class="t"><b>Luftbild</b><small></small></div>
      <button class="b3" data-airnames aria-label="Ortsnamen ein- oder ausblenden"><span class="ms">label</span></button><button class="b3 on" data-airback><span class="ms">arrow_back</span>Zurück</button></div>`);
    el = $('#airBar');
    el.addEventListener('click', e => {
      if (e.target.closest('[data-airback]')) airOff(true);
      else if (e.target.closest('[data-airnames]') && air) {
        const [n, p] = airTargets(); air.names = !air.names; A.setStyleId(air.names ? n : p);
        e.target.closest('[data-airnames]').classList.toggle('on', !air.names);
        if (n === p) toast('Mit dieser Karte gibt es das Luftbild nur mit Namen', 2500);
      }
    });
  }
  el.hidden = !on;
  if (on) { el.querySelector('small').textContent = air.o.name || ''; el.querySelector('[data-airnames]').classList.remove('on'); }
}
A.onBack.unshift(() => { if (air) { airOff(true); return true; } return false; });
// App wurde mitten im Luftbild beendet: wieder die vorher gewählte Karte nehmen
{ const ap = A.store.get('airPrev'); if (ap) { A.store.set('airPrev', null); if (A.styleId() !== ap) A.setStyleId(ap); } }

// ---------- Lärm-Check ----------
const NOISE = new Map();
function noiseQuery(o) {
  const key = (+o.lat).toFixed(4) + ',' + (+o.lon).toFixed(4);
  if (NOISE.has(key)) return NOISE.get(key);
  const ll = `${(+o.lat).toFixed(6)},${(+o.lon).toFixed(6)}`;
  const q = `[out:json][timeout:25];
(
way[highway~"^(motorway|trunk|motorway_link|trunk_link)$"](around:1500,${ll});
way[highway=primary](around:400,${ll});
way[highway=secondary](around:150,${ll});
way[railway~"^(rail|light_rail|tram)$"][!service][usage!~"^(industrial|military|test)$"](around:1000,${ll});
way[landuse=industrial](around:500,${ll});
relation[landuse=industrial](around:500,${ll});
nwr[amenity=nightclub](around:300,${ll});
nwr[amenity=place_of_worship][religion=christian](around:250,${ll});
)->.a;
.a out tags geom;
nwr[aeroway=aerodrome](around:8000,${ll});
out tags center;`;
  const p = A.overpass(q).then(j => noiseRate(j.elements || [], +o.lat, +o.lon));
  NOISE.set(key, p); p.catch(() => NOISE.delete(key));
  return p;
}
// Entfernung vom Ort (0,0) zu Linien/Flächen in Metern
function distTo(geoms, area, lat0, lon0) {
  const cx = Math.cos(lat0 * Math.PI / 180) * 111320, xy = g => [(g.lon - lon0) * cx, (g.lat - lat0) * 110540];
  let d = Infinity, cross = 0;
  for (const g of geoms) {
    if (!g || !g.length) continue;
    if (g.length === 1) { const a = xy(g[0]); d = Math.min(d, Math.hypot(a[0], a[1])); continue; }
    for (let i = 1; i < g.length; i++) {
      const a = xy(g[i - 1]), b = xy(g[i]), dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / l2)) : 0;
      d = Math.min(d, Math.hypot(a[0] + t * dx, a[1] + t * dy));
      if (area && (a[1] > 0) !== (b[1] > 0) && a[0] - a[1] * dx / dy > 0) cross++;
    }
  }
  return area && cross % 2 ? 0 : d;
}
function roadName(t, kind) {
  const r = String(t.ref || '').split(';')[0].trim();
  if (kind === 'mw') return (String(t.highway).startsWith('motorway') ? 'Autobahn' : 'Schnellstraße') + (r ? ' ' + r : '');
  if (/^B\s?\d/.test(r)) return 'Bundesstraße ' + r;
  if (/^(L|S|St)\s?\d/.test(r)) return 'Landesstraße ' + r;
  if (/^K\s?\d/.test(r)) return 'Kreisstraße ' + r;
  return (kind === 'pri' ? 'Hauptstraße' : 'Durchgangsstraße') + (r ? ' ' + r : t.name ? ` (${t.name})` : '');
}
// Einstufung: [Klasse, Symbol, Name, Stufe 0–2 oder -1 = nicht zeigen, Hinweis]
function rate(t, d) {
  const hw = t.highway || '';
  if (/^(motorway|trunk)/.test(hw)) return ['mw', 'add_road', roadName(t, 'mw'), d < 300 ? 2 : d < 800 ? 1 : 0, d < 300 ? 'laut, auch nachts' : d < 800 ? 'gut hörbar' : 'leises Rauschen möglich'];
  if (hw === 'primary') return ['pri', 'directions_car', roadName(t, 'pri'), d < 80 ? 2 : d < 250 ? 1 : 0, d < 80 ? 'laut' : d < 250 ? 'hörbar' : 'kaum zu hören'];
  if (hw === 'secondary') return ['sec', 'directions_car', roadName(t, 'sec'), d < 50 ? 1 : 0, d < 50 ? 'Durchgangsverkehr' : 'nachts meist ruhig'];
  if (t.railway === 'rail') return ['rail', 'train', 'Bahnlinie' + (t.name ? ` (${t.name})` : ''), d < 150 ? 2 : d < 500 ? 1 : 0, d < 150 ? 'laut – nachts fahren oft Güterzüge' : d < 500 ? 'hörbar, auch nachts' : 'in der Ferne hörbar'];
  if (t.railway === 'tram' || t.railway === 'light_rail') return ['tram', 'tram', 'Straßen- oder Stadtbahn', d < 300 ? (d < 80 ? 1 : 0) : -1, 'fährt bis spät abends'];
  if (t.landuse === 'industrial') return ['ind', 'factory', 'Industrie- oder Gewerbegebiet', d < 150 ? 1 : 0, d < 150 ? 'werktags Lärm und Lieferverkehr möglich' : 'in der Nähe'];
  if (t.amenity === 'nightclub') return ['club', 'nightlife', 'Disco oder Club' + (t.name ? ` (${t.name})` : ''), 1, 'am Wochenende nachts laut möglich'];
  if (t.amenity === 'place_of_worship') return ['church', 'church', t.name || 'Kirche', d < 150 ? 1 : 0, 'Glockenläuten, oft auch morgens'];
  if (t.aeroway === 'aerodrome') {
    const ty = `${t['aerodrome:type'] || ''} ${t.aerodrome || ''}`, nm = t.name ? ` (${t.name})` : '';
    if (t.military || /military/.test(ty)) return ['air', 'flight', 'Militärflugplatz' + nm, d < 2000 ? 2 : d < 5000 ? 1 : 0, 'tagsüber Flugbetrieb möglich'];
    if (t.iata || /international|regional/.test(ty)) return ['air', 'flight', 'Flughafen' + nm, d < 3000 ? 2 : 1, d < 3000 ? 'Fluglärm' : 'Fluglärm bei An- und Abflug möglich'];
    return ['air', 'flight', 'Flugplatz' + nm, d < 4000 ? (d < 1500 ? 1 : 0) : -1, 'tagsüber Segel- oder Motorflug möglich'];
  }
  return null;
}
function noiseRate(els, lat, lon) {
  const best = new Map();
  for (const e of els) {
    const t = e.tags || {};
    const area = t.landuse === 'industrial' || ((t.amenity === 'place_of_worship' || t.amenity === 'nightclub') && e.type !== 'node');
    const geoms = e.type === 'node' ? [[{ lat: e.lat, lon: e.lon }]] : e.center ? [[e.center]] : e.type === 'way' ? [e.geometry] : (e.members || []).filter(m => m.geometry && m.role !== 'inner').map(m => m.geometry);
    const d = distTo(geoms, area && !e.center, lat, lon); if (!isFinite(d)) continue;
    const r = rate(t, d); if (!r || r[3] < 0) continue;
    const old = best.get(r[0]); if (!old || d < old.d) best.set(r[0], { k: r[0], ic: r[1], name: r[2], lv: r[3], txt: r[4], d });
  }
  const rows = [...best.values()].sort((a, b) => b.lv - a.lv || a.d - b.d);
  return { rows, lv: rows.reduce((m, r) => Math.max(m, r.lv), 0) };
}
A.noiseCheck = o => noiseQuery(o);
async function noiseShow(o, btn) {
  const out = btn.closest('.ux').querySelector('.uxo');
  if (!out.hidden && out.dataset.w === 'noise') { out.hidden = true; btn.classList.remove('on'); return; }
  out.dataset.w = 'noise'; out.hidden = false; btn.classList.add('on');
  out.innerHTML = '<p class="muted" style="margin:2px">Prüfe die Umgebung in OpenStreetMap …</p>';
  try {
    const r = await noiseQuery(o); if (!out.isConnected || out.dataset.w !== 'noise') return;
    const head = r.rows.length ? ['Eher ruhig', 'Etwas Geräusch möglich', 'Eher laut'][r.lv] : 'Ruhig';
    out.innerHTML = `<div class="nz"><div class="nzh" style="--c:${COL[r.lv]}"><span class="ms">${r.lv ? 'volume_up' : 'hearing'}</span><b>${head}</b></div>
      ${r.rows.length ? `<div class="lines">${r.rows.map(x => `<div><span class="ms" style="color:${COL[x.lv]}">${x.ic}</span><span><b>${esc(x.name)}</b> · ${dTxt(x.d)} – <span style="color:${COL[x.lv]};font-weight:700">${esc(x.txt)}</span></span></div>`).join('')}</div>`
        : '<p class="muted">Keine Autobahn, Bahnlinie, Hauptstraße, Industrie, Disco oder Flugplatz in der Nähe gefunden.</p>'}
      <p class="muted">Schätzung nach Luftlinie aus OpenStreetMap. Wind, Wald, Wälle und Lärmschutzwände sind nicht eingerechnet.</p></div>`;
  } catch (e) {
    if (out.isConnected) out.innerHTML = `<p class="muted" style="margin:2px">Die Kartendaten-Server antworten gerade nicht – bitte gleich noch einmal tippen.</p>`;
    btn.classList.remove('on'); out.dataset.w = '';
  }
}

// ---------- Sehenswertes (Wikipedia in der Nähe) ----------
const WP = `https://${I18N.wp}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&`;   // Wikipedia in der Sprache der App
const HIDE_TYPE = /^(city|adm\w*|country|state|railwaystation|edu|airport|event|camera|satellite)$/;
const HIDE_DESC = /^(Gemeinde|Ortsgemeinde|Ortsteil|Gemeindeteil|Ortschaft|Stadtteil|Stadtbezirk|Stadtviertel|Dorf|Weiler|Einöde|Siedlung|Ort\b|Stadt\b|Kleinstadt|Großstadt|Markt\b|Marktgemeinde|Gemarkung|Wüstung|Wahlkreis|Landkreis|Kreis\b|Amt\b|Verwaltungs|Verbandsgemeinde|Samtgemeinde|Straße|Bundesstraße|Landesstraße|Kreisstraße|Staatsstraße|Bundesautobahn|Autobahn|Bahnhof|Haltepunkt|Haltestelle|Bahnstrecke|U-Bahnhof|S-Bahnhof|Unternehmen|Firma|Schule|Gymnasium|Grundschule|Realschule|Hauptschule|Gesamtschule|Förderschule|Berufsschule|Sportverein|Fußballverein|Verein|Krankenhaus|Klinik|Friedhof|Wohnplatz|Ortslage)\b/i;
const HIDE_TITLE = /^Liste\b|\(Begriffsklärung\)|^List of\b|\(disambiguation\)/;
// englische Kurzbeschreibungen von Orten und Gebieten (andere App-Sprache)
const HIDE_DESC_EN = /^(town|city|village|hamlet|municipality|commune|district|borough|suburb|neighbou?rhood|quarter|county|region|state|constituency|road|street|motorway|railway|river|stream|human settlement|locality)\b|\b(municipality|village|town|district) (in|of)\b/i;
const WK = { ref: null, rad: 10, only: true, list: [], show: false, at: 0 };
const getJ = async url => { const r = await fetch(url); if (!r.ok) throw new Error('Fehler ' + r.status); return r.json(); };
async function wikiLoad() {
  const { lat, lon } = WK.ref, rad = WK.rad * 1000;
  const g = await getJ(WP + `list=geosearch&gscoord=${(+lat).toFixed(5)}|${(+lon).toFixed(5)}&gsradius=${rad}&gslimit=300&gsprop=type`);
  const geo = (g.query && g.query.geosearch) || [], by = new Map(geo.map(x => [x.pageid, { id: x.pageid, title: x.title, lat: x.lat, lon: x.lon, d: x.dist, type: x.type || '' }]));
  const ids = [...by.keys()], batches = [];
  for (let i = 0; i < ids.length; i += 50) batches.push(ids.slice(i, i + 50));
  await Promise.all(batches.map(async b => {
    try { const j = await getJ(WP + `prop=pageimages|description&piprop=thumbnail&pithumbsize=160&pilimit=50&pageids=${b.join('|')}`);
      ((j.query && j.query.pages) || []).forEach(p => { const x = by.get(p.pageid); if (x) { x.desc = p.description || ''; x.img = p.thumbnail && p.thumbnail.source; } });
    } catch (e) {}
  }));
  WK.list = [...by.values()].map(x => ({ ...x, town: HIDE_TYPE.test(x.type) || HIDE_DESC.test(x.desc || '') || HIDE_DESC_EN.test(x.desc || '') || HIDE_TITLE.test(x.title) })).sort((a, b) => a.d - b.d);
  WK.at = Date.now();
}
const wkVisible = () => WK.list.filter(x => !WK.only || !x.town);
async function wikiPage(ref) {
  if (ref) { if (!WK.ref || A.km([WK.ref.lon, WK.ref.lat], [ref.lon, ref.lat]) > 0.05 || Date.now() - WK.at > 30 * 60000) WK.list = []; WK.ref = ref; }
  if (!WK.ref) { const c = map.getCenter(); WK.ref = { lat: c.lat, lon: c.lng, name: 'Kartenmitte' }; }
  const body = A.page.open('Sehenswertes in der Nähe', '<p class="muted">Suche Wikipedia-Artikel …</p>');
  if (!WK.list.length) {
    try { await wikiLoad(); } catch (e) { body.innerHTML = '<div class="box"><h3>Wikipedia antwortet gerade nicht</h3><p class="muted">Bitte später noch einmal versuchen.</p></div>'; return; }
  }
  render();
  function render() {
    const vis = wkVisible(), hid = WK.list.length - vis.length;
    body.innerHTML = `<div class="seg">${[3, 5, 10].map(r => `<button class="b3${r === WK.rad ? ' on' : ''}" data-wkr="${r}">${r} km</button>`).join('')}
        <button class="b3${WK.only ? ' on' : ''}" data-wko><span class="ms">filter_alt</span>Nur Sehenswertes</button></div>
      <div class="seg"><button class="b3${WK.show ? ' on' : ''}" data-wkm><span class="ms">map</span>${WK.show ? 'Punkte auf der Karte' : 'Auf der Karte zeigen'}</button></div>
      <p class="muted" style="margin:8px 2px">${vis.length} Artikel bis ${WK.rad} km um ${esc(WK.ref.name || 'den Ort')}${WK.only && hid ? ` · ${hid} Orte, Straßen, Schulen u. Ä. ausgeblendet` : ''}</p>
      ${vis.length ? `<div class="box">${vis.slice(0, 120).map(x => `<div class="nrow wkrow" data-wki="${x.id}">${x.img ? `<img class="th" loading="lazy" alt="" src="${esc(x.img)}">` : '<span class="th"><span class="ms">menu_book</span></span>'}
        <div class="tx"><b>${esc(x.title)}</b><span class="muted">${esc(x.desc || 'Wikipedia-Artikel')}</span></div><span class="km">${dTxt(x.d)}</span></div>`).join('')}</div>`
        : '<div class="box"><p class="muted">Hier gibt es keine Wikipedia-Artikel mit Ortsangabe. Größeren Umkreis wählen oder „Nur Sehenswertes“ ausschalten.</p></div>'}
      <p class="muted">Quelle: deutsche Wikipedia, Bilder von Wikimedia Commons. Antippen zeigt den Ort mit Bild und Kurzbeschreibung.</p>`;
  }
  body.onclick = async e => {
    const r = e.target.closest('[data-wkr]'); if (r) { WK.rad = +r.dataset.wkr; body.innerHTML = '<p class="muted">Suche Wikipedia-Artikel …</p>'; try { await wikiLoad(); } catch (er) { WK.list = []; } render(); wkDraw(); return; }
    if (e.target.closest('[data-wko]')) { WK.only = !WK.only; render(); wkDraw(); return; }
    if (e.target.closest('[data-wkm]')) {
      WK.show = !WK.show; wkDraw();
      if (WK.show) { const v = wkVisible(); A.page.close();
        if (v.length) { const b = new maplibregl.LngLatBounds(); v.forEach(x => b.extend([x.lon, x.lat])); b.extend([WK.ref.lon, WK.ref.lat]); map.fitBounds(b, { padding: 60, maxZoom: 14, duration: 900 }); }
        toast('Blaue Punkte = Wikipedia-Artikel. Antippen zeigt Bild und Text.', 3500); }
      else render();
      return; }
    const i = e.target.closest('[data-wki]'); if (i) { const x = WK.list.find(y => y.id === +i.dataset.wki); if (x) { A.page.close(); map.flyTo({ center: [x.lon, x.lat], zoom: Math.max(map.getZoom(), 14) }); setTimeout(() => wikiCard(x), 350); } }
  };
}
function wikiCard(x) {
  A.openCard(`<div class="chd"><span class="ic" style="background:#155DA6"><span class="ms">menu_book</span></span><h2>${esc(x.title)}<small>${esc(x.desc || 'Wikipedia')} · ${dTxt(x.d)} von ${esc(WK.ref.name || 'dem Ort')}</small></h2><button class="b3 cl" data-close aria-label="Schließen"><span class="ms">close</span></button></div>
  <div class="body"><div class="phx" hidden></div>
  <div class="acts"><button class="b3 on" data-act="route"><span class="ms">navigation</span>Route</button><button class="b3" data-wklist><span class="ms">format_list_bulleted</span>Liste</button><button class="b3" data-act="wish"><span class="ms">favorite</span>Merken</button>
  <a class="b3" href="https://de.m.wikipedia.org/wiki/${encodeURIComponent(x.title.replace(/ /g, '_'))}" target="_blank" rel="noopener"><span class="ms">open_in_new</span>Artikel</a></div></div>`);
  A.setPlace({ lat: x.lat, lon: x.lon, name: x.title, kind: 'Wikipedia', sub: x.desc || '' }); A.setSel([x.lon, x.lat]);
  if (A.photosFor) A.photosFor($('#card .phx'), { lat: x.lat, lon: x.lon, t: { wikipedia: 'de:' + x.title }, k: 'sight', id: 'wk/' + x.id, name: x.title });
  A.cardExtras({ lat: x.lat, lon: x.lon, k: 'wiki', name: x.title, reopen: () => wikiCard(x) });
}
// Punkte auf der Karte
function wkDraw() {
  const fc = { type: 'FeatureCollection', features: WK.show ? wkVisible().map(x => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.lon, x.lat] }, properties: { i: x.id } })) : [] };
  if (!map.getSource('wkn')) {
    if (!WK.show || !map.isStyleLoaded()) return;
    map.addSource('wkn', { type: 'geojson', data: fc });
    map.addLayer({ id: 'wkn', type: 'circle', source: 'wkn', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 4.5, 14, 8], 'circle-color': '#155DA6', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.2 } }, map.getLayer('sel') ? 'sel' : undefined);
  } else map.getSource('wkn').setData(fc);
}
A.onStyle.push(() => { if (WK.show) wkDraw(); });
A.tools.wikinear = () => { const c = map.getCenter(); wikiPage({ lat: c.lat, lon: c.lng, name: 'die Kartenmitte' }); };

// ---------- Tippen auf die Karte: Wikipedia-Punkte und Straßenansicht-Linien ----------
const prevTap = A.mapTap;
A.mapTap = e => {
  if (prevTap && prevTap(e)) return true;
  const p = e.point, box = [[p.x - 14, p.y - 14], [p.x + 14, p.y + 14]];
  if (WK.show && map.getLayer('wkn')) {
    const f = map.queryRenderedFeatures(box, { layers: ['wkn'] });
    if (f.length) { const x = WK.list.find(y => y.id === f[0].properties.i); if (x) { wikiCard(x); return true; } }
  }
  const ml = ['r-mly', 'r-mly-pt'].filter(l => map.getLayer(l));
  if (ml.length && A.streetViewAt) {
    const fs = map.queryRenderedFeatures(box, { layers: ml }); if (!fs.length) return false;
    // nächsten Punkt auf der Linie suchen, damit auch ein ungenauer Fingertipp das richtige Foto findet
    let best = null;
    fs.forEach(f => { const g = f.geometry, lines = g.type === 'Point' ? [[g.coordinates]] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      lines.forEach(l => { for (let i = 0; i < l.length; i++) {
        const a = map.project(l[i]), b = i + 1 < l.length ? map.project(l[i + 1]) : a, dx = b.x - a.x, dy = b.y - a.y, q = dx * dx + dy * dy;
        const t = q ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / q)) : 0, x = a.x + t * dx, y = a.y + t * dy, d = Math.hypot(x - p.x, y - p.y);
        if (!best || d < best.d) best = { d, x, y }; } }); });
    const ll = best ? map.unproject([best.x, best.y]) : e.lngLat;
    A.streetViewAt(ll.lat, ll.lng); return true;
  }
  return false;
};
})();
