// Camper App – Anzeige der Plätze im Umkreis der Kartenmitte
//  • Einstellung oben im Menü „Plätze“: Umkreis (aus, 10, 30, 50 km) und Leistungen (alle, mit, ohne)
//  • gestrichelter Ring zeigt den Umkreis; weit herausgezoomt sind keine Punkte zu sehen
//  • Leistungen = Strom, Wasser, Entsorgung, WC oder Dusche laut OpenStreetMap (gilt für Stell-, Camping- und Wohnmobil-Parkplätze)
(() => {
const A = window.App, { $, toast } = A, map = A.map, RAD = A.RAD;
if (!map || !RAD) return;

document.head.insertAdjacentHTML('beforeend', `<style>
.grp.rad .rrow{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 10px}
.grp.rad .rrow>span{font-weight:800;color:var(--deep);font-size:14.5px}
.grp.rad .rseg{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.grp.rad .rseg .b3{padding:8px 11px;font-weight:800;font-size:13.5px;color:var(--deep);border-radius:12px}
.grp.rad .rseg .b3.on{color:#fff}
.grp.rad p{margin:2px 2px 0;font-size:12.5px;line-height:1.45;color:var(--sub)}
</style>`);

const KMS = [[0, 'Aus'], [10, '10 km'], [30, '30 km'], [50, '50 km']];
const SVC = [['all', 'Alle'], ['with', 'Mit'], ['without', 'Ohne']];
A.radBlock = () => {
  const cur = RAD.on ? RAD.km : 0;
  const txt = RAD.on
    ? `Gezeigt werden Plätze bis ${RAD.km} km um die Kartenmitte (gestrichelter Ring). Weit herausgezoomt sind keine Punkte zu sehen – beim Heranzoomen kommen sie wieder.`
    : 'Alle geladenen Plätze im Kartenausschnitt werden gezeigt.';
  const sv = RAD.svc === 'with' ? ' „Mit“ zeigt nur Plätze mit Strom, Wasser, Entsorgung, WC oder Dusche, „Ohne“ nur Plätze ohne solche Angaben.'
    : RAD.svc === 'without' ? ' „Ohne“ zeigt nur Plätze, bei denen keine Leistungen eingetragen sind.' : '';
  return `<section class="grp rad"><h3>Anzeige</h3>
    <div class="rrow"><span>Umkreis</span><div class="rseg">${KMS.map(([k, t]) => `<button class="b3${k === cur ? ' on' : ''}" data-radkm="${k}" aria-pressed="${k === cur}">${t}</button>`).join('')}</div></div>
    <div class="rrow"><span>Leistungen</span><div class="rseg">${SVC.map(([k, t]) => `<button class="b3${k === RAD.svc ? ' on' : ''}" data-svc="${k}" aria-pressed="${k === RAD.svc}">${t}</button>`).join('')}</div></div>
    <p>${txt}${sv} Eingelesene Listen haben keine Angaben zu Leistungen und werden dabei nicht gefiltert.</p></section>`;
};
function rerender() { const s = $('#sheet'); if (!s.classList.contains('open')) return; const b = s.querySelector('.grp.rad'); if (b) b.outerHTML = A.radBlock(); }
$('#sheet').addEventListener('click', e => {
  const k = e.target.closest('[data-radkm]'), v = e.target.closest('[data-svc]');
  if (k) { const n = +k.dataset.radkm; A.radSet(n ? { on: true, km: n } : { on: false }); rerender(); ring();
    if (n && !A.radVis()) toast(`Zum Sehen der Plätze näher heranzoomen`, 2500); }
  else if (v) { A.radSet({ svc: v.dataset.svc }); rerender(); }
});

// ---------- gestrichelter Ring um den Umkreis ----------
const EMPTY = { type: 'FeatureCollection', features: [] };
function circle(c, r) {
  const pts = [], la = r / 110.574, lo = r / (111.32 * Math.cos(c.lat * Math.PI / 180));
  for (let i = 0; i <= 96; i++) { const a = i / 96 * 2 * Math.PI; pts.push([c.lng + lo * Math.cos(a), c.lat + la * Math.sin(a)]); }
  return { type: 'Feature', geometry: { type: 'LineString', coordinates: pts }, properties: {} };
}
function ensure() {
  if (!map.isStyleLoaded() && !map.getStyle()) return false;
  try {
    if (!map.getSource('radring')) map.addSource('radring', { type: 'geojson', data: EMPTY });
    if (!map.getLayer('radring')) map.addLayer({ id: 'radring', type: 'line', source: 'radring', layout: { 'line-cap': 'round' },
      paint: { 'line-color': '#1F7FDB', 'line-width': 2.2, 'line-opacity': .6, 'line-dasharray': [2, 2.2] } }, map.getLayer('poi') ? 'poi' : undefined);
    return true;
  } catch (e) { return false; }
}
let raf = 0;
function ring() {
  if (!ensure()) return;
  map.getSource('radring').setData(RAD.on && A.radVis() ? { type: 'FeatureCollection', features: [circle(map.getCenter(), RAD.km)] } : EMPTY);
}
map.on('move', () => { if (RAD.on && !raf) raf = requestAnimationFrame(() => { raf = 0; ring(); }); });
map.on('moveend', ring);
map.on('load', ring);
A.onStyle.push(() => setTimeout(ring, 0));
A.onRad.push(ring);
setTimeout(ring, 500);
})();
