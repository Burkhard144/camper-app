// Camper App – Die 3 besten Plätze für heute Nacht
//  Alle sichtbaren Übernachtungsplätze im Umkreis werden vorbewertet (Leistungen, Preis, Entfernung, Art);
//  die besten 6 bekommen den Platz-Check (Zufahrt, Lärm, Gelände). Das Nacht-Wetter gilt für die ganze Gegend.
(() => {
const A = window.App, { $, esc, toast } = A, map = A.map;
if (!map) return;
const SVC_K = new Set(['stell', 'cheap', 'camp', 'womopark']);
const COL = ['#1F7FDB', '#E65100', '#D32F2F'];
const famOf = k => { k = String(k || ''); if (k.startsWith('imp:')) return 'plaetze'; const i = A.layerInfo(k); return i && i.m === 'plaetze' ? 'plaetze' : k; };
const SV = [['power_supply', 'Strom'], ['drinking_water|water_point', 'Wasser'], ['sanitary_dump_station', 'Entsorgung'], ['toilets', 'WC'], ['shower', 'Dusche']];
const kmTxt = d => d < 1 ? `${Math.round(d * 1000)} m` : `${String(Math.round(d * 10) / 10).replace('.', ',')} km`;
const prTxt = p => p === 0 ? 'kostenlos' : `ca. ${String(Math.round(p * 10) / 10).replace('.', ',')} €`;
const KIND = { stell: 10, cheap: 10, womopark: 10, camp: 6 };

document.head.insertAdjacentHTML('beforeend', `<style>
.bp .card3{position:relative;padding:12px 14px 12px 58px}
.bp .rk{position:absolute;left:12px;top:12px;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:900;font-size:17px;background:linear-gradient(180deg,#9AD4FF,#4DB0FA 55%,#2490EC);box-shadow:inset 0 -3px 0 #1A6FC2}
.bp .card3 h3{margin:0;font-size:16px;color:var(--deep)}
.bp .card3 .kd{font-size:12.5px;color:var(--sub);font-weight:700}
.bp .why{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}
.bp .why span{padding:3px 9px;border-radius:10px;font-size:12.5px;font-weight:800;color:#fff}
.bp .acts3{display:flex;gap:7px;flex-wrap:wrap}
.bp .acts3 .b3{padding:7px 11px;font-size:13px;font-weight:800;display:flex;align-items:center;gap:4px;color:var(--deep)}
.bp .acts3 .b3.on{color:#fff}
.bp .acts3 .b3 .ms{font-size:18px}
.bp .prog{height:8px;border-radius:5px;background:rgba(31,127,219,.15);overflow:hidden;margin:8px 0}
.bp .prog i{display:block;height:100%;background:linear-gradient(90deg,#4DB0FA,#2490EC);transition:width .3s}
.bp .wx{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:14px;color:#fff;font-weight:800}
.bp .wx small{display:block;font-weight:600;opacity:.95;color:#fff}
.bp .rest div{display:flex;justify-content:space-between;gap:8px;padding:7px 2px;border-bottom:1px solid rgba(31,127,219,.12);font-size:13.5px}
.bp .rest div:last-child{border-bottom:0}
</style>`);

function pre(it, ref) {
  const t = it.t || {}, k = it.k, svc = SVC_K.has(k) ? SV.filter(([tags]) => tags.split('|').some(x => t[x] && t[x] !== 'no')).map(x => x[1]) : [];
  const p = A.priceInfo ? ((A.priceInfo({ lat: it.lat, lon: it.lon, k, t }) || {}).v ?? null) : SVC_K.has(k) ? A.priceEUR(t) : null, d = A.km([ref.lon, ref.lat], [it.lon, it.lat]), R = A.RAD.on ? A.RAD.km : 30;
  let s = svc.length * 5 + (KIND[k] || (String(k).startsWith('imp:') ? 6 : 0)) + 15 * Math.max(0, 1 - d / R);
  s += p == null ? 5 : p === 0 ? 15 : p <= 10 ? 12 : p <= 15 ? 10 : p <= 25 ? 5 : 0;
  return { it, svc, p, d, s, name: t.name || (A.layerInfo(k) || {}).label || 'Platz', kind: (A.layerInfo(k) || {}).label || '' };
}
async function open() {
  const body = A.page.open('Beste Plätze für heute', ''); body.classList.add('bp');
  const me = A.me, ref = A.radCenter ? A.radCenter() : (() => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng }; })();
  const items = A.allItems().filter(it => famOf(it.k) === 'plaetze' && A.radOk(it.lat, it.lon));
  if (!items.length) { body.innerHTML = '<div class="box"><p class="muted">Hier sind gerade keine Plätze geladen. Oben „Stellplätze“ oder „Camping“ einschalten und die Karte in die Gegend schieben, in der du übernachten willst.</p></div>'; return; }
  const cand = items.map(it => pre(it, ref)).sort((a, b) => b.s - a.s).slice(0, 6);
  body.innerHTML = `<p class="muted" style="margin:2px">${items.length} Plätze ${A.RAD.on ? `bis ${A.RAD.km} km` : ''} um ${me && A.km(me, [ref.lon, ref.lat]) < 2 ? 'deinen Standort' : 'die Kartenmitte'} vorbewertet – die besten ${cand.length} werden jetzt genauer geprüft (Zufahrt, Lärm, Gelände).</p>
    <div class="prog"><i style="width:4%"></i></div><div class="wxb"></div><div class="res"></div>`;
  const prog = body.querySelector('.prog i');
  // Nacht-Wetter für die Gegend
  A.checkNight({ lat: ref.lat, lon: ref.lon }).then(r => { const el = body.querySelector('.wxb'); if (!el) return;
    el.innerHTML = `<div class="wx" style="background:${COL[r.lv]}"><span class="ms">bedtime</span><span>${esc(r.head)}<small>${esc(r.rows.filter(x => x.lv === r.lv).map(x => x.text).slice(0, 2).join(' · '))}</small></span></div>`; }).catch(() => {});
  let done = 0; const total = cand.length * 3;
  const step = () => { done++; if (prog.isConnected) prog.style.width = Math.round(4 + 96 * done / total) + '%'; };
  // nacheinander prüfen (schont die freien Server)
  for (const c of cand) {
    const o = { lat: c.it.lat, lon: c.it.lon };
    c.acc = await A.checkAccess(o).catch(() => null); step();
    c.noise = await A.checkNoise(o).catch(() => null); step();
    c.slope = await A.checkSlope(o).catch(() => null); step();
    if (!body.isConnected) return;
    c.score = c.s + (c.acc ? [20, 5, -40][c.acc.lv] : 8) + (c.noise ? [15, 0, -15][c.noise.lv] : 5) + (c.slope ? [5, 0, -8][c.slope.lv] : 2);
    render();
  }
  if (prog.isConnected) prog.parentNode.remove();
  function render() {
    const ok = cand.filter(c => c.score != null).sort((a, b) => b.score - a.score), top = ok.slice(0, 3), rest = ok.slice(3);
    const chip = (lv, t) => `<span style="background:${COL[lv]}">${esc(t)}</span>`;
    const why = c => [c.svc.length ? chip(0, c.svc.join(' · ')) : '', c.p != null ? chip(0, prTxt(c.p)) : '',
      c.acc ? chip(c.acc.lv, c.acc.head) : '', c.noise ? chip(c.noise.lv, c.noise.head) : '', c.slope ? chip(c.slope.lv, c.slope.head.replace('Gelände ', '')) : '',
      chip(0, kmTxt(me ? A.km(me, [c.it.lon, c.it.lat]) : c.d) + (me ? ' von dir' : ''))].join('');
    body.querySelector('.res').innerHTML = top.map((c, i) => `<div class="box card3"><span class="rk">${i + 1}</span><h3>${esc(c.name)}</h3><span class="kd">${esc(c.kind)}</span>
      <div class="why">${why(c)}</div>
      <div class="acts3"><button class="b3" data-bmap="${c.it.u}"><span class="ms">map</span>Karte</button><button class="b3" data-bcmp="${c.it.u}"><span class="ms">compare_arrows</span>Vergleichen</button><button class="b3 on" data-bnav="${c.it.u}"><span class="ms">navigation</span>Navi</button></div></div>`).join('')
      + (rest.length ? `<div class="box rest"><h3 style="margin:0 0 6px">Ebenfalls geprüft</h3>${rest.map(c => `<div data-bmap="${c.it.u}"><span>${esc(c.name)}</span><span class="muted">${c.acc && c.acc.lv === 2 ? 'Zufahrt!' : c.noise && c.noise.lv === 2 ? 'laut' : ''}</span></div>`).join('')}</div>` : '')
      + '<p class="muted">Bewertet nach Leistungen, Preis, Entfernung, Zufahrt für dein Fahrzeug, Lärm und Gelände. Alles nach OpenStreetMap-Daten – vor Ort kann es anders sein.</p>';
  }
  body.onclick = e => {
    const find = u => cand.find(c => String(c.it.u) === String(u));
    // geladenen Ort neu suchen: beim Nachladen der Karte bekommen die Orte neue interne Nummern
    const m = e.target.closest('[data-bmap]'); if (m) { const c = find(m.dataset.bmap); if (!c) return; A.page.close(); map.flyTo({ center: [c.it.lon, c.it.lat], zoom: Math.max(map.getZoom(), 13) });
      setTimeout(() => { const it = (A.findLive && A.findLive({ k: c.it.k, id: c.it.id, lat: c.it.lat, lon: c.it.lon })) || c.it; A.showPoi(it.u); }, 400); return; }
    const n = e.target.closest('[data-bnav]'); if (n) { const c = find(n.dataset.bnav); if (c) A.routeTo({ lat: c.it.lat, lon: c.it.lon, name: c.name }); return; }
    const v = e.target.closest('[data-bcmp]'); if (v) { const c = find(v.dataset.bcmp); if (!c || !A.cmpAddItem) return;
      const r = A.cmpAddItem({ id: c.it.id || `${(+c.it.lat).toFixed(5)},${(+c.it.lon).toFixed(5)}`, u: c.it.u, k: c.it.k, name: c.name, kind: c.kind, lat: +c.it.lat, lon: +c.it.lon, t: c.it.t || null });
      if (r) { v.classList.add('on'); v.lastChild.textContent = 'Im Vergleich'; } }
  };
}
A.tools.best = open;
})();
