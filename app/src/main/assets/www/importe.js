// Camper App – Platzlisten einlesen: TomTom (OV2), Garmin (CSV/GPX), GPX, KML/KMZ, ZIP
//  • Zu finden unter Plätze → Meine Plätze → „Platzlisten von TomTom, Garmin & Co.“
//  • Jede Datei wird eine Liste (Name = Dateiname); Listen einzeln ein-/ausblenden, auf der Karte zeigen oder löschen
//  • Die Plätze erscheinen als Symbole auf der Karte und in der Suche oben; alles bleibt auf dem Handy (IndexedDB)
//  • Jede Liste hat eigene Farbe und eigenes Symbol (frei wählbar) und ein Abzeichen T (TomTom) bzw. G (Garmin)
//  • Doppelte Plätze aus verschiedenen Listen (z. B. TomTom und Garmin) werden zusammengefasst (Abzeichen „TG“)
//  • Die Plätze erscheinen auch in „In der Nähe“ und unter dem Fadenkreuz
(() => {
const A = window.App, { $, esc, store, toast } = A, map = A.map;
const IMP = { items: [], groups: {} };
let hidden = new Set(store.get('impHidden', []));

// ---------- Speicher (eigene Datenbank, damit die Foto-Datenbank unberührt bleibt) ----------
let dbp = null;
const idb = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('camperimport', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
async function kvGet(k) { try { const db = await idb(); return await new Promise(res => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); } catch (e) { return null; } }
async function kvSet(k, v) { try { const db = await idb(); await new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); return true; } catch (e) { return false; } }
function count() { IMP.groups = {}; IMP.items.forEach(x => { IMP.groups[x.g] = (IMP.groups[x.g] || 0) + 1; }); }

// ---------- Dateien lesen ----------
const stripHtml = h => String(h || '').replace(/<br\s*\/?>/gi, ' · ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
// Zeichensatz: erst UTF-8 versuchen (heute üblich), nur wenn das nicht passt Windows-1252 (ältere TomTom-Dateien)
const U8F = new TextDecoder('utf-8', { fatal: true }), W1252 = new TextDecoder('windows-1252');
const decBytes = b => { try { return U8F.decode(b); } catch (e) { return W1252.decode(b); } };
// falsch gelesene Umlaute reparieren: UTF-8 als Windows-1252 gelesen („MÃ¼sen“ → „Müsen“)
const CP = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E,
  0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };
const MOJI = /[\u00C2-\u00F4][\u0080-\u00BF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018-\u201E\u2020-\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]/;
function fixMoji(s) {
  if (!s || !MOJI.test(s)) return s;
  const b = []; for (const ch of s) { const c = ch.codePointAt(0); if (c < 0x100) b.push(c); else if (CP[c] != null) b.push(CP[c]); else return s; }
  try { return U8F.decode(new Uint8Array(b)); } catch (e) { return s; }   // passt es nicht als UTF-8, war der Text richtig
}
function decodeText(bytes) {
  let t = new TextDecoder('utf-8').decode(bytes);
  if (t.includes('\uFFFD')) t = new TextDecoder('windows-1252').decode(bytes);
  return t.replace(/^\uFEFF/, '');
}
async function unzip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), out = [];
  let e = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) { if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; } }
  if (e < 0) throw new Error('ZIP-Datei nicht lesbar');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const meth = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (name.endsWith('/')) continue;
    const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u8.subarray(start, start + csize);
    let bytes = null;
    if (meth === 0) bytes = data;
    else if (meth === 8) bytes = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    if (bytes) out.push({ name, bytes });
  }
  return out;
}
function csvSplit(line) { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',' || c === ';') { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out.map(x => x.trim()); }
function parsePlaces(name, bytes) {
  const ext = (name.split('.').pop() || '').toLowerCase(), group = name.split('/').pop().replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Import', out = [];
  const add = (la, lo, n, d) => { la = +la; lo = +lo; if (isFinite(la) && isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && !(la === 0 && lo === 0)) out.push({ la: +la.toFixed(6), lo: +lo.toFixed(6), n: fixMoji(stripHtml(n)).slice(0, 90), d: fixMoji(stripHtml(d)).slice(0, 400), g: group }); };
  if (ext === 'ov2') {
    // TomTom OV2: Datensätze Typ 2/3 = Ort mit Länge, Breite (×100 000) und Text „Name>Beschreibung“
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let p = 0;
    while (p + 5 <= bytes.length) { const ty = bytes[p], len = dv.getInt32(p + 1, true); if (len <= 0) break;
      if ((ty === 2 || ty === 3) && p + 13 <= bytes.length) { const lo = dv.getInt32(p + 5, true) / 1e5, la = dv.getInt32(p + 9, true) / 1e5; let q = p + 13; while (q < p + len && bytes[q] !== 0) q++;
        const txt = decBytes(bytes.subarray(p + 13, q)); const parts = txt.split('>'); add(la, lo, parts[0], parts.slice(1).join(' ')); }
      p += len; }
    return out;
  }
  const text = decodeText(bytes);
  if (ext === 'gpx' || /<gpx[\s>]/i.test(text.slice(0, 500))) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    doc.querySelectorAll('wpt').forEach(w => { const g = t => { const e = w.getElementsByTagName(t)[0]; return e ? e.textContent : ''; }; add(w.getAttribute('lat'), w.getAttribute('lon'), g('name'), [g('desc'), g('cmt')].filter(Boolean).join(' · ')); });
    return out;
  }
  if (ext === 'kml' || /<kml[\s>]/i.test(text.slice(0, 500))) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    doc.querySelectorAll('Placemark').forEach(pm => { const c = pm.querySelector('Point coordinates'); if (!c) return; const [lo, la] = c.textContent.trim().split(/[ ,]+/).map(Number);
      const nm = pm.getElementsByTagName('name')[0], ds = pm.getElementsByTagName('description')[0]; add(la, lo, nm ? nm.textContent : '', ds ? ds.textContent : ''); });
    return out;
  }
  // CSV (z. B. Garmin POI Loader: Längengrad, Breitengrad, Name, Beschreibung)
  const lines = text.split(/\r?\n/).filter(l => l.trim()); if (!lines.length) return out;
  const head = csvSplit(lines[0]).map(x => x.toLowerCase());
  let li = head.findIndex(h => /^(lat|latitude|breite)/.test(h)), oi = head.findIndex(h => /^(lon|lng|long|longitude|länge)/.test(h)), ni = head.findIndex(h => /^(name|title|titel)/.test(h)), start = 1;
  if (li < 0 || oi < 0) { start = 0; const f = csvSplit(lines[0]); const a = parseFloat(f[0]), b = parseFloat(f[1]);
    // Garmin: Länge, Breite. Nur wenn die erste Zahl eindeutig eine europäische Breite ist, umgekehrt lesen
    if (a > 34 && a < 72 && !(b > 34 && b < 72)) { li = 0; oi = 1; } else { oi = 0; li = 1; } ni = 2; }
  for (let i = start; i < lines.length; i++) { const f = csvSplit(lines[i]); const rest = f.filter((_, k) => k !== li && k !== oi && k !== ni).join(' · '); add(f[li], f[oi], f[ni >= 0 ? ni : 2] || '', rest); }
  return out;
}
async function importFiles(files) {
  const st = $('#impStat'); if (st) st.textContent = 'Lese Dateien …';
  let added = 0, skipped = 0; const seen = new Set(IMP.items.map(x => x.g + '|' + x.la + '|' + x.lo)), newGroups = new Set(), srcOf = {};
  for (const f of files) {
    try {
      const buf = await f.arrayBuffer(), ext = (f.name.split('.').pop() || '').toLowerCase();
      const parts = (ext === 'zip' || ext === 'kmz') ? await unzip(buf) : [{ name: f.name, bytes: new Uint8Array(buf) }];
      for (const pt of parts) {
        if (!/\.(gpx|kml|csv|ov2|txt)$/i.test(pt.name)) continue;
        const list = parsePlaces(ext === 'kmz' && /doc\.kml$/i.test(pt.name) ? f.name.replace(/\.kmz$/i, '.kml') : pt.name, pt.bytes);
        const pe = (pt.name.split('.').pop() || '').toLowerCase();
        // Herkunft aus dem Dateiformat: OV2 = TomTom, CSV/GPX = Garmin (in der Liste änderbar)
        list.forEach(x => { if (!(x.g in srcOf)) srcOf[x.g] = pe === 'ov2' ? 'T' : (pe === 'csv' || pe === 'gpx') ? 'G' : ''; });
        list.forEach(x => { const k = x.g + '|' + x.la + '|' + x.lo; if (seen.has(k)) { skipped++; return; } seen.add(k); IMP.items.push(x); newGroups.add(x.g); added++; });
      }
    } catch (e) { toast(f.name + ': ' + e.message, 5000); }
  }
  newGroups.forEach(g => { hidden.delete(g);
    if (!ST[g]) { const used = new Set(Object.values(ST).map(v => v.col)); setStyle(g, { col: AUTO.find(c => !used.has(c)) || AUTO[Object.keys(ST).length % AUTO.length], ic: iconFor(g), src: srcOf[g] || '' }); } });
  store.set('impHidden', [...hidden]);
  count(); const ok = await kvSet('lists', IMP.items);
  const nP = n => n.toLocaleString(I18N.loc) + (n === 1 ? ' Platz' : ' Plätze');
  const msg = added ? `${nP(added)} übernommen${skipped ? ', ' + skipped.toLocaleString(I18N.loc) + ' doppelte übersprungen' : ''}.${ok ? '' : ' Achtung: Speichern fehlgeschlagen, nach Neustart weg.'}`
    : skipped ? `Alle ${nP(skipped)} sind schon vorhanden.` : 'Keine Plätze in den Dateien gefunden.';
  if ($('#impStat')) $('#impStat').textContent = msg; else toast(msg, 4000);
  renderBox(); draw();
}

// ---------- Karte ----------
// Symbol je Liste aus dem Namen erraten (Camping, Stellplatz, LPG, Tankstelle, Entsorgung …)
const iconFor = g => /lpg|autogas|\bgpl\b/i.test(g) ? 'lpg_tag' : /\bgas\b|gasflasch|propan/i.test(g) ? 'propane_tank' : /tankstell|\btank|fuel|diesel/i.test(g) ? 'local_gas_station'
  : /entsorg|dump|\bver-/i.test(g) ? 'womo_dump' : /wasser|water/i.test(g) ? 'water_drop' : /f(ä|ae)hr|ferr(y|ies)|traghett/i.test(g) ? 'directions_boat'
  : /wasch|laundr|laverie|lavander/i.test(g) ? 'local_laundry_service' : /maut|toll|vignette|p(é|e)age/i.test(g) ? 'maut_tag'
  : /bier|brauerei|kneipe|\bpubs?\b|biergarten/i.test(g) ? 'sports_bar' : /wald|forest|b(ä|ae)ume|\bnatur/i.test(g) ? 'forest'
  : /werkstatt|garage|service|reparatur/i.test(g) ? 'build' : /camp|zelt/i.test(g) ? 'camping'
  : /stellpl|aire|womo|wohnmobil|camper|sosta|motorhome|\brv\b/i.test(g) ? 'rv_hookup' : /parkpl|parking|\bpark\b/i.test(g) ? 'local_parking' : 'bookmarks';
const COL = '#6A3FC8';
// Farben zur Auswahl (automatisch nur die ersten acht, ohne Grün – das Grün nur für Bäume & Co. von Hand) und Symbole zur Auswahl
// womo_dump, lpg_tag und maut_tag sind eigene Symbole im Font (tools/symbole.py)
const PAL = ['#6A3FC8', '#D85A30', '#185FA5', '#993556', '#854F0B', '#A32D2D', '#378ADD', '#444444', '#2E7D32'], AUTO = PAL.slice(0, 8);
const ICONS = [['rv_hookup', 'Wohnmobil'], ['womo_dump', 'Wohnmobil mit Entsorgung'], ['toilet', 'Entsorgung (Toilette)'], ['camping', 'Zelt / Camping'], ['local_parking', 'Parkplatz'], ['nature_people', 'Freistehen'], ['forest', 'Bäume / Natur'],
  ['lpg_tag', 'LPG'], ['propane_tank', 'Gasflasche'], ['local_gas_station', 'Tankstelle'], ['water_drop', 'Frischwasser'], ['local_laundry_service', 'Waschmaschine'], ['directions_boat', 'Fähre'],
  ['maut_tag', 'Maut'], ['build', 'Werkstatt'], ['restaurant', 'Essen'], ['sports_bar', 'Bierkrug / Kneipe'], ['photo_camera', 'Fotoapparat / Sehenswert'], ['star', 'Favorit'], ['bookmarks', 'Sonstiges']];
const SRC = { T: 'TomTom', G: 'Garmin' };
let ST = store.get('impStyle', {}) || {};
const styleOf = g => { const v = ST[g] || {}; return { col: v.col || COL, ic: v.ic || iconFor(g), src: v.src || '' }; };
function setStyle(g, patch) { ST[g] = Object.assign({}, ST[g], patch); store.set('impStyle', ST); }
const IMGS = new Map();
function makeIcon(ic, col, src) {
  const id = `i-imp-${ic}-${col.slice(1)}-${src || '0'}`; IMGS.set(id, [ic, col, src]); if (map.hasImage(id)) return id;
  // gleich groß wie die Symbole der anderen Plätze (64er-Raster, doppelt fein): hier im 56er-Maß gezeichnet und auf 128 Pixel hochgerechnet
  const F = 128 / 56, c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.scale(F, F);
  x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 10; x.shadowOffsetY = 4; x.beginPath(); x.arc(28, 27, 23.6, 0, 7); x.fillStyle = '#fff'; x.fill();
  x.shadowColor = 'transparent'; x.beginPath(); x.arc(28, 27, 20.1, 0, 7); x.fillStyle = col; x.fill();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '27px "Material Symbols Rounded"'; x.fillText(ic, 28, 28);
  if (src) {   // Abzeichen T / G (bzw. TG bei zusammengefassten Plätzen) unten rechts
    x.beginPath(); if (src.length > 1) { x.moveTo(36, 33); x.arcTo(55, 33, 55, 53, 9); x.arcTo(55, 53, 33, 53, 9); x.arcTo(31, 53, 31, 33, 9); x.arcTo(31, 33, 55, 33, 9); x.closePath(); x.translate(-1, 0); }
    else x.arc(44, 43, 10, 0, 7);
    x.fillStyle = '#fff'; x.fill(); x.lineWidth = 2; x.strokeStyle = col; x.stroke();
    x.fillStyle = col; x.font = `bold ${src.length > 1 ? 11 : 13}px sans-serif`; x.fillText(src, 44, 44); x.setTransform(F, 0, 0, F, 0, 0);
  }
  map.addImage(id, x.getImageData(0, 0, 128, 128), { pixelRatio: 4 }); return id;
}
let clickDone = false;
function ensureLayer() {
  if (!map || !map.getLayer('poi')) return false;
  if (!map.getSource('imports')) map.addSource('imports', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  if (!map.getLayer('imp')) map.addLayer({ id: 'imp', type: 'symbol', source: 'imports', minzoom: 5, layout: {
      'icon-image': ['get', 'im'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 1.5, 13, 1.45, 15, 1.2, 16, 1.12], 'icon-allow-overlap': false, 'icon-padding': 1,
      'text-field': ['step', ['zoom'], '', 12, ['get', 'n']], 'text-font': ['Noto Sans Bold'], 'text-size': 12,
      'text-offset': ['interpolate', ['linear'], ['zoom'], 12, ['literal', [0, 1.9]], 13, ['literal', [0, 1.85]], 15, ['literal', [0, 1.6]], 16, ['literal', [0, 1.45]]], 'text-anchor': 'top', 'text-optional': true, 'text-max-width': 9 },
    paint: { 'text-color': '#3d1f80', 'text-halo-color': '#fff', 'text-halo-width': 1.6 } }, 'poi');
  if (!clickDone) {
    map.on('click', 'imp', e => { if (map.queryRenderedFeatures(e.point, { layers: ['poi', 'my'].filter(l => map.getLayer(l)) }).length) return;
      const f = e.features && e.features[0]; if (f) setTimeout(() => showImp(+f.properties.i), 0); });
    map.on('styleimagemissing', e => { const a = IMGS.get(String(e.id)); if (a) makeIcon(...a); });
    clickDone = true;
  }
  return true;
}
// ---------- Doppelte zusammenfassen (gleicher Platz in zwei Listen, z. B. TomTom und Garmin) ----------
let dedupe = store.get('impDedupe', true), KEEP = new Set(), DUP = new Map();
const nk = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');
const sameName = (a, b) => { a = nk(a); b = nk(b); return !!a && !!b && (a.slice(0, 8) === b.slice(0, 8) || (Math.min(a.length, b.length) >= 5 && (a.includes(b) || b.includes(a)))); };
function dedupeCalc() {
  KEEP = new Set(); DUP = new Map(); const grid = new Map();
  IMP.items.forEach((x, i) => {
    if (hidden.has(x.g)) return;
    const cy = Math.floor(x.la / 0.001), cx = Math.floor(x.lo / 0.0015);
    if (dedupe) { let hit = -1;
      for (let a = -1; a <= 1 && hit < 0; a++) for (let b = -1; b <= 1 && hit < 0; b++) { const arr = grid.get((cy + a) + ':' + (cx + b)); if (!arr) continue;
        for (const j of arr) { const y = IMP.items[j]; if (y.g === x.g) continue; const d = A.km([x.lo, x.la], [y.lo, y.la]); if (d < 0.025 || (d < 0.08 && sameName(x.n, y.n))) { hit = j; break; } } }
      if (hit >= 0) { (DUP.get(hit) || DUP.set(hit, []).get(hit)).push(i); return; } }
    const k = cy + ':' + cx; (grid.get(k) || grid.set(k, []).get(k)).push(i); KEEP.add(i);
  });
}
const srcOfI = i => { const set = new Set([i, ...(DUP.get(i) || [])].map(j => styleOf(IMP.items[j].g).src).filter(Boolean)); return ['T', 'G'].filter(c => set.has(c)).join(''); };

// eingelesene Plätze im und um den Kartenausschnitt – für „In der Nähe“ und das Fadenkreuz
const IU = 10000000; let NEAR = [];
const asItem = i => { const x = IMP.items[i]; return { u: IU + i, k: 'imp:' + x.g, lat: x.la, lon: x.lo, t: { name: x.n, description: x.d }, imp: i }; };
function nearCalc() {
  if (!map) return; const b = map.getBounds(), dx = (b.getEast() - b.getWest()) * .5, dy = (b.getNorth() - b.getSouth()) * .5;
  const w = b.getWest() - dx, e = b.getEast() + dx, so = b.getSouth() - dy, no = b.getNorth() + dy, out = [];
  for (const i of KEEP) { const x = IMP.items[i]; if (x.la < so || x.la > no || x.lo < w || x.lo > e) continue; out.push(asItem(i)); if (out.length >= 600) break; }
  NEAR = out;
}
if (map) map.on('moveend', () => { nearCalc(); if (A.RAD && A.RAD.on) paint(); });
if (A.onRad) A.onRad.push(() => paint());
{ const ai = A.allItems, li = A.layerInfo, sp = A.showPoi;
  A.allItems = () => ai().concat(NEAR);
  A.layerInfo = k => { if (String(k).startsWith('imp:')) { const g = k.slice(4), st = styleOf(g); return { label: g, color: st.col, icon: st.ic, m: 'plaetze', type: 'imp' }; } return li(k); };
  A.showPoi = u => { if (u >= IU) showImp(u - IU); else sp(u); }; }

async function draw() {
  dedupeCalc(); nearCalc();
  if (!ensureLayer()) return;
  try { await document.fonts.load('25px "Material Symbols Rounded"'); } catch (e) {}
  paint();
}
// im Umkreis-Modus nur Plätze um die Kartenmitte, weit herausgezoomt keine
function paint() {
  if (!map || !map.getSource('imports')) return;
  const fs = [], gi = {}, rad = A.RAD && A.RAD.on, vis = !rad || A.radVis();
  const cheap = rad && A.RAD.cheap && A.priceInfo;   // „bis 15 €“: nur Listenplätze mit bekanntem Preis (eigen, aus der Liste oder von OpenStreetMap daneben)
  if (vis) KEEP.forEach(i => { const x = IMP.items[i]; if (rad && !A.radOk(x.la, x.lo)) return;
    if (cheap) { const p = A.priceInfo({ lat: x.la, lon: x.lo, k: 'imp:' + x.g, t: { name: x.n, description: x.d } }); if (!p || p.v > 15) return; }
    const dup = DUP.has(i);
    const im = dup ? (st => makeIcon(st.ic, st.col, srcOfI(i)))(styleOf(x.g)) : gi[x.g] || (gi[x.g] = (st => makeIcon(st.ic, st.col, st.src))(styleOf(x.g)));
    fs.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.lo, x.la] }, properties: { i, n: x.n, im } }); });
  map.getSource('imports').setData({ type: 'FeatureCollection', features: fs });
}
A.onStyle.push(() => draw());

// ---------- Ort-Karte eines eingelesenen Platzes ----------
function showImp(i) {
  const x = IMP.items[i]; if (!x) return; const st = styleOf(x.g), sAll = srcOfI(i);
  A.openCard(`<div class="chd"><span class="ic" style="background:${st.col}"><span class="ms">${st.ic}</span></span><h2>${esc(x.n || 'Platz')}<small>Liste „${esc(x.g)}“${sAll ? ' · ' + sAll.split('').map(c => SRC[c]).join(' + ') : ''}</small></h2><button class="b3 cl" data-close aria-label="Schließen"><span class="ms">close</span></button></div>
  <div class="body"><div class="phx" hidden></div>${x.d ? `<div class="lines"><div><span class="ms">notes</span><span>${esc(x.d)}</span></div></div>` : ''}
    ${DUP.has(i) ? `<div class="lines">${DUP.get(i).map(j => { const y = IMP.items[j], sy = styleOf(y.g); return `<div><span class="ms" style="color:${sy.col}">${sy.ic}</span><span>Auch in Liste „${esc(y.g)}“${sy.src ? ' (' + SRC[sy.src] + ')' : ''}${y.n && y.n !== x.n ? ' als „' + esc(y.n) + '“' : ''}${y.d && y.d !== x.d ? '<br><span class="muted">' + esc(y.d) + '</span>' : ''}</span></div>`; }).join('')}</div>` : ''}
    <div class="lines"><div><span class="ms">pin_drop</span><span>${x.la.toFixed(5)}, ${x.lo.toFixed(5)}</span></div></div>
    <div class="acts"><button class="b3 on" data-act="route"><span class="ms">navigation</span>Route</button><button class="b3" data-imptake="${i}"><span class="ms">bookmark_add</span>Als meinen Platz</button><button class="b3" data-act="wx"><span class="ms">partly_cloudy_day</span>Wetter</button></div></div>`);
  A.setPlace({ lat: x.la, lon: x.lo, name: x.n || 'Platz', sub: 'Liste „' + x.g + '“', meta: { u: IU + i, k: 'imp:' + x.g, t: { name: x.n, description: x.d }, list: x.g, id: 'imp/' + x.g + '/' + x.la + ',' + x.lo } });
  A.setSel([x.lo, x.la]);
  if (A.photosFor) A.photosFor($('#card .phx'), { lat: x.la, lon: x.lo, t: {}, k: 'imp:' + x.g, id: 'imp/' + x.g + '/' + x.la + ',' + x.lo, name: x.n });
  if (A.cardExtras) A.cardExtras({ lat: x.la, lon: x.lo, k: 'imp:' + x.g, name: x.n || 'Platz', reopen: () => showImp(i) });
}
$('#card').addEventListener('click', e => {
  const t = e.target.closest('[data-imptake]'); if (!t) return;
  const x = IMP.items[+t.dataset.imptake]; if (!x) return;
  A.closeCard(); A.addMyPlace(x.la, x.lo, { name: x.n || 'Platz', kind: /camp/i.test(x.g) ? 'camp' : 'stell', note: x.d || '' });
});

// ---------- Suche oben: auch in den eigenen und eingelesenen Plätzen ----------
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
A.localSearch = v => {
  const words = norm(v).split(/\s+/).filter(Boolean); if (!words.length) return [];
  const c = map ? map.getCenter() : { lng: 10, lat: 51 }, hits = [];
  const test = s => { const t = norm(s); return words.every(w => t.includes(w)); };
  (A.myPlaces ? A.myPlaces() : []).forEach(p => { if (test(p.name)) hits.push({ name: p.name, sub: 'Mein Platz', lat: p.lat, lon: p.lon, ic: 'bookmark', col: '#C2185B', open: () => A.showMine && A.showMine(p.id) }); });
  for (let i = 0; i < IMP.items.length && hits.length < 400; i++) { const x = IMP.items[i]; if (!KEEP.has(i) || !test(x.n)) continue;
    const st = styleOf(x.g); hits.push({ name: x.n, sub: 'Liste „' + x.g + '“' + (st.src ? ' · ' + SRC[st.src] : ''), lat: x.la, lon: x.lo, ic: st.ic, col: st.col, open: () => showImp(i) }); }
  hits.forEach(h => { h.km = A.km([c.lng, c.lat], [h.lon, h.lat]); h.sub += ' · ' + (h.km < 10 ? h.km.toFixed(1) : Math.round(h.km)).toString().replace('.', ',') + ' km'; });
  return hits.sort((a, b) => a.km - b.km).slice(0, 5);
};

// ---------- Verwaltung in „Meine Plätze“ ----------
document.head.insertAdjacentHTML('beforeend', `<style>
.igrp{display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid rgba(31,127,219,.1)}
.igrp:last-child{border:0}
.igrp input{width:24px;height:24px;accent-color:#2490EC;flex:none}
.igrp .tx{flex:1;min-width:0}.igrp .tx b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.igrp .ic{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;flex:none;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.25);position:relative;cursor:pointer;padding:0}
.igrp .ic .ms{font-size:21px}
.igrp .ic .bd,.iedit .bd{position:absolute;right:-5px;bottom:-5px;width:18px;height:18px;border-radius:50%;background:#fff;font:800 11px/18px sans-serif;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.iedit{margin:2px 0 10px;padding:10px 12px;border-radius:14px;background:rgba(31,127,219,.07)}
.iedit h4{margin:6px 0 6px;font-size:12.5px;font-weight:800;color:var(--sub)}
.iedit .row{display:flex;flex-wrap:wrap;gap:8px}
.iedit .sw{width:34px;height:34px;border-radius:50%;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.25);cursor:pointer;padding:0}
.iedit .sw.on{box-shadow:0 0 0 3px #1F7FDB}
.iedit .icb{width:42px;height:42px;border-radius:12px;border:1.5px solid #b4d3f1;background:#fff;display:grid;place-items:center;cursor:pointer;padding:0}
.iedit .icb .ms{font-size:24px}
.iedit .icb.on{border:2px solid #1F7FDB;background:#e3f0fc}
.iedit .seg .b3{padding:8px 14px;font-weight:700;color:var(--deep);font-size:14px}
.iedit .seg .b3.on{color:#fff}
.igrp .ib{border:0;background:none;width:38px;height:38px;display:grid;place-items:center;color:var(--acc);cursor:pointer;flex:none;border-radius:50%}
.igrp .ib.del{color:#c0392b}
.igrp .ib.arm{background:#fde3e1}
</style>`);
function boxHtml() {
  return `<div class="box" id="impBox"><h3>Platzlisten von TomTom, Garmin &amp; Co.</h3>
    <p class="muted">GPX, KML/KMZ, CSV (Garmin), OV2 (TomTom) oder eine ZIP-Datei mit mehreren davon – z. B. die Downloads von Search for Sites. Die Plätze bleiben auf dem Handy und funktionieren auch ohne Netz.</p>
    <div class="btns"><label class="b3 btn on" for="impFile" style="cursor:pointer"><span class="ms">upload_file</span>Datei laden</label></div>
    <input id="impFile" type="file" multiple accept=".gpx,.kml,.kmz,.csv,.ov2,.zip,.txt" hidden>
    <div id="impStat" class="muted"></div>
    <label style="display:flex;gap:10px;align-items:center;margin:10px 0 2px;font-weight:700"><input type="checkbox" id="impDedupe" ${dedupe ? 'checked' : ''} style="width:24px;height:24px;accent-color:#2490EC">Doppelte Plätze aus verschiedenen Listen zusammenfassen</label>
    <div id="impGroups"></div></div>`;
}
let armG = null, armT = 0, editG = null;
const badge = (src, col) => src ? `<span class="bd" style="color:${col}">${src}</span>` : '';
function renderBox() {
  const el = $('#impGroups'); if (!el) return;
  const gs = Object.entries(IMP.groups).sort((a, b) => a[0].localeCompare(b[0], 'de'));
  el.innerHTML = gs.length ? '<p class="muted" style="margin:10px 0 2px">Haken = auf der Karte und in der Suche zeigen · Symbol antippen = Farbe, Symbol und Herkunft wählen</p>' + gs.map(([g, n]) => { const st = styleOf(g); return `<div class="igrp">
      <input type="checkbox" data-ig="${esc(g)}" ${hidden.has(g) ? '' : 'checked'} aria-label="Liste zeigen">
      <button class="ic" data-iedit="${esc(g)}" style="background:${st.col}" aria-label="Farbe und Symbol wählen"><span class="ms">${st.ic}</span>${badge(st.src, st.col)}</button>
      <span class="tx"><b>${esc(g)}</b><span class="muted">${n.toLocaleString(I18N.loc)} ${n === 1 ? 'Platz' : 'Plätze'}${st.src ? ' · ' + SRC[st.src] : ''}</span></span>
      <button class="ib" data-ifit="${esc(g)}" aria-label="Auf der Karte zeigen"><span class="ms">zoom_out_map</span></button>
      <button class="ib del${armG === g && Date.now() - armT < 4000 ? ' arm' : ''}" data-idel="${esc(g)}" aria-label="Liste löschen"><span class="ms">delete</span></button></div>${editG === g ? editHtml(g, st) : ''}`; }).join('') : '';
  if (!$('#impStat').textContent && IMP.items.length) { const nd = [...DUP.values()].reduce((a, v) => a + v.length, 0);
    $('#impStat').textContent = `${IMP.items.length.toLocaleString(I18N.loc)} Plätze in ${gs.length} ${gs.length === 1 ? 'Liste' : 'Listen'} gespeichert${nd ? ', davon ' + nd.toLocaleString(I18N.loc) + ' doppelte zusammengefasst' : ''}.`; }
}
function editHtml(g, st) {
  return `<div class="iedit" data-for="${esc(g)}">
    <h4>Farbe</h4><div class="row">${PAL.map(c => `<button class="sw${c === st.col ? ' on' : ''}" data-icol="${c}" style="background:${c}" aria-label="Farbe ${c}"></button>`).join('')}</div>
    <h4>Symbol</h4><div class="row">${ICONS.map(([ic, l]) => `<button class="icb${ic === st.ic ? ' on' : ''}" data-iic="${ic}" aria-label="${l}" title="${l}"><span class="ms" style="color:${st.col}">${ic}</span></button>`).join('')}</div>
    <h4>Herkunft (Abzeichen)</h4><div class="seg">${[['T', 'TomTom'], ['G', 'Garmin'], ['', 'keine']].map(([k, l]) => `<button class="b3${st.src === k ? ' on' : ''}" data-isrc="${k}">${l}</button>`).join('')}</div>
    <div class="btns"><button class="b3 btn on" data-idone><span class="ms">check</span>Fertig</button></div></div>`;
}
function wireBox(box) {
  box.addEventListener('change', e => {
    if (e.target.id === 'impFile') { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) importFiles(fs); return; }
    if (e.target.id === 'impDedupe') { dedupe = e.target.checked; store.set('impDedupe', dedupe); draw().then(() => { const n = [...DUP.values()].reduce((a, v) => a + v.length, 0); $('#impStat').textContent = dedupe ? `${n.toLocaleString(I18N.loc)} doppelte Plätze zusammengefasst.` : 'Alle Plätze werden einzeln gezeigt.'; }); return; }
    const c = e.target.closest('[data-ig]'); if (!c) return;
    if (c.checked) hidden.delete(c.dataset.ig); else hidden.add(c.dataset.ig);
    store.set('impHidden', [...hidden]); draw();
  });
  box.addEventListener('click', async e => {
    const ed = e.target.closest('[data-iedit]'); if (ed) { editG = editG === ed.dataset.iedit ? null : ed.dataset.iedit; renderBox(); return; }
    const ie = e.target.closest('.iedit');
    if (ie) { const g = ie.dataset.for;
      const c = e.target.closest('[data-icol]'), ic = e.target.closest('[data-iic]'), sr = e.target.closest('[data-isrc]');
      if (c) setStyle(g, { col: c.dataset.icol }); else if (ic) setStyle(g, { ic: ic.dataset.iic }); else if (sr) setStyle(g, { src: sr.dataset.isrc });
      else if (e.target.closest('[data-idone]')) editG = null; else return;
      renderBox(); draw(); return; }
    const f = e.target.closest('[data-ifit]');
    if (f) { const g = f.dataset.ifit, xs = IMP.items.filter(x => x.g === g); if (!xs.length) return;
      hidden.delete(g); store.set('impHidden', [...hidden]); draw();
      const b = new maplibregl.LngLatBounds([xs[0].lo, xs[0].la], [xs[0].lo, xs[0].la]); xs.forEach(x => b.extend([x.lo, x.la]));
      A.page.close(); map.fitBounds(b, { padding: 70, maxZoom: 13 }); return; }
    const d = e.target.closest('[data-idel]');
    if (d) { const g = d.dataset.idel;
      if (armG !== g || Date.now() - armT > 4000) { armG = g; armT = Date.now(); renderBox(); toast(`Nochmal tippen: Liste „${g}“ löschen`, 3000); return; }
      armG = null; IMP.items = IMP.items.filter(x => x.g !== g); hidden.delete(g); store.set('impHidden', [...hidden]); delete ST[g]; store.set('impStyle', ST); count(); await kvSet('lists', IMP.items);
      $('#impStat').textContent = `Liste „${g}“ gelöscht.`; renderBox(); draw(); }
  });
}
const listOrig = A.tools.mine;
A.tools.mine = (...a) => {
  listOrig(...a);
  const body = $('#pgBody'); if (!body || $('#impBox')) return;
  body.insertAdjacentHTML('beforeend', boxHtml()); wireBox($('#impBox')); renderBox();
};

// ---------- Start: gespeicherte Listen laden ----------
(async () => {
  const d = await kvGet('lists'); if (d && Array.isArray(d)) { IMP.items = d; count();
    // schon eingelesene Listen mit falschen Umlauten einmal reparieren und speichern
    let fixed = 0; d.forEach(x => { const n = fixMoji(x.n), t = fixMoji(x.d); if (n !== x.n || t !== x.d) { x.n = n; x.d = t; fixed++; } });
    if (fixed) { await kvSet('lists', IMP.items); toast(`Umlaute in ${fixed === 1 ? 'einem eingelesenen Platz' : fixed + ' eingelesenen Plätzen'} repariert`, 3500); } }
  const wait = setInterval(() => { if (ensureLayer()) { clearInterval(wait); draw(); } }, 400);
  setTimeout(() => clearInterval(wait), 30000);
})();
})();
