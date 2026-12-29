// Camper App – „Netz & Starlink“ in der Ort-Karte (unter „Rund um den Ort“)
//  • Mobilfunk hier: eigene Messungen in der Nähe (die Android-App misst unterwegs im Navi mit), „Jetzt hier messen“ vor Ort
//  • eigene Bewertung des Platzes (kein Netz … sehr gut), geht auch auf dem iPhone
//  • Starlink: Gelände-Horizont aus Höhendaten (Copernicus/Open-Meteo) und Bäume/Gebäude dicht im Norden (OpenStreetMap)
//  • Karte „Meine Netz-Messungen“ als farbige Punkte
//  Daten kommen aus navi/netz.js (derselbe Baustein wie im Navi)
(() => {
const A = window.App, N = window.Netz;
if (!A || !N) return;
const { esc, toast, store, $, map } = A;
const STAY = /^(stell|cheap|camp|womopark|rast|park|hof|mine|place|imp:|dog|lake|sight|wiki)/;
document.head.insertAdjacentHTML('beforeend', `<style>
.nx .nxh{display:flex;align-items:center;gap:8px;margin:10px 0 4px;font-size:15px;color:var(--deep)}
.nx .nxh:first-child{margin-top:2px}
.nx .nxh .ms{color:var(--acc)}
.nx .nxl{display:flex;align-items:center;gap:8px;font-size:14px;line-height:1.35}
.nx .dot{flex:0 0 12px;height:12px;border-radius:50%;box-shadow:0 0 0 2px #fff,0 1px 3px rgba(0,0,0,.25)}
.nx .chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 2px}
.nx .chips .b3{padding:6px 10px;font-size:13px}
.nx .chips .b3.on{color:#fff}
.nx .sk{display:flex;gap:12px;align-items:center}
.nx .sk svg{flex:none}
.nx .sk .tx{font-size:13.5px;line-height:1.4}
.nx .sk .tx b{display:block;font-size:15px}
.nx .row2{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.nx .row2 .b3{display:flex;align-items:center;gap:6px;padding:8px 12px}
</style>`);
const RT = [[0, 'Kein Netz'], [1, 'Schwach'], [3, 'Gut'], [4, 'Sehr gut']];
const pkey = o => o.lat.toFixed(4) + ',' + o.lon.toFixed(4);
const fmtDate = d => d.toLocaleDateString(I18N.loc, { day: '2-digit', month: '2-digit', year: 'numeric' });
let cur = null;

// Knöpfe an „Rund um den Ort“ anhängen
const prev = A.cardExtras;
A.cardExtras = o => {
  if (prev) prev(o);
  cur = o;
  const uxb = $('#card .ux .uxb'); if (!uxb || uxb.querySelector('[data-nx]')) return;
  if (!STAY.test(String(o.k || ''))) return;
  uxb.insertAdjacentHTML('beforeend', '<button class="b3" data-nx="netz"><span class="ms">signal_cellular_alt</span>Netz &amp; Starlink</button>');
};
$('#card').addEventListener('click', e => {
  const b = e.target.closest('[data-nx]'); if (!b || !cur) return;
  if (b.dataset.nx === 'netz') show(cur, b);
});

function measuredHtml(o) {
  const m = N.near(o.lat, o.lon, 400), r = N.rating(pkey(o));
  let h = '';
  if (m) h += `<div class="nxl"><span class="dot" style="background:${N.COL[m.level]}"></span><span><b>${esc(N.label({ level: m.level, tech: m.tech }))}</b> – deine Messung, ${m.n} ${m.n === 1 ? 'Wert' : 'Werte'}, zuletzt am ${fmtDate(m.date)}${m.best > m.level ? ' · bestes: ' + esc(N.LVL[m.best]) : ''}</span></div>`;
  else h += `<div class="nxl"><span class="muted">${N.can() ? 'Noch keine eigene Messung hier. Die App misst unterwegs im Navi mit – oder tippe „Jetzt hier messen“, wenn du vor Ort bist.' : 'Messen geht nur in der Android-App. Hier kannst du den Platz selbst bewerten.'}</span></div>`;
  if (r) h += `<div class="nxl" style="margin-top:4px"><span class="dot" style="background:${N.COL[r.v]}"></span><span>Deine Bewertung: <b>${esc((RT.find(x => x[0] === r.v) || [0, ''])[1])}</b>${r.tech ? ' · ' + esc(r.tech) : ''} (${fmtDate(new Date(r.d * 864e5))})</span></div>`;
  return h;
}
async function show(o, btn) {
  const out = btn.closest('.ux').querySelector('.uxo');
  if (!out.hidden && out.dataset.w === 'netz') { out.hidden = true; btn.classList.remove('on'); return; }
  out.dataset.w = 'netz'; out.hidden = false; btn.closest('.uxb').querySelectorAll('.b3.on').forEach(x => x.classList.remove('on')); btn.classList.add('on');
  const r = N.rating(pkey(o));
  out.innerHTML = `<div class="nx">
    <div class="nxh"><span class="ms">signal_cellular_alt</span><b>Mobilfunk hier</b></div>
    <div class="nxm">${measuredHtml(o)}</div>
    ${N.can() ? '<div class="row2"><button class="b3 on" data-nxm><span class="ms">network_check</span>Jetzt hier messen</button></div>' : ''}
    <div class="muted" style="margin-top:8px">Wie war das Netz hier?</div>
    <div class="chips">${RT.map(([v, t]) => `<button class="b3${r && r.v === v ? ' on' : ''}" data-nxr="${v}">${t}</button>`).join('')}</div>
    <div class="nxh"><span class="ms">satellite_alt</span><b>Starlink: Sicht nach Norden</b></div>
    <div class="nxs"><p class="muted" style="margin:2px">Prüfe Gelände und Bäume rund um den Platz …</p></div>
    <div class="row2"><button class="b3" data-nxmap><span class="ms">map</span>${store.get('netzMap', false) ? 'Netz-Punkte ausblenden' : 'Meine Netz-Messungen auf der Karte'}</button></div>
    <p class="muted">Messungen bleiben nur auf diesem Handy. Starlink: grobe Schätzung aus Höhendaten (Copernicus, über Open-Meteo) und OpenStreetMap – die Hindernis-Prüfung in der Starlink-App ist genauer.</p></div>`;
  out.onclick = async e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.nxm != null) {
      let me = null; t.disabled = true;
      try { me = await A.locate(false, true); } catch (x) { me = A.me; }
      t.disabled = false;
      if (!me) { toast('Kein Standort – bitte GPS erlauben'); return; }
      const d = A.km([o.lon, o.lat], me) * 1000;
      if (d > 600) { toast('Messen geht nur vor Ort – du bist ' + (d / 1000).toFixed(1).replace('.', ',') + ' km entfernt'); return; }
      const m = N.sample(me[1], me[0], true);
      if (!m) { toast('Messung nicht möglich – keine SIM-Karte oder kein Empfang'); return; }
      N.rate(pkey(o), m.level === 4 ? 4 : m.level >= 3 ? 3 : m.level >= 1 ? 1 : 0, { tech: m.techName, op: m.op });
      toast('Gemessen: ' + N.label(m) + (m.op ? ' · ' + m.op : ''));
      out.querySelector('.nxm').innerHTML = measuredHtml(o); chipsSet(out, N.rating(pkey(o)));
    } else if (t.dataset.nxr != null) {
      const v = +t.dataset.nxr, old = N.rating(pkey(o));
      if (old && old.v === v) N.rate(pkey(o), null); else N.rate(pkey(o), v);
      out.querySelector('.nxm').innerHTML = measuredHtml(o); chipsSet(out, N.rating(pkey(o)));
    } else if (t.dataset.nxmap != null) {
      const on = !store.get('netzMap', false); store.set('netzMap', on); layer();
      t.lastChild.textContent = on ? 'Netz-Punkte ausblenden' : 'Meine Netz-Messungen auf der Karte';
      if (on && !N.count()) toast('Noch keine Netz-Messungen auf diesem Handy');
    }
  };
  try {
    const s = await N.sky(o.lat, o.lon); if (!out.isConnected || out.dataset.w !== 'netz') return;
    const col = ['#1F7FDB', '#F59E0B', '#D32F2F'][s.level];
    const nearTxt = s.near.length ? s.near.slice(0, 3).map(x => `${x.kind} ${Math.round(x.d)} m nördlich`).join(', ')
      : s.obsKnown ? 'keine Bäume oder Gebäude dicht im Norden eingetragen' : 'Bäume und Gebäude konnten nicht geprüft werden';
    out.querySelector('.nxs').innerHTML = `<div class="sk">${N.skySvg(s, 132)}<div class="tx"><b style="color:${col}">${esc(s.text)}</b>
      Gelände im Norden bis ${String(Math.round(s.north)).replace('.', ',')}° hoch${s.north > 25 ? ' – Berg oder Hang im Weg' : ''}.<br>${esc(nearTxt)}.<br><span class="muted">Blau markiert: der Himmel, den die Schüssel braucht (über 25° im Norden). Braun: Gelände.</span></div></div>`;
  } catch (e) {
    if (out.isConnected) out.querySelector('.nxs').innerHTML = '<p class="muted" style="margin:2px">Höhendaten gerade nicht erreichbar – bitte später noch einmal tippen.</p>';
  }
}
function chipsSet(out, r) { out.querySelectorAll('[data-nxr]').forEach(b => b.classList.toggle('on', !!r && +b.dataset.nxr === r.v)); }

// ---------- Karte: eigene Netz-Messungen ----------
let lt = 0;
function layer() {
  try {
    const on = store.get('netzMap', false);
    if (!map.getSource('netzown')) {
      if (!on) return;
      map.addSource('netzown', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'netzown-dot', type: 'circle', source: 'netzown', paint: { 'circle-color': ['get', 'c'], 'circle-opacity': .55, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1,
        'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 8, 2.5, 12, 7, 15, 22] } });
    }
    map.setLayoutProperty('netzown-dot', 'visibility', on ? 'visible' : 'none');
    if (on) { const b = map.getBounds(); map.getSource('netzown').setData(N.geojson({ s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() })); lt = Date.now(); }
  } catch (e) {}
}
map.on('moveend', () => { if (store.get('netzMap', false) && Date.now() - lt > 3000) layer(); });
A.onStyle.push(() => setTimeout(layer, 50));
if (map.isStyleLoaded && map.isStyleLoaded()) layer(); else map.once('load', layer);
A.netz = { layer };
})();
