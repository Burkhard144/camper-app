// Camper App – Platz-Check in der Ort-Karte: ein Knopf, vier Prüfungen mit Ampel
//  • Zufahrt: die letzten 3 km der Anfahrt (Route über Valhalla) gegen OpenStreetMap geprüft – Gewicht, Höhe, Breite,
//    Länge, Lkw-/Wohnmobil-Verbote, enge Straßen, Steigung, unbefestigte Wege; bei Sperre: gibt es eine Ausweichstrecke?
//  • Nacht: Frost, Sturmböen, Gewitter, Starkregen, Schnee, Tropennacht (Open-Meteo) und amtliche DWD-Warnungen (Bright Sky)
//  • Gelände: Neigung aus dem Höhenmodell (AWS Terrain Tiles, ca. 30 m genau) – grober Hinweis auf Hanglage
//  • Lärm: der Lärm-Check aus „Rund um den Ort“
(() => {
const A = window.App, { $, esc, toast } = A, map = A.map;
if (!map) return;
const COL = ['#1F7FDB', '#E65100', '#D32F2F'];
const VBASE = 'https://valhalla1.openstreetmap.de';
const f1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
const mTxt = m => m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${f1(m / 1000)} km`;
const veh = () => { const v = A.vehicle ? A.vehicle() : null; return { h: +(v && v.height) || 3.1, w: +(v && v.width) || 2.3, l: +(v && v.length) || 8, t: +(v && v.weight) || 4.1, name: (v && v.name) || 'Fahrzeug' }; };
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung')), ms))]);
const getJ = async (u, ms = 20000) => { const r = await withTimeout(fetch(u), ms); if (!r.ok) throw new Error('Fehler ' + r.status); return r.json(); };
const cache = new Map();
const memo = (key, fn) => { if (cache.has(key)) return cache.get(key); const p = fn(); cache.set(key, p); p.catch(() => cache.delete(key)); return p; };
const kk = o => `${(+o.lat).toFixed(5)},${(+o.lon).toFixed(5)}`;
// Entfernung in Metern (flach, für kurze Strecken genau genug)
const dm = (a, b) => { const cx = Math.cos(a[0] * Math.PI / 180) * 111320; return Math.hypot((b[1] - a[1]) * cx, (b[0] - a[0]) * 110540); };

// ---------- Zufahrt ----------
function decode6(s) { let i = 0, la = 0, lo = 0; const out = []; while (i < s.length) { let b, sh = 0, r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); la += (r & 1) ? ~(r >> 1) : (r >> 1); sh = 0; r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lo += (r & 1) ? ~(r >> 1) : (r >> 1); out.push([la / 1e6, lo / 1e6]); } return out; }
async function vRoute(from, to, costing, opts) {
  const body = { locations: [{ lat: +from[0].toFixed(6), lon: +from[1].toFixed(6) }, { lat: +to[0].toFixed(6), lon: +to[1].toFixed(6) }], costing, directions_options: { units: 'kilometers', language: 'de-DE' } };
  if (opts) body.costing_options = opts;
  const r = await withTimeout(fetch(VBASE + '/route', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }), 30000);
  const j = await r.json(); if (!r.ok || j.error || !j.trip) throw new Error(j.error || ('Fehler ' + r.status));
  return { pts: j.trip.legs.flatMap(l => decode6(l.shape)), km: j.trip.summary.length };
}
// letzte ~3 km der Route, mit Abstand jedes Punktes zum Ziel entlang der Strecke
function tail(pts, maxM = 3000) {
  const out = [{ p: pts[pts.length - 1], d: 0 }]; let d = 0;
  for (let i = pts.length - 2; i >= 0 && d < maxM; i--) { d += dm(pts[i], pts[i + 1]); out.unshift({ p: pts[i], d }); }
  return out;
}
const num = v => { const m = String(v || '').replace(',', '.').match(/[\d.]+/); return m ? +m[0] : NaN; };
function lenM(v) { v = String(v || '').trim(); if (!v || /none|default|unsigned|below_default/i.test(v)) return NaN; const ft = v.match(/(\d+)\s*'\s*(?:(\d+)\s*")?/); if (ft) return (+ft[1] * 12 + (+ft[2] || 0)) * 0.0254; return num(v); }
function wtT(v) { v = String(v || '').trim(); if (!v || /none|default/i.test(v)) return NaN; const n = num(v); if (!isFinite(n)) return NaN; return /kg/i.test(v) ? n / 1000 : /lbs?|st\b/i.test(v) ? n * 0.000454 : n; }
const UNPAVED = /^(unpaved|gravel|fine_gravel|dirt|earth|ground|grass|sand|mud|pebblestone|woodchips|grass_paver)$/;
function judge(t, V) {
  const out = [], add = (lv, ic, text) => out.push({ lv, ic, text });
  const mh = Math.min(lenM(t.maxheight), lenM(t['maxheight:physical']));
  if (isFinite(mh)) { if (mh < V.h) add(2, 'height', `Durchfahrtshöhe ${f1(mh)} m – dein Wohnmobil ist ${f1(V.h)} m hoch`); else if (mh < V.h + 0.3) add(1, 'height', `Durchfahrtshöhe ${f1(mh)} m – knapp`); }
  const mw = wtT(t.maxweight);
  if (isFinite(mw) && mw < V.t) add(2, 'weight', `Gewichtsgrenze ${f1(mw)} t – dein Wohnmobil wiegt ${f1(V.t)} t`);
  const mwh = wtT(t['maxweight:hgv']);
  if (isFinite(mwh) && mwh < V.t && !(isFinite(mw) && mw < V.t)) add(1, 'weight', `Gewichtsgrenze ${f1(mwh)} t für Lkw – kann auch für Wohnmobile über 3,5 t gelten`);
  if (V.t > 3.5 && /^(no)$/.test(t.hgv || '')) add(1, 'local_shipping', 'Lkw-Verbot – gilt in Deutschland meist auch für Wohnmobile über 3,5 t');
  if (V.t > 3.5 && /^(destination|delivery)$/.test(t.hgv || '')) add(0, 'local_shipping', 'Lkw-Verbot, Anlieger frei – zum Platz meist erlaubt');
  const acc = t.motorhome || t.motor_vehicle || t.vehicle || t.access || '';
  if (/^(no)$/.test(acc)) add(2, 'block', t.motorhome === 'no' ? 'Verbot für Wohnmobile' : 'Durchfahrt verboten');
  else if (/^(private)$/.test(acc)) add(1, 'lock', 'Privatweg');
  else if (/^(agricultural|forestry)$/.test(acc)) add(2, 'agriculture', 'nur Land- oder Forstwirtschaft');
  const mx = lenM(t.maxwidth);
  if (isFinite(mx)) { if (mx < V.w) add(2, 'width', `Breitenbegrenzung ${f1(mx)} m – dein Wohnmobil ist ${f1(V.w)} m breit`); else if (mx < V.w + 0.3) add(1, 'width', `Breitenbegrenzung ${f1(mx)} m – knapp`); }
  const ml = lenM(t.maxlength);
  if (isFinite(ml) && ml < V.l) add(2, 'straighten', `Längenbegrenzung ${f1(ml)} m – dein Wohnmobil ist ${f1(V.l)} m lang`);
  const rw = lenM(t.width || t['width:carriageway']);
  if (isFinite(rw) && rw > 0) { if (rw < V.w + 0.4) add(2, 'swap_horiz', `sehr enge Straße (${f1(rw)} m breit)`); else if (rw < 3.2) add(1, 'swap_horiz', `enge Straße (${f1(rw)} m) – Gegenverkehr schwierig`); }
  const inc = num(String(t.incline || '').replace(/^-/, ''));
  if (/%/.test(t.incline || '') && isFinite(inc)) { if (inc >= 18) add(2, 'trending_up', `sehr steil (${Math.round(inc)} %)`); else if (inc >= 12) add(1, 'trending_up', `steil (${Math.round(inc)} %)`); }
  if (t.highway === 'track' || UNPAVED.test(t.surface || '')) {
    const soft = /^(grass|mud|sand|earth|dirt|ground)$/.test(t.surface || '') || /^grade[45]$/.test(t.tracktype || '');
    add(1, 'landscape', soft ? 'unbefestigter Weg (Erde/Wiese) – bei Nässe heikel' : `unbefestigter Weg${t.surface ? ' (' + ({ gravel: 'Schotter', fine_gravel: 'Splitt', compacted: 'verdichtet', pebblestone: 'Kies', unpaved: 'unbefestigt' }[t.surface] || t.surface) + ')' : ''}`);
  }
  if (/^(bad|very_bad|horrible|very_horrible|impassable)$/.test(t.smoothness || '')) add(1, 'warning', 'schlechter Straßenzustand');
  return out;
}
async function checkAccess(o) {
  const me = A.me, V = veh();
  let from = me ? [me[1], me[0]] : null, fromTxt = 'von deinem Standort';
  if (!from) { const c = map.getCenter(); from = [c.lat, c.lng]; fromTxt = 'von der Kartenmitte'; }
  const to = [+o.lat, +o.lon];
  if (dm(from, to) < 250) return { lv: 0, head: 'Du bist schon da', rows: [], note: 'Für die Zufahrt brauche ich einen Startpunkt, der weiter weg liegt.' };
  return memo(`acc|${kk(o)}|${from[0].toFixed(2)},${from[1].toFixed(2)}|${V.h},${V.t},${V.w},${V.l}`, async () => {
    const rt = await vRoute(from, to, 'auto');
    const tl = tail(rt.pts), step = [];
    let last = null; tl.forEach(x => { if (!last || dm(last.p, x.p) >= 50 || x === tl[tl.length - 1]) { step.push(x); last = x; } });
    const line = step.slice(-90).map(x => `${x.p[0].toFixed(6)},${x.p[1].toFixed(6)}`).join(',');
    const q = `[out:json][timeout:25];way(around:12,${line})[highway];out tags geom;node(around:6,${line})[~"^(maxheight|maxweight|barrier)$"~"."];out tags;`;
    const j = await A.overpass(q), rows = [];
    // Abstand eines Punktes zur Anfahrt (zu den Teilstrecken, nicht nur zu den Routenpunkten) und Entfernung bis zum Platz
    const near = p => {
      let bd = Infinity, ba = 0; const cx = Math.cos(p[0] * Math.PI / 180) * 111320, xy = q => [(q[1] - p[1]) * cx, (q[0] - p[0]) * 110540];
      for (let i = 1; i < step.length; i++) {
        const A1 = xy(step[i - 1].p), B1 = xy(step[i].p), dx = B1[0] - A1[0], dy = B1[1] - A1[1], l2 = dx * dx + dy * dy;
        const t = l2 ? Math.max(0, Math.min(1, -(A1[0] * dx + A1[1] * dy) / l2)) : 0, d = Math.hypot(A1[0] + t * dx, A1[1] + t * dy);
        if (d < bd) { bd = d; ba = step[i - 1].d + (step[i].d - step[i - 1].d) * t; }
      }
      return { d: bd, along: ba };
    };
    for (const e of j.elements || []) {
      const t = e.tags || {}; let along;
      if (e.type === 'way') {
        const g = (e.geometry || []).map(x => [x.lat, x.lon]); if (g.length < 2) continue;
        let on = 0, tot = 0, al = Infinity;
        for (let i = 1; i < g.length; i++) { const s = dm(g[i - 1], g[i]); tot += s; const a = near(g[i - 1]), b = near(g[i]); if (a.d < 15 && b.d < 15) { on += s; al = Math.min(al, a.along, b.along); } }
        if (on < Math.min(40, tot * 0.6)) continue;   // nur Wege, die wirklich auf der Anfahrt liegen (keine Querstraßen)
        along = al;
      } else {
        if (t.barrier && t.barrier !== 'height_restrictor' && !t.maxheight && !t.maxweight) continue;
        const n = near([e.lat, e.lon]); if (n.d > 10) continue; along = n.along;
        if (t.barrier === 'height_restrictor' && !t.maxheight) rows.push({ lv: 1, ic: 'height', text: 'Höhenbegrenzer (Höhe nicht eingetragen)', along });
      }
      judge(t, V).forEach(r => rows.push({ ...r, along }));
    }
    // gleiche Hinweise nur einmal (der nächste zum Platz)
    const seen = new Map(); rows.sort((a, b) => a.along - b.along).forEach(r => { if (!seen.has(r.text)) seen.set(r.text, r); });
    const list = [...seen.values()].sort((a, b) => b.lv - a.lv || a.along - b.along);
    const lv = list.reduce((m, r) => Math.max(m, r.lv), 0);
    let note = `Geprüft: die letzten ${mTxt(Math.min(3000, tl[0].d))} der Anfahrt ${fromTxt} (${f1(rt.km)} km), Daten von OpenStreetMap.`;
    if (lv === 2) {
      try { const tr = await vRoute(from, to, 'truck', { truck: { height: V.h, width: V.w, length: V.l, weight: V.t, axle_count: 2, hazmat: false } });
        note += ` Mit deinen Maßen gibt es eine andere Anfahrt (${f1(tr.km)} km${tr.km > rt.km + 0.5 ? ', ' + f1(tr.km - rt.km) + ' km länger' : ''}) – das Navi nimmt sie, wenn dein Fahrzeug eingetragen ist.`;
      } catch (er) { note += ' Mit deinen Maßen wurde keine andere Anfahrt gefunden – vorher beim Platz nachfragen.'; }
    }
    return { lv, head: ['Zufahrt passt', 'Zufahrt mit Hinweisen', 'Achtung bei der Zufahrt'][lv], rows: list.map(r => ({ ...r, text: r.text + (r.along > 30 ? ` · ${mTxt(r.along)} vor dem Platz` : ' · direkt am Platz') })), note };
  });
}

// ---------- Nacht ----------
async function checkNight(o) {
  return memo(`night|${(+o.lat).toFixed(2)},${(+o.lon).toFixed(2)}|${new Date().getHours()}`, async () => {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${(+o.lat).toFixed(3)}&longitude=${(+o.lon).toFixed(3)}&hourly=temperature_2m,wind_gusts_10m,precipitation,weather_code&timezone=auto&forecast_days=2&wind_speed_unit=kmh`;
    const [w, al] = await Promise.all([getJ(u), getJ(`https://api.brightsky.dev/alerts?lat=${(+o.lat).toFixed(4)}&lon=${(+o.lon).toFixed(4)}&tz=Europe/Berlin`, 12000).catch(() => null)]);
    const H = w.hourly, off = w.utc_offset_seconds || 0, now = new Date(Date.now() + off * 1000);
    const iso = d => d.toISOString().slice(0, 13), day = d => d.toISOString().slice(0, 10);
    const h = now.getUTCHours(); let start, end;
    if (h < 9) { start = iso(now); end = `${day(now)}T09`; }
    else { const s18 = `${day(now)}T18`; start = iso(now) > s18 ? iso(now) : s18; end = `${day(new Date(now.getTime() + 86400000))}T09`; }
    const idx = H.time.map((t, i) => [t.slice(0, 13), i]).filter(([t]) => t >= start && t <= end).map(([, i]) => i);
    if (!idx.length) throw new Error('keine Vorhersage');
    const T = idx.map(i => H.temperature_2m[i]), G = idx.map(i => H.wind_gusts_10m[i]), P = idx.map(i => H.precipitation[i] || 0), C = idx.map(i => H.weather_code[i]);
    const tMin = Math.min(...T), gMax = Math.max(...G), pSum = P.reduce((a, b) => a + b, 0), pMax = Math.max(...P);
    const rows = [], add = (lv, ic, text) => rows.push({ lv, ic, text });
    if (tMin <= 0) add(2, 'ac_unit', `Frost bis ${f1(tMin)} °C – Wasser ablassen oder Heizung/Frostwächter an`);
    else if (tMin <= 3) add(1, 'ac_unit', `kühl, bis ${f1(tMin)} °C – bei klarer Nacht Bodenfrost möglich`);
    else if (tMin >= 20) add(1, 'thermostat', `Tropennacht, nicht unter ${f1(tMin)} °C`);
    else add(0, 'thermostat', `Tiefstwert ${f1(tMin)} °C`);
    if (gMax >= 70) add(2, 'air', `Sturmböen bis ${Math.round(gMax)} km/h – Markise einfahren, nicht unter Bäumen stehen`);
    else if (gMax >= 50) add(1, 'air', `Böen bis ${Math.round(gMax)} km/h – Markise einfahren`);
    else add(0, 'air', `wenig Wind (Böen bis ${Math.round(gMax)} km/h)`);
    if (C.some(c => c >= 95)) add(2, 'thunderstorm', 'Gewitter möglich – nicht unter Bäumen stehen, Markise einfahren');
    if (C.some(c => (c >= 71 && c <= 77) || c === 85 || c === 86)) add(1, 'weather_snowy', 'Schneefall möglich');
    if (pSum >= 20 || pMax >= 8) add(2, 'rainy', `Starkregen (${Math.round(pSum)} mm) – Wiese kann aufweichen`);
    else if (pSum >= 5) add(1, 'rainy', `Regen (${Math.round(pSum)} mm) – auf Wiese Vorsicht`);
    else if (pSum >= 0.5) add(0, 'rainy', `etwas Regen (${f1(pSum)} mm)`);
    else add(0, 'nights_stay', 'trocken');
    const st = new Date(`${start}:00:00Z`).getTime() - off * 1000, en = new Date(`${end}:00:00Z`).getTime() - off * 1000;
    ((al && al.alerts) || []).forEach(a => {
      const ef = Date.parse(a.effective || a.onset || 0), ex = Date.parse(a.expires || 0);
      if (ex && ex < st) return; if (ef && ef > en) return;
      const lv = /extreme|severe/i.test(a.severity || '') ? 2 : 1;
      add(lv, 'warning', `Amtliche Warnung: ${a.headline_de || a.event_de || 'Wetterwarnung'}`);
    });
    rows.sort((a, b) => b.lv - a.lv);
    const lv = rows.reduce((m, r) => Math.max(m, r.lv), 0);
    return { lv, head: ['Ruhige Nacht', 'Nacht mit Hinweisen', 'Achtung in der Nacht'][lv], rows,
      note: `Zeitraum ${start.slice(11)}:00 bis ${end.slice(11)}:00 Uhr Ortszeit. Vorhersage: Open-Meteo${al && al.alerts ? ', Warnungen: Deutscher Wetterdienst' : ''}.` };
  });
}

// ---------- Gelände (Hanglage) ----------
const TILES = new Map();
function tileData(z, x, y) {
  const k = `${z}/${x}/${y}`; if (TILES.has(k)) return TILES.get(k);
  const p = new Promise((res, rej) => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); res(g.getImageData(0, 0, 256, 256).data); } catch (e) { rej(e); } };
    im.onerror = () => rej(new Error('Höhendaten nicht erreichbar'));
    im.src = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${k}.png`;
  });
  TILES.set(k, p); p.catch(() => TILES.delete(k)); return p;
}
async function elev(lat, lon, z = 15) {
  const n = 2 ** z, xf = (lon + 180) / 360 * n * 256, s = Math.sin(lat * Math.PI / 180), yf = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n * 256;
  const px = xf - 0.5, py = yf - 0.5, x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0;
  const at = async (X, Y) => { const d = await tileData(z, Math.floor(X / 256), Math.floor(Y / 256)), i = (((Y % 256) + 256) % 256 * 256 + ((X % 256) + 256) % 256) * 4; return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768; };
  const [a, b, c, d] = await Promise.all([at(x0, y0), at(x0 + 1, y0), at(x0, y0 + 1), at(x0 + 1, y0 + 1)]);
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
}
async function checkSlope(o) {
  return memo(`slope|${kk(o)}`, async () => {
    const la = +o.lat, lo = +o.lon, D = 20, dLa = D / 110540, dLo = D / (111320 * Math.cos(la * Math.PI / 180));
    const [n, s, e, w, c] = await Promise.all([elev(la + dLa, lo), elev(la - dLa, lo), elev(la, lo + dLo), elev(la, lo - dLo), elev(la, lo)]);
    const gx = (e - w) / (2 * D), gy = (n - s) / (2 * D), pc = Math.hypot(gx, gy) * 100;
    const dir = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'][Math.round(((Math.atan2(-gx, -gy) * 180 / Math.PI) + 360) % 360 / 45) % 8];
    const lv = pc < 2 ? 0 : pc < 6 ? 1 : 2, p = Math.round(pc);
    const rows = [{ lv, ic: 'landscape', text: lv === 0 ? `eben (ca. ${Math.max(0, p)} %)` : lv === 1 ? `leicht schräg (ca. ${p} %), fällt nach ${dir} ab – Auffahrkeile bereitlegen` : `deutlich am Hang (ca. ${p} %), fällt nach ${dir} ab – Keile reichen evtl. nicht` },
      { lv: 0, ic: 'altitude', text: `Höhe ca. ${Math.round(c)} m über dem Meer` }];
    return { lv, head: ['Gelände eben', 'Gelände leicht schräg', 'Gelände am Hang'][lv], rows,
      note: 'Grobe Schätzung aus dem Höhenmodell (etwa 30 m genau). Befestigte Stellplätze sind oft ebener als angezeigt, Wiesen am Hang eher nicht.' };
  });
}
async function checkNoise(o) {
  const r = await A.noiseCheck({ lat: o.lat, lon: o.lon });
  const lv = r.rows.length ? r.lv : 0;
  return { lv, head: r.rows.length ? ['Eher ruhig', 'Etwas Geräusch möglich', 'Eher laut'][lv] : 'Ruhig',
    rows: r.rows.map(x => ({ lv: x.lv, ic: x.ic, text: `${x.name} · ${mTxt(x.d)} – ${x.txt}` })), note: 'Schätzung nach Luftlinie aus OpenStreetMap.' };
}
A.checkAccess = checkAccess; A.checkNight = checkNight; A.checkSlope = checkSlope; A.checkNoise = checkNoise;

// ---------- Anzeige in der Ort-Karte ----------
document.head.insertAdjacentHTML('beforeend', `<style>
.pcbtn{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;margin:10px 0 2px;padding:10px;border-radius:14px;font-weight:800;font-size:15px;color:#fff}
.pcbtn .ms{font-size:21px}
.pcres{margin:10px 0 2px;display:flex;flex-direction:column;gap:8px}
.pcrow{border-radius:14px;background:rgba(255,255,255,.75);border:1px solid #fff;box-shadow:0 2px 8px rgba(21,93,166,.1);overflow:hidden}
.pcrow>button{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer}
.pcrow .pi{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;flex:none;background:#9db3c9}
.pcrow .pi .ms{font-size:20px}
.pcrow .pt{flex:1;min-width:0}
.pcrow .pt b{display:block;font-size:14.5px;color:var(--deep)}
.pcrow .pt small{display:block;font-size:12.5px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pcrow .pv{font-size:20px;color:var(--acc);transition:transform .2s}
.pcrow.open .pv{transform:rotate(180deg)}
.pcrow .pd{display:none;padding:0 12px 10px 56px}
.pcrow.open .pd{display:block}
.pcrow .pd div{display:flex;gap:6px;align-items:flex-start;font-size:13.5px;margin:4px 0;color:var(--deep)}
.pcrow .pd div .ms{font-size:18px;flex:none}
.pcrow .pd p{margin:6px 0 0;font-size:12px;color:var(--sub);line-height:1.4}
.pcrow.ld .pi{animation:pcP 1s ease-in-out infinite}
@keyframes pcP{50%{opacity:.4}}
</style>`);
const CHECKS = [['acc', 'route', 'Zufahrt', checkAccess], ['night', 'bedtime', 'Nacht', checkNight], ['slope', 'landscape', 'Gelände', checkSlope], ['noise', 'hearing', 'Lärm', checkNoise]];
A.pcButton = (body, pl) => {
  const glance = body.querySelector('.glance'); if (!glance) return;
  glance.insertAdjacentHTML('beforeend', `<button class="b3 on pcbtn" data-pc><span class="ms">fact_check</span>Platz-Check: Zufahrt · Nacht · Gelände · Lärm</button><div class="pcres" hidden></div>`);
  // schon geprüft? dann gleich zeigen
  if (cache.has(`slope|${kk(pl)}`)) run(body, pl);
};
function rowHtml(k, ic, t) { return `<div class="pcrow ld" data-pck="${k}"><button aria-expanded="false"><span class="pi"><span class="ms">${ic}</span></span><span class="pt"><b>${t}</b><small>wird geprüft …</small></span><span class="ms pv">expand_more</span></button><div class="pd"></div></div>`; }
function run(body, pl) {
  const box = body.querySelector('.pcres'), btn = body.querySelector('[data-pc]'); if (!box) return;
  box.hidden = false; if (btn) btn.hidden = true;
  box.innerHTML = CHECKS.map(([k, ic, t]) => rowHtml(k, ic, t)).join('');
  CHECKS.forEach(async ([k, , t, fn]) => {
    const row = box.querySelector(`[data-pck="${k}"]`);
    try {
      const r = await fn({ lat: pl.lat, lon: pl.lon, name: pl.name });
      if (!row.isConnected) return;
      row.classList.remove('ld'); row.querySelector('.pi').style.background = COL[r.lv];
      row.querySelector('.pt').innerHTML = `<b>${esc(r.head)}</b><small>${esc((r.rows.find(x => x.lv === r.lv) || r.rows[0] || { text: '' }).text)}</small>`;
      row.querySelector('.pd').innerHTML = r.rows.map(x => `<div><span class="ms" style="color:${COL[x.lv]}">${x.ic}</span><span>${esc(x.text)}</span></div>`).join('') + (r.note ? `<p>${esc(r.note)}</p>` : '');
    } catch (e) {
      if (!row.isConnected) return;
      row.classList.remove('ld');
      row.querySelector('.pt').innerHTML = `<b>${t}: nicht prüfbar</b><small>${esc(e.message === 'Zeitüberschreitung' ? 'Server antwortet nicht – später noch einmal' : 'Daten gerade nicht erreichbar')}</small>`;
    }
  });
}
$('#card').addEventListener('click', e => {
  if (e.target.closest('[data-pc]')) { const body = $('#card .body'), pl = A.cardPlace; if (body && pl) run(body, pl); return; }
  const r = e.target.closest('.pcrow>button'); if (r) { const row = r.parentNode; row.classList.toggle('open'); r.setAttribute('aria-expanded', row.classList.contains('open')); }
});
})();
