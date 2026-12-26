// Camper App – Ortsgeschichten in der Ort-Karte
//  • Knopf „Erzähl mir was“ bei Route und Merken (klappt die Karte auf) und Block „Ortsgeschichten“ darunter: „Erzähl mir was“ lädt Reiseführer (Wikivoyage), Geschichte und Sehenswertes
//    (Wikipedia), eine Sage (Wikisource) und „Wussten Sie schon?“ (Wikidata) und liest sie der Reihe nach vor
//  • Tipp auf eine Geschichte liest genau diese vor; die Quelle steht immer dabei und führt zum Artikel
//  • Vorlese-Leiste mit Fortschritt, Pause und „Nächste“; beim Schließen der Ort-Karte liest sie oben weiter
//  Daten und Vorleser kommen aus navi/geschichten.js (derselbe Baustein wie im Navi)
(() => {
const A = window.App, OG = window.Ortsgeschichten;
if (!A || !OG) return;
const { esc, toast, $ } = A;
const SHOW = /^(stell|cheap|camp|womopark|rast|park|hof|mine|place|imp:|sight|museum|castle|zoo|wiki|lake)/;
const KIND_IC = { 'Reiseführer': 'luggage', 'Geschichte': 'history_edu', 'Sage': 'auto_stories', 'Wussten Sie schon?': 'lightbulb' };

document.head.insertAdjacentHTML('beforeend', `<style>
.story{margin:12px 0 4px;padding:12px 12px 10px;border-radius:18px;background:linear-gradient(180deg,rgba(255,255,255,.78),rgba(226,240,253,.72));border:1px solid rgba(255,255,255,.9);box-shadow:0 6px 18px rgba(21,93,166,.14),inset 0 1px 0 #fff}
.story .sh{display:flex;align-items:center;gap:8px;font-weight:800;color:var(--deep);font-size:15px}
.story .sh>.ms{font-size:22px;color:var(--acc)}
.story .sh small{display:block;font-weight:600;color:var(--sub);font-size:12px}
.story .play{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:10px 0 4px;padding:12px;border-radius:14px;color:#fff;font-weight:800;font-size:16px}
.story .play .ms{font-size:24px}
.story .sl{margin-top:6px}
.story .it{display:flex;gap:10px;padding:9px 6px;border-top:1px solid rgba(21,93,166,.12);cursor:pointer}
.story .it:first-child{border-top:0}
.story .it .ic2{flex:0 0 34px;height:34px;border-radius:11px;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,#4DB0FA,#2490EC);box-shadow:0 2px 0 #1A6FC2}
.story .it .ic2 .ms{font-size:19px}
.story .it b{display:block;font-size:14px;color:var(--ink)}
.story .it p{margin:2px 0 3px;font-size:13px;line-height:1.38;color:#2b4763}
.story .it .src{font-size:11.5px;color:#6a86a2;text-decoration:none}
.story .it .src .ms{font-size:13px;vertical-align:-2px}
.story .it .kind{font-size:11px;font-weight:800;letter-spacing:.3px;text-transform:uppercase;color:var(--acc)}
.story .it.on{background:rgba(77,176,250,.16);border-radius:12px;border-top-color:transparent}
.story .it.on+.it{border-top-color:transparent}
.story .note{font-size:11.5px;color:#6a86a2;text-align:center;margin-top:6px}
.story .wait{display:flex;align-items:center;justify-content:center;gap:8px;padding:12px;color:var(--sub);font-size:13.5px}
.story .wait .ms{animation:ogspin 1.1s linear infinite}
@keyframes ogspin{to{transform:rotate(360deg)}}
#ogBar{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;color:#fff;background:linear-gradient(180deg,#2490EC,#155DA6);box-shadow:0 6px 16px rgba(21,93,166,.35);z-index:9}
#ogBar[hidden]{display:none}
.story #ogBar{position:sticky;bottom:0;margin:10px -4px 0}
#ogBar.float{position:fixed;left:12px;right:12px;top:calc(var(--st) + 12px);max-width:520px;margin:0 auto}
#ogBar>.ms{font-size:26px}
#ogBar .t{flex:1;min-width:0}
#ogBar .t b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ogBar .t small{font-size:11.5px;opacity:.88;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ogBar .bar{height:4px;border-radius:3px;background:rgba(255,255,255,.3);margin-top:5px;overflow:hidden}
#ogBar .bar i{display:block;height:100%;width:0;background:#fff;transition:width .3s}
#ogBar button{flex:0 0 40px;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.2);color:#fff;display:grid;place-items:center}
#ogBar button .ms{font-size:22px}
</style>`);

// ---------- Vorleser ----------
const S = { place: null, items: null, key: '', loading: false };   // Geschichten des Orts, der gerade vorliest
let curO = null;                                                     // Ort der offenen Ort-Karte
const keyOf = o => o ? o.lat.toFixed(4) + ',' + o.lon.toFixed(4) : '';
const pl = OG.player({
  onChange: st => { bar(st); mark(st); },
  onEnd: () => { bar(null); mark(null); },
  onError: () => { bar(null); mark(null); toast('Vorlesen ist hier nicht möglich – die Texte kannst du lesen'); }
});

const barEl = document.createElement('div');
barEl.id = 'ogBar'; barEl.hidden = true; barEl.setAttribute('role', 'status');
barEl.innerHTML = '<span class="ms">graphic_eq</span><div class="t"><b></b><small></small><div class="bar"><i></i></div></div><button data-og="pause" aria-label="Pause"><span class="ms">pause</span></button><button data-og="next" aria-label="Nächste Geschichte"><span class="ms">skip_next</span></button><button data-og="stop" aria-label="Vorlesen beenden"><span class="ms">close</span></button>';
document.body.appendChild(barEl);
barEl.addEventListener('click', e => {
  const b = e.target.closest('[data-og]'); if (!b) return; e.stopPropagation();
  const w = b.dataset.og;
  if (w === 'pause') pl.toggle(); else if (w === 'next') pl.next(); else pl.stop();
});
function placeBar() {
  const box = $('#card.open .story'), here = box && box.dataset.key === S.key;
  if (here) { if (barEl.parentNode !== box) box.appendChild(barEl); barEl.classList.remove('float'); }
  else { if (barEl.parentNode !== document.body) document.body.appendChild(barEl); barEl.classList.add('float'); }
}
function bar(st) {
  if (!st || st.st === 'idle' || !st.item) { barEl.hidden = true; const p = $('#card .story .play'); if (p) p.innerHTML = '<span class="ms">play_circle</span>Erzähl mir was'; return; }
  const it = st.item;
  barEl.querySelector('b').textContent = it.title;
  barEl.querySelector('small').textContent = `${st.st === 'pause' ? 'angehalten · ' : ''}${it.kind} · ${st.i + 1} von ${st.n} · ${it.src}`;
  barEl.querySelector('.bar i').style.width = Math.round(st.frac * 100) + '%';
  barEl.querySelector('[data-og=pause] .ms').textContent = st.st === 'pause' ? 'play_arrow' : 'pause';
  barEl.querySelector('[data-og=pause]').setAttribute('aria-label', st.st === 'pause' ? 'Weiter' : 'Pause');
  barEl.querySelector('[data-og=next]').hidden = st.i >= st.n - 1;
  barEl.hidden = false; placeBar();
  const p = $('#card .story .play');
  if (p && p.closest('.story').dataset.key === S.key) p.innerHTML = `<span class="ms">${st.st === 'pause' ? 'play_arrow' : 'graphic_eq'}</span>${st.st === 'pause' ? 'Weiter vorlesen' : 'Liest vor …'}`;
}
function mark(st) {
  const box = $('#card .story'); if (!box) return;
  box.querySelectorAll('.it.on').forEach(x => x.classList.remove('on'));
  if (!st || st.st === 'idle' || box.dataset.key !== S.key) return;
  const el = box.querySelector(`.it[data-i="${st.i}"]`); if (el) el.classList.add('on');
}

// ---------- Block in der Ort-Karte ----------
const prev = A.cardExtras;
A.cardExtras = o => {
  if (prev) prev(o);
  const body = $('#card .body'); if (!body || body.querySelector('.story')) return;
  curO = o;
  if (!SHOW.test(String(o.k || ''))) return;
  const key = keyOf(o), mine = S.items && S.key === key;
  const h = `<div class="story" data-key="${key}"><div class="sh"><span class="ms">auto_stories</span><span>Ortsgeschichten<small>${mine ? subTxt(S.place, S.items) : 'Reiseführer, Geschichte, Sagen und Fakten aus der Umgebung'}</small></span></div>
    <button class="b3 on play" data-ogplay><span class="ms">play_circle</span>Erzähl mir was</button>
    <div class="sl">${mine ? listHtml(S.items) : ''}</div>${mine ? note() : ''}</div>`;
  const acts = body.querySelector('.acts');
  if (acts) acts.insertAdjacentHTML('afterend', h); else body.insertAdjacentHTML('beforeend', h);
  // gleich sichtbar: Knopf direkt bei Route und Merken
  if (acts) acts.insertAdjacentHTML('beforeend', '<button class="b3" data-ogact><span class="ms">auto_stories</span>Erzähl mir was</button>');
  if (mine) { bar(pl.state()); mark(pl.state()); } else placeBar();
};
const subTxt = (place, items) => `${place ? esc(place) + ' · ' : ''}${items.length} ${items.length === 1 ? 'Geschichte' : 'Geschichten'} in der Nähe`;
const note = () => '<div class="note">Auszüge, gekürzt · Tipp auf eine Geschichte liest sie vor · Quelle antippen öffnet den Artikel</div>';
function listHtml(items) {
  return items.map((it, i) => `<div class="it" data-i="${i}"><span class="ic2"><span class="ms">${it.kind === 'Sehenswert' ? (it.ic === 'build' ? 'construction' : it.ic) : (KIND_IC[it.kind] || 'auto_stories')}</span></span><div>
    <span class="kind">${esc(it.kind)}</span><b>${esc(it.title)}</b><p>${esc(it.text)}</p>
    <a class="src" href="${esc(it.url || '#')}" target="_blank" rel="noopener" data-ogsrc>${esc(it.src)} <span class="ms">open_in_new</span></a></div></div>`).join('');
}
async function loadFor(box, o) {
  const key = box.dataset.key;
  box.querySelector('.sl').innerHTML = '<div class="wait"><span class="ms">progress_activity</span>Suche Geschichten in Wikivoyage, Wikipedia, Wikisource und Wikidata …</div>';
  let res;
  try { res = await OG.load(o.lat, o.lon, { radius: 3000 }); }
  catch (e) { box.querySelector('.sl').innerHTML = `<div class="wait">${navigator.onLine === false ? 'Ohne Internet gibt es keine Ortsgeschichten.' : 'Die Quellen antworten gerade nicht – bitte später noch einmal.'}</div>`; return null; }
  if (!document.body.contains(box)) return res;
  if (!res.items.length) { box.querySelector('.sl').innerHTML = '<div class="wait">Hier haben wir leider keine Geschichte gefunden.</div>'; box.querySelector('.play').hidden = true; return res; }
  box.querySelector('.sh small').innerHTML = subTxt(res.place, res.items);
  box.querySelector('.sl').innerHTML = listHtml(res.items);
  if (!box.querySelector('.note')) box.querySelector('.sl').insertAdjacentHTML('afterend', note());
  box.dataset.loaded = '1'; box._res = res; box.dataset.key = key;
  return res;
}
async function start(box, i) {
  const o = curO; if (!o) return;
  const key = box.dataset.key;
  if (S.key === key && S.items && pl.busy && i == null) { pl.toggle(); return; }
  let res = box._res || (S.key === key && S.items ? { place: S.place, items: S.items } : null);
  if (!res) { box.querySelector('.play').disabled = true; res = await loadFor(box, o); box.querySelector('.play').disabled = false; }
  if (!res || !res.items.length) return;
  S.place = res.place; S.items = res.items; S.key = key;
  pl.play(res.items, i || 0);
}
$('#card').addEventListener('click', e => {
  if (e.target.closest('[data-ogsrc]')) { e.stopPropagation(); return; }   // Link zum Artikel normal öffnen
  if (e.target.closest('[data-ogact]')) {
    const bx = $('#card .story'), c = $('#card'); if (!bx) return;
    if (typeof window.panelSize === 'function') window.panelSize(c, 'full'); else { c.classList.add('full'); c.classList.remove('half'); }
    setTimeout(() => bx.scrollIntoView({ behavior: 'smooth', block: 'start' }), 320);
    start(bx, null); return;
  }
  const box = e.target.closest('.story'); if (!box) return;
  if (e.target.closest('[data-ogplay]')) { start(box, null); return; }
  const it = e.target.closest('.it[data-i]');
  if (it && !e.target.closest('#ogBar')) start(box, +it.dataset.i);
});
// Ort-Karte geschlossen oder gewechselt: die Leiste bleibt oben sichtbar, solange vorgelesen wird
new MutationObserver(() => { if (!barEl.hidden) placeBar(); }).observe($('#card'), { childList: true, subtree: false, attributes: true, attributeFilter: ['class'] });
A.stories = { player: pl, load: OG.load };
})();
