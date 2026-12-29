// Camper App – Solar- und Batterie-Rechner: Verbrauch pro Tag, Solarertrag je Monat, wie lange der Strom reicht
{
const A = window.App, { esc, store } = A;
// grobe Richtwerte für Deutschland, Modul flach auf dem Dach: Ertrag in Wh je Wp und Tag (vor Verlusten)
const SUN = [0.6, 1.2, 2.2, 3.5, 4.3, 4.6, 4.5, 3.9, 2.8, 1.7, 0.8, 0.5];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const DEF = {
  ah: 200, chem: 'li', volt: 12, wp: 200, month: new Date().getMonth(),
  items: [['Kompressor-Kühlschrank', 45, 8], ['LED-Licht', 10, 4], ['Wasserpumpe', 60, 0.3], ['Heizungsgebläse', 15, 6], ['Handys laden', 10, 2], ['Router / WLAN', 8, 12], ['Fernseher + SAT', 60, 2]]
};
let C = Object.assign({}, DEF, store.get('solar', {}));
const save = () => store.set('solar', C);
const n0 = v => Math.round(v).toLocaleString(I18N.loc), n1 = v => (Math.round(v * 10) / 10).toLocaleString(I18N.loc);
const pn = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x >= 0 ? x : 0; };

function calc() {
  const use = C.items.reduce((s, [, w, h]) => s + pn(w) * pn(h), 0);
  const dod = C.chem === 'li' ? 0.9 : 0.5;
  const cap = pn(C.ah) * C.volt * dod;
  const sun = pn(C.wp) * SUN[C.month] * 0.75;        // 25 % Verluste: Laderegler, Schmutz, Temperatur, Schräglage
  const net = sun - use;
  return { use, cap, sun, net, days: net >= 0 ? Infinity : cap / -net };
}
function result() {
  const r = calc(), el = A.$('#slRes'); if (!el) return;
  const pct = r.use ? Math.min(100, Math.round(r.sun / r.use * 100)) : 100;
  el.innerHTML = `<div class="two" style="text-align:center">
      <div><div class="muted">Verbrauch pro Tag</div><b style="font-size:24px;color:var(--deep)">${n0(r.use)} Wh</b><div class="muted">≈ ${n1(r.use / C.volt)} Ah</div></div>
      <div><div class="muted">Solar im ${MON[C.month]}</div><b style="font-size:24px;color:var(--deep)">${n0(r.sun)} Wh</b><div class="muted">≈ ${n1(r.sun / C.volt)} Ah</div></div></div>
    <div class="muted" style="margin-top:10px">Solar deckt ${pct} % des Verbrauchs</div><div class="prog"><i style="width:${pct}%"></i></div>
    <p style="font-size:17px;font-weight:800;color:var(--deep);margin:12px 0 4px">${r.days === Infinity ? 'Die Sonne reicht – die Batterie wird an einem durchschnittlichen Tag nicht leerer.' : `Die Batterie reicht etwa ${r.days < 1 ? 'weniger als einen Tag' : n1(r.days) + ' Tage'}.`}</p>
    <p class="muted">Nutzbar sind etwa ${n0(r.cap)} Wh (${C.chem === 'li' ? 'Lithium: 90 %' : 'AGM/Gel: 50 %'} von ${n0(pn(C.ah))} Ah). Grobe Schätzung: Sonnenwerte sind Mittelwerte für Deutschland mit flach liegendem Modul, abzüglich 25 % Verluste. Bewölkte Tage bringen deutlich weniger.</p>`;
}
function open() {
  const body = A.page.open('Solar & Batterie', `
  <div class="box"><h3>Batterie</h3>
    <div class="seg" id="slChem"><button class="b3${C.chem === 'li' ? ' on' : ''}" data-c="li">Lithium</button><button class="b3${C.chem === 'agm' ? ' on' : ''}" data-c="agm">AGM / Gel</button></div>
    <div class="two"><div class="fld"><label for="slAh">Kapazität (Ah)</label><input id="slAh" inputmode="decimal" value="${esc(C.ah)}"></div>
    <div class="fld"><label for="slWp">Solarleistung (Wp)</label><input id="slWp" inputmode="decimal" value="${esc(C.wp)}"></div></div>
    <div class="fld"><label for="slMon">Reisemonat</label><select id="slMon">${MON.map((m, i) => `<option value="${i}"${i === C.month ? ' selected' : ''}>${m}</option>`).join('')}</select></div></div>
  <div class="box" id="slRes"></div>
  <div class="box"><h3>Verbraucher</h3><p class="muted">Leistung in Watt und Stunden pro Tag – trag deine eigenen Geräte ein.</p>
    <div id="slList"></div>
    <div class="btns"><button class="b3 btn" id="slAdd"><span class="ms">add</span>Gerät hinzufügen</button><button class="b3 btn" id="slDef">Beispielwerte</button></div></div>`);
  const list = () => {
    A.$('#slList').innerHTML = C.items.map(([n, w, h], i) => `<div style="display:grid;grid-template-columns:minmax(0,1fr) 72px 72px 40px;gap:6px;align-items:end;margin-bottom:6px">
      <div class="fld" style="margin:0"><label for="sn${i}">Gerät</label><input id="sn${i}" data-i="${i}" data-k="0" value="${esc(n)}"></div>
      <div class="fld" style="margin:0"><label for="sw${i}">Watt</label><input id="sw${i}" data-i="${i}" data-k="1" inputmode="decimal" value="${esc(String(w).replace('.', ','))}"></div>
      <div class="fld" style="margin:0"><label for="sh${i}">Std.</label><input id="sh${i}" data-i="${i}" data-k="2" inputmode="decimal" value="${esc(String(h).replace('.', ','))}"></div>
      <button class="del" data-del="${i}" aria-label="Gerät entfernen"><span class="ms">delete</span></button></div>`).join('');
  };
  list(); result();
  body.oninput = e => {
    const t = e.target;
    if (t.id === 'slAh') C.ah = t.value; else if (t.id === 'slWp') C.wp = t.value;
    else if (t.dataset.i != null) { const it = C.items[+t.dataset.i]; it[+t.dataset.k] = +t.dataset.k ? t.value.replace(',', '.') : t.value; }
    save(); result();
  };
  body.onchange = e => { if (e.target.id === 'slMon') { C.month = +e.target.value; save(); result(); } };
  body.onclick = e => {
    const c = e.target.closest('#slChem [data-c]'); if (c) { C.chem = c.dataset.c; save(); body.querySelectorAll('#slChem .b3').forEach(b => b.classList.toggle('on', b === c)); result(); return; }
    const d = e.target.closest('[data-del]'); if (d) { C.items.splice(+d.dataset.del, 1); save(); list(); result(); return; }
    if (e.target.closest('#slAdd')) { C.items.push(['Neues Gerät', 10, 1]); save(); list(); result(); return; }
    if (e.target.closest('#slDef')) { C.items = DEF.items.map(x => x.slice()); save(); list(); result(); }
  };
}
A.tools.solar = open;
}
