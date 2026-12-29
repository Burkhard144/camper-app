// Camper App – Reisetagebuch: Einträge mit Datum, Ort, Text, km und Fotos; Reiseverlauf auf der Karte; als PDF drucken
// Einträge in localStorage („camper.diary“), Fotos in IndexedDB (gleiche Ablage wie bei „Meine Plätze“). Alles bleibt auf dem Handy.
{
const A = window.App, { esc, store, toast, $ } = A, map = A.map;
let E = store.get('diary', []);
let showMap = store.get('diaryMap', false);
const save = () => { store.set('diary', E); draw(); };
const PH = () => A.photos;
const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
const fmt = s => new Date(s + 'T12:00:00').toLocaleDateString(I18N.loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const sorted = () => E.slice().sort((a, b) => (b.date + (b.created || 0)).localeCompare(a.date + (a.created || 0)));

// ---------- Reiseverlauf auf der Karte ----------
let clickDone = false;
function ensureLayer() {
  if (!map || !map.getLayer('poi')) return false;
  if (!map.getSource('diary')) {
    map.addSource('diary', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'diaryLine', type: 'line', source: 'diary', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#7B1FA2', 'line-width': 3, 'line-dasharray': [1.5, 1.5], 'line-opacity': .8 } }, 'poi');
    map.addLayer({ id: 'diaryPt', type: 'circle', source: 'diary', filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': 9, 'circle-color': '#7B1FA2', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } }, 'poi');
    // Nummern in eigener Quelle: Fehlen die Schriftzeichen (offline), bleiben Linie und Punkte trotzdem sichtbar
    map.addSource('diaryLbl', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'diaryNr', type: 'symbol', source: 'diaryLbl',
      layout: { 'text-field': ['get', 'nr'], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } }, 'poi');
    if (!clickDone) { map.on('click', 'diaryPt', e => { const f = e.features && e.features[0]; if (f) setTimeout(() => view(f.properties.id), 0); }); clickDone = true; }
  }
  return true;
}
function draw() {
  if (!ensureLayer()) return;
  const pts = E.filter(e => e.lat != null).sort((a, b) => (a.date + (a.created || 0)).localeCompare(b.date + (b.created || 0)));
  const feats = !showMap ? [] : [
    ...(pts.length > 1 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: pts.map(e => [e.lon, e.lat]) }, properties: {} }] : []),
    ...pts.map((e, i) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [e.lon, e.lat] }, properties: { id: e.id, nr: String(i + 1) } }))];
  map.getSource('diary').setData({ type: 'FeatureCollection', features: feats });
  map.getSource('diaryLbl').setData({ type: 'FeatureCollection', features: feats.filter(f => f.geometry.type === 'Point') });
}
A.onStyle.push(() => draw());
const wait = setInterval(() => { if (ensureLayer()) { clearInterval(wait); draw(); } }, 400);
setTimeout(() => clearInterval(wait), 30000);
function fit() {
  const pts = E.filter(e => e.lat != null); if (!pts.length) return;
  const b = new maplibregl.LngLatBounds(); pts.forEach(e => b.extend([e.lon, e.lat]));
  map.fitBounds(b, { padding: 70, maxZoom: 13, duration: 600 });
}

// ---------- Ansicht eines Eintrags ----------
async function view(id) {
  const e = E.find(x => x.id === id); if (!e) return;
  const body = A.page.open(fmt(e.date), `<div class="box">
    <h3 style="font-size:19px">${esc(e.title || 'Ohne Titel')}</h3>
    ${e.place ? `<p class="muted" style="margin:0 0 8px"><span class="ms" style="font-size:17px;vertical-align:-3px">location_on</span> ${esc(e.place)}${e.km ? ` · ${esc(e.km)} km gefahren` : ''}</p>` : e.km ? `<p class="muted">${esc(e.km)} km gefahren</p>` : ''}
    ${e.photos && e.photos.length ? `<div class="phs">${e.photos.map(k => `<button class="ph" data-photo="${esc(k)}" data-view="${esc(k)}" aria-label="Foto ansehen"></button>`).join('')}</div>` : ''}
    <div style="white-space:pre-wrap;line-height:1.5;margin-top:6px">${esc(e.text || '')}</div>
    <div class="btns"><button class="b3 btn on" id="dyEdit"><span class="ms">edit</span>Bearbeiten</button>${e.lat != null ? '<button class="b3 btn" id="dyMap"><span class="ms">map</span>Auf der Karte</button>' : ''}</div></div>`);
  PH() && PH().fillThumbs(body);
  body.onclick = ev => {
    const v = ev.target.closest('[data-view]'); if (v) { PH() && PH().show(v.dataset.view); return; }
    if (ev.target.closest('#dyEdit')) { form(e); return; }
    if (ev.target.closest('#dyMap')) { if (!showMap) { showMap = true; store.set('diaryMap', true); draw(); } A.page.close(); map.flyTo({ center: [e.lon, e.lat], zoom: Math.max(map.getZoom(), 12) }); }
  };
}

// ---------- Formular ----------
async function form(src, isNew) {
  const d = JSON.parse(JSON.stringify(src)); d.photos = d.photos || [];
  const added = {}, removed = [];
  const body = A.page.open(isNew ? 'Neuer Eintrag' : 'Eintrag bearbeiten', '');
  const render = () => {
    body.innerHTML = `<div class="box">
      <div class="two"><div class="fld"><label for="dyDate">Datum</label><input id="dyDate" type="date" value="${esc(d.date)}"></div>
        <div class="fld"><label for="dyKm">Gefahrene km</label><input id="dyKm" inputmode="numeric" value="${esc(d.km || '')}"></div></div>
      <div class="fld"><label for="dyTitle">Überschrift</label><input id="dyTitle" value="${esc(d.title || '')}" placeholder="z. B. Ankunft am Lago Maggiore"></div>
      <div class="fld"><label for="dyPlace">Ort</label><div style="display:flex;gap:8px"><input id="dyPlace" value="${esc(d.place || '')}" style="flex:1"><button class="b3" id="dyHere" style="width:46px;height:46px;display:grid;place-items:center;color:var(--acc);border-radius:14px;flex:none" aria-label="Aktuellen Standort übernehmen"><span class="ms">my_location</span></button></div>
        <span class="muted" id="dyPos">${posTxt()}</span></div>
      <div class="fld"><label for="dyText">Was war heute?</label><textarea id="dyText" style="min-height:150px">${esc(d.text || '')}</textarea></div>
      <div class="fld"><label>Fotos</label><div class="phs">${d.photos.map(k => `<div class="ph" data-photo="${esc(k)}"><button class="del" data-rm="${esc(k)}" aria-label="Foto entfernen"><span class="ms">close</span></button></div>`).join('')}
        <label class="ph" style="display:grid;place-items:center;color:var(--acc);background:#e6f2fd;cursor:pointer"><span class="ms">add_a_photo</span><input type="file" accept="image/*" multiple hidden id="dyFile"></label></div></div>
      <div class="btns"><button class="b3 btn on" id="dySave"><span class="ms">check</span>Speichern</button><button class="b3 btn" id="dyCancel">Abbrechen</button>${isNew ? '' : '<button class="b3 btn" id="dyDel"><span class="ms">delete</span>Löschen</button>'}</div></div>`;
    body.querySelectorAll('[data-photo]').forEach(el => { const k = el.dataset.photo; if (added[k]) el.style.backgroundImage = `url("${added[k]}")`; });
    PH() && PH().fillThumbs(body);
  };
  function posTxt() { return d.lat != null ? `Position gespeichert: ${d.lat.toFixed(4)}, ${d.lon.toFixed(4)}` : 'Ohne Position erscheint der Eintrag nicht auf der Karte.'; }
  const grab = () => { d.date = $('#dyDate').value || iso(Date.now()); d.km = $('#dyKm').value.replace(/[^\d]/g, ''); d.title = $('#dyTitle').value.trim(); d.place = $('#dyPlace').value.trim(); d.text = $('#dyText').value; };
  render();
  if (isNew && d.lat == null) (async () => {   // Standort im Hintergrund übernehmen
    try {
      const me = A.me || await Promise.race([A.locate(false), A.sleep(6000).then(() => null)]);
      if (!me || d.lat != null || !$('#dyPos')) return;
      d.lat = me[1]; d.lon = me[0]; $('#dyPos').textContent = posTxt();
      const n = await A.revGeo(d.lat, d.lon);
      if (n && $('#dyPlace') && !$('#dyPlace').value) $('#dyPlace').value = n;
    } catch (err) {}
  })();
  body.onclick = async ev => {
    const rm = ev.target.closest('[data-rm]'); if (rm) { grab(); const id = rm.dataset.rm; d.photos = d.photos.filter(x => x !== id); if (added[id]) delete added[id]; else removed.push(id); render(); return; }
    if (ev.target.closest('#dyHere')) {
      grab(); toast('Standort wird gesucht …', 1500);
      try { const [lon, lat] = await A.locate(false); d.lat = lat; d.lon = lon; const n = await A.revGeo(lat, lon); if (n && !d.place) d.place = n; render(); }
      catch (err) { toast('Kein Standort – bitte Ort selbst eintragen'); }
      return;
    }
    if (ev.target.closest('#dyCancel')) { A.page.close(); return; }
    if (ev.target.closest('#dyDel')) {
      const b = $('#dyDel'); if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.innerHTML = '<span class="ms">delete</span>Wirklich löschen?'; return; }
      for (const id of src.photos || []) PH() && PH().del(id).catch(() => {});
      E = E.filter(x => x.id !== src.id); save(); toast('Eintrag gelöscht'); list(); return;
    }
    if (ev.target.closest('#dySave')) {
      grab(); if (!d.title && !d.text.trim() && !d.photos.length) { toast('Bitte etwas eintragen'); $('#dyTitle').focus(); return; }
      try { for (const [id, img] of Object.entries(added)) await PH().put(id, img); } catch (err) { toast('Fotos konnten nicht gespeichert werden'); return; }
      for (const id of removed) PH() && PH().del(id).catch(() => {});
      d.updated = Date.now();
      const i = E.findIndex(x => x.id === d.id); if (i >= 0) E[i] = d; else E.push(d);
      save(); toast('Eintrag gespeichert'); view(d.id);
    }
  };
  body.onchange = async ev => {
    if (ev.target.id !== 'dyFile' || !PH()) return;
    grab(); const files = [...ev.target.files]; if (!files.length) return;
    toast('Fotos werden verkleinert …', 1500);
    for (const fl of files.slice(0, 10)) { try { const img = await PH().shrink(fl), id = 'dy' + Date.now() + Math.random().toString(36).slice(2, 6); added[id] = img; d.photos.push(id); } catch (err) { toast('Ein Bild ließ sich nicht lesen'); } }
    render();
  };
}
function newEntry() {
  form({ id: 'd' + Date.now(), date: iso(Date.now()), title: '', place: '', text: '', km: '', photos: [], created: Date.now(), lat: null, lon: null }, true);
}

// ---------- Liste, Karte, Drucken ----------
function list() {
  const arr = sorted(), totalKm = E.reduce((s, e) => s + (+e.km || 0), 0);
  let month = '';
  const body = A.page.open('Reisetagebuch', `<div class="btns" style="margin-top:2px"><button class="b3 btn on" id="dyNew"><span class="ms">edit_note</span>Neuer Eintrag</button>
      ${E.length ? `<button class="b3 btn${showMap ? ' on' : ''}" id="dyToggle"><span class="ms">route</span>Reiseverlauf ${showMap ? 'an' : 'aus'}</button><button class="b3 btn" id="dyPrint"><span class="ms">print</span>Als PDF / Drucken</button>` : ''}</div>
    ${E.length ? `<p class="muted">${E.length} Einträge${totalKm ? ` · ${totalKm.toLocaleString(I18N.loc)} km` : ''}</p>` : ''}
    <div class="box">${arr.map(e => { const m = new Date(e.date + 'T12:00:00').toLocaleDateString(I18N.loc, { month: 'long', year: 'numeric' }); const head = m !== month ? `<h3 style="margin-top:10px">${m}</h3>` : ''; month = m;
      return head + `<div class="mrow" data-go="${esc(e.id)}">${e.photos && e.photos[0] ? `<div class="ph" data-photo="${esc(e.photos[0])}"></div>` : `<div class="ph" style="display:grid;place-items:center;color:#7B1FA2"><span class="ms">auto_stories</span></div>`}
        <div style="flex:1;min-width:0"><b>${esc(e.title || 'Ohne Titel')}</b><div class="muted">${esc(new Date(e.date + 'T12:00:00').toLocaleDateString(I18N.loc, { weekday: 'short', day: 'numeric', month: 'short' }))}${e.place ? ' · ' + esc(e.place) : ''}</div></div><span class="ms" style="color:var(--acc)">chevron_right</span></div>`; }).join('') || '<p class="muted">Noch keine Einträge. Halte fest, wo ihr wart und was ihr erlebt habt – mit Fotos.</p>'}</div>
    <p class="muted">Das Tagebuch und die Fotos bleiben nur auf diesem Handy gespeichert.</p>`);
  PH() && PH().fillThumbs(body);
  body.onclick = ev => {
    const g = ev.target.closest('[data-go]'); if (g) { view(g.dataset.go); return; }
    if (ev.target.closest('#dyNew')) { newEntry(); return; }
    if (ev.target.closest('#dyToggle')) { showMap = !showMap; store.set('diaryMap', showMap); draw(); if (showMap) { A.page.close(); fit(); } else list(); return; }
    if (ev.target.closest('#dyPrint')) printAll();
  };
}
async function printAll() {
  toast('Tagebuch wird vorbereitet …', 1500);
  const arr = sorted().reverse(), parts = [];
  for (const e of arr) {
    const imgs = [];
    for (const k of (e.photos || []).slice(0, 6)) { try { const d = await PH().get(k); if (d) imgs.push(d); } catch (err) {} }
    parts.push(`<div style="page-break-inside:avoid;margin:0 0 8mm"><div style="font-size:3.4mm;color:#555">${esc(fmt(e.date))}${e.place ? ' · ' + esc(e.place) : ''}${e.km ? ' · ' + esc(e.km) + ' km' : ''}</div>
      <h2 style="margin:1mm 0 2mm;font-size:6mm;color:#155DA6">${esc(e.title || '')}</h2>
      <div style="white-space:pre-wrap;font-size:4mm;line-height:1.45">${esc(e.text || '')}</div>
      ${imgs.length ? `<div style="display:flex;flex-wrap:wrap;gap:2mm;margin-top:3mm">${imgs.map(s => `<img src="${s}" style="width:58mm;height:42mm;object-fit:cover;border-radius:2mm">`).join('')}</div>` : ''}</div>`);
  }
  $('#printArea').innerHTML = `<div style="padding:12mm;font-family:Overpass,Arial,sans-serif"><h1 style="font-size:9mm;color:#155DA6;margin:0 0 8mm">Reisetagebuch</h1>${parts.join('')}</div>`;
  await A.sleep(400);
  const N = window.CamperBridge;
  if (N && N.print) N.print(); else try { window.print(); } catch (err) { toast('Drucken ist hier nicht möglich'); }
}
A.tools.diary = list;
}
