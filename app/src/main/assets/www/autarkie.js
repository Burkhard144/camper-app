// Camper App – Autarkie-Rechner: Wie lange kann ich hier stehen?
//  Frischwasser, Abwasser, Toilette, Gas und Batterie mit Füllstand und Verbrauch pro Tag → Tage bis zum ersten Engpass,
//  dazu die nächste Ver- und Entsorgung, Wasserstelle und Gas (LPG / Flaschentausch) in der Nähe (OpenStreetMap).
//  Später können Sensoren die Füllstände liefern: App.bordSet({ water, waste, gas, batt }) in Prozent.
(() => {
const A = window.App, { $, esc, store, toast } = A, map = A.map;
const DEF = { water: { size: 100, now: 80, use: 25 }, waste: { size: 80, now: 10, share: 90 }, wc: { days: 3, now: 0 },
  gas: { size: 11, now: 80, use: 0.3, season: 'sommer' }, batt: { size: 100, now: 90, min: 20, use: 40, solar: 0 } };
let S = Object.assign({}, JSON.parse(JSON.stringify(DEF)), store.get('autark', {}));
Object.keys(DEF).forEach(k => { S[k] = Object.assign({}, DEF[k], S[k] || {}); });
const save = () => store.set('autark', S);
const SEASON = { sommer: [0.3, 'Sommer (Kochen, Kühlschrank)'], ueber: [0.8, 'Übergang (etwas Heizung)'], winter: [1.5, 'Winter (Heizung an)'] };
const n1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
const days = v => !isFinite(v) ? '∞' : v >= 30 ? 'über 30' : n1(Math.max(0, v));

document.head.insertAdjacentHTML('beforeend', `<style>
.ak .hero{padding:14px 16px;border-radius:18px;color:#fff;background:linear-gradient(180deg,#4DB0FA,#2490EC);box-shadow:inset 0 -4px 0 #1A6FC2,0 4px 12px rgba(21,93,166,.25)}
.ak .hero b{display:block;font-size:24px}
.ak .hero small{display:block;font-size:13.5px;font-weight:700;opacity:.95;margin-top:2px}
.ak .res{display:flex;flex-direction:column;gap:10px;margin-top:12px}
.ak .rbox{padding:10px 12px 12px;border-radius:16px;background:rgba(255,255,255,.75);border:1px solid #fff;box-shadow:0 2px 8px rgba(21,93,166,.1)}
.ak .rh{display:flex;align-items:center;gap:8px}
.ak .rh .ms{font-size:22px;color:var(--acc)}
.ak .rh b{flex:1;font-size:15px;color:var(--deep)}
.ak .rh em{font-style:normal;font-weight:900;font-size:15px;padding:3px 10px;border-radius:10px;color:#fff}
.ak .bar{height:9px;border-radius:5px;background:rgba(31,127,219,.15);margin:8px 0;overflow:hidden}
.ak .bar i{display:block;height:100%;border-radius:5px}
.ak .in{display:grid;grid-template-columns:1fr 1fr;gap:8px 10px}
.ak label{display:flex;flex-direction:column;font-size:12px;font-weight:800;color:var(--sub);gap:3px}
.ak label input[type=number]{font:inherit;font-size:15px;font-weight:800;color:var(--deep);padding:6px 8px;border-radius:10px;border:1.5px solid rgba(31,127,219,.35);background:#fff;width:100%;box-sizing:border-box}
.ak label.full{grid-column:1/-1}
.ak input[type=range]{width:100%;accent-color:#2490EC}
.ak .seg{margin:6px 0 0}
.ak .seg .b3{padding:6px 10px;font-size:12.5px;font-weight:800;color:var(--deep)}
.ak .seg .b3.on{color:#fff}
.ak .near div[data-np]{display:flex;justify-content:space-between;gap:8px;padding:8px 2px;border-bottom:1px solid rgba(31,127,219,.12);font-size:13.5px;cursor:pointer}
.ak .near h4{margin:10px 0 2px;font-size:13px;color:var(--sub);text-transform:uppercase;letter-spacing:.3px}
</style>`);

function calc() {
  const w = S.water, ww = S.waste, g = S.gas, b = S.batt, wc = S.wc;
  const r = {
    water: w.use > 0 ? w.size * w.now / 100 / w.use : Infinity,
    waste: w.use > 0 && ww.share > 0 ? ww.size * (100 - ww.now) / 100 / (w.use * ww.share / 100) : Infinity,
    wc: wc.days * (100 - wc.now) / 100,
    gas: g.use > 0 ? g.size * g.now / 100 / g.use : Infinity,
    batt: (b.use - b.solar) > 0 ? b.size * Math.max(0, b.now - b.min) / 100 / (b.use - b.solar) : Infinity };
  return r;
}
const RES = [['water', 'water_drop', 'Frischwasser'], ['waste', 'water_damage', 'Abwasser'], ['wc', 'toilet', 'Toilette'], ['gas', 'propane_tank', 'Gas'], ['batt', 'battery_charging_full', 'Batterie']];
function inputs(k) {
  const s = S[k], num = (f, l, step = 1, cls = '') => `<label class="${cls}">${l}<input type="number" inputmode="decimal" min="0" step="${step}" data-f="${k}.${f}" value="${s[f]}"></label>`;
  const rng = (f, l) => `<label class="full">${l}: <span data-v="${k}.${f}">${s[f]} %</span><input type="range" min="0" max="100" step="5" data-f="${k}.${f}" value="${s[f]}"></label>`;
  if (k === 'water') return rng('now', 'Füllstand jetzt') + num('size', 'Tank (Liter)') + num('use', 'Verbrauch pro Tag (Liter)');
  if (k === 'waste') return rng('now', 'Füllstand jetzt') + num('size', 'Tank (Liter)') + num('share', 'Anteil vom Frischwasser (%)', 5);
  if (k === 'wc') return rng('now', 'Kassette voll zu') + num('days', 'Volle Kassette reicht (Tage)', 0.5, 'full');
  if (k === 'gas') return rng('now', 'Füllstand jetzt') + num('size', 'Gas gesamt (kg)', 0.5) + num('use', 'Verbrauch pro Tag (kg)', 0.1)
    + `<div class="seg full" style="grid-column:1/-1">${Object.entries(SEASON).map(([v, [, t]]) => `<button class="b3${s.season === v ? ' on' : ''}" data-season="${v}">${t.split(' (')[0]}</button>`).join('')}</div>`;
  if (k === 'batt') return rng('now', 'Ladung jetzt') + num('size', 'Batterie (Ah)') + num('min', 'Nicht tiefer als (%)', 5) + num('use', 'Verbrauch pro Tag (Ah)') + num('solar', 'Solar pro Tag (Ah)');
  return '';
}
function render(body) {
  const r = calc(), list = RES.map(([k, ic, t]) => ({ k, ic, t, d: r[k] })), min = list.reduce((a, b) => b.d < a.d ? b : a);
  const col = d => d < 1 ? '#D32F2F' : d < 2 ? '#E65100' : '#1F7FDB';
  body.querySelector('.hero').innerHTML = isFinite(min.d)
    ? `<b>Du kannst ca. ${days(min.d)} Tage autark stehen</b><small>Zuerst wird ${min.k === 'waste' ? 'der Abwassertank voll' : min.k === 'wc' ? 'die Toilettenkassette voll' : min.k === 'batt' ? 'die Batterie leer' : min.k === 'gas' ? 'das Gas knapp' : 'das Frischwasser knapp'} (${days(min.d)} Tage).</small>`
    : '<b>Kein Engpass berechenbar</b><small>Bitte Füllstände und Verbrauch eintragen.</small>';
  list.forEach(x => { const el = body.querySelector(`[data-rk="${x.k}"]`); if (!el) return;
    const em = el.querySelector('em'); em.textContent = `${days(x.d)} Tage`; em.style.background = col(x.d);
    const bar = el.querySelector('.bar i'); bar.style.width = Math.min(100, isFinite(x.d) ? x.d / 7 * 100 : 100) + '%'; bar.style.background = col(x.d); });
  return min.k;
}
let NEAR = null;
async function nearest(body, ref) {
  const box = body.querySelector('.near'); box.innerHTML = '<p class="muted">Suche in OpenStreetMap …</p>';
  const ll = `${ref.lat.toFixed(5)},${ref.lon.toFixed(5)}`;
  const q = `[out:json][timeout:25];(nwr[amenity=sanitary_dump_station](around:30000,${ll});nwr[amenity=water_point](around:30000,${ll});nwr[waterway=water_point](around:30000,${ll});nwr["fuel:lpg"=yes](around:30000,${ll});nwr[shop=gas](around:30000,${ll}););out center tags 300;`;
  try {
    const j = await A.overpass(q), it = (j.elements || []).map(e => { const p = e.center || e; const t = e.tags || {};
      return { lat: p.lat, lon: p.lon, t, d: A.km([ref.lon, ref.lat], [p.lon, p.lat]), name: t.name || t.operator || t.brand || '' }; }).filter(x => isFinite(x.lat));
    const grp = [['Entsorgung', x => x.t.amenity === 'sanitary_dump_station', 'Entsorgungsstation'],
      ['Frischwasser', x => x.t.amenity === 'water_point' || x.t.waterway === 'water_point' || (x.t.amenity === 'sanitary_dump_station' && /yes/.test(x.t.drinking_water || x.t.water_point || '')), 'Wasserstelle'],
      ['Gas (LPG / Flaschentausch)', x => x.t['fuel:lpg'] === 'yes' || x.t.shop === 'gas', 'Gas']];
    NEAR = [];
    box.innerHTML = grp.map(([h, f, def]) => { const l = it.filter(f).sort((a, b) => a.d - b.d).slice(0, 3);
      return `<h4>${h}</h4>` + (l.length ? l.map(x => { NEAR.push({ ...x, name: x.name || def }); return `<div data-np="${NEAR.length - 1}"><span>${esc(x.name || def)}</span><b>${n1(x.d)} km</b></div>`; }).join('') : '<p class="muted" style="margin:4px 2px">bis 30 km nichts eingetragen</p>'); }).join('');
  } catch (e) { box.innerHTML = '<p class="muted">Die Kartendaten-Server antworten gerade nicht – bitte gleich noch einmal versuchen.</p>'; }
}
function open() {
  const body = A.page.open('Autarkie – wie lange reicht es?', ''); body.classList.add('ak');
  const me = A.me, c = map ? map.getCenter() : null, ref = me ? { lat: me[1], lon: me[0], txt: 'deinem Standort' } : c ? { lat: c.lat, lon: c.lng, txt: 'der Kartenmitte' } : null;
  body.innerHTML = `<div class="hero"></div><div class="res">${RES.map(([k, ic, t]) => `<div class="rbox" data-rk="${k}"><div class="rh"><span class="ms">${ic}</span><b>${t}</b><em></em></div><div class="bar"><i></i></div><div class="in">${inputs(k)}</div></div>`).join('')}</div>
    <div class="box" style="margin-top:12px"><h3 style="margin:0">Nachfüllen und Entsorgen${ref ? ` – nahe ${ref.txt}` : ''}</h3><div class="near"><button class="b3 on" data-near style="margin-top:8px;padding:9px 14px;font-weight:800;color:#fff">Nächste Ver- und Entsorgung suchen</button></div></div>
    <p class="muted">Die Werte bleiben gespeichert. Tipp Batterie: Lithium (LiFePO4) bis etwa 10 % nutzbar, AGM oder Gel nur bis etwa 50 %.</p>`;
  render(body);
  body.addEventListener('input', e => {
    const f = e.target.dataset.f; if (!f) return; const [k, p] = f.split('.'), v = parseFloat(String(e.target.value).replace(',', '.'));
    if (!isFinite(v)) return; S[k][p] = v; if (k === 'gas' && p === 'use') S.gas.season = '';
    const lab = body.querySelector(`[data-v="${f}"]`); if (lab) lab.textContent = `${v} %`;
    save(); render(body);
  });
  body.addEventListener('click', e => {
    const se = e.target.closest('[data-season]'); if (se) { S.gas.season = se.dataset.season; S.gas.use = SEASON[se.dataset.season][0]; save();
      body.querySelectorAll('[data-season]').forEach(b => b.classList.toggle('on', b === se)); body.querySelector('[data-f="gas.use"]').value = S.gas.use; render(body); return; }
    if (e.target.closest('[data-near]') && ref) { nearest(body, ref); return; }
    const np = e.target.closest('[data-np]'); if (np && NEAR) { const x = NEAR[+np.dataset.np]; A.page.close(); map.flyTo({ center: [x.lon, x.lat], zoom: Math.max(map.getZoom(), 14) });
      setTimeout(() => A.showPlace({ lat: x.lat, lon: x.lon, name: x.name, sub: `${n1(x.d)} km entfernt` }), 400); }
  });
}
A.tools.autark = open;
// für spätere Sensoren: Füllstände in Prozent setzen
A.bordSet = o => { ['water', 'waste', 'gas', 'batt'].forEach(k => { if (o && isFinite(o[k])) S[k].now = Math.round(o[k]); }); save(); };
})();
