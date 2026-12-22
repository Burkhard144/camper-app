// Camper App – frei verschiebbare Knöpfe, einfahrbare Suchzeile und einfahrbare untere Leiste
//  • Alle runden Knöpfe auf der Karte (Suche, Kartenansicht, Standort, Liste, Fadenkreuz) schweben und lassen sich
//    mit dem Finger verschieben; die Lage bleibt gespeichert. Antippen löst wie gewohnt aus.
//  • Die Suchzeile oben ist eingefahren; Tipp auf die Lupe fährt sie aus, der Pfeil (oder Zurück) fährt sie wieder ein.
//  • Die untere Leiste hat einen Anfasser: nach unten ziehen versteckt sie, Antippen oder Hochziehen holt sie zurück.
//  • Kompass-Knopf, sobald die Karte gedreht ist (Tipp = wieder nach Norden).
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
#fabNorth .ms{color:#D32F2F;font-size:30px}
#aiFab{z-index:7}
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

// Lupe für die Suche (neu), Kartenansicht und Standort aus der Suchzeile, Liste und Fadenkreuz von rechts unten
document.body.insertAdjacentHTML('beforeend', '<button id="fabSearch" class="b3" aria-label="Ort suchen"><span class="ms">search</span></button>');
const R = () => (innerWidth - 66) / innerWidth, Y = px => px / innerHeight, T = () => topMin() + 6;
floatify($('#fabSearch'), 'search', () => ({ x: R(), y: Y(T() + 58) }));
floatify($('#mapsBtn'), 'maps', () => ({ x: R(), y: Y(T() + 124) }));
floatify($('#loc'), 'loc', () => ({ x: R(), y: Y(T() + 190) }));
floatify($('#fabList'), 'list', () => ({ x: R(), y: Y(innerHeight - 220) }));
floatify($('#fabCross'), 'cross', () => ({ x: R(), y: Y(innerHeight - 154) }));
{ const fb = $('#fabs'); if (fb && !fb.children.length) fb.remove(); }

// Kompass: erscheint, sobald die Karte gedreht ist; die Nadel zeigt nach Norden, Tipp richtet die Karte wieder nach Norden aus
document.body.insertAdjacentHTML('beforeend', '<button id="fabNorth" class="b3" aria-label="Karte nach Norden ausrichten"><span class="ms">navigation</span></button>');
floatify($('#fabNorth'), 'north', () => ({ x: R(), y: Y(T() + 256) }));
{ const north = $('#fabNorth'), needle = north.querySelector('.ms');
  const compass = () => { const b = map ? map.getBearing() : 0; needle.style.transform = `rotate(${-b}deg)`; north.classList.toggle('nhide', Math.abs(b) < 0.5); };
  if (map) { map.on('rotate', compass); map.on('load', compass); } compass();
  north.addEventListener('click', () => { if (map) map.easeTo({ bearing: 0, duration: 450 }); }); }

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
$('#card').addEventListener('click', e => {
  if (!e.target.closest('[data-fltreset]')) return;
  floats.forEach(f => { store.set('flt.' + f.key, null); f.place(); });
  store.set('aiFab', null); window.dispatchEvent(new Event('resize'));
  barSet(false); toast('Knöpfe stehen wieder an ihrem Platz', 2200);
});
later();
})();
