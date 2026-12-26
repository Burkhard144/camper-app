// Camper App – Meine Plätze: eigene Plätze mit Art, Sternen, Preis, Ausstattung, Notiz und Fotos
// Plätze in localStorage („camper.myplaces“), Fotos verkleinert in IndexedDB („camper“ → „photos“). Alles bleibt auf dem Handy.
{
const A = window.App, { esc, store, toast, $ } = A, map = A.map;
const KINDS = [['stell', 'Stellplatz', 'rv_hookup'], ['camp', 'Campingplatz', 'camping'], ['park', 'Parkplatz', 'local_parking'], ['frei', 'Freistehen', 'nature_people'], ['sight', 'Sehenswert', 'photo_camera'], ['other', 'Sonstiges', 'place']];
const FEAT = [['power', 'Strom'], ['water', 'Wasser'], ['dump', 'Entsorgung'], ['wc', 'WC'], ['shower', 'Dusche'], ['wifi', 'WLAN'], ['dogs', 'Hunde erlaubt'], ['quiet', 'Ruhig']];
let P = store.get('myplaces', []);
const save = () => { store.set('myplaces', P); draw(); };
const kindOf = k => KINDS.find(x => x[0] === k) || KINDS[KINDS.length - 1];

// ---------- Fotos (IndexedDB) ----------
let dbp = null;
const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('camper', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const tx = (mode, fn) => db().then(d => new Promise((res, rej) => { const t = d.transaction('photos', mode), rq = fn(t.objectStore('photos')); t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); }));
const photoPut = (k, v) => tx('readwrite', s => s.put(v, k)), photoGet = k => tx('readonly', s => s.get(k)), photoDel = k => tx('readwrite', s => s.delete(k));
function shrink(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const m = 1600, f = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * f); c.height = Math.round(img.height * f); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Bild nicht lesbar')); };
    img.src = url;
  });
}
async function fillThumbs(root) {
  for (const el of root.querySelectorAll('[data-photo]')) { try { const d = await photoGet(el.dataset.photo); if (d) el.style.backgroundImage = `url("${d}")`; } catch (e) {} }
}
// auch für das Reisetagebuch
A.photos = { put: photoPut, get: photoGet, del: photoDel, shrink, fillThumbs, show: k => view(k) };

// ---------- Karte ----------
document.head.insertAdjacentHTML('beforeend', `<style>
.ph{width:84px;height:84px;border-radius:14px;background:#cfe2f3 center/cover no-repeat;flex:none;position:relative;border:0;padding:0;cursor:pointer}
.phs{display:flex;gap:8px;overflow-x:auto;padding:4px 0 6px}
.ph .del{position:absolute;top:-6px;right:-6px;width:28px;height:28px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.ph .del .ms{font-size:18px}
.stars{display:flex;gap:2px}.stars button{border:0;background:none;padding:4px;cursor:pointer;color:#c9d6e3}.stars button.on{color:#F59E0B}.stars .ms{font-size:32px;max-width:none}
.chipsel{display:flex;flex-wrap:wrap;gap:7px}.chipsel button{border:1.5px solid #b4d3f1;background:#fff;border-radius:16px;padding:7px 12px;font-weight:700;color:var(--deep);cursor:pointer}
.chipsel button.on{background:linear-gradient(180deg,#4DB0FA,#2490EC);border-color:#1A6FC2;color:#fff}
.mrow{display:flex;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid rgba(31,127,219,.1);cursor:pointer}.mrow:last-child{border:0}
.mrow .ph{width:60px;height:60px}
#viewer{position:fixed;inset:0;z-index:20;background:rgba(0,0,0,.92);display:grid;place-items:center}
#viewer img{max-width:100%;max-height:100%;object-fit:contain}
</style>`);
let clickDone = false;
// legt Symbol, Quelle und Ebene an – auch nach einem Wechsel der Kartenansicht
function ensureLayer() {
  if (!map || !map.getLayer('poi')) return false;
  if (!map.hasImage('i-my')) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.scale(2, 2);   // doppelt fein
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 10; x.shadowOffsetY = 4; x.beginPath(); x.arc(32, 31, 27, 0, 7); x.fillStyle = '#fff'; x.fill();
    x.shadowColor = 'transparent'; x.beginPath(); x.arc(32, 31, 23, 0, 7); x.fillStyle = '#C2185B'; x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '30px "Material Symbols Rounded"'; x.fillText('bookmark', 32, 32);
    map.addImage('i-my', x.getImageData(0, 0, 128, 128), { pixelRatio: 4 });
  }
  if (!map.getSource('myplaces')) map.addSource('myplaces', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  if (!map.getLayer('my')) map.addLayer({ id: 'my', type: 'symbol', source: 'myplaces', layout: { 'icon-image': 'i-my', 'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 1.5, 13, 1.45, 15, 1.2, 16, 1.12],
      'text-field': ['step', ['zoom'], '', 11, ['get', 'n']], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-offset': ['interpolate', ['linear'], ['zoom'], 11, ['literal', [0, 1.95]], 13, ['literal', [0, 1.9]], 15, ['literal', [0, 1.6]], 16, ['literal', [0, 1.5]]], 'text-anchor': 'top', 'text-optional': true },
      paint: { 'text-color': '#7a0f3a', 'text-halo-color': '#fff', 'text-halo-width': 1.6 } });
  if (!clickDone) { map.on('click', 'my', e => { const f = e.features && e.features[0]; if (f) setTimeout(() => showMine(f.properties.id), 0); }); clickDone = true; }
  return true;
}
A.onStyle.push(() => draw());
function draw() {
  if (!ensureLayer()) return;
  map.getSource('myplaces').setData({ type: 'FeatureCollection', features: P.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { id: p.id, n: p.name } })) });
}
const wait = setInterval(() => { if (ensureLayer()) { clearInterval(wait); draw(); } }, 400);
setTimeout(() => clearInterval(wait), 30000);

// ---------- Ort-Karte eines eigenen Platzes ----------
function showMine(id) {
  const p = P.find(x => x.id === id); if (!p) return;
  const [, kl, ki] = kindOf(p.kind);
  const facts = [p.price ? `<span class="price">${esc(String(p.price).replace('.', ','))} €</span>` : '', ...FEAT.filter(([k]) => p.feat && p.feat[k]).map(([, l]) => `<span>${l}</span>`)].join('');
  A.openCard(`<div class="chd"><span class="ic" style="background:#C2185B"><span class="ms">${ki}</span></span><h2>${esc(p.name)}<small>${esc(kl)} · Mein Platz${p.stars ? ' · ' + '★'.repeat(p.stars) : ''}</small></h2><button class="b3 cl" data-close aria-label="Schließen"><span class="ms">close</span></button></div>
  <div class="body">${p.photos && p.photos.length ? `<div class="phs">${p.photos.map(k => `<button class="ph" data-photo="${esc(k)}" data-view="${esc(k)}" aria-label="Foto ansehen"></button>`).join('')}</div>` : ''}
    ${facts ? `<div class="facts">${facts}</div>` : ''}
    ${p.note ? `<div class="lines"><div><span class="ms">notes</span><span>${esc(p.note)}</span></div></div>` : ''}
    <div class="acts"><button class="b3 on" data-act="route"><span class="ms">navigation</span>Route</button><button class="b3" data-myedit="${esc(p.id)}"><span class="ms">edit</span>Bearbeiten</button><button class="b3" data-act="wx"><span class="ms">partly_cloudy_day</span>Wetter</button></div></div>`);
  A.setPlace({ lat: p.lat, lon: p.lon, name: p.name, sub: kl, meta: { k: 'mine', feat: p.feat || {}, price: p.price, id: 'mine/' + p.id, mine: p.id } });
  A.setSel([p.lon, p.lat]);
  fillThumbs($('#card'));
  if (A.cardExtras) A.cardExtras({ lat: p.lat, lon: p.lon, k: 'mine', name: p.name, reopen: () => showMine(id) });
}
$('#card').addEventListener('click', e => {
  const ed = e.target.closest('[data-myedit]'); if (ed) { const p = P.find(x => x.id === ed.dataset.myedit); if (p) form(p); return; }
  const v = e.target.closest('[data-view]'); if (v) view(v.dataset.view);
});
async function view(k) {
  const d = await photoGet(k).catch(() => null); if (!d) return;
  const el = document.createElement('div'); el.id = 'viewer'; el.innerHTML = `<img alt="Foto" src="${d}">`; el.onclick = () => el.remove(); document.body.appendChild(el);
}
A.onBack.unshift(() => { const v = $('#viewer'); if (v) { v.remove(); return true; } return false; });

// ---------- Formular ----------
async function form(p, isNew) {
  const d = JSON.parse(JSON.stringify(p)); d.feat = d.feat || {}; d.photos = d.photos || [];
  const added = {};               // neue Fotos (noch nicht gespeichert): id → Bild
  const removed = [];
  const body = A.page.open(isNew ? 'Platz eintragen' : 'Platz bearbeiten', '');
  const render = () => {
    body.innerHTML = `<div class="box">
      <p class="muted" style="margin:0 0 6px"><span class="ms" style="font-size:17px;vertical-align:-3px">location_on</span> ${d.lat.toFixed(5)}, ${d.lon.toFixed(5)}</p>
      <div class="fld"><label for="mpName">Name</label><input id="mpName" value="${esc(d.name || '')}" autocomplete="off"></div>
      <div class="fld"><label>Art</label><div class="chipsel" id="mpKind">${KINDS.map(([k, l]) => `<button type="button" data-k="${k}" class="${d.kind === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="fld"><label>Bewertung</label><div class="stars" id="mpStars">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-s="${i}" class="${(d.stars || 0) >= i ? 'on' : ''}" aria-label="${i} Sterne"><span class="ms">star</span></button>`).join('')}</div></div>
      <div class="fld"><label for="mpPrice">Preis pro Nacht (€)</label><input id="mpPrice" inputmode="decimal" value="${esc(d.price != null ? String(d.price).replace('.', ',') : '')}"></div>
      <div class="fld"><label>Ausstattung</label><div class="chipsel" id="mpFeat">${FEAT.map(([k, l]) => `<button type="button" data-f="${k}" class="${d.feat[k] ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="fld"><label for="mpNote">Notiz</label><textarea id="mpNote">${esc(d.note || '')}</textarea></div>
      <div class="fld"><label>Fotos</label><div class="phs" id="mpPh">${d.photos.map(k => `<div class="ph" data-photo="${esc(k)}"><button class="del" data-rm="${esc(k)}" aria-label="Foto entfernen"><span class="ms">close</span></button></div>`).join('')}
        <label class="ph" style="display:grid;place-items:center;color:var(--acc);background:#e6f2fd;cursor:pointer"><span class="ms">add_a_photo</span><input type="file" accept="image/*" multiple hidden id="mpFile"></label></div></div>
      <div class="btns"><button class="b3 btn on" id="mpSave"><span class="ms">check</span>Speichern</button><button class="b3 btn" id="mpCancel">Abbrechen</button>${isNew ? '' : '<button class="b3 btn" id="mpDel"><span class="ms">delete</span>Löschen</button>'}</div></div>`;
    body.querySelectorAll('[data-photo]').forEach(el => { const k = el.dataset.photo; if (added[k]) el.style.backgroundImage = `url("${added[k]}")`; });
    fillThumbs(body);
  };
  const grab = () => { d.name = $('#mpName').value.trim(); d.note = $('#mpNote').value.trim(); const pr = parseFloat($('#mpPrice').value.replace(',', '.')); d.price = isFinite(pr) ? pr : null; };
  render();
  body.onclick = async e => {
    const k = e.target.closest('#mpKind [data-k]'); if (k) { grab(); d.kind = k.dataset.k; render(); return; }
    const s = e.target.closest('#mpStars [data-s]'); if (s) { grab(); d.stars = +s.dataset.s === d.stars ? 0 : +s.dataset.s; render(); return; }
    const f = e.target.closest('#mpFeat [data-f]'); if (f) { grab(); d.feat[f.dataset.f] = !d.feat[f.dataset.f]; render(); return; }
    const rm = e.target.closest('[data-rm]'); if (rm) { grab(); const id = rm.dataset.rm; d.photos = d.photos.filter(x => x !== id); if (added[id]) delete added[id]; else removed.push(id); render(); return; }
    if (e.target.closest('#mpCancel')) { A.page.close(); return; }
    if (e.target.closest('#mpDel')) {
      const b = $('#mpDel'); if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.innerHTML = '<span class="ms">delete</span>Wirklich löschen?'; return; }
      for (const id of p.photos || []) photoDel(id).catch(() => {});
      P = P.filter(x => x.id !== p.id); save(); A.page.close(); toast('Platz gelöscht'); return; }
    if (e.target.closest('#mpSave')) {
      grab(); if (!d.name) { toast('Bitte einen Namen eingeben'); $('#mpName').focus(); return; }
      try { for (const [id, img] of Object.entries(added)) await photoPut(id, img); } catch (err) { toast('Fotos konnten nicht gespeichert werden'); return; }
      for (const id of removed) photoDel(id).catch(() => {});
      d.updated = Date.now();
      const i = P.findIndex(x => x.id === d.id); if (i >= 0) P[i] = d; else P.unshift(d);
      save(); A.page.close(); toast('Platz gespeichert'); A.map.flyTo({ center: [d.lon, d.lat], zoom: Math.max(A.map.getZoom(), 13) }); setTimeout(() => showMine(d.id), 400);
    }
  };
  body.onchange = async e => {
    if (e.target.id !== 'mpFile') return;
    grab(); const files = [...e.target.files]; if (!files.length) return;
    toast('Fotos werden verkleinert …', 1500);
    for (const fl of files.slice(0, 10)) { try { const img = await shrink(fl), id = 'ph' + Date.now() + Math.random().toString(36).slice(2, 6); added[id] = img; d.photos.push(id); } catch (err) { toast('Ein Bild ließ sich nicht lesen'); } }
    render();
  };
}
async function newPlace(lat, lon, pre) {
  const p = { id: 'p' + Date.now(), lat, lon, name: '', kind: 'stell', stars: 0, price: null, feat: {}, note: '', photos: [], created: Date.now() };
  // von einem Ort der Karte übernommen (Bewerten): Name, Preis und Ausstattung vorausfüllen
  if (pre) { Object.assign(p, { name: pre.name || '', note: pre.note || '', kind: pre.kind || 'stell', price: pre.price != null && pre.price > 0 ? Math.round(pre.price * 100) / 100 : pre.price === 0 ? 0 : null, feat: Object.assign({}, pre.feat) });
    const near = P.find(x => A.km([x.lon, x.lat], [lon, lat]) < 0.05); if (near) { form(near); return; }
    if (p.name) { form(p, true); return; } }
  try { const j = await (await fetch(`https://photon.komoot.io/reverse?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&lang=de`)).json();
    const pp = j.features && j.features[0] && j.features[0].properties; if (pp) p.name = pp.name || [pp.street, pp.city || pp.town || pp.village].filter(Boolean).join(', '); } catch (e) {}
  form(p, true);
}

// ---------- Liste und Eintragen ----------
function list() {
  const me = A.me;
  const arr = P.slice().sort((a, b) => me ? A.km(me, [a.lon, a.lat]) - A.km(me, [b.lon, b.lat]) : (b.updated || b.created || 0) - (a.updated || a.created || 0));
  const body = A.page.open('Meine Plätze', `<div class="btns" style="margin-top:2px"><button class="b3 btn on" id="mpAdd"><span class="ms">add_location_alt</span>Platz eintragen</button>${P.length ? '<button class="b3 btn" id="mpFit"><span class="ms">zoom_out_map</span>Alle auf der Karte</button>' : ''}</div>
    <div class="box">${arr.map(p => { const [, kl] = kindOf(p.kind); return `<div class="mrow" data-go="${esc(p.id)}">${p.photos && p.photos[0] ? `<div class="ph" data-photo="${esc(p.photos[0])}"></div>` : `<div class="ph" style="display:grid;place-items:center;color:#C2185B"><span class="ms">${kindOf(p.kind)[2]}</span></div>`}
      <div style="flex:1;min-width:0"><b>${esc(p.name)}</b><div class="muted">${esc(kl)}${p.stars ? ' · ' + '★'.repeat(p.stars) : ''}${p.price ? ' · ' + esc(String(p.price).replace('.', ',')) + ' €' : ''}${me ? ' · ' + A.km(me, [p.lon, p.lat]).toFixed(1).replace('.', ',') + ' km' : ''}</div></div><span class="ms" style="color:var(--acc)">chevron_right</span></div>`; }).join('') || '<p class="muted">Noch keine eigenen Plätze. Trag deinen ersten Platz ein – mit Fotos, Preis und Ausstattung.</p>'}</div>
    <p class="muted">Deine Plätze und Fotos bleiben nur auf diesem Handy gespeichert.</p>`);
  fillThumbs(body);
  body.onclick = e => {
    if (e.target.closest('#mpAdd')) { addPlace(); return; }
    if (e.target.closest('#mpFit')) { A.page.close(); const b = new maplibregl.LngLatBounds([P[0].lon, P[0].lat], [P[0].lon, P[0].lat]); P.forEach(p => b.extend([p.lon, p.lat])); map.fitBounds(b, { padding: 80, maxZoom: 14 }); return; }
    const g = e.target.closest('[data-go]'); if (g) { const p = P.find(x => x.id === g.dataset.go); if (!p) return; A.page.close(); map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 13) }); showMine(p.id); }
  };
}
function addPlace() {
  A.page.open('Platz eintragen', `<p class="muted">Wo ist der Platz?</p><div class="btns" style="flex-direction:column;align-items:stretch">
    <button class="b3 btn on" id="mpHere"><span class="ms">my_location</span>Hier, wo ich gerade bin</button>
    <button class="b3 btn" id="mpPick"><span class="ms">touch_app</span>Auf der Karte antippen</button></div>`).onclick = async e => {
    if (e.target.closest('#mpHere')) { try { const ll = await A.locate(false); newPlace(ll[1], ll[0]); } catch (err) {} }
    if (e.target.closest('#mpPick')) { A.page.close(); A.pickOnMap('Tippe auf die Karte, wo der Platz liegt', pl => newPlace(pl.lat, pl.lon)); }
  };
}
A.addMyPlace = newPlace;
A.myPlaces = () => P;          // für die Suche oben
A.showMine = showMine;
A.tools.mine = list;
A.tools.addp = addPlace;
}
