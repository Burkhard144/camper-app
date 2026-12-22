// Camper App – Ort in park4night oder Search for Sites öffnen
//  • kopiert „PLZ Ort, Land“, den Namen oder die Koordinaten in die Zwischenablage (änderbar)
//  • öffnet die App an dieser Stelle; dort bist du mit deinem eigenen Konto angemeldet
//  • ist die App nicht installiert: park4night-Internetseite an der Position
//  Es werden keine Daten aus park4night oder Search for Sites übernommen – nur der Ort wird übergeben.
(() => {
const A = window.App, { esc, toast, $ } = A;
const NAVS = (() => { try { return JSON.parse(localStorage.getItem('navSettings') || '{}'); } catch (e) { return {}; } })();
const APPS = {
  p4n: { name: 'park4night', pkg: 'fr.tramb.park4night', web: (la, lo) => `https://park4night.com/de/search?lat=${la}&lng=${lo}&z=14` },
  sfs: { name: 'Search for Sites', mode: 'launch', pkg: NAVS.sfsPkg || 'com.kal.searchforsites.searchforsites', web: () => 'https://www.searchforsites.co.uk/' }
};
const ll = t => `${(+t.lat).toFixed(5)}, ${(+t.lon).toFixed(5)}`;

document.head.insertAdjacentHTML('beforeend', `<style>
#appPick{position:fixed;inset:0;z-index:18;background:rgba(5,25,45,.32);display:flex;align-items:flex-end;justify-content:center;padding:16px 12px calc(var(--sb) + 16px)}
#appPick[hidden]{display:none}
#appPick .pnl{width:min(420px,100%);padding:14px 16px 16px;border-radius:24px;display:flex;flex-direction:column;gap:11px;
  background:linear-gradient(180deg,rgba(255,255,255,.95),rgba(226,240,253,.93));backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid #fff;box-shadow:0 14px 34px rgba(21,93,166,.35)}
#appPick .hd{display:flex;align-items:center;gap:10px}
#appPick .hd h3{flex:1;margin:0;font-size:18px;color:var(--deep)}
#appPick .hd .b3{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;color:var(--acc)}
#appPick .nm{font-size:13.5px;color:var(--sub);margin-top:-6px}
#appPick .cl{font-size:13px;color:var(--deep);font-weight:700}
#appPick .seg{margin:0}
#appPick .seg .b3{flex:1;justify-content:center}
#apTxt{font:inherit;font-size:16px;font-weight:700;color:var(--deep);background:#fff;border:2px solid var(--acc);border-radius:12px;padding:10px 12px;width:100%;box-sizing:border-box}
#appPick .row{display:flex;align-items:center;gap:12px;padding:10px 12px;text-align:left;color:var(--deep)}
#appPick .row b{display:block;font-size:16px}
#appPick .row small{display:block;font-size:12.5px;color:var(--sub);font-weight:600}
#appPick .row .bdg{width:46px;height:46px;border-radius:13px;display:grid;place-items:center;color:#fff;font:900 13px/1 sans-serif;flex:none;box-shadow:inset 0 -3px 0 rgba(0,0,0,.18)}
</style>`);
document.body.insertAdjacentHTML('beforeend', `<div id="appPick" hidden><div class="pnl" role="dialog" aria-label="Ort in App öffnen">
  <div class="hd"><h3>Ort öffnen in …</h3><button class="b3" data-apx aria-label="Schließen"><span class="ms">close</span></button></div>
  <div class="nm"></div>
  <div class="cl">Wird beim Öffnen kopiert – in der App ins Suchfeld einfügen (änderbar):</div>
  <div class="seg"><button class="b3 on" data-cp="place">Ort</button><button class="b3" data-cp="name">Name</button><button class="b3" data-cp="ll">Koordinaten</button></div>
  <input id="apTxt" type="text" autocomplete="off" spellcheck="false" aria-label="Text zum Einfügen">
  <button class="b3 row" data-app="p4n"><span class="bdg" style="background:#2b7a3d">P4N</span><span><b>park4night</b><small>App mit deinem Konto, sonst Internetseite</small></span></button>
  <button class="b3 row" data-app="sfs"><span class="bdg" style="background:#1f5fa8">SfS</span><span><b>Search for Sites</b><small>App starten, kopiert nur den Ortsnamen</small></span></button>
</div></div>`);
const el = $('#appPick'), inp = $('#apTxt');
let tgt = null, mode = 'place';

// Ort im Klartext: Gemeinde mit PLZ und Land – das finden die Suchen von park4night und Search for Sites
async function placeText(t) {
  let town = '', zip = '', country = '';
  const ask = async url => { const c = new AbortController(), to = setTimeout(() => c.abort(), 4000); try { return await (await fetch(url, { signal: c.signal })).json(); } finally { clearTimeout(to); } };
  // zuerst Photon (komoot), nur wenn dort kein Ort steht einmal Nominatim (OpenStreetMap) – beides nur auf Tipp
  try { const j = await ask(`https://photon.komoot.io/reverse?lon=${t.lon}&lat=${t.lat}&lang=de&limit=1`), p = j.features && j.features[0] && j.features[0].properties;
    if (p) { town = p.city || p.town || p.village || p.district || ''; zip = p.postcode || ''; country = p.country || ''; } } catch (e) {}
  if (!town) { try { const a = (await ask(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=de&lat=${t.lat}&lon=${t.lon}`)).address || {};
    town = a.city || a.town || a.village || a.municipality || ''; zip = zip || a.postcode || ''; country = country || a.country || ''; } catch (e) {} }
  if (!town) return ll(t);
  zip = String(zip).split(/[;,]/)[0].trim();
  return [[zip, town].filter(Boolean).join(' '), country].filter(Boolean).join(', ');
}
async function fill() {
  const t = tgt; if (!t) return;
  el.querySelectorAll('[data-cp]').forEach(b => b.classList.toggle('on', b.dataset.cp === mode));
  inp.placeholder = '';
  if (mode === 'll') { inp.value = ll(t); return; }
  if (mode === 'name') { inp.value = t.name && !/^(Markierter Punkt|Gewählter Ort|Ort|Platz)$/.test(t.name) ? t.name : ''; inp.placeholder = 'kein Name bekannt'; return; }
  if (t.placeTxt) { inp.value = t.placeTxt; return; }
  inp.value = ''; inp.placeholder = 'Ort wird ermittelt …';
  const s = await placeText(t); t.placeTxt = s; if (tgt === t && mode === 'place') inp.value = s;
}
function copy(s) { try { if (window.AndroidBridge && AndroidBridge.copyText) { AndroidBridge.copyText(s); return; } } catch (e) {} try { navigator.clipboard.writeText(s).catch(() => {}); } catch (e) {} }
async function launch(id) {
  const a = APPS[id], t = tgt; if (!a || !t) return;
  const la = (+t.lat).toFixed(6), lo = (+t.lon).toFixed(6), web = a.web(la, lo);
  let s = inp.value.trim();
  if (!s) s = mode === 'll' ? ll(t) : (t.placeTxt || await placeText(t));
  // Search for Sites findet nur den reinen Ortsnamen (ohne PLZ, Land, Zusätze in Klammern)
  if (id === 'sfs' && mode === 'place') s = s.replace(/^\d{4,5}\s+/, '').split(',')[0].replace(/\s*\(.*?\)/g, '').trim() || s;
  copy(s); close();
  if (window.AndroidBridge && AndroidBridge.openApp) {
    let r = null;
    try { r = AndroidBridge.openApp(a.pkg, a.mode === 'launch' ? '' : `geo:0,0?q=${encodeURIComponent(s)}`, web); } catch (e) {}
    if (r === 'web') toast(`${a.name} ist nicht installiert – Internetseite geöffnet`, 4000);
    else if (r === 'none') toast(`${a.name} ist nicht installiert`, 3500);
    else toast(`Kopiert: ${s} – falls nötig in ${a.name} ins Suchfeld einfügen`, 4500);
    return;
  }
  window.open(web, '_blank'); toast(`Kopiert: ${s}`, 4000);
}
function close() { el.hidden = true; }
A.appPick = t => { tgt = { lat: +t.lat, lon: +t.lon, name: t.name || '' }; mode = 'place'; el.querySelector('.nm').textContent = `${tgt.name || 'Ort'} · ${ll(tgt)}`; el.hidden = false; fill(); };
el.addEventListener('click', e => {
  if (e.target === el || e.target.closest('[data-apx]')) return close();
  const c = e.target.closest('[data-cp]'); if (c) { mode = c.dataset.cp; fill(); return; }
  const b = e.target.closest('[data-app]'); if (b) launch(b.dataset.app);
});
A.onBack.unshift(() => { if (!el.hidden) { close(); return true; } return false; });
})();
