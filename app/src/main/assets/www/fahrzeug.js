// Camper App – Fahrzeugprofile (Maße für die Route) und Erinnerungen an TÜV, Gasprüfung usw.
{
const A = window.App, { esc, store, toast } = A;

const TYPES = [
  ['womo', 'Wohnmobil', 'airport_shuttle'],
  ['pkw', 'Pkw', 'directions_car'],
  ['rad', 'Fahrrad', 'directions_bike'],
  ['fuss', 'zu Fuß', 'directions_walk']];
const DUES = [
  ['hu', 'HU / TÜV'],
  ['gas', 'Gasprüfung'],
  ['dicht', 'Dichtigkeitsprüfung'],
  ['service', 'Service / Inspektion']];

function defaults() {
  return [{ id: 'v1', name: 'Sunlight T68 Adventure', type: 'womo', height: 3.10, width: 2.30, length: 8.0, weight: 4.1, speed: 100, due: {}, note: '' }];
}
let vehicles = store.get('vehicles', null);
if (!Array.isArray(vehicles) || !vehicles.length) { vehicles = defaults(); store.set('vehicles', vehicles); }
let activeId = store.get('vehActive', vehicles[0].id);
const save = () => { store.set('vehicles', vehicles); store.set('vehActive', activeId); };

A.vehicle = () => vehicles.find(v => v.id === activeId) || vehicles[0];
A.vehicles = () => vehicles;
A.setVehicle = id => { if (vehicles.some(v => v.id === id)) { activeId = id; save(); } };
A.vehTypeLabel = v => (TYPES.find(t => t[0] === v.type) || TYPES[0])[1];
A.vehIcon = v => (TYPES.find(t => t[0] === v.type) || TYPES[0])[2];

// Fälligkeit: Eingabe als Monat (JJJJ-MM) → fällig am Monatsende
function dueInfo(val) {
  if (!val) return null;
  const [y, m] = val.split('-').map(Number); if (!y || !m) return null;
  const end = new Date(y, m, 0, 23, 59), now = new Date();
  const days = Math.round((end - now) / 864e5);
  const label = end.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  return { days, label, cls: days < 0 ? 'red' : days <= 60 ? 'ora' : '', txt: days < 0 ? 'überfällig seit ' + label : days <= 60 ? 'fällig ' + label + ' (in ' + days + ' Tagen)' : 'fällig ' + label };
}
const num = v => String(v ?? '').replace('.', ',');
const parseNum = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };

function render(openId, focusDue) {
  const keep = A.page.isOpen && A.$('#pgTitle').textContent === 'Fahrzeuge' ? A.$('#pgBody').scrollTop : 0;
  const body = A.page.open('Fahrzeuge', '');
  const html = vehicles.map(v => {
    const act = v.id === activeId, open = v.id === openId;
    const dues = DUES.map(([k, l]) => { const i = dueInfo(v.due && v.due[k]); return i ? `<span class="tag2 ${i.cls}">${esc(l)}: ${esc(i.txt)}</span>` : ''; }).filter(Boolean).join(' ');
    const f2 = x => Number(x).toFixed(2).replace('.', ','), f1 = x => Number(x).toFixed(1).replace('.', ',');
    const dims = v.type === 'womo' || v.type === 'pkw' ? `${f2(v.height)} m hoch · ${f2(v.width)} m breit · ${f2(v.length)} m lang · ${f1(v.weight)} t` : A.vehTypeLabel(v);
    return `<div class="box" data-v="${esc(v.id)}">
      <div style="display:flex;align-items:center;gap:12px">
        <span class="ic" style="width:42px;height:42px;border-radius:50%;display:grid;place-items:center;color:#fff;flex:none;background:${act ? 'linear-gradient(180deg,#4DB0FA,#2490EC)' : '#8fa9c4'}"><span class="ms">${A.vehIcon(v)}</span></span>
        <div style="flex:1"><b style="font-size:16px">${esc(v.name)}</b><div class="muted">${esc(dims)}</div></div>
        ${act ? '<span class="tag2">aktiv</span>' : `<button class="b3 btn" data-use="${esc(v.id)}">Nutzen</button>`}
      </div>
      ${dues ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">${dues}</div>` : ''}
      ${open ? form(v) : `<div class="btns"><button class="b3 btn" data-edit="${esc(v.id)}"><span class="ms">edit</span>Bearbeiten</button></div>`}
    </div>`;
  }).join('');
  body.innerHTML = `<p class="muted">Das aktive Fahrzeug bestimmt die Route: Höhe, Breite, Länge und Gewicht werden beim Routing berücksichtigt.</p>${html}
    <div class="btns"><button class="b3 btn on" id="vehAdd"><span class="ms">add</span>Neues Fahrzeug</button></div>`;
  body.scrollTop = keep;
  if (focusDue) { const el = body.querySelector('[data-due]'); if (el) setTimeout(() => el.scrollIntoView({ block: 'center' }), 50); }
  body.onclick = e => {
    const use = e.target.closest('[data-use]'); if (use) { activeId = use.dataset.use; save(); toast('Aktives Fahrzeug: ' + A.vehicle().name); render(openId); return; }
    const ed = e.target.closest('[data-edit]'); if (ed) { render(ed.dataset.edit); return; }
    const ty = e.target.closest('[data-type]'); if (ty) { ty.parentElement.querySelectorAll('.b3').forEach(b => b.classList.toggle('on', b === ty)); toggleDims(ty.closest('.box'), ty.dataset.type); return; }
    if (e.target.closest('#vehAdd')) { const v = { id: 'v' + Date.now(), name: 'Neues Fahrzeug', type: 'womo', height: 3, width: 2.3, length: 7, weight: 3.5, speed: 100, due: {}, note: '' }; vehicles.push(v); save(); render(v.id); return; }
    const sv = e.target.closest('[data-save]'); if (sv) { saveForm(sv.closest('.box')); return; }
    const dl = e.target.closest('[data-del]'); if (dl) {
      if (vehicles.length < 2) { toast('Mindestens ein Fahrzeug muss bleiben'); return; }
      if (dl.dataset.sure !== '1') { dl.dataset.sure = '1'; dl.innerHTML = '<span class="ms">delete</span>Wirklich löschen?'; return; }
      vehicles = vehicles.filter(v => v.id !== dl.dataset.del); if (!vehicles.some(v => v.id === activeId)) activeId = vehicles[0].id; save(); render(); return; }
    if (e.target.closest('[data-cancel]')) render();
  };
}
function toggleDims(box, type) { const d = box.querySelector('.dims'); if (d) d.hidden = !(type === 'womo' || type === 'pkw'); }
function form(v) {
  const f = (k, l, val, extra = '') => `<div class="fld"><label for="f_${k}_${esc(v.id)}">${l}</label><input id="f_${k}_${esc(v.id)}" data-f="${k}" value="${esc(val)}" ${extra}></div>`;
  const dims = v.type === 'womo' || v.type === 'pkw';
  return `<div style="margin-top:10px">
    ${f('name', 'Bezeichnung', v.name, 'autocomplete="off"')}
    <div class="fld"><label>Art</label><div class="seg">${TYPES.map(([k, l, ic]) => `<button type="button" class="b3${v.type === k ? ' on' : ''}" data-type="${k}"><span class="ms">${ic}</span>${l}</button>`).join('')}</div></div>
    <div class="dims"${dims ? '' : ' hidden'}>
      <div class="two">${f('height', 'Höhe (m)', num(v.height), 'inputmode="decimal"')}${f('width', 'Breite (m)', num(v.width), 'inputmode="decimal"')}</div>
      <div class="two">${f('length', 'Länge (m)', num(v.length), 'inputmode="decimal"')}${f('weight', 'Gewicht (t)', num(v.weight), 'inputmode="decimal"')}</div>
      ${f('speed', 'Höchstgeschwindigkeit (km/h)', v.speed || '', 'inputmode="numeric"')}
    </div>
    <h3 data-due style="margin-top:14px">Fällig am (Monat)</h3>
    <div class="two">${DUES.map(([k, l]) => `<div class="fld"><label for="d_${k}_${esc(v.id)}">${l}</label><input type="month" id="d_${k}_${esc(v.id)}" data-d="${k}" value="${esc(v.due && v.due[k] || '')}"></div>`).join('')}</div>
    <div class="fld"><label for="f_note_${esc(v.id)}">Notiz (z. B. Kennzeichen, Reifendruck)</label><textarea id="f_note_${esc(v.id)}" data-f="note">${esc(v.note || '')}</textarea></div>
    <div class="btns"><button class="b3 btn on" data-save><span class="ms">check</span>Speichern</button><button class="b3 btn" data-cancel>Abbrechen</button><button class="b3 btn" data-del="${esc(v.id)}"><span class="ms">delete</span>Löschen</button></div>
  </div>`;
}
function saveForm(box) {
  const v = vehicles.find(x => x.id === box.dataset.v); if (!v) return;
  const g = k => box.querySelector(`[data-f="${k}"]`)?.value ?? '';
  v.name = g('name').trim() || 'Fahrzeug';
  v.type = box.querySelector('[data-type].on')?.dataset.type || v.type;
  for (const k of ['height', 'width', 'length', 'weight']) { const n = parseNum(g(k)); if (n != null && n > 0 && n < 50) v[k] = n; }
  const sp = parseNum(g('speed')); v.speed = sp && sp > 5 && sp < 250 ? Math.round(sp) : null;
  v.due = {}; box.querySelectorAll('[data-d]').forEach(i => { if (i.value) v.due[i.dataset.d] = i.value; });
  v.note = g('note');
  save(); toast('Gespeichert'); render();
}

A.tools.veh = () => render();
A.tools.tuev = () => render(activeId, true);

// Beim Start einmal am Tag an fällige Termine erinnern
setTimeout(() => {
  const today = new Date().toDateString(); if (store.get('dueShown', '') === today) return;
  const hits = [];
  vehicles.forEach(v => DUES.forEach(([k, l]) => { const i = dueInfo(v.due && v.due[k]); if (i && i.days <= 30) hits.push(`${l} ${v.name}: ${i.txt}`); }));
  if (hits.length) { toast(hits.slice(0, 2).join(' · ') + ' (Reise → TÜV & Wartung)', 7000); store.set('dueShown', today); }
}, 2500);
}
