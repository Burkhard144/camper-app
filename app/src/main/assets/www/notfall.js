// Camper App – Notfall: Notrufnummern je Land, Pannendienste, Notfallprofil und QR-Notfallkarte
{
const A = window.App, { esc, store, toast } = A;
const NATIVE = window.CamperBridge || null;

// Notrufnummern: Polizei, Rettung, Feuerwehr. n112: 112 nicht überall zuverlässig.
// Quelle: Wikipedia „List of emergency telephone numbers“ (Stand Dez. 2026), Österreich: oesterreich.gv.at – ohne Gewähr
const C = {
  DE: ['Deutschland', '110', '112', '112', 'Ärztlicher Bereitschaftsdienst 116 117'],
  AT: ['Österreich', '133', '144', '122', 'Bergrettung 140 · Pannenhilfe ÖAMTC 120, ARBÖ 123'],
  CH: ['Schweiz', '117', '144', '118', '112 landet je nach Kanton bei der Polizei'],
  LI: ['Liechtenstein', '117', '144', '118'],
  FR: ['Frankreich', '17', '15', '18'],
  IT: ['Italien', '112', '112', '112'],
  ES: ['Spanien', '112', '112', '112'],
  PT: ['Portugal', '112', '112', '112'],
  NL: ['Niederlande', '112', '112', '112'],
  BE: ['Belgien', '101', '112', '112'],
  LU: ['Luxemburg', '112', '112', '112'],
  DK: ['Dänemark', '112', '112', '112'],
  SE: ['Schweden', '112', '112', '112'],
  NO: ['Norwegen', '112', '113', '110'],
  FI: ['Finnland', '112', '112', '112'],
  IS: ['Island', '112', '112', '112'],
  PL: ['Polen', '997', '999', '998'],
  CZ: ['Tschechien', '158', '155', '150'],
  SK: ['Slowakei', '158', '155', '150'],
  HU: ['Ungarn', '107', '104', '105'],
  SI: ['Slowenien', '113', '112', '112'],
  HR: ['Kroatien', '192', '194', '193'],
  BA: ['Bosnien und Herzegowina', '122', '124', '123', null, true],
  RS: ['Serbien', '192', '194', '193'],
  ME: ['Montenegro', '122', '124', '123', null, true],
  AL: ['Albanien', '129', '127', '128', '112 nur Rettung und nur per Handy', true],
  MK: ['Nordmazedonien', '192', '194', '193', null, true],
  GR: ['Griechenland', '100', '166', '199'],
  BG: ['Bulgarien', '166', '150', '160'],
  RO: ['Rumänien', '112', '112', '112'],
  TR: ['Türkei', '112', '112', '112'],
  GB: ['Großbritannien', '999', '999', '999', '112 geht auch'],
  IE: ['Irland', '999', '999', '999', '112 geht auch'],
  EE: ['Estland', '112', '112', '112'],
  LV: ['Lettland', '112', '112', '112'],
  LT: ['Litauen', '112', '112', '112'],
  AD: ['Andorra', '110', '116', '118', null, true],
  MC: ['Monaco', '17', '18', '18'],
  SM: ['San Marino', '113', '118', '115']
};
// Pannendienste – Quellen: adac.de, ace.de (Dez. 2026); AvD laut GTÜ-Übersicht 2022, bitte vor der Reise prüfen
const BREAK = [
  ['ADAC Pannenhilfe Deutschland', '089 20 20 40 00'],
  ['ADAC Pannenhilfe aus dem Ausland', '+49 89 22 22 22'],
  ['ADAC Ambulanz-Service (krank oder verletzt im Ausland)', '+49 89 76 76 76'],
  ['ACE Euro-Notruf', '+49 711 530 34 35 36'],
  ['AvD Notruf Deutschland (Stand 2022, bitte prüfen)', '0800 990 990 9'],
  ['AvD Notruf aus dem Ausland (Stand 2022, bitte prüfen)', '+49 69 6606 600'],
  ['ÖAMTC Pannenhilfe (in Österreich)', '120'],
  ['ARBÖ Pannenhilfe (in Österreich)', '123'],
  ['Zentralruf der Autoversicherer – Unfall im Ausland (Mo–Fr 8–20 Uhr)', '+49 40 300 330 300']
];
const telHref = n => 'tel:' + String(n).replace(/[^\d+]/g, '');
const telRow = (label, n, icon = 'call') => `<a class="tel" href="${telHref(n)}"><span class="ms">${icon}</span><span>${esc(label)}</span><b>${esc(n)}</b></a>`;

let country = store.get('country', 'DE');
async function detectCountry() {
  let ll = A.me; if (!ll && A.map) { const c = A.map.getCenter(); ll = [c.lng, c.lat]; }
  if (!ll) return country;
  try {
    const j = await (await fetch(`https://photon.komoot.io/reverse?lat=${ll[1].toFixed(4)}&lon=${ll[0].toFixed(4)}&lang=de`)).json();
    const cc = j.features && j.features[0] && (j.features[0].properties.countrycode || '').toUpperCase();
    if (cc) { country = cc; store.set('country', cc); }
  } catch (e) {}
  return country;
}
function countryBox(cc, big) {
  const c = C[cc];
  if (!c) return `<div class="box"><h3>Land ${esc(cc)}</h3><p>Für dieses Land habe ich keine eigenen Nummern hinterlegt. In ganz Europa hilft fast überall die <b>112</b>.</p>${telRow('Notruf', '112', 'emergency')}</div>`;
  const [n, p, r, f, x, no112] = c;
  const same = p === r && r === f;
  return `<div class="box"><h3>${big ? 'Du bist in: ' : ''}${esc(n)}</h3>
    ${same ? telRow('Notruf (Polizei, Rettung, Feuerwehr)', p, 'emergency') : telRow('Polizei', p, 'local_police') + telRow('Rettungsdienst', r, 'local_hospital') + telRow('Feuerwehr', f, 'local_fire_department')}
    ${!same && !no112 && r !== '112' && f !== '112' ? telRow('Europäischer Notruf', '112', 'emergency') : ''}
    ${no112 ? '<p class="muted">Achtung: Die 112 ist hier nicht überall zuverlässig – besser die Nummern oben wählen.</p>' : ''}
    ${x ? `<p class="muted">${esc(x)}</p>` : ''}</div>`;
}
async function pageNums() {
  const body = A.page.open('Notrufnummern', `<p class="muted">Land wird ermittelt …</p>`);
  const cc = await detectCountry();
  if (![ 'Notrufnummern', I18N.t('Notrufnummern') ].includes(A.$('#pgTitle').textContent)) return;
  const others = Object.keys(C).filter(k => k !== cc).sort((a, b) => C[a][0].localeCompare(C[b][0], 'de'));
  body.innerHTML = countryBox(cc, true) + `<h3>Alle Länder</h3>` + others.map(k => {
    const [n, p, r, f, x, no112] = C[k], same = p === r && r === f;
    return `<details class="box"><summary style="font-weight:700;cursor:pointer;min-height:28px">${esc(n)} <span class="muted">${same ? '· ' + esc(p) : '· Polizei ' + esc(p) + ' · Rettung ' + esc(r)}</span></summary>${countryBox(k).replace(/^<div class="box">|<\/div>$/g, '')}</details>`;
  }).join('') + `<p class="muted">Quelle: Wikipedia „List of emergency telephone numbers“ und oesterreich.gv.at, Stand Dezember 2026. Ohne Gewähr.</p>`;
}

function pageBreak() {
  const own = store.get('ownNums', []);
  const body = A.page.open('Pannendienste', `
    <div class="box">${BREAK.map(([l, n]) => telRow(l, n)).join('')}</div>
    <div class="box"><h3>Eigene Nummern</h3><p class="muted">Zum Beispiel Schutzbrief deiner Versicherung oder deine Werkstatt.</p>
      <div id="ownList">${own.map((o, i) => `<div style="display:flex;align-items:center">${telRow(o.l, o.n)}<button class="del" data-delown="${i}" aria-label="löschen"><span class="ms">delete</span></button></div>`).join('') || ''}</div>
      <form id="ownAdd"><div class="two"><div class="fld"><label for="ownL">Name</label><input id="ownL" autocomplete="off"></div><div class="fld"><label for="ownN">Telefon</label><input id="ownN" type="tel" inputmode="tel"></div></div>
      <button class="b3 btn"><span class="ms">add</span>Hinzufügen</button></form></div>
    <p class="muted">Quellen: adac.de und ace.de (Dezember 2026). Die AvD-Nummern stammen aus einer Übersicht von 2022 – bitte vor der Reise prüfen.</p>`);
  body.querySelector('#ownAdd').onsubmit = e => { e.preventDefault(); const l = A.$('#ownL').value.trim(), n = A.$('#ownN').value.trim(); if (!l || !n) { toast('Bitte Name und Nummer eintragen'); return; } own.push({ l, n }); store.set('ownNums', own); pageBreak(); };
  body.onclick = e => { const d = e.target.closest('[data-delown]'); if (d) { own.splice(+d.dataset.delown, 1); store.set('ownNums', own); pageBreak(); } };
}

// ---------- Notfallprofil (nur auf diesem Handy gespeichert) ----------
const FIELDS = [
  ['name', 'Name', 'text'], ['born', 'Geburtsdatum', 'date'], ['blood', 'Blutgruppe', 'text'],
  ['allergy', 'Allergien', 'area'], ['meds', 'Medikamente', 'area'], ['notes', 'Vorerkrankungen / wichtige Hinweise', 'area'],
  ['c1n', 'Notfallkontakt 1 – Name', 'text'], ['c1t', 'Notfallkontakt 1 – Telefon', 'tel'],
  ['c2n', 'Notfallkontakt 2 – Name', 'text'], ['c2t', 'Notfallkontakt 2 – Telefon', 'tel'],
  ['ins', 'Krankenversicherung', 'text'], ['plate', 'Kfz-Kennzeichen', 'text'], ['lang', 'Sprache(n)', 'text']];
const prof = () => store.get('sosProfile', {});
function pageProfile() {
  const p = prof();
  const body = A.page.open('Notfallprofil', `<p class="muted">Diese Angaben bleiben nur auf diesem Handy gespeichert. Sie erscheinen auf deiner QR-Notfallkarte.</p>
    <form id="sosF" class="box">${FIELDS.map(([k, l, t]) => `<div class="fld"><label for="p_${k}">${l}</label>${t === 'area' ? `<textarea id="p_${k}" data-k="${k}">${esc(p[k] || '')}</textarea>` : `<input id="p_${k}" data-k="${k}" type="${t}" value="${esc(p[k] || '')}" autocomplete="off"${t === 'tel' ? ' inputmode="tel"' : ''}>`}</div>`).join('')}
    <div class="btns"><button class="b3 btn on"><span class="ms">check</span>Speichern</button><button type="button" class="b3 btn" id="toQr"><span class="ms">qr_code_2</span>Notfallkarte</button></div></form>`);
  const collect = () => { const o = {}; body.querySelectorAll('[data-k]').forEach(i => { if (i.value.trim()) o[i.dataset.k] = i.value.trim(); }); store.set('sosProfile', o); return o; };
  body.querySelector('#sosF').onsubmit = e => { e.preventDefault(); collect(); toast('Notfallprofil gespeichert'); };
  body.querySelector('#toQr').onclick = () => { collect(); pageQr(); };
}

// ---------- QR-Notfallkarte ----------
const fmtDate = d => { if (!d) return ''; const [y, m, t] = d.split('-'); return t ? `${t}.${m}.${y}` : d; };
function qrText(p) {
  const L = [['NOTFALLKARTE / EMERGENCY CARD'], ['Name', p.name], ['Geboren', fmtDate(p.born)], ['Blutgruppe', p.blood], ['Allergien', p.allergy], ['Medikamente', p.meds], ['Hinweise', p.notes],
    ['Notfallkontakt', [p.c1n, p.c1t].filter(Boolean).join(', ')], ['Notfallkontakt 2', [p.c2n, p.c2t].filter(Boolean).join(', ')], ['Krankenversicherung', p.ins], ['Kennzeichen', p.plate], ['Sprache', p.lang]];
  return L.filter(r => r.length === 1 || r[1]).map(r => r.length === 1 ? r[0] : r[0] + ': ' + r[1]).join('\n');
}
function makeQr(text) {
  if (!window.qrcode) return null;
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const q = qrcode(0, 'M'); q.addData(text, 'Byte'); q.make(); return q;
}
function qrSvg(q, px) {
  const n = q.getModuleCount(), m = 2, s = n + m * 2; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m},${r + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${s} ${s}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR-Code mit den Notfalldaten"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
const cardLines = p => [['Name', p.name], ['Geboren', fmtDate(p.born)], ['Blutgruppe', p.blood], ['Allergien', p.allergy], ['Notfallkontakt', [p.c1n, p.c1t].filter(Boolean).join(' · ')]].filter(r => r[1]);
function cardHtml(p, q, mm) {
  return `<div style="width:${mm ? '85.6mm' : '100%'};${mm ? 'height:54mm;' : 'aspect-ratio:85.6/54;'}box-sizing:border-box;border:1.5px solid #c62828;border-radius:${mm ? '3mm' : '16px'};overflow:hidden;background:#fff;color:#111;font-family:Overpass,Arial,sans-serif;display:flex;flex-direction:column">
    <div style="background:#d32f2f;color:#fff;font-weight:800;padding:${mm ? '1.4mm 3mm' : '8px 14px'};font-size:${mm ? '3.6mm' : '17px'};display:flex;justify-content:space-between"><span>NOTFALL · EMERGENCY</span><span>112</span></div>
    <div style="flex:1;display:flex;gap:${mm ? '2.5mm' : '12px'};padding:${mm ? '2mm 3mm' : '10px 14px'};min-height:0">
      <div style="flex:1;min-width:0;font-size:${mm ? '2.6mm' : '13px'};line-height:1.3;overflow:hidden">${cardLines(p).map(([l, v]) => `<div><b>${esc(l)}:</b> ${esc(v)}</div>`).join('') || '<div>Bitte zuerst das Notfallprofil ausfüllen.</div>'}<div style="margin-top:${mm ? '1mm' : '6px'};color:#555">Mehr Angaben im QR-Code</div></div>
      <div style="flex:none;align-self:center">${q ? qrSvg(q, mm ? 120 : 132).replace(/width="\d+" height="\d+"/, mm ? 'width="32mm" height="32mm"' : 'width="132" height="132"') : ''}</div>
    </div></div>`;
}
function pageQr() {
  const p = prof(), text = qrText(p), q = makeQr(text);
  if (!p.name) toast('Tipp: Erst das Notfallprofil ausfüllen');
  const body = A.page.open('QR-Notfallkarte', `<div class="box">${cardHtml(p, q, false)}</div>
    <p class="muted">Der QR-Code enthält alle Angaben aus deinem Notfallprofil als Text. Jede Handy-Kamera kann ihn ohne App lesen.</p>
    <div class="btns"><button class="b3 btn on" id="qrPrint"><span class="ms">print</span>Drucken / als PDF</button><button class="b3 btn" id="qrImg"><span class="ms">image</span>Als Bild speichern</button><button class="b3 btn" id="qrEdit"><span class="ms">edit</span>Profil ändern</button></div>`);
  body.querySelector('#qrEdit').onclick = pageProfile;
  body.querySelector('#qrPrint').onclick = () => {
    A.$('#printArea').innerHTML = `<div style="padding:10mm;font-family:Overpass,Arial,sans-serif">${cardHtml(p, q, true)}<p style="font-size:3mm;color:#444;margin-top:4mm">Ausschneiden, falten und ins Portemonnaie legen.</p><div style="margin-top:8mm;page-break-inside:avoid">${cardHtml(p, q, true)}</div></div>`;
    if (NATIVE && NATIVE.print) NATIVE.print(); else try { window.print(); } catch (e) { toast('Drucken ist hier nicht möglich'); }
  };
  body.querySelector('#qrImg').onclick = () => saveImage(p, q);
}
function saveImage(p, q) {
  const W = 1012, H = 638, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#d32f2f'; x.fillRect(0, 0, W, 96);
  x.fillStyle = '#fff'; x.font = '800 44px Overpass, Arial, sans-serif'; x.textBaseline = 'middle'; x.fillText('NOTFALL · EMERGENCY', 34, 50); x.textAlign = 'right'; x.fillText('112', W - 34, 50); x.textAlign = 'left';
  x.fillStyle = '#111'; let y = 150;
  for (const [l, v] of cardLines(p)) {
    x.font = '800 30px Overpass, Arial, sans-serif'; x.fillText(l + ':', 34, y); const w = x.measureText(l + ': ').width;
    x.font = '400 30px Overpass, Arial, sans-serif'; let t = String(v); while (x.measureText(t).width > 560 - w && t.length > 3) t = t.slice(0, -2); if (t !== String(v)) t += '…'; x.fillText(t, 34 + w, y); y += 52; }
  x.fillStyle = '#555'; x.font = '400 24px Overpass, Arial, sans-serif'; x.fillText('Mehr Angaben im QR-Code', 34, H - 40);
  if (q) { const n = q.getModuleCount(), size = 380, cs = size / (n + 4), ox = W - size - 30, oy = 150; x.fillStyle = '#fff'; x.fillRect(ox, oy, size, size); x.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(Math.floor(ox + (c + 2) * cs), Math.floor(oy + (r + 2) * cs), Math.ceil(cs), Math.ceil(cs)); }
  x.strokeStyle = '#c62828'; x.lineWidth = 6; x.strokeRect(3, 3, W - 6, H - 6);
  const url = cv.toDataURL('image/png');
  if (NATIVE && NATIVE.saveImage) { NATIVE.saveImage(url.split(',')[1], 'Notfallkarte.png'); return; }
  const a = document.createElement('a'); a.href = url; a.download = 'Notfallkarte.png'; document.body.appendChild(a); a.click(); a.remove();
}

A.sos = { country: () => country, detect: detectCountry, nums: cc => C[cc], names: () => Object.fromEntries(Object.entries(C).map(([k, v]) => [k, v[0]])), tel: telHref };
A.tools.nums = pageNums;
A.tools.breakdown = pageBreak;
A.tools.profile = pageProfile;
A.tools.qr = pageQr;
}
