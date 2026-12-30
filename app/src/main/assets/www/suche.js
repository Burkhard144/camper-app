// Camper App – Suche mit Gedächtnis und Sprachsuche
//  6. Beim Antippen der Suche: letzte Suchen und eigene Plätze (nächste zuerst), ohne etwas einzutippen
//  7. Mikrofon in der Suchzeile: Ort sagen statt tippen (Android-Spracherkennung, wie beim Assistenten)
(() => {
const A = window.App, { $, esc, store, toast } = A, map = A.map;
const q = $('#q'), res = $('#results');
let recent = store.get('recent', []);

document.head.insertAdjacentHTML('beforeend', `<style>
#results .rh{display:flex;align-items:center;justify-content:space-between;padding:9px 14px 4px;font-size:12px;font-weight:800;letter-spacing:.3px;text-transform:uppercase;color:var(--sub)}
#results .rh [data-rclr]{cursor:pointer;color:var(--acc);font-size:12px;font-weight:800;text-transform:none;letter-spacing:0;padding:2px 4px}
#sMic{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:var(--acc);flex:none;padding:0}
#sMic.on{color:#fff;animation:micP 1s ease-in-out infinite}
@keyframes micP{50%{transform:scale(1.1)}}
</style>`);

A.onSearchPick = pl => {
  if (!pl || pl.lat == null) return;
  const key = x => `${(x.name || '').toLowerCase()}|${(+x.lat).toFixed(3)},${(+x.lon).toFixed(3)}`;
  recent = [{ name: pl.name || pl.sub || 'Ort', sub: pl.sub || '', lat: +pl.lat, lon: +pl.lon }, ...recent.filter(x => key(x) !== key(pl))].slice(0, 8);
  store.set('recent', recent);
  setTimeout(() => { q.value = ''; }, 250);   // beim nächsten Öffnen gleich das Gedächtnis zeigen
};
// Gedächtnis zeigen, solange weniger als 3 Zeichen eingegeben sind
A.searchMemory = v => {
  v = (v || '').trim().toLowerCase();
  const c = map ? map.getCenter() : null;
  const rec = recent.filter(x => !v || x.name.toLowerCase().includes(v) || x.sub.toLowerCase().includes(v));
  const mine = (A.myPlaces ? A.myPlaces() : []).filter(p => !v || String(p.name || '').toLowerCase().includes(v))
    .map(p => ({ p, d: c ? A.km([c.lng, c.lat], [p.lon, p.lat]) : 0 })).sort((a, b) => a.d - b.d).slice(0, 6).map(x => x.p);
  if (!rec.length && !mine.length) return false;
  res.innerHTML = (rec.length ? `<div class="rh">Zuletzt gesucht<span data-rclr role="button" tabindex="0">Verlauf löschen</span></div>` + rec.map((x, i) => `<button data-rr="${i}"><span class="ms">history</span><span>${esc(x.name)}<small>${esc(x.sub)}</small></span></button>`).join('') : '')
    + (mine.length ? `<div class="rh">Meine Plätze</div>` + mine.map(p => `<button data-rm="${esc(p.id)}"><span class="ms" style="color:#C2185B">bookmark</span><span>${esc(p.name || 'Mein Platz')}<small>${esc(p.note || '')}</small></span></button>`).join('') : '');
  res.hidden = false; res.dataset.q = '';
  res.onclick = e => {
    if (e.target.closest('[data-rclr]')) { recent = []; store.set('recent', recent); if (!A.searchMemory(q.value)) { res.hidden = true; res.innerHTML = ''; res.onclick = null; } return; }
    const r = e.target.closest('[data-rr]'), m = e.target.closest('[data-rm]');
    if (!r && !m) return;
    res.hidden = true; q.blur();
    if (r) { const x = rec[+r.dataset.rr]; map.flyTo({ center: [x.lon, x.lat], zoom: Math.max(map.getZoom(), 13) }); A.searchShow({ lat: x.lat, lon: x.lon, name: x.name, sub: x.sub }); }
    else { const p = (A.myPlaces() || []).find(y => String(y.id) === m.dataset.rm); if (p) { map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 13) }); A.showMine(p.id); } }
  };
  return true;
};
q.addEventListener('focus', () => { if (q.value.trim().length < 3) A.searchMemory(q.value); });

// ---------- Sprachsuche ----------
const sClose = $('#sClose');
(sClose || q).insertAdjacentHTML(sClose ? 'beforebegin' : 'afterend', '<button id="sMic" class="b3" aria-label="Ort sagen"><span class="ms">mic</span></button>');
const mic = $('#sMic');
function heard(text) {
  mic.classList.remove('on');
  text = String(text || '').split('\n')[0].trim(); if (!text) return;
  q.value = text; q.focus(); q.dispatchEvent(new Event('input'));
}
mic.addEventListener('click', () => {
  if (mic.classList.contains('on')) return;
  if (window.AndroidBridge && AndroidBridge.listen) {
    window.naviVoiceState = st => mic.classList.toggle('on', st === 'listen');
    window.naviVoice = (text, err) => { mic.classList.remove('on'); if (text) heard(text); else if (err) toast(err, 2500); };
    mic.classList.add('on'); toast('Sprich jetzt – z. B. „Stellplatz Winterberg“', 2200);
    try { AndroidBridge.listen(); } catch (e) { mic.classList.remove('on'); toast('Spracheingabe nicht verfügbar'); }
    return;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Spracheingabe gibt es hier nicht – in der App geht es'); return; }
  const r = new SR(); r.lang = I18N.tts; r.interimResults = false; mic.classList.add('on');
  r.onresult = e => heard(e.results[0][0].transcript); r.onerror = () => { mic.classList.remove('on'); toast('Nichts verstanden'); }; r.onend = () => mic.classList.remove('on');
  try { r.start(); } catch (e) { mic.classList.remove('on'); }
});
})();
