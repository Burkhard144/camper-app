// Camper App – Bußgeldrechner: Tempoverstöße in Deutschland (bis/über 3,5 t) und Bußgelder im Ausland
// Quellen: Bußgeldkatalog (Stand Nov. 2026, bussgeldkatalog.org) und ADAC-Übersicht Ausland (Stand 3/2026). Ohne Gewähr.
{
const A = window.App, { esc, store } = A;
// [bis km/h, Bußgeld €, Punkte, Fahrverbot Monate, Fahrverbot nur bei Wiederholung]
const DE = {
  pkw: {
    in:  [[10, 30, 0, 0], [15, 50, 0, 0], [20, 70, 0, 0], [25, 115, 1, 0], [30, 180, 1, 1, 1], [40, 260, 2, 1], [50, 400, 2, 1], [60, 560, 2, 2], [70, 700, 2, 3], [999, 800, 2, 3]],
    out: [[10, 20, 0, 0], [15, 40, 0, 0], [20, 60, 0, 0], [25, 100, 1, 0], [30, 150, 1, 1, 1], [40, 200, 1, 1, 1], [50, 320, 2, 1], [60, 480, 2, 1], [70, 600, 2, 2], [999, 700, 2, 3]] },
  big: {
    in:  [[10, 40, 0, 0], [15, 60, 0, 0], [20, 160, 1, 0], [25, 175, 1, 0], [30, 235, 2, 1], [40, 340, 2, 1], [50, 560, 2, 1], [60, 700, 2, 2], [999, 800, 2, 3]],
    out: [[10, 30, 0, 0], [15, 50, 0, 0], [20, 140, 1, 0], [25, 150, 1, 0], [30, 175, 1, 1, 1], [40, 255, 2, 1], [50, 480, 2, 1], [60, 600, 2, 2], [999, 700, 2, 3]] }
};
// Land: Promille | 20 km/h zu schnell | über 50 km/h | Rotlicht | Handy | Parken  (ADAC, Stand 3/2026)
const AUS = [
  ['Belgien', '0,5', 'ab 115 €', 'ab 300 €', 'ab 175 €', 'ab 115 €', 'ab 60 €'],
  ['Bosnien-Herzegowina', '0,3', 'ab 50 €', 'ab 200 €', 'ab 50 €', 'ab 50 €', '20 €'],
  ['Bulgarien', '0,5', 'ab 20 €', 'ab 310 €', 'ab 50 €', 'ab 50 €', 'ab 25 €'],
  ['Dänemark', '0,5', 'ab 180 €', 'ab 630 €', '270 €', '270 €', 'ab 70 €'],
  ['Estland', '0,2', '240 €', '1.600 €', 'ab 400 €', 'ab 160 €', 'bis 400 €'],
  ['Finnland', '0,5', '200 €', 'nach Einkommen', '100 €', '100 €', 'ab 20 €'],
  ['Frankreich', '0,5', 'ab 135 €', '1.500 €', 'ab 135 €', 'ab 135 €', 'ab 15 €'],
  ['Griechenland', '0,5', '100 €', '700 €', '700 €', '350 €', 'ab 40 €'],
  ['Großbritannien', '0,8 (Schottland 0,5)', '115–1.160 €', '115–2.900 €', 'ab 115 €', 'ab 230 €', 'ab 55 €'],
  ['Irland', '0,5', 'ab 160 €', 'ab 160 €', 'ab 80 €', '120 €', 'ab 80 €'],
  ['Island', '0,5', 'ab 210 €', 'ab 895 €', '345 €', '275 €', '140 €'],
  ['Italien', '0,5', 'ab 175 €', 'ab 545 €', 'ab 170 €', 'ab 250 €', 'ab 45 €'],
  ['Kroatien', '0,5', '130 €', 'ab 1.320 €', 'ab 390 €', '130 €', 'ab 30 €'],
  ['Lettland', '0,5', 'ab 20 €', 'ab 240 €', 'ab 30 €', 'ab 25 €', 'ab 30 €'],
  ['Litauen', '0,4', 'ab 15 €', 'ab 450 €', 'ab 60 €', 'ab 60 €', 'ab 20 €'],
  ['Luxemburg', '0,5', 'ab 50 €', 'ab 145 €', '145 €', '250 €', 'ab 25 €'],
  ['Montenegro', '0,3', 'ab 70 €', 'ab 150 €', 'ab 70 €', 'ab 60 €', 'ab 60 €'],
  ['Niederlande', '0,5', 'ab 230 €', 'Strafverfahren', '320 €', '440 €', 'ab 130 €'],
  ['Nordmazedonien', '0,5', 'ab 20 €', 'ab 300 €', 'ab 300 €', '45 €', 'ab 45 €'],
  ['Norwegen', '0,2', 'ab 750 €', 'ab 1.365 €', '875 €', '935 €', 'ab 30 €'],
  ['Österreich', '0,5', 'ab 60 €', 'bis 7.500 €', 'ab 70 €', 'ab 100 €', 'ab 20 €'],
  ['Polen', '0,2', 'ab 50 €', 'ab 355 €', '120 €', '120 €', 'ab 25 €'],
  ['Portugal', '0,5', 'ab 120 €', 'ab 300 €', 'ab 120 €', 'ab 120 €', 'ab 30 €'],
  ['Rumänien', '0,0', 'ab 80 €', 'ab 360 €', 'ab 240 €', 'ab 160 €', 'ab 80 €'],
  ['Schweden', '0,2', 'ab 215 €', 'ab 360 €', 'ab 220 €', '135 €', 'ab 20 €'],
  ['Schweiz', '0,5', 'ab 190 €', 'nach Einkommen', '265 €', '105 €', 'ab 40 €'],
  ['Serbien', '0,3', 'ab 50 €', 'ab 125 €', 'ab 125 €', 'ab 40 €', 'ab 50 €'],
  ['Slowakei', '0,0', 'ab 40 €', 'ab 370 €', 'ab 100 €', 'ab 100 €', 'ab 30 €'],
  ['Slowenien', '0,5', 'ab 40 €', 'ab 1.200 €', '250 €', '250 €', 'ab 40 €'],
  ['Spanien', '0,5', 'ab 100 €', 'ab 600 €', 'ab 200 €', 'ab 200 €', 'bis 200 €'],
  ['Tschechien', '0,0', 'ab 60 €', 'ab 280 €', 'ab 180 €', 'ab 100 €', 'ab 100 €'],
  ['Türkei', '0,5', 'ab 10 €', 'ab 25 €', 'ab 10 €', 'ab 10 €', 'ab 5 €'],
  ['Ungarn', '0,0', 'ab 125 €', 'ab 250 €', 'ab 200 €', 'ab 65 €', 'bis 390 €']];

let S = Object.assign({ tab: 'de', big: null, where: 'out', allowed: 80, measured: 100 }, store.get('fine', {}));
const save = () => store.set('fine', S);
const isBig = () => S.big != null ? S.big : ((A.vehicle && A.vehicle().weight) || 0) > 3.5;

function calc() {
  const m = +S.measured || 0, al = +S.allowed || 0;
  const tol = m <= 100 ? 3 : Math.ceil(m * 0.03);              // Messtoleranz: bis 100 km/h 3 km/h, darüber 3 %
  const over = Math.max(0, m - tol - al);
  if (!over) return { over, tol };
  const row = DE[isBig() ? 'big' : 'pkw'][S.where].find(r => over <= r[0]);
  return { over, tol, fine: row[1], pts: row[2], ban: row[3], repeat: !!row[4] };
}
function resHtml() {
  const r = calc();
  return !r.over ? `<p style="font-size:18px;font-weight:800;color:var(--deep)">Nach Abzug der Toleranz (${r.tol} km/h) nicht zu schnell.</p>`
    : `<div class="two" style="text-align:center">
        <div><div class="muted">Vorwurf</div><b style="font-size:26px;color:var(--deep)">${r.over} km/h</b><div class="muted">zu schnell (nach ${r.tol} km/h Toleranz)</div></div>
        <div><div class="muted">Bußgeld</div><b style="font-size:26px;color:var(--deep)">${r.fine} €</b><div class="muted">${r.fine >= 60 ? 'plus 28,50 € Gebühren' : 'Verwarnungsgeld'}</div></div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:12px">
        <span class="tag2${r.pts ? ' ora' : ''}">${r.pts ? r.pts + ' Punkt' + (r.pts > 1 ? 'e' : '') + ' in Flensburg' : 'keine Punkte'}</span>
        <span class="tag2${r.ban && !r.repeat ? ' red' : ''}">${r.ban ? r.ban + ' Monat' + (r.ban > 1 ? 'e' : '') + ' Fahrverbot' + (r.repeat ? ' (nur im Wiederholungsfall)' : '') : 'kein Fahrverbot'}</span></div>`;
}
function deView() {
  const res = resHtml();
  return `<div class="box"><h3>Fahrzeug</h3><div class="seg" id="fBig"><button class="b3${!isBig() ? ' on' : ''}" data-b="0">bis 3,5 t</button><button class="b3${isBig() ? ' on' : ''}" data-b="1">über 3,5 t</button></div>
      <div class="seg" id="fWhere"><button class="b3${S.where === 'in' ? ' on' : ''}" data-w="in">innerorts</button><button class="b3${S.where === 'out' ? ' on' : ''}" data-w="out">außerorts / Autobahn</button></div>
      <div class="two"><div class="fld"><label for="fAl">Erlaubt (km/h)</label><input id="fAl" inputmode="numeric" value="${esc(S.allowed)}"></div><div class="fld"><label for="fMe">Gemessen (km/h)</label><input id="fMe" inputmode="numeric" value="${esc(S.measured)}"></div></div></div>
    <div class="box" id="fRes">${res}</div>
    <div class="box"><h3>Tempolimits für Wohnmobile in Deutschland</h3>
      <p style="margin:4px 0"><b>bis 3,5 t:</b> innerorts 50 · außerorts 100 · Autobahn Richtgeschwindigkeit 130</p>
      <p style="margin:4px 0"><b>über 3,5 t bis 7,5 t:</b> innerorts 50 · außerorts 80 · Autobahn 100 (als Wohnmobil zugelassen)</p></div>
    <p class="muted">Regelsätze nach Bußgeldkatalog für Ersttäter, Stand November 2026. Über 3,5 t gilt der Satz für Kfz über 3,5 t (wie Lkw). Ohne Gewähr – maßgeblich ist der Bescheid.</p>`;
}
function ausView() {
  return `<p class="muted">Bußgelder im Ausland (Mindest- bzw. Regelbeträge für Pkw). Quelle: ADAC, Stand März 2026. Über 3,5 t und in Wiederholungsfällen kann es teurer werden.</p>
    <div class="fld"><label for="fQ">Land suchen</label><input id="fQ" placeholder="z. B. Frankreich" value="${esc(S.q || '')}"></div>
    <div id="fList">${list()}</div>`;
}
function list() {
  const q = (S.q || '').toLowerCase();
  return AUS.filter(r => !q || r[0].toLowerCase().includes(q)).map(([n, pro, v20, v50, rot, handy, park]) => `<details class="box"><summary style="font-weight:800;cursor:pointer;color:var(--deep);min-height:26px">${esc(n)} <span class="muted">· 20 km/h zu schnell: ${esc(v20)}</span></summary>
    <div class="lines" style="margin-top:8px">
      <div><span class="ms">speed</span><span>20 km/h zu schnell: <b>${esc(v20)}</b> · über 50 km/h: <b>${esc(v50)}</b></span></div>
      <div><span class="ms">traffic</span><span>Rotlicht: <b>${esc(rot)}</b></span></div>
      <div><span class="ms">smartphone</span><span>Handy am Steuer: <b>${esc(handy)}</b></span></div>
      <div><span class="ms">local_parking</span><span>Falschparken: <b>${esc(park)}</b></span></div>
      <div><span class="ms">local_bar</span><span>Promillegrenze: <b>${esc(pro)} ‰</b></span></div></div></details>`).join('') || '<p class="muted">Kein Land gefunden.</p>';
}
function open() {
  const body = A.page.open('Bußgeldrechner', '');
  const render = () => {
    body.innerHTML = `<div class="seg"><button class="b3${S.tab === 'de' ? ' on' : ''}" data-t="de">Deutschland</button><button class="b3${S.tab === 'aus' ? ' on' : ''}" data-t="aus">Ausland</button></div>` + (S.tab === 'de' ? deView() : ausView());
  };
  render();
  body.onclick = e => {
    const t = e.target.closest('[data-t]'); if (t) { S.tab = t.dataset.t; save(); render(); return; }
    const b = e.target.closest('#fBig [data-b]'); if (b) { S.big = b.dataset.b === '1'; save(); render(); return; }
    const w = e.target.closest('#fWhere [data-w]'); if (w) { S.where = w.dataset.w; if (w.dataset.w === 'in') S.allowed = 50; save(); render(); }
  };
  body.oninput = e => {
    if (e.target.id === 'fAl') { S.allowed = e.target.value.replace(/\D/g, ''); save(); A.$('#fRes').innerHTML = resHtml(); }
    if (e.target.id === 'fMe') { S.measured = e.target.value.replace(/\D/g, ''); save(); A.$('#fRes').innerHTML = resHtml(); }
    if (e.target.id === 'fQ') { S.q = e.target.value; save(); A.$('#fList').innerHTML = list(); }
  };
}
A.fines = {
  big: isBig,
  de(over, where, big) { if (over <= 0) return null; const r = DE[big ? 'big' : 'pkw'][where].find(x => over <= x[0]); return { fine: r[1], pts: r[2], ban: r[3], repeat: !!r[4] }; },
  abroad: name => AUS.find(r => r[0] === name)
};
A.tools.fine = open;
}
