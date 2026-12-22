// Camper App – Platz-Funktionen wie in der Navi:
//  • Fadenkreuz: mit dem Finger über die Karte ziehen, die Infos zum Ort darunter gehen von selbst auf und zu
//  • Liste „In der Nähe“: alle geladenen Orte nach Entfernung – bei mir, Kartenmitte oder anderer Ort
//  • Lange auf die Karte drücken: „Markierter Punkt“ mit Adresse, Route, Platz eintragen …
(() => {
const A = window.App, { esc, toast, $ } = A, map = A.map;
if (!map) return;
const kmTxt = v => (v < 10 ? v.toFixed(1) : String(Math.round(v))).replace('.', ',') + ' km';
const YES = v => v && v !== 'no';

document.head.insertAdjacentHTML('beforeend', `<style>
#fabs{position:fixed;right:12px;bottom:calc(var(--sb) + 100px);z-index:4;display:grid;gap:12px}
body:has(#card.open) #fabs,body:has(#sheet.open) #fabs{display:none}
#fabs .b3{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;color:var(--acc)}
#fabs .b3.on{color:#fff}
#fabs .b3 .ms{font-size:27px}
#fabs .cnt{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#ff7a1a;color:#fff;font-size:11.5px;font-weight:800;display:grid;place-items:center;box-shadow:0 2px 4px rgba(0,0,0,.25)}
#cross{position:fixed;left:0;top:0;z-index:5;width:84px;height:84px;margin:-42px 0 0 -42px;touch-action:none;cursor:grab;filter:drop-shadow(0 2px 4px rgba(0,0,0,.35))}
#cross svg{width:100%;height:100%;display:block}
#cross.hit .xc{stroke:#1F7FDB}#cross.hit .xd{fill:#1F7FDB}
#markPin{width:34px;height:44px;pointer-events:none}
.nrow{display:flex;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid rgba(31,127,219,.1);cursor:pointer}
.nrow:last-child{border:0}
.nrow .dot{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;flex:none;box-shadow:inset 0 -2px 0 rgba(0,0,0,.15)}
.nrow .dot .ms{font-size:22px}
.nrow .tx{flex:1;min-width:0}.nrow .tx b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nrow .km{font-weight:800;color:var(--deep);flex:none;font-size:14px}
.nfx{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px}.nfx span{font-size:11.5px;font-weight:700;padding:1px 7px;border-radius:9px;background:rgba(31,127,219,.1);color:var(--deep)}
.nfx span.free{background:#dff3e6;color:#1d6b38}.nfx span.paid{background:#fff0d9;color:#9a5300}
</style>`);
document.body.insertAdjacentHTML('beforeend', `<div id="fabs"><button class="b3 glass" id="fabList" aria-label="Liste: in der Nähe"><span class="ms">format_list_bulleted</span></button><button class="b3 glass" id="fabCross" aria-label="Fadenkreuz"><span class="ms">point_scan</span></button></div>
<div id="cross" hidden role="slider" aria-label="Fadenkreuz – mit dem Finger auf einen Ort ziehen"><svg viewBox="0 0 80 80" fill="none" stroke-linecap="round">
  <g stroke="#fff" stroke-width="7"><path d="M40 4v22M40 54v22M4 40h22M54 40h22"/><circle cx="40" cy="40" r="13"/></g>
  <g class="xc" stroke="#13212b" stroke-width="3.2"><path d="M40 4v22M40 54v22M4 40h22M54 40h22"/><circle cx="40" cy="40" r="13"/></g>
  <circle cx="40" cy="40" r="2.6" fill="#13212b" class="xd"/></svg></div>`);

// ---------- Anzahl der geladenen Orte am Listen-Knopf ----------
function count() {
  const n = A.allItems().filter(it => !A.radOk || A.radOk(it.lat, it.lon)).length, b = $('#fabList');
  let c = b.querySelector('.cnt'); if (!n) { if (c) c.remove(); return; }
  if (!c) { c = document.createElement('span'); c.className = 'cnt'; b.appendChild(c); }
  c.textContent = n > 999 ? '999+' : n;
}
setInterval(count, 1500);

// ---------- Fadenkreuz ----------
const XC = { on: false, x: 0, y: 0, hit: null, raf: 0 };
function place() { $('#cross').style.transform = `translate(${XC.x}px,${XC.y}px)`; }
function crossOn(on) {
  XC.on = on; $('#cross').hidden = !on; $('#fabCross').classList.toggle('on', on);
  if (on) {
    XC.x = Math.round(innerWidth / 2); XC.y = Math.round(innerHeight * 0.36); place(); XC.hit = null;
    if (!A.allItems().length) toast('Schalte unter Plätze oder Entdecken Orte ein – dann über die Symbole ziehen', 3500);
    else toast('Fadenkreuz über ein Symbol ziehen – die Infos gehen von selbst auf', 2500);
    check();
  } else { if (XC.hit) A.closeCard(); XC.hit = null; }
}
function check() {
  if (!XC.on) return;
  const mr = map.getContainer().getBoundingClientRect();
  let best = null, bd = 1e9;
  for (const it of A.allItems()) { if (A.radOk && !A.radOk(it.lat, it.lon)) continue; const q = map.project([it.lon, it.lat]), d = Math.hypot(q.x + mr.left - XC.x, q.y + mr.top - XC.y); if (d < bd) { bd = d; best = it; } }
  // eigene Plätze und Tagebuch zählen nicht – nur Orte der eingeschalteten Ebenen
  const cur = XC.hit && A.allItems().find(it => it.u === XC.hit);
  if (cur) { const q = map.project([cur.lon, cur.lat]); if (Math.hypot(q.x + mr.left - XC.x, q.y + mr.top - XC.y) < 46 && (best === cur || bd >= 26)) return; }
  if (best && bd < 26) { if (XC.hit !== best.u) { XC.hit = best.u; A.showPoi(best.u); if (navigator.vibrate) navigator.vibrate(12); } }
  else if (XC.hit) { XC.hit = null; A.closeCard(); }
  $('#cross').classList.toggle('hit', !!XC.hit);
}
const later = () => { if (!XC.raf) XC.raf = requestAnimationFrame(() => { XC.raf = 0; check(); }); };
(() => {
  const el = $('#cross'); let drag = null;
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); drag = { dx: e.clientX - XC.x, dy: e.clientY - XC.y, x0: e.clientX, y0: e.clientY, t: Date.now() }; });
  el.addEventListener('pointermove', e => { if (!drag) return; e.preventDefault();
    XC.x = Math.max(10, Math.min(innerWidth - 10, e.clientX - drag.dx)); XC.y = Math.max(10, Math.min(innerHeight - 10, e.clientY - drag.dy)); place(); later(); });
  const end = e => { if (!drag) return; const tap = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8 && Date.now() - drag.t < 400; drag = null; try { el.releasePointerCapture(e.pointerId); } catch (_) {} check();
    // kurz antippen, wenn kein Ort darunter liegt: Punkt markieren
    if (tap && !XC.hit) { const mr = map.getContainer().getBoundingClientRect(), ll = map.unproject([XC.x - mr.left, XC.y - mr.top]); mark(ll); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  map.on('move', () => { if (XC.on) later(); });
  map.on('idle', () => { if (XC.on) later(); });
})();
$('#fabCross').addEventListener('click', () => crossOn(!XC.on));
A.onBack.unshift(() => { if (XC.on && !A.cardOpen && !A.page.isOpen) { crossOn(false); return true; } return false; });

// ---------- Markierter Punkt (lange drücken) ----------
let pin = null;
async function mark(ll) {
  if (navigator.vibrate) navigator.vibrate(30);
  const lat = ll.lat, lon = ll.lng, pl = { name: 'Markierter Punkt', sub: `${lat.toFixed(5)}, ${lon.toFixed(5)}`, lat, lon, mark: true };
  if (!pin) { const el = document.createElement('div'); el.innerHTML = '<svg id="markPin" viewBox="0 0 34 44"><path d="M17 43s14-14.6 14-26A14 14 0 0 0 3 17c0 11.4 14 26 14 26z" fill="#D32F2F" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="17" r="5.5" fill="#fff"/></svg>'; pin = new maplibregl.Marker({ element: el, anchor: 'bottom' }); }
  pin.setLngLat([lon, lat]).addTo(map);
  A.showPlace(pl); A.setSel(null);
  try {
    const j = await (await fetch(`https://photon.komoot.io/reverse?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&lang=de`)).json();
    const p = j.features && j.features[0] && j.features[0].properties;
    if (p && A.cardOpen && pin && pin.getLngLat().lat === lat) {
      pl.name = p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || p.city || p.town || p.village || pl.name;
      pl.sub = [[p.street, p.housenumber].filter(Boolean).join(' '), [p.postcode, p.city || p.town || p.village].filter(Boolean).join(' ')].filter(x => x && x !== pl.name).join(', ') || pl.sub;
      A.showPlace(pl); A.setSel(null);
    }
  } catch (e) {}
}
// Markierung verschwindet, wenn die Ort-Karte geschlossen wird oder etwas anderes zeigt
new MutationObserver(() => { if (pin && (!A.cardOpen || !$('#card [data-act="near"]'))) pin.remove(); }).observe($('#card'), { attributes: true, attributeFilter: ['class'], childList: true });
let lp = null, lpAt = 0;
map.on('touchstart', e => { const t = e.originalEvent.touches; if (t && t.length > 1) return; clearTimeout(lp); lp = setTimeout(() => { lpAt = Date.now(); mark(e.lngLat); }, 650); });
// das Loslassen nach dem langen Drücken nicht als Antippen werten (sonst ginge die Karte gleich wieder zu)
A.mapTap = () => Date.now() - lpAt < 900;
['touchend', 'touchmove', 'touchcancel', 'movestart', 'dragstart'].forEach(ev => map.on(ev, () => clearTimeout(lp)));
map.on('contextmenu', e => mark(e.lngLat));

// ---------- Liste „In der Nähe“ ----------
let ref = { mode: 'me' }, filt = { k: '', free: false, power: false };
const QUICK = [['stell', 'Stellplätze'], ['camp', 'Campingplätze'], ['womopark', 'Wohnmobil-Parkplätze'], ['dump', 'Entsorgung'], ['water', 'Frischwasser'], ['fuel', 'Tankstellen'], ['shop', 'Einkaufen']];
async function refPoint() {
  if (ref.mode === 'me') { const me = A.me || await Promise.race([A.locate(false).catch(() => null), A.sleep(7000).then(() => null)]); if (me) return { ll: me, name: 'bei dir' }; ref.mode = 'center'; toast('Kein Standort – ich nehme die Kartenmitte'); }
  if (ref.mode === 'place' && ref.ll) return { ll: ref.ll, name: ref.name };
  const c = map.getCenter(); return { ll: [c.lng, c.lat], name: 'Kartenmitte' };
}
function rowHtml(it, d) {
  const inf = A.layerInfo(it.k), t = it.t, pr = A.priceEUR(t), fx = [];
  if (pr === 0) fx.push('<span class="free">gratis</span>'); else if (pr != null) fx.push(`<span class="paid">ca. ${Math.round(pr)} €</span>`); else if (t.fee === 'yes') fx.push('<span class="paid">kostet</span>');
  [['power_supply', 'Strom'], ['drinking_water', 'Wasser'], ['sanitary_dump_station', 'Entsorgung'], ['toilets', 'WC'], ['shower', 'Dusche']].forEach(([k, l]) => { if (YES(t[k])) fx.push(`<span>${l}</span>`); });
  const cap = t['capacity:motorhome'] || t['capacity:caravans'] || t.capacity; if (cap) fx.push(`<span>${esc(cap)} Plätze</span>`);
  return `<div class="nrow" data-u="${it.u}"><span class="dot" style="background:${inf.color}"><span class="ms">${inf.icon}</span></span><div class="tx"><b>${esc(t.name || t.brand || t.operator || inf.label)}</b><span class="muted">${esc(inf.label)}</span>${fx.length ? `<div class="nfx">${fx.join('')}</div>` : ''}</div><span class="km">${kmTxt(d)}</span></div>`;
}
async function nearList(at) {
  if (at) { ref = { mode: 'place', ll: [at.lon, at.lat], name: at.name && at.name !== 'Markierter Punkt' ? at.name : 'markierter Punkt' }; }
  const body = A.page.open('In der Nähe', '');
  const render = async () => {
    const r = await refPoint(), all = A.allItems(), ks = [...new Set(all.map(it => it.k))];
    if (filt.k && !ks.includes(filt.k)) filt.k = '';
    let list = all.filter(it => (!filt.k || it.k === filt.k) && (!filt.free || A.priceEUR(it.t) === 0) && (!filt.power || YES(it.t.power_supply)))
      .map(it => ({ it, d: A.km(r.ll, [it.lon, it.lat]) })).sort((a, b) => a.d - b.d);
    const n = list.length; list = list.slice(0, 120);
    body.innerHTML = `<div class="seg"><button class="b3${ref.mode === 'me' ? ' on' : ''}" data-ref="me"><span class="ms">my_location</span>Bei mir</button><button class="b3${ref.mode === 'center' ? ' on' : ''}" data-ref="center"><span class="ms">filter_center_focus</span>Kartenmitte</button><button class="b3${ref.mode === 'place' ? ' on' : ''}" data-ref="place"><span class="ms">travel_explore</span>${ref.mode === 'place' ? esc(ref.name) : 'Anderer Ort …'}</button></div>
      <div id="nOther" hidden><div class="fld"><label for="nQ">Ort suchen</label><input id="nQ" placeholder="z. B. Cochem" autocomplete="off"></div><div id="nRes"></div></div>
      ${all.length ? `<div class="chipsel" style="margin:6px 0">${ks.length > 1 ? `<button data-k=""${!filt.k ? ' class="on"' : ''}>Alle</button>` : ''}${ks.map(k => `<button data-k="${k}"${filt.k === k ? ' class="on"' : ''}>${esc(A.layerInfo(k).label)}</button>`).join('')}<button data-free${filt.free ? ' class="on"' : ''}>nur gratis</button><button data-power${filt.power ? ' class="on"' : ''}>mit Strom</button></div>
      <p class="muted" style="margin:6px 2px">${n} Orte · Entfernung ${esc(r.name)} (Luftlinie)${n > 120 ? ' · die nächsten 120' : ''}</p>
      <div class="box">${list.map(({ it, d }) => rowHtml(it, d)).join('') || '<p class="muted">Keine Orte mit diesem Filter.</p>'}</div>`
      : `<div class="box"><h3>Noch nichts eingeschaltet</h3><p style="margin:2px 0 8px">Was soll ich in der Nähe suchen?</p><div class="chipsel">${QUICK.map(([k, l]) => `<button data-on="${k}">${l}</button>`).join('')}</div></div>`}
      <p class="muted">Die Liste zeigt die Orte, die gerade auf der Karte geladen sind. Ein Tipp auf einen Ort zeigt ihn auf der Karte mit allen Infos.</p>`;
  };
  await render();
  body.onclick = async e => {
    const rr = e.target.closest('[data-ref]');
    if (rr) {
      if (rr.dataset.ref === 'place') { const o = $('#nOther'); o.hidden = !o.hidden; if (!o.hidden) $('#nQ').focus(); return; }
      ref = { mode: rr.dataset.ref }; await render(); return;
    }
    const k = e.target.closest('[data-k]'); if (k) { filt.k = k.dataset.k; await render(); return; }
    if (e.target.closest('[data-free]')) { filt.free = !filt.free; await render(); return; }
    if (e.target.closest('[data-power]')) { filt.power = !filt.power; await render(); return; }
    const on = e.target.closest('[data-on]');
    if (on) { const r = await refPoint(); map.jumpTo({ center: r.ll, zoom: Math.max(map.getZoom(), 11) }); body.innerHTML = '<p class="muted">Wird geladen …</p>'; await A.layerOn(on.dataset.on); await render(); return; }
    const res = e.target.closest('[data-res]');
    if (res) { const [lon, lat] = res.dataset.res.split(',').map(Number); ref = { mode: 'place', ll: [lon, lat], name: res.dataset.name };
      map.jumpTo({ center: [lon, lat], zoom: Math.max(map.getZoom(), 11) }); body.innerHTML = '<p class="muted">Orte bei ' + esc(res.dataset.name) + ' werden geladen …</p>';
      await A.sleep(700); const ks = [...new Set(A.allItems().map(it => it.k))]; for (const k of ks) await A.layerOn(k, 15000); await render(); return; }
    const row = e.target.closest('[data-u]'); if (row) { const u = +row.dataset.u; A.page.close(); const it = A.allItems().find(x => x.u === u); if (it) map.flyTo({ center: [it.lon, it.lat], zoom: Math.max(map.getZoom(), 13) }); setTimeout(() => A.showPoi(u), 350); }
  };
  let qt = 0;
  body.oninput = e => {
    if (e.target.id !== 'nQ') return; clearTimeout(qt); const v = e.target.value.trim(); if (v.length < 2) { $('#nRes').innerHTML = ''; return; }
    qt = setTimeout(async () => {
      try { const j = await (await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(v)}&limit=5&lang=de`)).json();
        $('#nRes').innerHTML = (j.features || []).map(f => { const p = f.properties, n = p.name || v, sub = [p.city || p.town || p.village, p.state, p.country].filter(x => x && x !== n).join(', ');
          return `<div class="nrow" data-res="${f.geometry.coordinates.join(',')}" data-name="${esc(n)}"><span class="dot" style="background:#D32F2F"><span class="ms">location_on</span></span><div class="tx"><b>${esc(n)}</b><span class="muted">${esc(sub)}</span></div></div>`; }).join('') || '<p class="muted">Nichts gefunden.</p>';
      } catch (err) { $('#nRes').innerHTML = '<p class="muted">Suche gerade nicht erreichbar.</p>'; }
    }, 350);
  };
}
$('#fabList').addEventListener('click', () => nearList());
A.nearList = nearList;
A.crossOn = crossOn;
})();
