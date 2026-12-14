// Camper App – Packliste, Abfahrts-Checkliste und Wunschliste (bleiben auf dem Handy gespeichert)
{
const A = window.App, { esc, store, toast } = A;
let nid = Date.now();
const it = t => ({ id: 'i' + (nid++), t, done: false });

const PACK = [
  ['Papiere & Geld', ['Personalausweis / Reisepass', 'Führerschein', 'Fahrzeugschein', 'Krankenversicherungskarte', 'Bargeld und Karten', 'Vignetten / Mautbox']],
  ['Fahrzeug', ['Auffahrkeile', 'Stromkabel mit CEE-Adapter', 'Kabeltrommel', 'Wasserschlauch mit Adaptern', 'Gasflaschen voll', 'Warnwesten', 'Warndreieck', 'Verbandskasten', 'Feuerlöscher', 'Werkzeug und Ersatzsicherungen']],
  ['Küche', ['Geschirr und Besteck', 'Töpfe und Pfanne', 'Kaffee und Kaffeemaschine', 'Spülmittel und Schwamm', 'Geschirrtücher', 'Müllbeutel', 'Grundvorräte (Salz, Öl, Gewürze)']],
  ['Bad & Hygiene', ['Toilettenpapier (wasserlöslich)', 'Sanitärzusatz für die Toilette', 'Handtücher', 'Kulturbeutel', 'Reiseapotheke']],
  ['Kleidung & Schlafen', ['Bettwäsche', 'Kissen und Decken', 'Kleidung passend zum Wetter', 'Regenjacke', 'Hausschuhe']],
  ['Technik', ['Ladekabel fürs Handy', 'Powerbank', 'Taschenlampe', 'Tablet / Navi']],
  ['Freizeit', ['Campingstühle und Tisch', 'Fahrräder mit Schloss', 'Spiele und Bücher']]];
const CHECK = [
  ['Außen', ['Stromkabel abgesteckt und verstaut', 'Wasserschlauch verstaut', 'Markise eingefahren', 'Stützen hoch, Auffahrkeile eingesammelt', 'SAT-Antenne eingefahren', 'Trittstufe eingefahren', 'Serviceklappen und Stauraum verschlossen', 'Tankdeckel zu']],
  ['Innen', ['Dachhauben und Fenster zu', 'Schränke und Schubladen zu', 'Kühlschranktür verriegelt', 'Kühlschrank auf Fahrbetrieb', 'Lose Teile gesichert', 'Gas zu (oder Fahrbetrieb nur mit Crash-Sensor)', 'Wasserpumpe und Licht aus', 'Toilettenschieber zu', 'Türen verriegelt']],
  ['Zum Schluss', ['Einmal rund ums Fahrzeug gehen', 'Spiegel eingestellt']]];
const seed = src => ({ groups: src.map(([n, items]) => ({ id: 'g' + (nid++), n, items: items.map(it) })) });

let L = store.get('lists', null);
if (!L || !L.pack) { L = { pack: seed(PACK), check: seed(CHECK), wish: { groups: [{ id: 'gw', n: 'Wunschliste', items: [] }] } }; store.set('lists', L); }
const save = () => store.set('lists', L);
const TABS = [['pack', 'Packliste', 'luggage'], ['check', 'Abfahrt', 'checklist'], ['wish', 'Wunschliste', 'favorite']];
let tab = 'pack', edit = false;

function render(reset) {
  const keep = !reset && A.page.isOpen && A.$('#pgTitle').textContent === 'Listen' ? A.$('#pgBody').scrollTop : 0;
  const body = A.page.open('Listen', '');
  const lst = L[tab], all = lst.groups.flatMap(g => g.items), done = all.filter(i => i.done).length;
  const head = `<div class="seg">${TABS.map(([k, l, ic]) => `<button class="b3${tab === k ? ' on' : ''}" data-tab="${k}"><span class="ms">${ic}</span>${l}</button>`).join('')}</div>`;
  const prog = all.length ? `<div class="muted" style="margin-top:8px">${done} von ${all.length} erledigt</div><div class="prog"><i style="width:${Math.round(done / all.length * 100)}%"></i></div>` : '';
  const groups = lst.groups.map(g => `<div class="box">${lst.groups.length > 1 ? `<h3>${esc(g.n)}</h3>` : ''}
    ${g.items.map(i => `<div class="ckrow${i.done ? ' done' : ''}"><button class="ck${i.done ? ' on' : ''}" data-ck="${i.id}" aria-label="abhaken" aria-pressed="${i.done}"><span class="ms">check</span></button>
      <span class="tx" ${i.lat != null ? `data-go="${i.id}" style="cursor:pointer"` : ''}>${esc(i.t)}${i.lat != null ? ' <span class="ms" style="font-size:17px;color:var(--acc);vertical-align:-3px">map</span>' : ''}</span>
      ${edit ? `<button class="del" data-del="${i.id}" aria-label="löschen"><span class="ms">delete</span></button>` : ''}</div>`).join('') || `<p class="muted">${tab === 'wish' ? 'Noch leer. Tippe auf einer Ort-Karte auf „Merken“ oder schreib unten etwas dazu.' : 'Keine Einträge.'}</p>`}
    <form class="addf" data-g="${g.id}" style="display:flex;gap:8px;margin-top:8px"><div class="fld" style="flex:1;margin:0"><input placeholder="Neuer Eintrag" aria-label="Neuer Eintrag in ${esc(g.n)}" enterkeyhint="done"></div><button class="b3 btn" aria-label="hinzufügen"><span class="ms">add</span></button></form>
  </div>`).join('');
  body.innerHTML = head + prog + groups + `<div class="btns">
    ${tab !== 'wish' ? '<button class="b3 btn" data-reset><span class="ms">restart_alt</span>Alle Haken entfernen</button>' : ''}
    <button class="b3 btn${edit ? ' on' : ''}" data-edit><span class="ms">edit</span>${edit ? 'Fertig' : 'Bearbeiten'}</button></div>
    ${tab === 'check' ? '<p class="muted">Tipp: Vor jeder Abfahrt einmal durchgehen und danach „Alle Haken entfernen“.</p>' : ''}`;
  body.onclick = e => {
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; edit = false; render(true); return; }
    const c = e.target.closest('[data-ck]'); if (c) { const i = find(c.dataset.ck); if (i) { i.done = !i.done; save(); render(); } return; }
    const d = e.target.closest('[data-del]'); if (d) { lst.groups.forEach(g => g.items = g.items.filter(i => i.id !== d.dataset.del)); save(); render(); return; }
    const go = e.target.closest('[data-go]'); if (go) { const i = find(go.dataset.go); if (i) { A.page.close(); A.map.flyTo({ center: [i.lon, i.lat], zoom: 13 }); A.showPlace({ lat: i.lat, lon: i.lon, name: i.t, sub: 'Aus deiner Wunschliste' }); } return; }
    if (e.target.closest('[data-reset]')) { all.forEach(i => i.done = false); save(); render(); toast('Alle Haken entfernt'); return; }
    if (e.target.closest('[data-edit]')) { edit = !edit; render(); }
  };
  body.querySelectorAll('.addf').forEach(f => f.onsubmit = e => {
    e.preventDefault(); const inp = f.querySelector('input'), v = inp.value.trim(); if (!v) return;
    const g = lst.groups.find(x => x.id === f.dataset.g); g.items.push(it(v)); save(); render();
    const again = A.$(`.addf[data-g="${g.id}"] input`); if (again) again.focus();
  });
  body.scrollTop = keep;
}
const find = id => L[tab].groups.flatMap(g => g.items).find(i => i.id === id);

A.tools.pack = () => { tab = 'pack'; edit = false; render(true); };
A.tools.check = () => { tab = 'check'; edit = false; render(true); };
A.tools.wish = () => { tab = 'wish'; edit = false; render(true); };
A.wishAdd = pl => {
  const items = L.wish.groups[0].items;
  if (items.some(i => i.lat != null && Math.abs(i.lat - pl.lat) < 1e-5 && Math.abs(i.lon - pl.lon) < 1e-5)) { toast('Steht schon auf deiner Wunschliste'); return; }
  items.push({ ...it(pl.name || 'Ort'), lat: pl.lat, lon: pl.lon }); save();
  toast('Auf die Wunschliste gesetzt (Reise → Wunschliste)');
};
}
