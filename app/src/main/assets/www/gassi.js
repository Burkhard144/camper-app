// Camper App – Gassi-Runde ab dem Platz (Ort-Karte → Rund um den Ort → „Gassi-Runde“)
//  • Rundweg für 20, 40 oder 60 Minuten, möglichst durch Parks, Wiesen und Wald (OpenStreetMap), Strecke von Valhalla (FOSSGIS)
//  • zeigt Anteil im Grünen und abseits der Straße, Schatten (Wald), Wasserstellen, Mülleimer, Kotbeutel-Spender, Hundewiesen
//  • warnt vor Abschnitten an stark befahrenen Straßen (rot auf der Karte)
//  • „Andere Runde“ dreht die Richtung weiter
(() => {
const A = window.App;
if (!A) return;
const { esc, toast, $, map } = A;
const VAL = 'https://valhalla1.openstreetmap.de';
const SHOW = /^(stell|cheap|camp|womopark|rast|park|hof|mine|place|imp:|dog|lake)/;
const R = Math.PI / 180;
const dist = (a, b) => { const dLa = (b[0] - a[0]) * R, dLo = (b[1] - a[1]) * R, x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin(dLo / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(x)); };
const brg = (a, b) => { const y = Math.sin((b[1] - a[1]) * R) * Math.cos(b[0] * R), x = Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos((b[1] - a[1]) * R); return (Math.atan2(y, x) / R + 360) % 360; };
const adiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const dest = (p, az, d) => { const k = d / 6371000, a = az * R, la = p[0] * R, lo = p[1] * R;
  const la2 = Math.asin(Math.sin(la) * Math.cos(k) + Math.cos(la) * Math.sin(k) * Math.cos(a));
  return [la2 / R, (lo + Math.atan2(Math.sin(a) * Math.sin(k) * Math.cos(la), Math.cos(k) - Math.sin(la) * Math.sin(la2))) / R]; };
function decode6(s) { let i = 0, lat = 0, lon = 0; const out = [];
  while (i < s.length) { for (const k of [0, 1]) { let r = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k) lon += d; else lat += d; } out.push([lat / 1e6, lon / 1e6]); }
  return out; }
const fmtM = m => m < 950 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toLocaleString(I18N.loc, { maximumFractionDigits: 1 }) + ' km';

document.head.insertAdjacentHTML('beforeend', `<style>
#gassiBar{position:fixed;left:10px;right:10px;bottom:calc(var(--sb, 0px) + 96px);z-index:9;max-width:560px;margin:0 auto;padding:12px 12px 10px;border-radius:20px;
  background:linear-gradient(180deg,rgba(255,255,255,.95),rgba(226,240,253,.93));box-shadow:0 10px 26px rgba(21,93,166,.25);border:1px solid #fff;max-height:52vh;overflow:auto}
#gassiBar[hidden]{display:none}
#gassiBar .gh{display:flex;align-items:center;gap:8px}
#gassiBar .gh .ms{color:var(--acc);font-size:26px}
#gassiBar .gh b{flex:1;font-size:16px;color:var(--deep)}
#gassiBar .gh .x{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;padding:0}
#gassiBar .gt{display:flex;gap:6px;margin:8px 0}
#gassiBar .gt .b3{flex:1;padding:8px 6px;font-weight:800}
#gassiBar .gt .b3.on{color:#fff}
#gassiBar .gs{font-size:20px;font-weight:900;color:var(--ink);margin:2px 0 4px}
#gassiBar .gl{display:flex;align-items:flex-start;gap:8px;font-size:13.5px;line-height:1.35;margin:4px 0}
#gassiBar .gl .ms{font-size:19px;color:var(--acc)}
#gassiBar .gl.warn{color:#B71C1C}
#gassiBar .gl.warn .ms{color:#D32F2F}
#gassiBar .lg{display:flex;flex-wrap:wrap;gap:10px;font-size:12px;color:var(--sub);margin:6px 0 2px}
#gassiBar .lg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:4px;vertical-align:-1px}
#gassiBar .ga{display:flex;gap:8px;margin-top:8px}
#gassiBar .ga .b3{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;padding:10px}
#gassiBar .wait{display:flex;align-items:center;gap:8px;color:var(--sub);font-size:14px;padding:6px 0}
#gassiBar .wait .ms{animation:gaspin 1.1s linear infinite}
@keyframes gaspin{to{transform:rotate(360deg)}}
</style>`);
const PC = { water: '#2490EC', bin: '#607D8B', bags: '#8D6E63', dogpark: '#7E57C2' };
const bar = document.createElement('div'); bar.id = 'gassiBar'; bar.hidden = true; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', 'Gassi-Runde');
document.body.appendChild(bar);
const G = { o: null, mins: 40, turn: 0, data: null, dataKey: '', res: null, busy: false, req: 0 };

// ---------- Knopf in der Ort-Karte ----------
let cur = null;
const prev = A.cardExtras;
A.cardExtras = o => {
  if (prev) prev(o);
  cur = o;
  const uxb = $('#card .ux .uxb'); if (!uxb || uxb.querySelector('[data-gassi]')) return;
  if (!SHOW.test(String(o.k || ''))) return;
  uxb.insertAdjacentHTML('beforeend', '<button class="b3" data-gassi><span class="ms">pets</span>Gassi-Runde</button>');
};
$('#card').addEventListener('click', e => { if (e.target.closest('[data-gassi]') && cur) start(cur); });

// ---------- Daten aus OpenStreetMap ----------
async function osm(lat, lon, rad) {
  const a = `around:${Math.round(rad)},${lat.toFixed(5)},${lon.toFixed(5)}`;
  const ql = `[out:json][timeout:25];
(
 way(${a})[leisure~"^(park|dog_park|nature_reserve|garden|recreation_ground)$"];
 way(${a})[landuse~"^(forest|meadow|grass|recreation_ground|village_green|orchard|vineyard)$"];
 way(${a})[natural~"^(wood|grassland|heath|scrub|beach)$"];
 relation(${a})[leisure~"^(park|nature_reserve)$"];
 relation(${a})[landuse~"^(forest|meadow)$"];
 relation(${a})[natural~"^(wood|heath)$"];
);
out tags geom;
(
 node(${a})[amenity~"^(drinking_water|water_point)$"];
 node(${a})[man_made=water_tap];
 node(${a})[amenity=waste_basket];
 node(${a})[vending=excrement_bags];
 nwr(${a})[leisure=dog_park];
);
out center tags;
way(${a})[highway~"^(trunk|primary|secondary)$"];
out tags geom;`;
  const j = await A.overpass(ql);
  const green = [], pois = [], busy = [];
  (j.elements || []).forEach(e => {
    const t = e.tags || {};
    if (e.type === 'way' && t.highway) { if (e.geometry) busy.push({ name: t.ref || t.name || 'Hauptstraße', pts: e.geometry.map(g => [g.lat, g.lon]) }); return; }
    const isPoi = t.amenity === 'drinking_water' || t.amenity === 'water_point' || t.man_made === 'water_tap' || t.amenity === 'waste_basket' || t.vending === 'excrement_bags' || (t.leisure === 'dog_park' && (e.type === 'node' || e.center));
    if (isPoi && (e.type === 'node' || e.center)) {
      const ll = e.type === 'node' ? [e.lat, e.lon] : [e.center.lat, e.center.lon];
      const k = t.leisure === 'dog_park' ? 'dogpark' : t.vending === 'excrement_bags' ? 'bags' : t.amenity === 'waste_basket' ? (t.vending === 'excrement_bags' ? 'bags' : 'bin') : 'water';
      pois.push({ k, ll, name: t.name || '' }); if (t.leisure !== 'dog_park') return;
    }
    const rings = e.type === 'way' && e.geometry ? [e.geometry] : e.type === 'relation' && e.members ? e.members.filter(m => m.geometry && m.role !== 'inner').map(m => m.geometry) : [];
    const inner = e.type === 'relation' && e.members ? e.members.filter(m => m.geometry && m.role === 'inner').map(m => m.geometry) : [];
    if (!rings.length) return;
    const segs = []; let s = 90, n = -90, w = 180, ea = -180;
    rings.concat(inner).forEach(g => { for (let i = 1; i < g.length; i++) { segs.push([g[i - 1].lon, g[i - 1].lat, g[i].lon, g[i].lat]); }
      g.forEach(p => { s = Math.min(s, p.lat); n = Math.max(n, p.lat); w = Math.min(w, p.lon); ea = Math.max(ea, p.lon); }); });
    const shade = t.landuse === 'forest' || t.natural === 'wood';
    green.push({ name: t.name || '', segs, bb: [s, w, n, ea], c: [(s + n) / 2, (w + ea) / 2], size: dist([s, w], [n, ea]), shade, dog: t.leisure === 'dog_park' });
  });
  return { green, pois, busy };
}
function inGreen(p, g) {
  if (p[0] < g.bb[0] || p[0] > g.bb[2] || p[1] < g.bb[1] || p[1] > g.bb[3]) return false;
  let c = false; const x = p[1], y = p[0];
  for (const [x1, y1, x2, y2] of g.segs) if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c;
  return c;
}

// ---------- Rundweg rechnen ----------
async function vpost(path, body) {
  const r = await fetch(VAL + path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok || j.error) throw new Error(j.error || ('HTTP ' + r.status)); return j;
}
const COST = { pedestrian: { use_tracks: 0.9, walkway_factor: 0.7, sidewalk_factor: 0.9, use_living_streets: 0.7, use_hills: 0.4, service_penalty: 10 } };
function pickVia(P, cands, az, d) {
  const c = cands.filter(g => adiff(brg(P, g.c), az) < 55).map(g => ({ g, sc: Math.min(g.size, 800) / 800 - Math.abs(dist(P, g.c) - d) / d - adiff(brg(P, g.c), az) / 180 }))
    .sort((a, b) => b.sc - a.sc)[0];
  return c ? c.g.c : dest(P, az, d);
}
async function loop(P, L, turn, data) {
  const cands = data.green.filter(g => { const d = dist(P, g.c); return d > L * 0.1 && d < L * 0.45; });
  // Startrichtung: dahin, wo am meisten Grün liegt, dann mit „Andere Runde“ weiterdrehen
  let base = 0, bestS = -1;
  for (let a = 0; a < 360; a += 30) { const s = cands.filter(g => adiff(brg(P, g.c), a) < 50).reduce((t, g) => t + Math.min(g.size, 1000), 0); if (s > bestS) { bestS = s; base = a; } }
  base = (base + turn * 120) % 360;
  let f = 0.29, best = null;
  for (let tries = 0; tries < 3; tries++) {
    const w1 = pickVia(P, cands, base - 40, L * f), w2 = pickVia(P, cands, base + 50, L * f);
    const locs = [P, w1, w2, P].map((p, i) => ({ lat: +p[0].toFixed(6), lon: +p[1].toFixed(6), type: i === 0 || i === 3 ? 'break' : 'through' }));
    const j = await vpost('/route', { locations: locs, costing: 'pedestrian', costing_options: COST, directions_options: { units: 'kilometers', language: 'de-DE' } });
    const tr = j.trip, len = tr.summary.length * 1000;
    const shape = []; tr.legs.forEach(l => decode6(l.shape).forEach(p => shape.push(p)));
    if (!best || Math.abs(len - L) < Math.abs(best.len - L)) best = { len, time: tr.summary.time, shape };
    if (len > L * 0.7 && len < L * 1.35) break;
    f *= L / Math.max(200, len);
  }
  return best;
}
async function analyse(r, data) {
  // Wege: abseits der Straße, stark befahrene Straßen (Valhalla trace_attributes)
  let off = 0, total = 0; const busy = [];
  try {
    const st = Math.max(1, Math.ceil(r.shape.length / 1500)), shape = r.shape.filter((p, i) => i % st === 0 || i === r.shape.length - 1).map(p => ({ lat: p[0], lon: p[1] }));
    const j = await vpost('/trace_attributes', { shape, costing: 'pedestrian', costing_options: COST, shape_match: 'map_snap',
      filters: { attributes: ['edge.length', 'edge.use', 'edge.road_class', 'edge.names', 'edge.begin_shape_index', 'edge.end_shape_index', 'shape'], action: 'include' } });
    const pts = j.shape ? decode6(j.shape) : null;
    (j.edges || []).forEach(e => {
      const m = (e.length || 0) * 1000; total += m;
      if (/^(track|cycleway|mountain_bike|footway|steps|path|pedestrian|bridleway)$/.test(e.use || '')) off += m;
      if ((e.use === 'road' || !e.use) && /^(trunk|primary|secondary)$/.test(e.road_class || '')) {
        busy.push({ m, name: (e.names && e.names[0]) || '', seg: pts ? pts.slice(e.begin_shape_index, (e.end_shape_index || e.begin_shape_index) + 1) : null });
      }
    });
  } catch (e) { total = 0; }
  // Flächen: im Grünen, im Wald (Schatten) – Punkte alle ~25 m
  const samp = []; let acc = 0;
  for (let i = 1; i < r.shape.length; i++) { acc += dist(r.shape[i - 1], r.shape[i]); if (acc >= 25 || i === 1) { samp.push(r.shape[i]); acc = 0; } }
  let gIn = 0, sIn = 0;
  samp.forEach(p => { let g = false, s = false; for (const x of data.green) { if (inGreen(p, x)) { g = true; if (x.shade) s = true; if (s) break; } } if (g) gIn++; if (s) sIn++; });
  // Punkte an der Strecke
  const nearRoute = (ll, m) => { for (let i = 0; i < samp.length; i++) if (dist(ll, samp[i]) < m) return true; return false; };
  const lim = { water: 60, bin: 35, bags: 50, dogpark: 150 };
  const pois = data.pois.filter(p => nearRoute(p.ll, lim[p.k]));
  // ohne Wegdaten: Hauptstraßen in der Nähe der Strecke als Warnung
  if (!total) data.busy.forEach(b => { let m = 0; samp.forEach(p => { for (let i = 1; i < b.pts.length; i++) if (dist(p, b.pts[i]) < 25) { m += 25; break; } }); if (m >= 75) busy.push({ m, name: b.name, seg: null }); });
  const busyM = busy.reduce((t, b) => t + b.m, 0);
  return { green: samp.length ? Math.round(gIn / samp.length * 100) : 0, shade: samp.length ? Math.round(sIn / samp.length * 100) : 0,
    off: total ? Math.round(off / total * 100) : null, pois, busy, busyM, busyNames: [...new Set(busy.map(b => b.name).filter(Boolean))].slice(0, 2) };
}

// ---------- Karte ----------
function draw() {
  try {
    const r = G.res, empty = { type: 'FeatureCollection', features: [] };
    if (!map.getSource('gassi')) {
      map.addSource('gassi', { type: 'geojson', data: empty });
      map.addSource('gassi-pts', { type: 'geojson', data: empty });
      map.addLayer({ id: 'gassi-casing', type: 'line', source: 'gassi', filter: ['==', ['get', 'k'], 'r'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9 } });
      map.addLayer({ id: 'gassi-line', type: 'line', source: 'gassi', filter: ['==', ['get', 'k'], 'r'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1F7FDB', 'line-width': 5 } });
      map.addLayer({ id: 'gassi-busy', type: 'line', source: 'gassi', filter: ['==', ['get', 'k'], 'b'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#D32F2F', 'line-width': 6 } });
      map.addLayer({ id: 'gassi-pt', type: 'circle', source: 'gassi-pts', paint: { 'circle-color': ['get', 'c'], 'circle-radius': 7, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
    }
    if (!r || bar.hidden) { map.getSource('gassi').setData(empty); map.getSource('gassi-pts').setData(empty); return; }
    const line = { type: 'Feature', properties: { k: 'r' }, geometry: { type: 'LineString', coordinates: r.shape.map(p => [p[1], p[0]]) } };
    const busy = r.a.busy.filter(b => b.seg && b.seg.length > 1).map(b => ({ type: 'Feature', properties: { k: 'b' }, geometry: { type: 'LineString', coordinates: b.seg.map(p => [p[1], p[0]]) } }));
    map.getSource('gassi').setData({ type: 'FeatureCollection', features: [line, ...busy] });
    map.getSource('gassi-pts').setData({ type: 'FeatureCollection', features: r.a.pois.map(p => ({ type: 'Feature', properties: { c: PC[p.k] }, geometry: { type: 'Point', coordinates: [p.ll[1], p.ll[0]] } })) });
  } catch (e) {}
}
A.onStyle.push(() => setTimeout(() => { if (!bar.hidden) draw(); }, 60));
function fit() {
  const r = G.res; if (!r) return;
  let s = 90, n = -90, w = 180, e = -180; r.shape.forEach(p => { s = Math.min(s, p[0]); n = Math.max(n, p[0]); w = Math.min(w, p[1]); e = Math.max(e, p[1]); });
  const h = bar.getBoundingClientRect().height || 260;
  try { map.fitBounds([[w, s], [e, n]], { padding: { top: 70, left: 40, right: 40, bottom: Math.min(innerHeight * .55, h + 120) }, maxZoom: 16, duration: 600 }); } catch (x) {}
}

// ---------- Leiste ----------
function head() {
  return `<div class="gh"><span class="ms">pets</span><b>Gassi-Runde${G.o && G.o.name ? ' ab ' + esc(G.o.name) : ''}</b><button class="b3 x" data-g="close" aria-label="Schließen"><span class="ms">close</span></button></div>
    <div class="gt">${[20, 40, 60].map(m => `<button class="b3${G.mins === m ? ' on' : ''}" data-gm="${m}">${m} Min</button>`).join('')}</div>`;
}
function ui() {
  if (G.busy) { bar.innerHTML = head() + '<div class="wait"><span class="ms">progress_activity</span>Suche einen Rundweg durchs Grüne …</div>'; return; }
  if (!G.res) { bar.innerHTML = head() + `<div class="gl warn"><span class="ms">error</span><span>${esc(G.err || 'Hier ließ sich kein Rundweg berechnen.')}</span></div><div class="ga"><button class="b3 on" data-g="again"><span class="ms">refresh</span>Noch einmal</button></div>`; return; }
  const r = G.res, a = r.a, c = k => a.pois.filter(p => p.k === k).length;
  const lines = [];
  lines.push(`<div class="gl"><span class="ms">park</span><span><b>${a.green} %</b> im Grünen${a.off != null ? ` · <b>${a.off} %</b> abseits der Straße` : ''}</span></div>`);
  lines.push(`<div class="gl"><span class="ms">forest</span><span>Schatten: ${a.shade >= 40 ? 'viel Wald' : a.shade >= 15 ? 'teils Wald' : 'wenig Wald, eher sonnig'}</span></div>`);
  const pp = [c('water') && `${c('water')} ${c('water') === 1 ? 'Wasserstelle' : 'Wasserstellen'}`, c('bin') && `${c('bin')} Mülleimer`, c('bags') && `${c('bags')} Kotbeutel-Spender`, c('dogpark') && (c('dogpark') === 1 ? 'Hundewiese' : c('dogpark') + ' Hundewiesen')].filter(Boolean);
  lines.push(`<div class="gl"><span class="ms">water_drop</span><span>${pp.length ? pp.join(' · ') : 'Keine Wasserstelle oder Mülleimer eingetragen – Wasser und Beutel mitnehmen'}</span></div>`);
  if (a.busyM >= 50) lines.push(`<div class="gl warn"><span class="ms">warning</span><span>Achtung: etwa ${fmtM(a.busyM)} an stark befahrener Straße${a.busyNames.length ? ' (' + esc(a.busyNames.join(', ')) + ')' : ''} – dort an die kurze Leine, rot auf der Karte</span></div>`);
  bar.innerHTML = head() + `<div class="gs">${Math.round(r.time / 60)} min · ${fmtM(r.len)}</div>${lines.join('')}
    <div class="lg"><span><i style="background:#1F7FDB"></i>Runde</span>${a.busyM >= 50 ? '<span><i style="background:#D32F2F"></i>Hauptstraße</span>' : ''}<span><i style="background:${PC.water}"></i>Wasser</span><span><i style="background:${PC.bin}"></i>Mülleimer</span><span><i style="background:${PC.bags}"></i>Kotbeutel</span><span><i style="background:${PC.dogpark}"></i>Hundewiese</span></div>
    <div class="ga"><button class="b3 on" data-g="other"><span class="ms">autorenew</span>Andere Runde</button></div>
    <p class="muted" style="margin:8px 2px 0;font-size:12px">Wege und Flächen aus OpenStreetMap, Strecke: Valhalla (FOSSGIS). Leinenpflicht und Wildwechsel sind dort kaum eingetragen – bitte Schilder vor Ort beachten.</p>`;
}
async function run() {
  const my = ++G.req, o = G.o, P = [o.lat, o.lon], L = G.mins / 60 * 4.5 * 1000;
  G.busy = true; G.err = ''; ui();
  try {
    const rad = Math.min(2400, Math.max(800, L * 0.45)), key = P.map(v => v.toFixed(4)).join(',') + ':' + Math.round(rad / 200);
    if (G.dataKey !== key || !G.data) {
      G.data = await osm(o.lat, o.lon, rad); G.dataKey = key;
    }
    if (my !== G.req) return;
    const r = await loop(P, L, G.turn, G.data); if (my !== G.req) return;
    r.a = await analyse(r, G.data); if (my !== G.req) return;
    G.res = r;
  } catch (e) { if (my !== G.req) return; G.res = null; G.err = navigator.onLine === false ? 'Ohne Internet lässt sich keine Runde berechnen.' : 'Der Wege-Dienst antwortet gerade nicht – bitte gleich noch einmal versuchen.'; }
  G.busy = false; ui(); draw(); fit();
}
function start(o) {
  G.o = { lat: o.lat, lon: o.lon, name: o.name || '' }; G.turn = 0; G.res = null;
  A.closeCard(); bar.hidden = false; run();
}
function close() { G.req++; bar.hidden = true; G.res = null; draw(); }
bar.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.gm) { G.mins = +b.dataset.gm; G.turn = 0; run(); }
  else if (b.dataset.g === 'other') { G.turn++; run(); }
  else if (b.dataset.g === 'again') run();
  else if (b.dataset.g === 'close') close();
});
A.onBack.unshift(() => { if (!bar.hidden) { close(); return true; } return false; });
A.gassi = { start, close, get state() { return G; } };
})();
