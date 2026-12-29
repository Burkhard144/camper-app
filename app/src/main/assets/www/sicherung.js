// Camper App – Gesamtsicherung: alle Daten der App in einer Datei sichern und zurückholen
//  • Reise → Daten → Sicherung
//  • Gesichert wird: alle Einstellungen und Listen (localStorage „camper.*“), Fahrzeuge („navSettings“),
//    die Fotos der eigenen Plätze und des Tagebuchs (IndexedDB „camper“) und die eingelesenen Platzlisten (IndexedDB „camperimport“)
//  • „Auf Google Drive sichern“ öffnet das Teilen-Menü (dort „In Drive speichern“ wählen), „Im Handy speichern“ legt sie in „Downloads“ ab
//  • Zurückholen ersetzt die Daten auf diesem Handy und startet die App neu
(() => {
const A = window.App, { $, esc, store, toast } = A;
const VERSION = 1, LS_KEEP = k => k.startsWith('camper.') || k === 'navSettings';

// ---------- IndexedDB lesen/schreiben ----------
function open(name, store, ver = 1) {
  return new Promise((res, rej) => { const r = indexedDB.open(name, ver); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(store)) r.result.createObjectStore(store); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function readAll(name, st) {
  const db = await open(name, st);
  return new Promise((res, rej) => { const out = {}, t = db.transaction(st), q = t.objectStore(st).openCursor();
    q.onsuccess = () => { const c = q.result; if (c) { out[c.key] = c.value; c.continue(); } };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); });
}
async function writeAll(name, st, obj) {
  const db = await open(name, st);
  return new Promise((res, rej) => { const t = db.transaction(st, 'readwrite'), s = t.objectStore(st); s.clear(); Object.entries(obj || {}).forEach(([k, v]) => s.put(v, k));
    t.oncomplete = res; t.onerror = () => rej(t.error); });
}

// ---------- Sicherung bauen ----------
async function build() {
  const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (LS_KEEP(k) && k !== 'camper.backupInfo') ls[k] = localStorage.getItem(k); }
  let photos = {}, imports = {}; try { photos = await readAll('camper', 'photos'); } catch (e) {} try { imports = await readAll('camperimport', 'kv'); } catch (e) {}
  return { app: 'Camper App', type: 'sicherung', v: VERSION, at: new Date().toISOString(), appVersion: A.VER || '', ls, photos, imports };
}
function summary(b) {
  const g = k => { try { return JSON.parse(b.ls['camper.' + k] || 'null'); } catch (e) { return null; } };   // eigene Plätze: camper.myplaces, Tagebuch: camper.diary
  let veh = 0; try { veh = (JSON.parse(b.ls.navSettings || '{}').vehicles || []).length; } catch (e) {}
  const lists = (b.imports && b.imports.lists) || [], groups = new Set(lists.map(x => x.g));
  return [['bookmark', 'Eigene Plätze', (g('myplaces') || []).length], ['photo_camera', 'Fotos', Object.keys(b.photos || {}).length],
    ['list', 'Platzlisten', groups.size ? `${groups.size} (${lists.length.toLocaleString(I18N.loc)} Plätze)` : 0], ['airport_shuttle', 'Fahrzeuge', veh],
    ['menu_book', 'Tagebuch-Einträge', (g('diary') || []).length], ['tune', 'Einstellungen und Listen', Object.keys(b.ls).length]];
}
const sumHtml = b => `<div class="lines">${summary(b).map(([ic, l, n]) => `<div><span class="ms">${ic}</span><span>${l}: <b>${n || 0}</b></span></div>`).join('')}</div>`;
const fname = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `Camper-App-Sicherung-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`; };
const fmtDate = iso => new Date(iso).toLocaleString(I18N.loc, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

async function save(where) {
  const st = $('#bkStat'); st.textContent = 'Sicherung wird zusammengestellt …';
  const b = await build(), txt = JSON.stringify(b), mb = (txt.length / 1048576).toFixed(1).replace('.', ',');
  const Br = window.AndroidBridge;
  if (where === 'drive') {
    if (Br && Br.shareFile) { Br.shareFile(fname(), 'application/json', txt); st.innerHTML = `Teilen-Menü ist offen (${mb} MB): dort <b>„In Drive speichern“</b> wählen.`; }
    else { download(txt); st.textContent = `Sicherung heruntergeladen (${mb} MB).`; }
  } else {
    if (Br && Br.saveFile) { if (!Br.saveFile(fname(), 'application/json', txt)) { st.textContent = 'Speichern hat nicht geklappt.'; return; } st.innerHTML = `Gespeichert im Ordner <b>Downloads</b> als „${esc(fname())}“ (${mb} MB).`; }
    else { download(txt); st.textContent = `Sicherung heruntergeladen (${mb} MB).`; }
  }
  store.set('backupInfo', { at: b.at, where });
  renderInfo();
}
function download(txt) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = fname(); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }

// ---------- Zurückholen ----------
let pending = null, armT = 0;
async function readFile(f) {
  const st = $('#bkStat'); st.textContent = 'Lese die Sicherung …';
  try {
    const b = JSON.parse(await f.text());
    if (!b || b.type !== 'sicherung' || !b.ls) throw new Error('Das ist keine Sicherung der Camper App.');
    pending = b;
    $('#bkRestore').innerHTML = `<h3>Sicherung vom ${esc(fmtDate(b.at))}</h3>${sumHtml(b)}
      <p class="muted">Zurückholen <b>ersetzt</b> alle Daten auf diesem Handy durch die Sicherung. Danach startet die App neu.</p>
      <div class="btns"><button class="b3 btn" data-bkgo style="color:#fff;background:linear-gradient(#ef6b6b,#d32f2f);border-color:#b71c1c"><span class="ms">restore</span>Jetzt zurückholen</button><button class="b3 btn" data-bkno><span class="ms">close</span>Abbrechen</button></div>`;
    $('#bkRestore').hidden = false; st.textContent = '';
  } catch (e) { pending = null; st.textContent = e.message && !/JSON/.test(e.message) ? e.message : 'Die Datei ist keine lesbare Sicherung.'; }
}
async function restore() {
  const b = pending; if (!b) return;
  if (Date.now() - armT > 4000) { armT = Date.now(); toast('Nochmal tippen: Daten auf diesem Handy ersetzen', 3500); return; }
  const st = $('#bkStat'); st.textContent = 'Daten werden zurückgeholt …';
  try {
    const old = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (LS_KEEP(k)) old.push(k); }
    old.forEach(k => localStorage.removeItem(k));
    Object.entries(b.ls).forEach(([k, v]) => { if (LS_KEEP(k)) localStorage.setItem(k, v); });
    await writeAll('camper', 'photos', b.photos || {});
    await writeAll('camperimport', 'kv', b.imports || {});
    store.set('backupInfo', { at: b.at, where: 'zurückgeholt' });
    st.textContent = 'Fertig – die App startet neu …'; setTimeout(() => location.reload(), 900);
  } catch (e) { st.textContent = 'Zurückholen hat nicht geklappt: ' + (e.message || e); }
}

// ---------- Seite ----------
function renderInfo() {
  const el = $('#bkInfo'); if (!el) return; const bi = store.get('backupInfo', null);
  el.innerHTML = bi ? `Letzte Sicherung: <b>${esc(fmtDate(bi.at))}</b> (${bi.where === 'drive' ? 'Google Drive / geteilt' : bi.where === 'zurückgeholt' ? 'zurückgeholt' : 'Downloads'})` : '<b>Noch keine Sicherung gemacht.</b>';
}
A.tools.backup = async () => {
  const body = A.page.open('Sicherung', '<p class="muted">Einen Moment …</p>');
  const b = await build();
  body.innerHTML = `<div class="box"><h3>Was gesichert wird</h3>${sumHtml(b)}<p class="muted" id="bkInfo"></p></div>
    <div class="box"><h3>Sichern</h3>
      <div class="btns"><button class="b3 btn on" data-bk="drive"><span class="ms">add_to_drive</span>Auf Google Drive sichern</button><button class="b3 btn" data-bk="dl"><span class="ms">download</span>Im Handy speichern</button></div>
      <p class="muted">Google Drive: Es öffnet sich das Teilen-Menü – dort „In Drive speichern“ antippen und den Ordner wählen. „Im Handy speichern“ legt die Datei im Ordner Downloads ab.</p></div>
    <div class="box"><h3>Zurückholen</h3>
      <div class="btns"><label class="b3 btn" for="bkFile" style="cursor:pointer"><span class="ms">restore_page</span>Sicherung auswählen</label></div>
      <input id="bkFile" type="file" accept=".json,application/json" hidden>
      <p class="muted">Im Auswahlfenster kannst du auch Google Drive öffnen. Vor dem Zurückholen siehst du, was in der Sicherung steckt.</p>
      <div id="bkRestore" hidden></div></div>
    <p id="bkStat" class="muted" aria-live="polite"></p>`;
  renderInfo();
  body.onclick = e => {
    const s = e.target.closest('[data-bk]'); if (s) { save(s.dataset.bk); return; }
    if (e.target.closest('[data-bkgo]')) { restore(); return; }
    if (e.target.closest('[data-bkno]')) { pending = null; $('#bkRestore').hidden = true; return; }
  };
  body.onchange = e => { if (e.target.id === 'bkFile') { const f = e.target.files[0]; e.target.value = ''; if (f) readFile(f); } };
};

// ---------- Erinnerung: höchstens einmal pro Woche, wenn die letzte Sicherung über 30 Tage alt ist ----------
setTimeout(() => {
  const bi = store.get('backupInfo', null), last = bi ? Date.parse(bi.at) : 0, shown = store.get('backupNag', 0), now = Date.now();
  const hasData = (store.get('myplaces', []) || []).length > 0 || !!localStorage.getItem('camper.impStyle');
  if (hasData && now - last > 30 * 864e5 && now - shown > 7 * 864e5) { store.set('backupNag', now);
    toast(bi ? 'Letzte Sicherung ist über 30 Tage her – Reise → Daten → Sicherung' : 'Tipp: Deine Daten sichern unter Reise → Daten → Sicherung', 6000); }
}, 8000);
})();
