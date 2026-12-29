// Camper App – Fahrzeuge
// Maße liegen in der Fahrzeugliste des Navi-Teils (localStorage „navSettings“), damit es nur eine Liste gibt.
// Dazu speichert die Camper App je Fahrzeug Fälligkeiten (TÜV, Gasprüfung …) und eine Notiz („camper.vehExtra“).
{
const A = window.App, { esc, store, toast } = A;
const DUES = [['hu', 'HU / TÜV'], ['gas', 'Gasprüfung'], ['dicht', 'Dichtigkeitsprüfung'], ['service', 'Service / Inspektion']];
const VKEYS = ['name', 'height', 'width', 'length', 'weight', 'axle', 'vmax', 'fuel'];
const readNS = () => { try { return JSON.parse(localStorage.getItem('navSettings') || '{}') || {}; } catch (e) { return {}; } };
const writeNS = o => { try { localStorage.setItem('navSettings', JSON.stringify(o)); } catch (e) {} };
function mirror(ns) { const v = ns.vehicles.find(x => x.id === ns.veh) || ns.vehicles[0]; ns.veh = v.id; VKEYS.forEach(k => { if (v[k] != null) ns[k] = v[k]; }); }

// Beim ersten Start (oder nach Version 1.0.5) eine Fahrzeugliste anlegen
function load() {
  const ns = readNS();
  if (Array.isArray(ns.vehicles) && ns.vehicles.length) return ns;
  const old = store.get('vehicles', null), extra = store.get('vehExtra', {});
  const vs = Array.isArray(old) && old.length
    ? old.map(o => ({ id: o.id, name: o.name, height: o.height, width: o.width, length: o.length, weight: o.weight, axle: 2.0, vmax: o.speed || 0, fuel: 'diesel' }))
    : [{ id: 'v1', name: 'Sunlight T68 Adventure', height: 3.10, width: 2.30, length: 8.0, weight: 4.1, axle: 2.0, vmax: 100, fuel: 'diesel' }];
  if (Array.isArray(old)) old.forEach(o => { if ((o.due && Object.keys(o.due).length) || o.note) extra[o.id] = { due: o.due || {}, note: o.note || '' }; });
  store.set('vehExtra', extra);
  ns.vehicles = vs; ns.veh = store.get('vehActive', vs[0].id); ns.vehSetDone = true; mirror(ns); writeNS(ns);
  return ns;
}
load();
const extraOf = id => (store.get('vehExtra', {})[id]) || { due: {}, note: '' };
const setExtra = (id, e) => { const all = store.get('vehExtra', {}); all[id] = e; store.set('vehExtra', all); };

A.vehicles = () => load().vehicles;
A.vehicle = () => { const ns = load(); return ns.vehicles.find(v => v.id === ns.veh) || ns.vehicles[0]; };

function dueInfo(val) {
  if (!val) return null;
  const [y, m] = val.split('-').map(Number); if (!y || !m) return null;
  const end = new Date(y, m, 0, 23, 59), days = Math.round((end - new Date()) / 864e5);
  const label = end.toLocaleDateString(I18N.loc, { month: 'long', year: 'numeric' });
  return { days, cls: days < 0 ? 'red' : days <= 60 ? 'ora' : '', txt: days < 0 ? 'überfällig seit ' + label : days <= 60 ? 'fällig ' + label + ' (in ' + days + ' Tagen)' : 'fällig ' + label };
}
const f2 = x => Number(x || 0).toFixed(2).replace('.', ','), f1 = x => Number(x || 0).toFixed(1).replace('.', ',');
const parseNum = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };

function render(openId, focusDue) {
  const keep = A.page.isOpen && [ 'Fahrzeuge', I18N.t('Fahrzeuge') ].includes(A.$('#pgTitle').textContent) ? A.$('#pgBody').scrollTop : 0;
  const ns = load(), body = A.page.open('Fahrzeuge', '');
  body.innerHTML = `<p class="muted">Diese Fahrzeuge nutzt auch die Navigation: Höhe, Breite, Länge und Gewicht des aktiven Fahrzeugs gehen in die Route ein.</p>` +
    ns.vehicles.map(v => {
      const act = v.id === ns.veh, ex = extraOf(v.id);
      const dues = DUES.map(([k, l]) => { const i = dueInfo(ex.due && ex.due[k]); return i ? `<span class="tag2 ${i.cls}">${esc(l)}: ${esc(i.txt)}</span>` : ''; }).filter(Boolean).join(' ');
      return `<div class="box" data-v="${esc(v.id)}">
        <div style="display:flex;align-items:center;gap:12px">
          <span style="width:42px;height:42px;border-radius:50%;display:grid;place-items:center;color:#fff;flex:none;background:${act ? 'linear-gradient(180deg,#4DB0FA,#2490EC)' : '#8fa9c4'}"><span class="ms">airport_shuttle</span></span>
          <div style="flex:1"><b style="font-size:16px">${esc(v.name)}</b><div class="muted">${f2(v.height)} m hoch · ${f2(v.width)} m breit · ${f2(v.length)} m lang · ${f1(v.weight)} t</div></div>
          ${act ? '<span class="tag2">aktiv</span>' : `<button class="b3 btn" data-use="${esc(v.id)}">Nutzen</button>`}
        </div>
        ${dues ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">${dues}</div>` : ''}
        ${v.id === openId ? form(v, ex) : `<div class="btns"><button class="b3 btn" data-edit="${esc(v.id)}"><span class="ms">edit</span>Bearbeiten</button></div>`}
      </div>`;
    }).join('') + `<div class="btns"><button class="b3 btn on" id="vehAdd"><span class="ms">add</span>Neues Fahrzeug</button></div>`;
  body.scrollTop = keep;
  if (focusDue) { const el = body.querySelector('[data-due]'); if (el) setTimeout(() => el.scrollIntoView({ block: 'center' }), 50); }
  body.onclick = e => {
    const n = readNS();
    const use = e.target.closest('[data-use]'); if (use) { n.veh = use.dataset.use; mirror(n); writeNS(n); toast('Aktives Fahrzeug: ' + A.vehicle().name); render(openId); return; }
    const ed = e.target.closest('[data-edit]'); if (ed) { render(ed.dataset.edit); return; }
    if (e.target.closest('#vehAdd')) { const v = { id: 'v' + Date.now(), name: 'Neues Fahrzeug', height: 3, width: 2.3, length: 7, weight: 3.5, axle: 2.0, vmax: 0, fuel: 'diesel' }; n.vehicles.push(v); writeNS(n); render(v.id); return; }
    const sv = e.target.closest('[data-save]'); if (sv) { saveForm(sv.closest('.box')); return; }
    const dl = e.target.closest('[data-del]'); if (dl) {
      if (n.vehicles.length < 2) { toast('Mindestens ein Fahrzeug muss bleiben'); return; }
      if (dl.dataset.sure !== '1') { dl.dataset.sure = '1'; dl.innerHTML = '<span class="ms">delete</span>Wirklich löschen?'; return; }
      n.vehicles = n.vehicles.filter(v => v.id !== dl.dataset.del); mirror(n); writeNS(n); render(); return; }
    if (e.target.closest('[data-cancel]')) render();
  };
}
function form(v, ex) {
  const id = esc(v.id), f = (k, l, val, extra = '') => `<div class="fld"><label for="f_${k}_${id}">${l}</label><input id="f_${k}_${id}" data-f="${k}" value="${esc(val)}" ${extra}></div>`;
  return `<div style="margin-top:10px">
    ${f('name', 'Bezeichnung', v.name, 'autocomplete="off"')}
    <div class="two">${f('height', 'Höhe (m)', f2(v.height), 'inputmode="decimal"')}${f('width', 'Breite (m)', f2(v.width), 'inputmode="decimal"')}</div>
    <div class="two">${f('length', 'Länge (m)', f2(v.length), 'inputmode="decimal"')}${f('weight', 'Gewicht (t)', f1(v.weight), 'inputmode="decimal"')}</div>
    ${f('vmax', 'Höchstgeschwindigkeit (km/h, leer = keine)', v.vmax || '', 'inputmode="numeric"')}
    <h3 data-due style="margin-top:14px">Fällig am (Monat)</h3>
    <div class="two">${DUES.map(([k, l]) => `<div class="fld"><label for="d_${k}_${id}">${l}</label><input type="month" id="d_${k}_${id}" data-d="${k}" value="${esc(ex.due && ex.due[k] || '')}"></div>`).join('')}</div>
    <div class="fld"><label for="f_note_${id}">Notiz (z. B. Kennzeichen, Reifendruck)</label><textarea id="f_note_${id}" data-f="note">${esc(ex.note || '')}</textarea></div>
    <div class="btns"><button class="b3 btn on" data-save><span class="ms">check</span>Speichern</button><button class="b3 btn" data-cancel>Abbrechen</button><button class="b3 btn" data-del="${id}"><span class="ms">delete</span>Löschen</button></div>
  </div>`;
}
function saveForm(box) {
  const n = readNS(), v = n.vehicles.find(x => x.id === box.dataset.v); if (!v) return;
  const g = k => box.querySelector(`[data-f="${k}"]`)?.value ?? '';
  v.name = g('name').trim() || 'Fahrzeug';
  for (const k of ['height', 'width', 'length', 'weight']) { const x = parseNum(g(k)); if (x != null && x > 0 && x < 50) v[k] = x; }
  const sp = parseNum(g('vmax')); v.vmax = sp && sp > 5 && sp < 250 ? Math.round(sp) : 0;
  const due = {}; box.querySelectorAll('[data-d]').forEach(i => { if (i.value) due[i.dataset.d] = i.value; });
  setExtra(v.id, { due, note: g('note') });
  mirror(n); writeNS(n); toast('Gespeichert'); render();
}

A.tools.veh = () => render();
A.tools.tuev = () => render(load().veh, true);

// Beim Start einmal am Tag an fällige Termine erinnern
setTimeout(() => {
  const today = new Date().toDateString(); if (store.get('dueShown', '') === today) return;
  const hits = [];
  load().vehicles.forEach(v => { const ex = extraOf(v.id); DUES.forEach(([k, l]) => { const i = dueInfo(ex.due && ex.due[k]); if (i && i.days <= 30) hits.push(`${l} ${v.name}: ${i.txt}`); }); });
  if (hits.length) { toast(hits.slice(0, 2).join(' · ') + ' (Reise → TÜV & Wartung)', 7000); store.set('dueShown', today); }
}, 2500);
}
