// Camper App – Notfall → „Panne – Hilfe holen“
//  • Wo stehe ich: Straße, Autobahn, Fahrtrichtung, zwischen welchen Anschlussstellen, Kilometer, Adresse
//  • Pannen-Zettel mit Ort, GPS, Fahrzeugmaßen (über 3,5 t: LKW-Abschleppwagen), Kennzeichen, Personen, Hund
//    → teilen, SMS, WhatsApp, kopieren, groß zum Vorlesen am Telefon
//  • Pannendienste anrufen (eigene Nummern zuerst) und Hilfe in der Nähe: Abschleppdienste, LKW- und Wohnmobil-Werkstätten
//  Daten und Text kommen aus navi/panne.js (derselbe Baustein wie im Navi)
(() => {
const A = window.App, P = window.Panne;
if (!A || !P) return;
const { esc, toast, store, $ } = A;
document.head.insertAdjacentHTML('beforeend', `<style>
.pnwhere b{display:block;font-size:15.5px;line-height:1.35;color:var(--ink)}
.pnwhere small{display:block;color:var(--sub);margin-top:2px}
.pntips summary{font-weight:800;color:#D32F2F;cursor:pointer;list-style:revert}
.pntips ol{margin:8px 0 2px 18px;padding:0;font-size:14px;line-height:1.45}
.pntext{white-space:pre-wrap;font:13px/1.45 ui-monospace,Menlo,monospace;background:rgba(36,144,236,.08);border-radius:14px;padding:10px 12px;margin:8px 0;max-height:240px;overflow:auto}
.pntext.big{font:18px/1.5 inherit;font-family:inherit;max-height:none}
.pnacts{display:flex;flex-wrap:wrap;gap:8px}
.pnacts .b3{flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:6px;padding:10px 12px;text-decoration:none}
.pnchk{display:flex;align-items:center;gap:10px;margin:6px 0 2px;font-size:15px}
.pnchk input{width:22px;height:22px;accent-color:var(--acc)}
.pnrow{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid rgba(21,93,166,.12)}
.pnrow:first-child{border-top:0}
.pnrow .t{flex:1;min-width:0}
.pnrow .t b{display:block;font-size:14.5px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pnrow .t small{display:block;color:var(--sub);font-size:12.5px}
.pnrow .k{font-size:11px;font-weight:800;color:var(--acc);text-transform:uppercase;letter-spacing:.3px}
.pnrow .b3{flex:none;padding:8px 12px;display:flex;align-items:center;gap:4px;text-decoration:none}
.pnbtn{display:flex;align-items:center;gap:12px;width:100%;margin:2px 0 6px;padding:12px 14px;border-radius:18px;text-align:left}
.pnbtn .ms{font-size:30px;color:#E65100}
.pnbtn b{display:block;font-size:16px;color:var(--ink)}
.pnbtn small{display:block;color:var(--sub);font-size:12.5px}
</style>`);

const ST = { info: null, help: null, busy: false };
function fields() {
  const x = P.extra(), prof = store.get('sosProfile', {}) || {};
  return { plate: x.plate != null && x.plate !== '' ? x.plate : (prof.plate || ''), people: x.people || '', dog: !!x.dog, what: x.what || '', phone: x.phone || '' };
}
function read(body) {
  const v = id => body.querySelector(id).value.trim();
  const x = { plate: v('#pnPlate'), people: v('#pnPeople'), dog: body.querySelector('#pnDog').checked, what: v('#pnWhat'), phone: v('#pnPhone') };
  P.saveExtra(x); return x;
}
function render(body) {
  const t = P.note(ST.info, P.vehicle(), read(body));
  body.querySelector('#pnText').textContent = t;
  body.querySelector('#pnSms').href = P.smsUrl(t); body.querySelector('#pnWa').href = P.waUrl(t);
  const w = body.querySelector('#pnWhere');
  if (!ST.info) { w.innerHTML = `<span class="muted">${ST.busy ? 'Standort wird ermittelt …' : 'Kein Standort – bitte GPS erlauben und „Ort neu bestimmen“ tippen.'}</span>`; return; }
  const wt = P.whereText(ST.info), a = ST.info.addr && ST.info.addr.text;
  w.innerHTML = `<b>${esc(wt || a || 'Dein Standort')}</b>${wt && a ? `<small>${esc(a)}</small>` : ''}<small>GPS ${ST.info.lat.toFixed(5)}, ${ST.info.lon.toFixed(5)}${ST.busy ? ' · wird aktualisiert …' : ''}</small>`;
}
function helpHtml() {
  const L = ST.help;
  if (L == null) return '<p class="muted">Suche Abschleppdienste und Werkstätten in der Nähe …</p>';
  if (!L.length) return '<p class="muted">Hier ist in OpenStreetMap kein Abschleppdienst und keine Werkstatt eingetragen – ruf deinen Pannendienst an.</p>';
  return L.map((r, i) => `<div class="pnrow"><div class="t"><span class="k">${esc(r.label)}</span><b>${esc(r.name)}</b><small>${esc(P.fmtD(r.d))}${r.place ? ' · ' + esc(r.place) : ''}${r.hours ? ' · ' + esc(r.hours) : ''}${r.phone ? ' · ' + esc(r.phone) : ''}</small></div>
    ${r.phone ? `<a class="b3 on" href="${P.telHref(r.phone)}"><span class="ms">call</span>Anrufen</a>` : ''}<button class="b3" data-pnmap="${i}" aria-label="Auf der Karte"><span class="ms">map</span></button></div>`).join('');
}
async function locate(body) {
  ST.busy = true; render(body);
  let ll = null;
  try { ll = await A.locate(false, true); } catch (e) { ll = A.me || null; }
  if (!ll) { ST.busy = false; ST.info = null; render(body); return; }
  try { ST.info = await P.locate(ll[1], ll[0], {}); } catch (e) { ST.info = { lat: ll[1], lon: ll[0], t: Date.now() }; }
  ST.busy = false; if (!body.isConnected) return; render(body);
  ST.help = null; body.querySelector('#pnHelp').innerHTML = helpHtml();
  try { ST.help = await P.help(ST.info.lat, ST.info.lon); } catch (e) { ST.help = null; if (body.isConnected) body.querySelector('#pnHelp').innerHTML = '<p class="muted">Die Kartendaten-Server antworten gerade nicht – „Ort neu bestimmen“ versucht es noch einmal.</p>'; return; }
  if (body.isConnected) body.querySelector('#pnHelp').innerHTML = helpHtml();
}
function page() {
  const own = store.get('ownNums', []) || [];
  const f = fields();
  const tel = (l, n) => `<div class="pnrow"><div class="t"><b>${esc(l)}</b><small>${esc(n)}</small></div><a class="b3 on" href="${P.telHref(n)}"><span class="ms">call</span>Anrufen</a></div>`;
  const body = A.page.open('Panne – Hilfe holen', `
    <a class="sos" href="tel:112"><span class="ms">call</span><b>112</b><span>Notruf, wenn jemand verletzt ist oder Gefahr besteht</span></a>
    <div class="box pnwhere"><h3>Wo stehst du?</h3><div id="pnWhere"></div>
      <button class="b3 btn" id="pnRe" style="margin-top:8px"><span class="ms">my_location</span>Ort neu bestimmen</button></div>
    <details class="box pntips"><summary>Erst sichern – so geht's</summary><ol>${P.TIPS.map(t => `<li>${esc(t)}</li>`).join('')}</ol></details>
    <div class="box"><h3>Pannen-Zettel</h3>
      <div class="two"><div class="fld"><label for="pnPlate">Kennzeichen</label><input id="pnPlate" autocomplete="off" value="${esc(f.plate)}"></div>
        <div class="fld"><label for="pnPeople">Personen an Bord</label><input id="pnPeople" type="number" min="1" max="12" inputmode="numeric" value="${esc(f.people)}"></div></div>
      <label class="pnchk"><input type="checkbox" id="pnDog"${f.dog ? ' checked' : ''}>Hund an Bord</label>
      <div class="fld"><label for="pnWhat">Was ist los?</label><input id="pnWhat" autocomplete="off" placeholder="z. B. Motor aus, Reifen geplatzt" value="${esc(f.what)}"></div>
      <div class="fld"><label for="pnPhone">Rückrufnummer</label><input id="pnPhone" type="tel" inputmode="tel" autocomplete="off" value="${esc(f.phone)}"></div>
      <pre id="pnText" class="pntext"></pre>
      <div class="pnacts"><button class="b3 on" id="pnShare"><span class="ms">share</span>Teilen</button><a class="b3" id="pnSms" href="#"><span class="ms">sms</span>SMS</a>
        <a class="b3" id="pnWa" href="#"><span class="ms">chat</span>WhatsApp</a><button class="b3" id="pnCopy"><span class="ms">content_copy</span>Kopieren</button>
        <button class="b3" id="pnBig"><span class="ms">text_increase</span>Groß zum Vorlesen</button></div></div>
    <div class="box"><h3>Pannendienst anrufen</h3>${own.map(o => tel(o.l, o.n)).join('')}${P.CLUBS.map(([l, n]) => tel(l, n)).join('')}
      <p class="muted">Eigene Nummern (Schutzbrief, Werkstatt) trägst du unter Notfall → Pannendienste ein.</p></div>
    <div class="box"><h3>Hilfe in der Nähe</h3><div id="pnHelp">${helpHtml()}</div></div>
    <p class="muted">Ob ein Betrieb Fahrzeuge über 3,5 t oder 3 m Höhe bergen kann, bitte am Telefon fragen – die Maße stehen im Pannen-Zettel. Daten aus OpenStreetMap, ohne Gewähr. Pannendienst-Nummern: adac.de und ace.de (Dezember 2026).</p>`);
  render(body);
  body.addEventListener('input', e => { if (e.target.matches('#pnPlate,#pnPeople,#pnWhat,#pnPhone,#pnDog')) render(body); });
  body.addEventListener('change', e => { if (e.target.matches('#pnDog')) render(body); });
  body.addEventListener('click', e => {
    const t = e.target.closest('button,a'); if (!t) return;
    if (t.id === 'pnRe') locate(body);
    else if (t.id === 'pnShare') { const r = P.share(body.querySelector('#pnText').textContent, 'Pannen-Zettel'); if (r === 'copy') toast('Pannen-Zettel kopiert'); else if (!r) toast('Teilen ist hier nicht möglich'); }
    else if (t.id === 'pnCopy') toast(P.copy(body.querySelector('#pnText').textContent) ? 'Pannen-Zettel kopiert' : 'Kopieren ist hier nicht möglich');
    else if (t.id === 'pnBig') { const x = body.querySelector('#pnText'); x.classList.toggle('big'); t.lastChild.textContent = x.classList.contains('big') ? 'Normal anzeigen' : 'Groß zum Vorlesen'; }
    else if (t.dataset.pnmap != null) { const r = (ST.help || [])[+t.dataset.pnmap]; if (r) { A.page.close(); A.map.flyTo({ center: [r.lon, r.lat], zoom: 15 }); setTimeout(() => A.showPlace({ lat: r.lat, lon: r.lon, name: r.name }), 400); } }
  });
  if (ST.info && Date.now() - ST.info.t < 5 * 60000) { body.querySelector('#pnHelp').innerHTML = helpHtml(); }
  else locate(body);
}
A.tools.panne = page;
// großer Knopf im Notfall-Menü unter dem 112-Feld
A.panneButton = () => '<button class="b3 pnbtn" data-k="panne"><span class="ms">car_repair</span><span><b>Panne? Hilfe holen</b><small>Pannen-Zettel mit Ort und Maßen, Abschleppdienst, Werkstatt</small></span></button>';
})();
