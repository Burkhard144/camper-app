// Camper App – Navigation nach dem Vorbild der Reise-Navi:
// Route über Valhalla (FOSSGIS) mit den Maßen des aktiven Fahrzeugs, Abbiegehinweise, Sprachansagen, Neuberechnung
{
const A = window.App, { esc, store, toast, $ } = A, map = A.map;
const NATIVE = window.CamperBridge || null;
const VALHALLA = 'https://valhalla1.openstreetmap.de';
let R = null, dest = null, nav = null, destMk = null, muted = store.get('navMute', false), planReq = 0;

// ---------- Oberfläche ----------
document.head.insertAdjacentHTML('beforeend', `<style>
#navPlan{border-radius:20px;padding:12px 14px}
#navPlan h3{margin:0 0 2px;font-size:17px;font-weight:800;color:var(--deep);display:flex;align-items:center;gap:8px}
#navPlan .big{font-size:24px;font-weight:800;color:var(--ink);margin:4px 0 2px}
#navPlan .veh{display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--sub);margin:6px 0 2px}
#navPlan .veh button{border:0;background:none;color:var(--acc);font-weight:800;padding:6px;cursor:pointer;font-size:13.5px}
body.navmode #top,body.navmode #bar,body.navmode #sheet,body.navmode #card,body.navmode #hint{display:none!important}
body.navmode .maplibregl-ctrl-bottom-right{bottom:calc(var(--sb) + 112px)}
#navTop{position:fixed;left:8px;right:8px;top:calc(var(--st) + 8px);z-index:7;border-radius:22px;padding:10px 14px;display:flex;align-items:center;gap:12px;max-width:640px;margin:0 auto;background:linear-gradient(180deg,#2490EC,#155DA6);color:#fff;box-shadow:0 10px 26px rgba(21,93,166,.4),inset 0 1px 0 rgba(255,255,255,.35)}
#navTop .mi{font-size:56px;max-width:none;flex:none}
#navTop .d{font-size:30px;font-weight:800;line-height:1}
#navTop .t{font-size:16px;font-weight:700;line-height:1.2;margin-top:3px}
#navTop .s{font-size:13px;opacity:.85;margin-top:2px}
#navMsg{position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--st) + 112px);z-index:7;padding:8px 14px;border-radius:14px;font-weight:700;font-size:14px;max-width:calc(100% - 32px);text-align:center}
#navBot{position:fixed;left:8px;right:8px;bottom:calc(var(--sb) + 8px);z-index:7;border-radius:24px;padding:10px 12px;display:flex;align-items:center;gap:10px;max-width:640px;margin:0 auto}
#navBot .st{flex:1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));text-align:center}
#navBot .st b{display:block;font-size:20px;font-weight:800;color:var(--deep);line-height:1.1}
#navBot .st small{font-size:12px;color:var(--sub);font-weight:700}
#navBot .b3{width:50px;height:50px;display:grid;place-items:center;color:var(--acc);border-radius:16px;flex:none}
#navBot .b3.stop{background:linear-gradient(180deg,#ff8a80,#e53935);color:#fff;box-shadow:0 4px 0 #9a1b1b,0 8px 14px rgba(160,20,20,.3),inset 0 2px 0 rgba(255,255,255,.5)}
#navCenter{position:fixed;right:14px;bottom:calc(var(--sb) + 96px);z-index:7;padding:10px 14px;font-weight:800;color:var(--deep);display:flex;align-items:center;gap:6px}
.me.nav{width:46px;height:46px;border:0;border-radius:0;background:none;box-shadow:none}
</style>`);
const plan = document.createElement('div'); plan.id = 'navPlan'; plan.className = 'glass'; plan.hidden = true; $('#top').appendChild(plan);
document.body.insertAdjacentHTML('beforeend', `
<div id="navTop" hidden><span class="ms mi" id="nIcon">straight</span><div style="flex:1;min-width:0"><div class="d" id="nDist"></div><div class="t" id="nText"></div><div class="s" id="nStreet"></div></div></div>
<div id="navMsg" class="glass" hidden></div>
<button id="navCenter" class="b3" hidden><span class="ms">my_location</span>Zentrieren</button>
<div id="navBot" class="glass" hidden><button class="b3" id="nMute" aria-label="Sprachansagen an oder aus"><span class="ms"></span></button>
  <div class="st"><div><b id="nRem"></b><small>Rest</small></div><div><b id="nDur"></b><small>Fahrzeit</small></div><div><b id="nEta"></b><small>Ankunft</small></div></div>
  <button class="b3 stop" id="nStop" aria-label="Navigation beenden"><span class="ms">close</span></button></div>`);

// ---------- Hilfen ----------
function decode6(str) { let i = 0, lat = 0, lon = 0; const out = []; while (i < str.length) { let b, s = 0, r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); lat += (r & 1) ? ~(r >> 1) : (r >> 1); s = 0; r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); lon += (r & 1) ? ~(r >> 1) : (r >> 1); out.push([lon / 1e6, lat / 1e6]); } return out; }
const hav = (a, b) => A.km(a, b) * 1000;
const fmtDist = m => m < 950 ? (m < 100 ? Math.max(10, Math.round(m / 10) * 10) : Math.round(m / 50) * 50) + ' m' : (m < 9950 ? (m / 1000).toFixed(1).replace('.', ',') : Math.round(m / 1000)) + ' km';
const fmtDur = s => { const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
const fmtClock = s => new Date(Date.now() + s * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const spokenDist = m => m < 1000 ? Math.max(50, m < 300 ? Math.round(m / 50) * 50 : Math.round(m / 100) * 100) + ' Metern' : (m < 1200 ? 'einem Kilometer' : (m / 1000).toFixed(1).replace('.', ',').replace(',0', '') + ' Kilometern');
const bearing = (a, b) => { const r = Math.PI / 180, y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r), x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r); return (Math.atan2(y, x) / r + 360) % 360; };
const ICON = { 1: 'navigation', 2: 'turn_right', 3: 'turn_left', 4: 'sports_score', 5: 'sports_score', 6: 'sports_score', 7: 'straight', 8: 'straight', 9: 'turn_slight_right', 10: 'turn_right', 11: 'turn_sharp_right', 12: 'u_turn_right', 13: 'u_turn_left', 14: 'turn_sharp_left', 15: 'turn_left', 16: 'turn_slight_left', 17: 'straight', 18: 'ramp_right', 19: 'ramp_left', 20: 'ramp_right', 21: 'ramp_left', 22: 'straight', 23: 'fork_right', 24: 'fork_left', 25: 'merge', 26: 'roundabout_right', 27: 'roundabout_right', 28: 'directions_boat', 29: 'directions_boat', 37: 'merge', 38: 'merge' };

function say(t) {
  if (muted || !t) return;
  if (NATIVE && NATIVE.speak) { try { NATIVE.speak(t); return; } catch (e) {} }
  try { const u = new SpeechSynthesisUtterance(t); u.lang = 'de-DE'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
}

// ---------- Route berechnen (Valhalla) ----------
function costing() {
  const v = A.vehicle ? A.vehicle() : { type: 'womo', height: 3, width: 2.3, length: 7, weight: 3.5 };
  if (v.type === 'pkw') { const o = { use_tracks: 0 }; if (v.height) o.height = v.height; if (v.width) o.width = v.width; if (v.speed) o.top_speed = v.speed; return { costing: 'auto', opts: { auto: o } }; }
  if (v.type === 'rad') return { costing: 'bicycle', opts: { bicycle: { bicycle_type: 'Hybrid', use_roads: 0.3 } } };
  if (v.type === 'fuss') return { costing: 'pedestrian', opts: { pedestrian: {} } };
  const t = { height: v.height, width: v.width, length: v.length, weight: v.weight, axle_count: 2, hazmat: false };
  if (v.speed) t.top_speed = v.speed;
  if (v.weight <= 3.5) { t.hgv_no_access_penalty = 600; t.use_truck_route = 0; } else t.use_truck_route = 0.3;
  return { costing: 'truck', opts: { truck: t } };
}
async function request(from, to, heading) {
  const { costing: c, opts } = costing();
  const l0 = { lat: +from[1].toFixed(6), lon: +from[0].toFixed(6), type: 'break' };
  if (heading != null && isFinite(heading)) { l0.heading = Math.round(heading); l0.heading_tolerance = 45; }
  const body = { locations: [l0, { lat: +to.lat.toFixed(6), lon: +to.lon.toFixed(6), type: 'break' }], costing: c, costing_options: opts, directions_options: { language: 'de-DE', units: 'kilometers' } };
  const ctrl = new AbortController(), tm = setTimeout(() => ctrl.abort(), 45000);
  try {
    const r = await fetch(VALHALLA + '/route', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body), signal: ctrl.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error || !j.trip) throw new Error(j.error || ('Fehler ' + r.status));
    const leg = j.trip.legs[0], coords = decode6(leg.shape), cum = [0];
    for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + hav(coords[i - 1], coords[i]));
    return { coords, cum, total: cum[cum.length - 1], time: j.trip.summary.time, man: leg.maneuvers || [] };
  } finally { clearTimeout(tm); }
}
const errText = e => !navigator.onLine ? 'Kein Netz – die Route kann gerade nicht berechnet werden.'
  : e.name === 'AbortError' ? 'Der Routen-Server antwortet nicht. Bitte gleich noch einmal versuchen.'
  : e instanceof TypeError ? 'Routen-Server gerade nicht erreichbar. Bitte gleich noch einmal versuchen.'
  : /No path|No suitable edges|No route|Unable to find/i.test(e.message) ? 'Keine passende Route gefunden. Für dieses Fahrzeug ist das Ziel eventuell nicht erreichbar.'
  : 'Routen-Server meldet: ' + e.message;

function drawRoute() {
  const data = { type: 'Feature', geometry: { type: 'LineString', coordinates: R.coords }, properties: {} };
  const src = map.getSource('route');
  if (src) { src.setData(data); return; }
  map.addSource('route', { type: 'geojson', data });
  map.addLayer({ id: 'route-case', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#155DA6', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 5, 16, 15] } }, 'sel');
  map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#4DB0FA', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 3, 16, 10] } }, 'sel');
}
function clearRoute() {
  ['route-line', 'route-case'].forEach(id => { if (map.getLayer(id)) map.removeLayer(id); });
  if (map.getSource('route')) map.removeSource('route');
  if (destMk) { destMk.remove(); destMk = null; }
}
function fit() {
  if (!R) return; const b = new maplibregl.LngLatBounds(R.coords[0], R.coords[0]); R.coords.forEach(c => b.extend(c));
  map.fitBounds(b, { padding: { top: 230, bottom: 130, left: 40, right: 40 }, maxZoom: 15, duration: 800 });
}
function vehLine() {
  const v = A.vehicle ? A.vehicle() : null; if (!v) return '';
  const dims = v.type === 'womo' ? ` · ${Number(v.height).toFixed(2).replace('.', ',')} m hoch · ${Number(v.weight).toFixed(1).replace('.', ',')} t` : '';
  return `<div class="veh"><span class="ms" style="font-size:19px">${A.vehIcon(v)}</span><span style="flex:1">${esc(v.name)}${esc(dims)}</span>${A.vehicles().length > 1 ? '<button data-p="veh">Wechseln</button>' : '<button data-p="vehedit">Ändern</button>'}</div>`;
}
function showPlan(msg, isErr) {
  plan.hidden = false;
  if (msg) {
    plan.innerHTML = `<h3><span class="ms">route</span>${esc(dest ? dest.name : 'Route')}</h3><p style="margin:6px 0">${isErr ? '<span class="ms" style="color:#D32F2F;font-size:19px;vertical-align:-4px">error</span> ' : ''}${esc(msg)}</p>${vehLine()}
      <div class="btns">${isErr ? '<button class="b3 btn on" data-p="again"><span class="ms">refresh</span>Nochmal</button>' : ''}<button class="b3 btn" data-p="cancel">Abbrechen</button></div>`;
    return;
  }
  plan.innerHTML = `<h3><span class="ms">route</span>${esc(dest.name)}</h3><div class="big">${fmtDist(R.total)} · ${fmtDur(R.time)}</div><div class="muted">Ankunft etwa ${fmtClock(R.time)} Uhr</div>${vehLine()}
    <div class="btns"><button class="b3 btn on" data-p="go"><span class="ms">navigation</span>Los</button><button class="b3 btn" data-p="fit"><span class="ms">zoom_out_map</span>Übersicht</button><button class="b3 btn" data-p="cancel">Abbrechen</button></div>`;
}
plan.addEventListener('click', e => {
  const b = e.target.closest('[data-p]'); if (!b) return;
  const a = b.dataset.p;
  if (a === 'go') start();
  else if (a === 'fit') fit();
  else if (a === 'cancel') cancel();
  else if (a === 'again') A.routeTo(dest);
  else if (a === 'vehedit') A.tools.veh();
  else if (a === 'veh') { const vs = A.vehicles(), i = vs.findIndex(v => v.id === A.vehicle().id); A.setVehicle(vs[(i + 1) % vs.length].id); toast('Fahrzeug: ' + A.vehicle().name); A.routeTo(dest); }
});
function cancel() { planReq++; R = null; dest = null; clearRoute(); plan.hidden = true; }

A.routeTo = async pl => {
  const my = ++planReq;
  dest = { lat: pl.lat, lon: pl.lon, name: pl.name || 'Gewählter Punkt' };
  A.closeCard(); A.closeSheet();
  if (!destMk) { const el = document.createElement('div'); el.className = 'pin'; destMk = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -4] }); }
  destMk.setLngLat([dest.lon, dest.lat]).addTo(map);
  showPlan('Route wird berechnet …');
  if (!pl.name) fetch(`https://photon.komoot.io/reverse?lat=${pl.lat.toFixed(5)}&lon=${pl.lon.toFixed(5)}&lang=de`).then(r => r.json()).then(j => {
    const p = j.features && j.features[0] && j.features[0].properties; if (!p || my !== planReq) return;
    dest.name = [p.name || [p.street, p.housenumber].filter(Boolean).join(' '), p.city || p.town || p.village].filter(Boolean).join(', ') || dest.name;
    const h = plan.querySelector('h3'); if (h) h.innerHTML = `<span class="ms">route</span>${esc(dest.name)}`;
  }).catch(() => {});
  let from = A.me;
  if (!from) { try { from = await A.locate(false); } catch (e) { if (my === planReq) showPlan('Ohne deinen Standort kann ich keine Route berechnen. Bitte den Standort erlauben.', true); return; } }
  try {
    const r = await request(from, dest);
    if (my !== planReq) return;
    R = r; drawRoute(); fit(); showPlan();
  } catch (e) { if (my === planReq) showPlan(errText(e), true); }
};
A.tools.route = () => {
  if (R && !nav) { showPlan(); fit(); return; }
  A.pickOnMap('Tippe auf die Karte für dein Ziel – oder suche oben nach einem Ort', pl => A.routeTo(pl));
};

// ---------- Navigation ----------
function meArrow(on) {
  const mk = A.meMarker; if (!mk) return; const el = mk.getElement();
  el.classList.toggle('nav', on);
  el.innerHTML = on ? '<svg viewBox="0 0 46 46" width="46" height="46"><path d="M23 3 L38 40 L23 31 L8 40 Z" fill="#2490EC" stroke="#fff" stroke-width="3.2" stroke-linejoin="round"/></svg>' : '';
  if (!on) mk.setRotation(0);
}
function setMsg(t) { const m = $('#navMsg'); m.textContent = t || ''; m.hidden = !t; }
function updMute() { $('#nMute .ms').textContent = muted ? 'volume_off' : 'volume_up'; }
const TH = { womo: [55, 450], pkw: [45, 400], rad: [20, 120], fuss: [12, 50] };

function start() {
  if (!R) return;
  plan.hidden = true;
  nav = { along: 0, seg: 0, spoken: {}, off: 0, lastRe: 0, follow: true, lastPos: null, lastMi: -1, rerouting: false, type: A.vehicle ? A.vehicle().type : 'womo' };
  document.body.classList.add('navmode');
  ['#navTop', '#navBot'].forEach(s => $(s).hidden = false); updMute();
  if (NATIVE && NATIVE.keepOn) try { NATIVE.keepOn(true); } catch (e) {}
  meArrow(true);
  const m0 = R.man[0];
  updBanner(R.man[1] || m0, R.man[1] ? R.cum[R.man[1].begin_shape_index] : R.total);
  say('Los gehts. ' + ((m0 && (m0.verbal_pre_transition_instruction || m0.instruction)) || ''));
  nav.watch = navigator.geolocation.watchPosition(onPos, () => setMsg('Kein GPS-Signal'), { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  map.easeTo({ pitch: 50, zoom: 16.5, center: A.me || R.coords[0], duration: 800 });
}
function stop(arrived) {
  if (!nav) return;
  try { navigator.geolocation.clearWatch(nav.watch); } catch (e) {}
  nav = null;
  if (NATIVE && NATIVE.keepOn) try { NATIVE.keepOn(false); } catch (e) {}
  document.body.classList.remove('navmode');
  ['#navTop', '#navBot', '#navCenter'].forEach(s => $(s).hidden = true); setMsg('');
  meArrow(false);
  map.easeTo({ pitch: 0, bearing: 0, duration: 700 });
  if (arrived) toast('Ziel erreicht', 4000);
  cancel();
}
$('#nStop').addEventListener('click', () => stop(false));
$('#nMute').addEventListener('click', () => { muted = !muted; store.set('navMute', muted); updMute(); toast(muted ? 'Sprachansagen aus' : 'Sprachansagen an'); });
$('#navCenter').addEventListener('click', () => { if (!nav) return; nav.follow = true; $('#navCenter').hidden = true; if (nav.lastPos) follow(nav.lastPos); });
map.on('dragstart', () => { if (!nav) return; nav.follow = false; $('#navCenter').hidden = false; clearTimeout(nav.ft); nav.ft = setTimeout(() => { if (nav) { nav.follow = true; $('#navCenter').hidden = true; } }, 15000); });

function snap(pos) {
  const c = R.coords, n = c.length, k = Math.cos(pos.lat * Math.PI / 180) * 111320, ky = 111320;
  let best = { d: Infinity, i: nav.seg, along: nav.along };
  const lo = Math.max(0, nav.seg - 30), hi = Math.min(n - 2, nav.seg + 500);
  for (let i = lo; i <= hi; i++) {
    const ax = (c[i][0] - pos.lon) * k, ay = (c[i][1] - pos.lat) * ky, bx = (c[i + 1][0] - pos.lon) * k, by = (c[i + 1][1] - pos.lat) * ky;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 ? -(ax * dx + ay * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx, py = ay + t * dy, d = Math.hypot(px, py);
    if (d < best.d) best = { d, i, along: R.cum[i] + t * (R.cum[i + 1] - R.cum[i]) };
  }
  return best;
}
function follow(pos) {
  if (!nav || !nav.follow) return;
  const sp = pos.speed || 0, h = map.getContainer().clientHeight;
  const o = { center: [pos.lon, pos.lat], zoom: sp > 22 ? 15 : sp > 12 ? 16 : 17, pitch: 50, duration: 900, offset: [0, Math.round(h * 0.2)] };
  if (sp > 1.5 && pos.heading != null && isFinite(pos.heading)) o.bearing = pos.heading;
  map.easeTo(o);
}
function updBanner(m, dm) {
  if (!m) return;
  $('#nIcon').textContent = ICON[m.type] || 'straight';
  $('#nDist').textContent = fmtDist(dm);
  const street = (m.street_names || m.begin_street_names || []).join(' / ');
  $('#nText').textContent = m.instruction || '';
  $('#nStreet').textContent = street && !(m.instruction || '').includes(street) ? street : '';
}
async function reroute(pos) {
  if (!nav || nav.rerouting) return;
  nav.rerouting = true; nav.lastRe = Date.now();
  if (!navigator.onLine) { setMsg('Abseits der Route – kein Netz für eine Neuberechnung'); nav.rerouting = false; return; }
  say('Route wird neu berechnet.'); setMsg('Route wird neu berechnet …');
  try {
    const r = await request([pos.lon, pos.lat], dest, (pos.speed || 0) > 2 ? pos.heading : null);
    if (!nav) return;
    R = r; drawRoute(); Object.assign(nav, { along: 0, seg: 0, spoken: {}, off: 0, lastMi: -1 }); setMsg('');
  } catch (e) { if (nav) setMsg(errText(e)); }
  finally { if (nav) nav.rerouting = false; }
}
function onPos(p) {
  if (!nav || !R) return;
  const pos = { lon: p.coords.longitude, lat: p.coords.latitude, acc: p.coords.accuracy || 20, speed: p.coords.speed, heading: p.coords.heading, t: p.timestamp || Date.now() };
  const lp = nav.lastPos;
  if (lp) {
    const d = hav([lp.lon, lp.lat], [pos.lon, pos.lat]), dt = Math.max(0.5, (pos.t - lp.t) / 1000);
    if (pos.speed == null || isNaN(pos.speed)) pos.speed = Math.min(45, d / dt);
    if (pos.heading == null || isNaN(pos.heading)) pos.heading = d > 4 ? bearing(lp, pos) : lp.heading;
  }
  nav.lastPos = pos;
  A.setMe([pos.lon, pos.lat]);
  if (A.meMarker && pos.heading != null && isFinite(pos.heading)) A.meMarker.setRotation(pos.heading);
  follow(pos);
  if (nav.rerouting) return;
  if (!/Neuberechnung|neu berechnet/.test($('#navMsg').textContent)) setMsg('');

  const sn = snap(pos), offLim = Math.max(45, Math.min(120, pos.acc * 1.5 + 20));
  if (sn.d > offLim) { nav.off++; if (nav.off >= 3 && Date.now() - nav.lastRe > 12000) { reroute(pos); return; } }
  else { nav.off = 0; nav.seg = sn.i; nav.along = Math.max(nav.along - 30, sn.along); }

  const rem = Math.max(0, R.total - nav.along);
  if (rem < 30 || (rem < 80 && hav([pos.lon, pos.lat], [dest.lon, dest.lat]) < 40)) { if (!nav.spoken.dest) say('Du hast dein Ziel erreicht.'); stop(true); return; }

  let mi = -1; for (let k = 1; k < R.man.length; k++) { if (R.cum[R.man[k].begin_shape_index] > nav.along + 3) { mi = k; break; } }
  const m = R.man[mi > 0 ? mi : R.man.length - 1];
  const dm = Math.max(0, R.cum[m.begin_shape_index] - nav.along);
  updBanner(m, dm);

  const [preMin, alertMin] = TH[nav.type] || TH.womo;
  const sp = pos.speed || 0, pre = Math.max(preMin, sp * 9), alertD = Math.max(alertMin, sp * 25), dmE = dm - sp * 1.5, key = mi + ':' + m.begin_shape_index;
  // nach einem Abbiegen: wie lange es geradeaus geht
  if (mi !== nav.lastMi) {
    const prev = R.man[mi - 1];
    if (nav.lastMi !== -1 && prev && prev.verbal_post_transition_instruction && dm > alertD * 2) say(prev.verbal_post_transition_instruction);
    nav.lastMi = mi;
  }
  if (dmE <= pre && !nav.spoken[key + 'p']) { nav.spoken[key + 'p'] = nav.spoken[key + 'a'] = 1; if (m.type >= 4 && m.type <= 6) nav.spoken.dest = 1; say(m.verbal_pre_transition_instruction || m.instruction); }
  else if (dmE <= alertD && dmE > pre * 1.6 && !nav.spoken[key + 'a']) { nav.spoken[key + 'a'] = 1; say('In ' + spokenDist(dm) + ': ' + (m.verbal_transition_alert_instruction || m.verbal_pre_transition_instruction || m.instruction)); }

  const remT = R.time * (rem / R.total);
  $('#nRem').textContent = fmtDist(rem); $('#nDur').textContent = fmtDur(remT); $('#nEta').textContent = fmtClock(remT);
}

// Zurück-Taste: während der Fahrt nicht versehentlich beenden; Planung schließt sie
A.onBack.unshift(() => {
  if (nav) { toast('Zum Beenden auf das rote × tippen'); return true; }
  if (!plan.hidden) { cancel(); return true; }
  return false;
});
A.mapTap = () => !!nav;
}
