// Camper App – frei verschiebbare Knöpfe, einfahrbare Suchzeile und einfahrbare untere Leiste
//  • Alle runden Knöpfe auf der Karte (Suche, Kartenansicht, Standort, Liste, Fadenkreuz) schweben und lassen sich
//    mit dem Finger verschieben; die Lage bleibt gespeichert. Antippen löst wie gewohnt aus.
//  • Die Suchzeile oben ist eingefahren; Tipp auf die Lupe fährt sie aus, der Pfeil (oder Zurück) fährt sie wieder ein.
//  • Die untere Leiste hat einen Anfasser: nach unten ziehen versteckt sie, Antippen oder Hochziehen holt sie zurück.
//  • Rechts nur noch zwei Knöpfe: Standort und „Mehr“. „Mehr“ klappt Suche, Karten, Liste, Fadenkreuz und Assistent auf.
//    Ist die Karte gedreht, wird der Standort-Knopf zum Kompass: erster Tipp = nach Norden, nächster = zum Standort.
//  • Beim Start springt die Karte zum eigenen Standort.
(() => {
const A = window.App, { $, store, toast } = A;
const map = A.map;

document.head.insertAdjacentHTML('beforeend', `<style>
.flt{position:fixed;z-index:7;width:54px;height:54px;border-radius:50%;display:grid;place-items:center;color:var(--acc);touch-action:none;
  transition:opacity .18s,transform .18s}
.flt.on{color:#fff}
.flt .ms{font-size:27px}
.flt .cnt{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#ff7a1a;color:#fff;font-size:11.5px;font-weight:800;display:grid;place-items:center;box-shadow:0 2px 4px rgba(0,0,0,.25)}
.flt.drag{transform:scale(1.12);opacity:.9;transition:none}
.flt.fhide,.flt.nhide{opacity:0;transform:scale(.6);pointer-events:none}
/* Knopf-Gruppe: Standort + „Mehr“ */
.dialhid:not(.on),#fabNorth,#aiFab{display:none!important}
#dial{position:fixed;z-index:7;width:54px;display:flex;flex-direction:column;gap:12px;touch-action:none;transition:opacity .18s,transform .18s}
#dial.fhide{opacity:0;transform:scale(.6);pointer-events:none}
#dial.drag{transition:none;opacity:.9}
#dial>.b3{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;color:var(--acc);position:relative;margin:0;padding:0}
#dial>.b3 .ms{font-size:27px;transition:transform .2s}
#fabMore.on{color:#fff}
#loc.cmp .ms{color:#D32F2F;font-size:30px;transition:none}
#dialMenu{position:absolute;right:2px;width:max-content;display:flex;flex-direction:column;gap:10px}
#dialMenu[hidden]{display:none}
#dialMenu.up{bottom:calc(100% + 12px)}
#dialMenu.dn{top:calc(100% + 12px)}
#dialMenu.lft{right:auto;left:2px}
#dialMenu .it{display:flex;align-items:center;justify-content:flex-end;gap:10px;animation:dPop .2s ease both}
#dialMenu.lft .it{flex-direction:row-reverse}
#dialMenu .it .b3{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;color:var(--acc);position:relative;flex:none;margin:0;padding:0}
#dialMenu .it .b3.on{color:#fff}
#dialMenu .it .b3 .ms{font-size:25px}
#dialMenu .it.ai .b3{color:#fff;background:radial-gradient(circle at 35% 30%,#ff8a80,#d32f2f 60%,#9a1b1b);box-shadow:0 4px 0 #8e1a1a,0 6px 12px rgba(160,20,20,.3)}
#dialMenu .lbl{padding:6px 12px;border-radius:12px;font-weight:800;font-size:14.5px;color:var(--deep);background:rgba(255,255,255,.93);border:1px solid #fff;box-shadow:0 3px 10px rgba(21,93,166,.22);white-space:nowrap;cursor:pointer}
#dialMenu .cnt{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#ff7a1a;color:#fff;font-size:11.5px;font-weight:800;display:grid;place-items:center}
@keyframes dPop{from{opacity:0;transform:translateY(8px) scale(.85)}to{opacity:1;transform:none}}
/* Suchzeile: eingefahren, fährt bei Tipp auf die Lupe aus */
#top.sin #sbar,#top.sin #results{display:none}
#sbar{animation:sDown .22s ease}
#top.sout #sbar{transform:translateY(-130%);opacity:0;transition:transform .18s ease-in,opacity .18s}
@keyframes sDown{from{transform:translateY(-130%);opacity:0}to{transform:none;opacity:1}}
/* untere Leiste mit Anfasser */
#bar{transition:transform .26s cubic-bezier(.2,.8,.3,1),background .2s,box-shadow .2s}
#bar::before{content:'';position:absolute;left:50%;top:-25px;width:76px;height:25px;margin-left:-38px;border-radius:14px 14px 0 0;
  background:rgba(255,255,255,.72);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.9);border-bottom:0;
  box-shadow:0 -4px 12px rgba(21,93,166,.16)}
#bar::after{content:'';position:absolute;left:50%;top:-15px;width:40px;height:5px;margin-left:-20px;border-radius:3px;background:rgba(21,93,166,.45);box-shadow:0 1px 0 rgba(255,255,255,.8)}
#bar.dragging{transition:none}
#bar.down{transform:translateY(calc(100% + var(--sb) - 2px));background:transparent;border-color:transparent;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}
#bar.down>*{opacity:0;pointer-events:none}
#bar.down::before{border-radius:14px;border-bottom:1px solid rgba(255,255,255,.9)}
body.bardown .panel{bottom:calc(var(--sb) + 44px)}
body.bardown .panel.full{height:calc(100vh - var(--st) - var(--sb) - 58px)}
body.bardown #toast{bottom:calc(var(--sb) + 50px)}
body.bardown .maplibregl-ctrl-bottom-left{bottom:calc(var(--sb) + 40px)}
body.bardown #mapyLogo{bottom:calc(var(--sb) + 68px)}
</style>`);

// ---------- verschiebbare Knöpfe ----------
const floats = [];
const topMin = () => Math.max(4, $('#top').getBoundingClientRect().top - 6);
function floatify(el, key, def) {
  el.classList.add('flt'); el.classList.add('glass'); document.body.appendChild(el);
  const lim = (x, y) => [Math.max(4, Math.min(innerWidth - el.offsetWidth - 4, x)), Math.max(topMin(), Math.min(innerHeight - el.offsetHeight - 4, y))];
  const place = () => { const p = store.get('flt.' + key, null) || def(); const [x, y] = lim(p.x * innerWidth, p.y * innerHeight); el.style.left = x + 'px'; el.style.top = y + 'px'; };
  let d = null, dragged = false;
  el.addEventListener('pointerdown', e => { if (e.button > 0) return; const r = el.getBoundingClientRect(); d = { dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, id: e.pointerId, moved: false };
    try { el.setPointerCapture(e.pointerId); } catch (_) {} });
  el.addEventListener('pointermove', e => {
    if (!d) return;
    if (!d.moved) { if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 10) return; d.moved = true; el.classList.add('drag'); }
    const [x, y] = lim(e.clientX - d.dx, e.clientY - d.dy); el.style.left = x + 'px'; el.style.top = y + 'px';
  });
  const end = () => {
    if (!d) return; const m = d.moved; d = null; el.classList.remove('drag');
    if (!m) return;
    dragged = true; setTimeout(() => { dragged = false; }, 250);
    store.set('flt.' + key, { x: parseFloat(el.style.left) / innerWidth, y: parseFloat(el.style.top) / innerHeight }); relayout();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  // nach dem Verschieben nicht auch noch auslösen
  el.addEventListener('click', e => { if (dragged) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  const f = { el, key, place }; floats.push(f); place(); return f;
}
addEventListener('resize', () => { floats.forEach(f => f.place()); relayout(); });

// Die bisherigen Einzelknöpfe bleiben im Hintergrund erhalten (ihre Funktionen werden aus „Mehr“ aufgerufen).
// Nur das Fadenkreuz erscheint, solange es eingeschaltet ist, damit man es wieder ausschalten kann.
document.body.insertAdjacentHTML('beforeend', '<button id="fabSearch" class="b3" aria-label="Ort suchen"><span class="ms">search</span></button>');
const R = () => (innerWidth - 66) / innerWidth, Y = px => px / innerHeight, T = () => topMin() + 6;
floatify($('#fabSearch'), 'search', () => ({ x: R(), y: Y(T() + 58) })).el.classList.add('dialhid');
floatify($('#mapsBtn'), 'maps', () => ({ x: R(), y: Y(T() + 124) })).el.classList.add('dialhid');
floatify($('#fabList'), 'list', () => ({ x: R(), y: Y(innerHeight - 220) })).el.classList.add('dialhid');
floatify($('#fabCross'), 'cross', () => ({ x: R(), y: Y(T() + 58) })).el.classList.add('dialhid');
{ const fb = $('#fabs'); if (fb && !fb.children.length) fb.remove(); }

// ---------- Knopf-Gruppe: „Mehr“ über dem Standort ----------
document.body.insertAdjacentHTML('beforeend', `<div id="dial"><div id="dialMenu" hidden></div>
  <button id="fabMore" class="b3 glass" aria-label="Weitere Knöpfe" aria-expanded="false"><span class="ms">more_horiz</span></button></div>`);
const dial = $('#dial'), menu = $('#dialMenu'), more = $('#fabMore'), loc = $('#loc');
loc.classList.add('glass'); dial.appendChild(loc);
const ITEMS = [
  ['search', 'search', 'Suche', () => searchOut()],
  ['best', 'emoji_events', 'Beste Plätze', () => { if (A.tools.best) A.tools.best(); }],
  ['maps', 'layers', 'Karten', () => $('#mapsBtn').click()],
  ['list', 'format_list_bulleted', 'Liste', () => $('#fabList').click()],
  ['cross', 'point_scan', 'Fadenkreuz', () => $('#fabCross').click()],
  ['ai', 'smart_toy', 'Assistent', () => { if (A.aiOpen) A.aiOpen(); }],
  ['set', 'settings', 'Einstellungen', () => { if (A.tools.settings) A.tools.settings(); }]];
let menuT = 0;
function menuOpen(on) {
  clearTimeout(menuT);
  if (!on) { if (!menu.hidden) { menu.hidden = true; more.classList.remove('on'); more.setAttribute('aria-expanded', 'false'); more.querySelector('.ms').textContent = 'more_horiz'; } return; }
  const cnt = ($('#fabList .cnt') || {}).textContent || '', xOn = $('#fabCross').classList.contains('on');
  menu.innerHTML = ITEMS.map(([k, ic, t], i) => `<div class="it${k === 'ai' ? ' ai' : ''}" style="animation-delay:${(ITEMS.length - 1 - i) * 25}ms"><span class="lbl" data-dk="${k}">${t}${k === 'cross' && xOn ? ' aus' : ''}</span>
    <button class="b3 glass${k === 'cross' && xOn ? ' on' : ''}" data-dk="${k}" aria-label="${t}"><span class="ms">${ic}</span>${k === 'list' && cnt ? `<span class="cnt">${cnt}</span>` : ''}</button></div>`).join('');
  const r = dial.getBoundingClientRect(), need = ITEMS.length * 60 + 12;
  const up = r.top - need > topMin() || r.bottom + need > innerHeight - 8;
  menu.className = (up ? 'up' : 'dn') + (r.left + r.width / 2 < innerWidth / 2 ? ' lft' : '');
  menu.hidden = false; more.classList.add('on'); more.setAttribute('aria-expanded', 'true'); more.querySelector('.ms').textContent = 'close';
  menuT = setTimeout(() => menuOpen(false), 8000);
}
more.addEventListener('click', () => menuOpen(menu.hidden));
menu.addEventListener('click', e => {
  const b = e.target.closest('[data-dk]'); if (!b) return;
  const it = ITEMS.find(x => x[0] === b.dataset.dk); menuOpen(false); if (it) it[3]();
});
if (map) map.on('click', () => menuOpen(false));
A.onBack.unshift(() => { if (!menu.hidden) { menuOpen(false); return true; } return false; });

// Gruppe verschieben (wie die anderen Knöpfe; erst ab 10 px Bewegung, damit Antippen normal auslöst)
{
  const lim = (x, y) => [Math.max(4, Math.min(innerWidth - dial.offsetWidth - 4, x)), Math.max(topMin(), Math.min(innerHeight - dial.offsetHeight - 4, y))];
  const def = () => ({ x: R(), y: Y(innerHeight - 280) });
  const place = () => { const p = store.get('flt.dial', null) || def(); const [x, y] = lim(p.x * innerWidth, p.y * innerHeight); dial.style.left = x + 'px'; dial.style.top = y + 'px'; };
  let d = null, dragged = false;
  dial.addEventListener('pointerdown', e => { if (e.button > 0 || e.target.closest('#dialMenu')) return; const r = dial.getBoundingClientRect(); d = { dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, id: e.pointerId, moved: false }; });
  dial.addEventListener('pointermove', e => {
    if (!d) return;
    if (!d.moved) { if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 10) return; d.moved = true; dial.classList.add('drag'); menuOpen(false); try { dial.setPointerCapture(d.id); } catch (_) {} }
    const [x, y] = lim(e.clientX - d.dx, e.clientY - d.dy); dial.style.left = x + 'px'; dial.style.top = y + 'px';
  });
  const end = () => { if (!d) return; const m = d.moved; d = null; dial.classList.remove('drag'); if (!m) return;
    dragged = true; setTimeout(() => { dragged = false; }, 250);
    store.set('flt.dial', { x: parseFloat(dial.style.left) / innerWidth, y: parseFloat(dial.style.top) / innerHeight }); relayout(); };
  dial.addEventListener('pointerup', end); dial.addEventListener('pointercancel', end);
  dial.addEventListener('click', e => { if (dragged) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  floats.push({ el: dial, key: 'dial', place }); place();
}

// Kompass im Standort-Knopf: ist die Karte gedreht, zeigt er die rote Nadel; Tipp richtet nach Norden aus
document.body.insertAdjacentHTML('beforeend', '<button id="fabNorth" class="b3" aria-label="Karte nach Norden ausrichten" hidden><span class="ms">navigation</span></button>');
{ const ic = loc.querySelector('.ms');
  const compass = () => { const b = map ? map.getBearing() : 0, rot = Math.abs(b) >= 0.5;
    loc.classList.toggle('cmp', rot); ic.textContent = rot ? 'navigation' : 'my_location'; ic.style.transform = rot ? `rotate(${-b}deg)` : '';
    loc.setAttribute('aria-label', rot ? 'Karte nach Norden ausrichten' : 'Mein Standort'); };
  if (map) { map.on('rotate', compass); map.on('load', compass); } compass();
  loc.addEventListener('click', e => { if (map && loc.classList.contains('cmp')) { e.stopImmediatePropagation(); map.easeTo({ bearing: 0, duration: 450 }); } }, true);
  $('#fabNorth').addEventListener('click', () => { if (map) map.easeTo({ bearing: 0, duration: 450 }); }); }

// Knöpfe, die unter einem offenen Fenster oder der ausgefahrenen Suche liegen, kurz ausblenden
function relayout() {
  const obs = [];
  ['#card', '#sheet'].forEach(s => { const p = $(s); if (p && p.classList.contains('open')) obs.push(p.getBoundingClientRect()); });
  if (!$('#top').classList.contains('sin')) { obs.push($('#sbar').getBoundingClientRect()); const rs = $('#results'); if (!rs.hidden) obs.push(rs.getBoundingClientRect()); }
  floats.forEach(({ el }) => {
    if (el.classList.contains('drag')) return;
    const r = { left: parseFloat(el.style.left), top: parseFloat(el.style.top) }; r.right = r.left + el.offsetWidth; r.bottom = r.top + el.offsetHeight;
    el.classList.toggle('fhide', obs.some(o => o.width && r.left < o.right && r.right > o.left && r.top < o.bottom + 4 && r.bottom > o.top - 4));
  });
  if (obs.length) menuOpen(false);
}
const later = () => { relayout(); setTimeout(relayout, 280); };
['#card', '#sheet', '#results'].forEach(s => new MutationObserver(later).observe($(s), { attributes: true, attributeFilter: ['class', 'style', 'hidden'] }));

// ---------- Suchzeile ein- und ausfahren ----------
const top = $('#top'), q = $('#q');
$('#sbar').insertAdjacentHTML('beforeend', '<button id="sClose" class="b3" aria-label="Suche einfahren"><span class="ms">expand_less</span></button>');
top.classList.add('sin');
const searchOpen = () => !top.classList.contains('sin');
function searchIn() {
  if (!searchOpen() || top.classList.contains('sout')) return;
  q.blur(); top.classList.add('sout');
  setTimeout(() => { top.classList.remove('sout'); top.classList.add('sin'); $('#results').hidden = true; later(); }, 180);
}
function searchOut() { top.classList.remove('sin', 'sout'); later(); setTimeout(() => q.focus(), 60); }
$('#fabSearch').addEventListener('click', () => { if (searchOpen()) searchIn(); else searchOut(); });
$('#sClose').addEventListener('click', searchIn);
// Treffer gewählt → wieder einfahren
$('#results').addEventListener('click', e => { if (e.target.closest('[data-i],[data-l]')) setTimeout(searchIn, 50); });
// Tipp auf die Karte mit leerer Suche → einfahren
if (map) map.on('click', () => { if (searchOpen() && !q.value.trim()) searchIn(); });
A.onBack.unshift(() => { if (searchOpen() && $('#results').hidden) { searchIn(); return true; } return false; });
A.searchOpen = searchOut;

// ---------- untere Leiste: Anfasser zum Ein- und Ausfahren ----------
const bar = $('#bar');
function barSet(down) {
  bar.classList.toggle('down', down); document.body.classList.toggle('bardown', down); store.set('barDown', down);
  bar.style.transform = ''; later();
}
barSet(!!store.get('barDown', false));
let g = null, barSwiped = false;
bar.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  const r = bar.getBoundingClientRect();
  g = { y0: e.clientY, x0: e.clientX, id: e.pointerId, grip: e.clientY < r.top + 2, h: r.height + (innerHeight - r.bottom), down: bar.classList.contains('down'), moved: false, t0: Date.now() };
});
bar.addEventListener('pointermove', e => {
  if (!g) return;
  const dy = e.clientY - g.y0;
  if (!g.moved) {
    if (Math.abs(dy) < 10 || Math.abs(dy) < Math.abs(e.clientX - g.x0)) return;
    if (!g.grip && !g.down && dy < 0) { g = null; return; }   // auf der Leiste nach oben wischen: nichts tun
    g.moved = true; bar.classList.add('dragging'); bar.classList.remove('down'); try { bar.setPointerCapture(g.id); } catch (_) {}
  }
  const base = g.down ? g.h : 0, off = Math.max(0, Math.min(g.h, base + dy));
  bar.style.transform = `translateY(${off}px)`;
});
const barEnd = e => {
  if (!g) return; const G = g; g = null; bar.classList.remove('dragging');
  if (!G.moved) { if (G.grip) barSet(!G.down); return; }
  barSwiped = true; setTimeout(() => { barSwiped = false; }, 400);
  const dy = (e && e.clientY != null ? e.clientY : G.y0) - G.y0, v = dy / Math.max(1, Date.now() - G.t0);
  barSet(G.down ? !(dy < -G.h * 0.3 || v < -0.4) : (dy > G.h * 0.3 || v > 0.4));
};
bar.addEventListener('pointerup', barEnd);
bar.addEventListener('pointercancel', () => barEnd(null));
bar.addEventListener('click', e => { if (barSwiped) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

// ---------- Knöpfe zurücksetzen (Kartenansicht → „Knöpfe zurücksetzen“) ----------
function fltReset() {
  floats.forEach(f => { store.set('flt.' + f.key, null); f.place(); });
  store.set('aiFab', null); window.dispatchEvent(new Event('resize'));
  barSet(false); toast('Knöpfe stehen wieder an ihrem Platz', 2200);
}
A.fltReset = fltReset; A.barShow = () => barSet(false); A.barIsDown = () => bar.classList.contains('down');
$('#card').addEventListener('click', e => { if (e.target.closest('[data-fltreset]')) fltReset(); });
// ---------- beim Start gleich zum eigenen Standort (ohne Meldung, falls kein GPS) ----------
if (map && navigator.geolocation && A.locate) {
  let touched = false; const t = e => { if (e && e.originalEvent) touched = true; };
  map.on('dragstart', t); map.on('zoomstart', t); map.on('rotatestart', t);
  setTimeout(() => A.locate(false, true).then(ll => {
    map.off('dragstart', t); map.off('zoomstart', t); map.off('rotatestart', t);
    if (touched || !ll || document.getElementById('airBar') && !document.getElementById('airBar').hidden) return;
    map.easeTo({ center: ll, zoom: Math.min(16, Math.max(map.getZoom(), 13)), duration: 800 });
  }).catch(() => {}), 300);
}
later();
})();
