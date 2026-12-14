// Camper App – Nivellieren: Wasserwaage über den Lagesensor des Handys und Höhenausgleich je Rad
{
const A = window.App, { store, toast, $ } = A;
const cfg = Object.assign({ wb: 4.0, tr: 1.8, ob: 0, og: 0 }, store.get('level', {}));
const saveCfg = () => store.set('level', cfg);
const n1 = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ','), num = v => String(v).replace('.', ',');
let raw = null, sm = null, seen = false, timer = null;

function onOri(e) {
  if (e.beta == null || e.gamma == null) return;
  seen = true; raw = { b: e.beta, g: e.gamma };
  sm = sm ? { b: sm.b * 0.8 + raw.b * 0.2, g: sm.g * 0.8 + raw.g * 0.2 } : { ...raw };
}
function stop() { window.removeEventListener('deviceorientation', onOri); clearInterval(timer); timer = null; }

function open() {
  sm = null; seen = false;
  const body = A.page.open('Nivellieren', `
  <p class="muted">Leg das Handy flach auf den Boden oder den Tisch im Wohnmobil. Die Oberkante des Handys zeigt nach vorne in Fahrtrichtung.</p>
  <div class="box" style="text-align:center">
    <svg id="lvSvg" viewBox="0 0 240 300" width="100%" style="max-width:300px" role="img" aria-label="Wohnmobil von oben mit Ausgleich je Rad">
      <rect x="60" y="30" width="120" height="240" rx="26" fill="#e6f2fd" stroke="#1F7FDB" stroke-width="3"/>
      <path d="M72 58 Q120 34 168 58" fill="none" stroke="#1F7FDB" stroke-width="3"/>
      <text x="120" y="22" text-anchor="middle" font-size="13" font-weight="800" fill="#155DA6">vorne</text>
      <g id="lvWheels"></g>
      <circle cx="120" cy="150" r="46" fill="#fff" stroke="#b4d3f1" stroke-width="2"/><circle cx="120" cy="150" r="10" fill="none" stroke="#8fbfee" stroke-width="1.5"/>
      <line x1="74" y1="150" x2="166" y2="150" stroke="#dbe8f5"/><line x1="120" y1="104" x2="120" y2="196" stroke="#dbe8f5"/>
      <circle id="lvBub" cx="120" cy="150" r="13" fill="#4DB0FA" stroke="#1A6FC2" stroke-width="2.5"/>
    </svg>
    <div id="lvTxt" style="font-size:17px;font-weight:800;color:var(--deep);margin-top:6px">Warte auf den Lagesensor …</div>
    <div id="lvDeg" class="muted"></div>
  </div>
  <div class="box"><h3>Fahrzeug</h3>
    <div class="two"><div class="fld"><label for="lvWb">Radstand (m)</label><input id="lvWb" inputmode="decimal" value="${num(cfg.wb)}"></div>
    <div class="fld"><label for="lvTr">Spurweite (m)</label><input id="lvTr" inputmode="decimal" value="${num(cfg.tr)}"></div></div>
    <p class="muted">Radstand = Abstand Vorder- zu Hinterachse, Spurweite = Abstand der Räder links zu rechts. Beides steht im Fahrzeugschein oder Datenblatt; ohne genaue Werte stimmen die Zentimeter nur ungefähr.</p>
    <div class="btns"><button class="b3 btn" id="lvZero"><span class="ms">adjust</span>Nullpunkt setzen</button><button class="b3 btn" id="lvReset">Nullpunkt löschen</button></div>
    <p class="muted">„Nullpunkt setzen“ nur, wenn das Handy auf einer sicher waagerechten Fläche liegt – zum Beispiel, wenn das Fahrzeug schon gerade steht.</p>
  </div>`, stop);
  window.addEventListener('deviceorientation', onOri);
  body.querySelector('#lvWb').onchange = e => { const v = parseFloat(e.target.value.replace(',', '.')); if (v > 1 && v < 10) { cfg.wb = v; saveCfg(); } };
  body.querySelector('#lvTr').onchange = e => { const v = parseFloat(e.target.value.replace(',', '.')); if (v > 0.8 && v < 3) { cfg.tr = v; saveCfg(); } };
  body.querySelector('#lvZero').onclick = () => { if (!sm) { toast('Noch keine Werte vom Sensor'); return; } cfg.ob = sm.b; cfg.og = sm.g; saveCfg(); toast('Nullpunkt gesetzt'); };
  body.querySelector('#lvReset').onclick = () => { cfg.ob = 0; cfg.og = 0; saveCfg(); toast('Nullpunkt gelöscht'); };
  const t0 = Date.now();
  timer = setInterval(() => {
    if (!$('#lvSvg')) { stop(); return; }
    if (!seen) { if (Date.now() - t0 > 2500) $('#lvTxt').textContent = 'Kein Lagesensor gefunden – auf diesem Gerät geht die Wasserwaage leider nicht.'; return; }
    const b = sm.b - cfg.ob, g = sm.g - cfg.og, r = Math.PI / 180;
    // Höhe je Rad: vorne (+y) höher bei b > 0, rechts (+x) tiefer bei g > 0
    const W = [['VL', 1, -1, 78, 70], ['VR', 1, 1, 162, 70], ['HL', -1, -1, 78, 232], ['HR', -1, 1, 162, 232]].map(([n, fy, fx, sx, sy]) =>
      ({ n, sx, sy, h: fy * cfg.wb / 2 * Math.tan(b * r) - fx * cfg.tr / 2 * Math.tan(g * r) }));
    const top = Math.max(...W.map(w => w.h));
    W.forEach(w => w.lift = Math.round((top - w.h) * 100));
    $('#lvWheels').innerHTML = W.map(w => `<rect x="${w.sx - 16}" y="${w.sy - 22}" width="32" height="44" rx="7" fill="${w.lift >= 1 ? '#F59E0B' : '#155DA6'}"/>
      <text x="${w.sx + (w.sx < 120 ? -26 : 26)}" y="${w.sy + 5}" text-anchor="${w.sx < 120 ? 'end' : 'start'}" font-size="15" font-weight="800" fill="${w.lift >= 1 ? '#9a5300' : '#155DA6'}">${w.lift >= 1 ? '+' + w.lift + ' cm' : 'ok'}</text>`).join('');
    const k = 4, bx = Math.max(-34, Math.min(34, -g * k)), by = Math.max(-34, Math.min(34, -b * k));
    $('#lvBub').setAttribute('cx', 120 + bx); $('#lvBub').setAttribute('cy', 150 + by);
    const level = Math.abs(b) < 0.3 && Math.abs(g) < 0.3;
    $('#lvBub').setAttribute('fill', level ? '#4DB0FA' : '#9AD4FF');
    $('#lvTxt').textContent = level ? 'Steht gerade' : 'Orange Räder anheben (Auffahrkeil)';
    $('#lvDeg').textContent = `Längs ${n1(Math.abs(b))}° ${Math.abs(b) < 0.3 ? '' : b > 0 ? '(vorne höher)' : '(hinten höher)'} · Quer ${n1(Math.abs(g))}° ${Math.abs(g) < 0.3 ? '' : g > 0 ? '(links höher)' : '(rechts höher)'}`;
  }, 150);
}
A.tools.level = open;
}
