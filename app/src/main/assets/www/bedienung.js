// Camper App – leichtere Bedienung
//  1. Ort-Karte: Leistungen (Strom, Wasser, Entsorgung, WC, Dusche), Preis und Entfernung auf einen Blick;
//     Fotos, Details und „Rund um den Ort“ aufklappbar (die Wahl bleibt gespeichert)
//  2. Durch die Plätze blättern: in der Ort-Karte nach links/rechts wischen oder ‹ › tippen – nächster Platz im Umkreis
//  4. Vergleich: bis zu 4 Plätze vormerken und nebeneinander vergleichen, gewählten ans Navi geben
//  5. Einstellungen an einer Stelle
//  8. Nachtmodus: Karte abends automatisch dunkler (nach Sonnenuntergang am Standort)
(() => {
const A = window.App, { $, esc, store, toast } = A, map = A.map;
if (!map) return;
const SVC_K = new Set(['stell', 'cheap', 'camp', 'womopark']);
const SV = [['power', ['power_supply'], 'bolt', 'Strom'], ['water', ['drinking_water', 'water_point'], 'water_drop', 'Wasser'],
  ['dump', ['sanitary_dump_station'], 'toilet', 'Entsorgung'], ['wc', ['toilets'], 'wc', 'WC'], ['shower', ['shower'], 'shower', 'Dusche']];
const kmTxt = d => d < 1 ? `${Math.max(10, Math.round(d * 100) * 10)} m` : `${d.toFixed(d < 10 ? 1 : 0).replace('.', ',')} km`;
const prTxt = p => p == null ? '' : p === 0 ? 'kostenlos' : `ca. ${String(Math.round(p * 10) / 10).replace('.', ',')} €`;
const famOf = k => { k = String(k || ''); if (k.startsWith('imp:') || k === 'mine') return 'plaetze'; const i = A.layerInfo(k); return i && i.m === 'plaetze' ? 'plaetze' : k; };

document.head.insertAdjacentHTML('beforeend', `<style>
.glance{margin:2px 0 4px}
.glance .gsv{display:flex;gap:6px;margin:4px 0 8px}
.glance .g{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11.5px;font-weight:800;color:var(--sub)}
.glance .g i{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-style:normal;background:rgba(31,127,219,.08);color:rgba(21,93,166,.35);position:relative}
.glance .g i .ms{font-size:22px}
.glance .g.y{color:var(--deep)}
.glance .g.y i{background:linear-gradient(180deg,#9AD4FF,#4DB0FA 55%,#2490EC);color:#fff;box-shadow:inset 0 -3px 0 #1A6FC2,0 2px 5px rgba(21,93,166,.25)}
.glance .g.n i{background:rgba(211,47,47,.08);color:rgba(211,47,47,.55)}
.glance .g.n i::after{content:'';position:absolute;left:8px;right:8px;top:50%;height:2.5px;margin-top:-1px;background:rgba(211,47,47,.7);transform:rotate(-40deg);border-radius:2px}
.glance .g.n{color:rgba(211,47,47,.75)}
.glance .grow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.glance .gpr{padding:5px 11px;border-radius:12px;font-weight:800;font-size:13.5px;color:#fff;background:linear-gradient(180deg,#4DB0FA,#2490EC);box-shadow:inset 0 -2px 0 #1A6FC2}
.glance .gdi{display:flex;align-items:center;gap:3px;font-weight:800;font-size:13.5px;color:var(--deep)}
.glance .gdi .ms{font-size:18px;color:var(--acc)}
.glance .gpg{margin-left:auto;display:flex;align-items:center;gap:6px;font-weight:800;font-size:13px;color:var(--deep)}
.glance .gpg .b3{width:38px;height:34px;border-radius:12px;display:grid;place-items:center;padding:0;color:var(--acc)}
.glance .gpg .b3 .ms{font-size:24px}
.morebtn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin:12px 0 0;padding:9px;border-radius:14px;font-weight:800;font-size:14px;color:var(--deep)}
.morebtn .ms{transition:transform .2s}
.morebtn.on .ms{transform:rotate(180deg)}
.cmore[hidden]{display:none}
#card.slideL .body{animation:cSlideL .22s ease}
#card.slideR .body{animation:cSlideR .22s ease}
@keyframes cSlideL{from{transform:translateX(40px);opacity:.4}to{transform:none;opacity:1}}
@keyframes cSlideR{from{transform:translateX(-40px);opacity:.4}to{transform:none;opacity:1}}
/* Vergleich */
.cmpw{overflow-x:auto;margin:0 -4px;padding:0 4px 6px}
.cmpt{width:100%;border-collapse:separate;border-spacing:6px 0;table-layout:fixed;min-width:300px}
.cmpt th{width:34px}
.cmpt td,.cmpt th{padding:8px 4px;text-align:center;vertical-align:middle;font-size:13.5px;border-bottom:1px solid rgba(31,127,219,.12)}
.cmpt td{background:rgba(255,255,255,.7)}
.cmpt tr:first-child td{border-radius:14px 14px 0 0;vertical-align:top}
.cmpt tr:last-child td{border-radius:0 0 14px 14px;border-bottom:0}
.cmpt th .ms{font-size:20px;color:var(--acc)}
.cmpt .nm{font-weight:800;color:var(--deep);font-size:14px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.cmpt .kd{display:block;font-size:11.5px;color:var(--sub);font-weight:700;margin-top:3px}
.cmpt .best{color:#155DA6;font-weight:900}
.cmpt .ok .ms{color:#2490EC}.cmpt .no .ms{color:#D32F2F}.cmpt .uk{color:#9db3c9}
.cmpt .nz{display:inline-block;padding:3px 8px;border-radius:10px;color:#fff;font-weight:800;font-size:12px}
.cmpt .acts2{display:flex;flex-direction:column;gap:6px}
.cmpt .acts2 .b3{padding:7px 4px;font-size:12.5px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:3px}
.cmpt .acts2 .b3.on{color:#fff}
.cmpt .acts2 .b3 .ms{font-size:17px}
/* Einstellungen */
.setp .box h3{margin:0 0 10px}
.setp .srow{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 12px;flex-wrap:wrap}
.setp .srow>span{font-weight:800;color:var(--deep);font-size:14.5px}
.setp .srow small{display:block;font-weight:600;color:var(--sub);font-size:12.5px}
.setp .sseg{display:flex;gap:6px;flex-wrap:wrap}
.setp .sseg .b3,.setp .srow>.b3{padding:8px 12px;font-weight:800;font-size:13.5px;color:var(--deep);border-radius:12px}
.setp .sseg .b3.on,.setp .srow>.b3.on{color:#fff}
#nightDim{position:fixed;inset:0;z-index:1;pointer-events:none;background:rgba(3,10,24,.42);transition:opacity .6s}
#nightDim[hidden]{display:block;opacity:0}
</style>`);

// ---------- 1. Ort-Karte aufbereiten ----------
let PG = null, navigating = 0, frozen = false;
// Plätze über eine feste Kennung merken: beim Nachladen der Karte bekommen alle Orte neue interne Nummern (u)
const pkey = x => x.id ? `${x.k}|${x.id}` : `${x.k}|${(+x.lat).toFixed(5)},${(+x.lon).toFixed(5)}`;
const live = x => A.allItems().find(it => it.u === x.u && pkey(it) === pkey(x)) || A.allItems().find(it => pkey(it) === pkey(x));
function svcRow(meta) {
  if (!meta) return '';
  let st;
  if (meta.t && SVC_K.has(meta.k)) st = SV.map(([, tags]) => { const v = tags.map(t => meta.t[t]).find(v => v != null); return v == null ? -1 : v === 'no' ? 0 : 1; });
  else if (meta.feat) st = SV.map(([k]) => meta.feat[k] ? 1 : -1);
  else return '';
  return `<div class="gsv">${SV.map(([, , ic, l], i) => `<span class="g ${st[i] === 1 ? 'y' : st[i] === 0 ? 'n' : 'q'}" title="${l}: ${st[i] === 1 ? 'ja' : st[i] === 0 ? 'nein' : 'keine Angabe'}"><i><span class="ms">${ic}</span></i>${l}</span>`).join('')}</div>`;
}
function enhance() {
  const c = $('#card'), body = c.querySelector('.body'), pl = A.cardPlace;
  if (!body || body.dataset.enh || !c.querySelector('.chd') || !body.querySelector('[data-act="route"]') || !pl) return;
  body.dataset.enh = '1';
  const meta = pl.meta || null, k = meta ? meta.k : '';
  // Liste zum Blättern (nur bei Orten aus den Ebenen und eingelesenen Listen)
  if (meta && meta.u != null) {
    const fam = famOf(k);
    const mk = pkey({ k, id: meta.id, lat: pl.lat, lon: pl.lon });
    if (!navigating || !PG || !PG.list.some(x => pkey(x) === mk)) {
      const ctr = A.radCenter();
      const list = A.allItems().filter(it => (fam === 'plaetze' ? famOf(it.k) === 'plaetze' : it.k === k) && A.radOk(it.lat, it.lon))
        .map(it => ({ it, d: A.km([ctr.lon, ctr.lat], [it.lon, it.lat]) })).sort((a, b) => a.d - b.d).map(x => x.it);
      if (!list.some(x => pkey(x) === mk)) list.unshift({ u: meta.u, id: meta.id, lat: pl.lat, lon: pl.lon, k });
      PG = { list, ctr };
    }
  } else PG = null;
  navigating = 0;
  const idx = PG ? PG.list.findIndex(x => pkey(x) === pkey({ k, id: meta.id, lat: pl.lat, lon: pl.lon })) : -1;
  // Preis und Entfernung
  const pinf = meta && A.priceInfo ? A.priceInfo({ lat: pl.lat, lon: pl.lon, k, t: meta.t, price: meta.price }) : null;
  const price = pinf ? pinf.v : meta ? (meta.t && SVC_K.has(k) ? A.priceEUR(meta.t) : meta.price != null && meta.price !== '' ? +String(meta.price).replace(',', '.') : null) : null;
  const me = A.me, dist = me ? A.km(me, [pl.lon, pl.lat]) : null;
  const row = `${price != null && isFinite(price) ? `<span class="gpr">${prTxt(price)}</span>` : ''}${dist != null ? `<span class="gdi"><span class="ms">near_me</span>${kmTxt(dist)} von dir</span>` : ''}
    ${PG && PG.list.length > 1 ? `<span class="gpg"><button class="b3" data-pg="-1" aria-label="Voriger Platz"><span class="ms">chevron_left</span></button>${idx + 1}/${PG.list.length}<button class="b3" data-pg="1" aria-label="Nächster Platz"><span class="ms">chevron_right</span></button></span>` : ''}`;
  body.insertAdjacentHTML('afterbegin', `<div class="glance">${svcRow(meta)}<div class="grow">${row}</div></div>`);
  // Preis: Herkunft, selbst eintragen, bei Listenplätzen Preis und Ausstattung von OpenStreetMap daneben
  if (A.priceRow && meta && (SVC_K.has(k) || String(k).startsWith('imp:') || k === 'mine' || famOf(k) === 'plaetze')) A.priceRow(body, pl, meta);
  // Platz-Check (Zufahrt, Nacht, Gelände, Lärm) für Übernachtungsplätze und beliebige Orte, nicht für Sehenswürdigkeiten
  if (A.pcButton && pl.kind !== 'Wikipedia' && (!meta || famOf(k) === 'plaetze' || SVC_K.has(k))) A.pcButton(body, pl);
  // Vergleich-Knopf
  const acts = body.querySelector('.acts');
  if (meta && (SVC_K.has(k) || String(k).startsWith('imp:') || k === 'mine' || famOf(k) === 'plaetze')) {
    const inC = !!cands.find(x => x.id === cid(pl));
    acts.insertAdjacentHTML('beforeend', `<button class="b3${inC ? ' on' : ''}" data-cmpadd><span class="ms">compare_arrows</span>${inC ? 'Im Vergleich' : 'Vergleichen'}</button>`);
  }
  // alles außer Preisen (Tankstelle), Knöpfen und Ortsgeschichten in „Mehr“ verpacken
  const more = document.createElement('div'); more.className = 'cmore';
  [...body.children].forEach(el => { if (!el.matches('.glance,.prc,.tkp,.acts,.story')) more.appendChild(el); });
  if (more.children.length) {
    const open = !!store.get('cardMore', false);
    (body.querySelector(':scope > .story') || acts).insertAdjacentHTML('afterend', `<button class="b3 morebtn${open ? ' on' : ''}" data-more aria-expanded="${open}">Fotos, Details &amp; mehr<span class="ms">expand_more</span></button>`);
    more.hidden = !open; body.appendChild(more);
  }
}
new MutationObserver(() => enhance()).observe($('#card'), { childList: true });
new MutationObserver(() => {
  if (!$('#card').classList.contains('open')) { PG = null; if (frozen) { frozen = false; A.radFreeze(null); } }
}).observe($('#card'), { attributes: true, attributeFilter: ['class'] });

// ---------- 2. Blättern ----------
function go(d) {
  if (!PG || PG.list.length < 2) return;
  const pl = A.cardPlace, m = pl && pl.meta, cur = m ? pkey({ k: m.k, id: m.id, lat: pl.lat, lon: pl.lon }) : null;
  let i = PG.list.findIndex(x => pkey(x) === cur), nx = null, it = null;
  // nächsten Platz suchen, der noch geladen ist (weit weg verschobene fallen beim Nachladen heraus)
  for (let n = 0; n < PG.list.length - 1 && !it; n++) { i = (i + d + PG.list.length) % PG.list.length; nx = PG.list[i]; it = live(nx); }
  if (!it) return;
  PG.list[i] = it;
  if (!frozen && A.RAD.on) { frozen = true; A.radFreeze(PG.ctr); }
  navigating = 1; A.showPoi(it.u);
  const c = $('#card'); c.classList.remove('slideL', 'slideR'); void c.offsetWidth; c.classList.add(d > 0 ? 'slideL' : 'slideR');
  const h = c.getBoundingClientRect().height, top = 70;
  map.easeTo({ center: [nx.lon, nx.lat], offset: [0, Math.round((top - h) / 2)], duration: 450 });
}
$('#card').addEventListener('click', e => {
  const p = e.target.closest('[data-pg]'); if (p) { go(+p.dataset.pg); return; }
  const m = e.target.closest('[data-more]');
  if (m) { const box = $('#card .cmore'); if (!box) return; const open = box.hidden; box.hidden = !open; m.classList.toggle('on', open); m.setAttribute('aria-expanded', open); store.set('cardMore', open); return; }
  if (e.target.closest('[data-cmpadd]')) cmpToggle(e.target.closest('[data-cmpadd]'));
});
{ let sw = null;
  $('#card').addEventListener('pointerdown', e => { if (e.target.closest('.strip,.tkp,.rseg,.seg,input,textarea,select,.uxo,a')) { sw = null; return; } sw = { x: e.clientX, y: e.clientY, t: Date.now() }; });
  $('#card').addEventListener('pointerup', e => { if (!sw) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y, dt = Date.now() - sw.t; sw = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6 && dt < 800) go(dx < 0 ? 1 : -1); });
  $('#card').addEventListener('pointercancel', () => { sw = null; }); }

// ---------- 4. Vergleich ----------
let cands = store.get('cands', []);
const cid = pl => (pl.meta && pl.meta.id) || `${(+pl.lat).toFixed(5)},${(+pl.lon).toFixed(5)}`;
const saveC = () => { store.set('cands', cands); A.ui(); };
A.cmpCount = () => cands.length;
// geladenen Ort zu einem Vergleichs-Eintrag finden (interne Nummern ändern sich beim Nachladen)
const findLive = c => A.allItems().find(it => it.k === c.k && ((c.id && it.id && String(it.id) === String(c.id)) || (Math.abs(it.lat - c.lat) < 1e-5 && Math.abs(it.lon - c.lon) < 1e-5)));
A.findLive = findLive;
// von außen (z. B. „Beste Plätze“) einen Platz in den Vergleich legen
A.cmpAddItem = c => {
  if (cands.find(x => x.id === c.id)) { toast('Schon im Vergleich', 1800); return true; }
  if (cands.length >= 4) { toast('Höchstens 4 Plätze – erst oben unter „Vergleich“ einen entfernen', 3200); return false; }
  const t = {}; if (c.t) ['power_supply', 'drinking_water', 'water_point', 'sanitary_dump_station', 'toilets', 'shower', 'fee', 'charge', 'charge:motorhome', 'capacity', 'capacity:motorhome'].forEach(k => { if (c.t[k] != null) t[k] = c.t[k]; });
  cands.push({ ...c, t: c.t ? t : null }); saveC(); toast(`${cands.length} ${cands.length === 1 ? 'Platz' : 'Plätze'} im Vergleich – oben „Vergleich“ antippen`, 2600); return true;
};
function cmpToggle(btn) {
  const pl = A.cardPlace; if (!pl) return; const id = cid(pl), i = cands.findIndex(x => x.id === id);
  if (i >= 0) { cands.splice(i, 1); saveC(); btn.classList.remove('on'); btn.lastChild.textContent = 'Vergleichen'; toast('Aus dem Vergleich genommen', 1800); return; }
  if (cands.length >= 4) { toast('Höchstens 4 Plätze – erst oben unter „Vergleich“ einen entfernen', 3200); return; }
  const m = pl.meta || {}, t = {};
  if (m.t) ['power_supply', 'drinking_water', 'water_point', 'sanitary_dump_station', 'toilets', 'shower', 'fee', 'charge', 'charge:motorhome', 'capacity', 'capacity:motorhome'].forEach(k => { if (m.t[k] != null) t[k] = m.t[k]; });
  cands.push({ id, u: m.u, k: m.k, mine: m.mine, name: pl.name || 'Platz', kind: pl.kind || pl.sub || '', lat: +pl.lat, lon: +pl.lon, t: m.t ? t : null, feat: m.feat || null, price: m.price });
  saveC(); btn.classList.add('on'); btn.lastChild.textContent = 'Im Vergleich';
  toast(cands.length < 2 ? 'Vorgemerkt – noch einen Platz dazunehmen, dann oben „Vergleich“ antippen' : `${cands.length} Plätze im Vergleich – oben „Vergleich“ antippen`, 3200);
}
function cstate(c, tags, key) {
  if (c.t && SVC_K.has(c.k)) { const v = tags.map(t => c.t[t]).find(v => v != null); return v == null ? -1 : v === 'no' ? 0 : 1; }
  if (c.feat) return c.feat[key] ? 1 : -1; return -1;
}
const cprice = c => { if (A.priceInfo) { const p = A.priceInfo({ lat: c.lat, lon: c.lon, k: c.k, t: c.t, price: c.price }); return p ? p.v : null; }
  return c.t && SVC_K.has(c.k) ? A.priceEUR(c.t) : c.price != null && c.price !== '' ? +String(c.price).replace(',', '.') : null; };
const NZ = {};
A.cmpOpen = () => {
  const body = A.page.open('Vergleich', '');
  body.classList.add('cmpp');
  const render = () => {
    if (!cands.length) { body.innerHTML = '<div class="box"><p class="muted">Noch keine Plätze vorgemerkt. In der Ort-Karte eines Platzes auf „Vergleichen“ tippen – bis zu 4 Plätze.</p></div>'; return; }
    const me = A.me, ds = cands.map(c => me ? A.km(me, [c.lon, c.lat]) : null), ps = cands.map(cprice);
    const dMin = Math.min(...ds.filter(x => x != null)), pMin = Math.min(...ps.filter(x => x != null && isFinite(x)));
    const cell = (i, h) => `<td>${h}</td>`;
    const rows = [
      ['', cands.map(c => `<span class="nm">${esc(c.name)}</span><span class="kd">${esc(c.kind)}</span>`)],
      ['near_me', ds.map(d => d == null ? '<span class="uk">–</span>' : `<span class="${cands.length > 1 && d === dMin ? 'best' : ''}">${kmTxt(d)}</span>`)],
      ['euro', ps.map(p => p == null || !isFinite(p) ? '<span class="uk">–</span>' : `<span class="${cands.length > 1 && p === pMin ? 'best' : ''}">${prTxt(p)}</span>`)],
      ...SV.map(([key, tags, ic]) => [ic, cands.map(c => { const s = cstate(c, tags, key); return s === 1 ? '<span class="ok"><span class="ms">check_circle</span></span>' : s === 0 ? '<span class="no"><span class="ms">cancel</span></span>' : '<span class="uk">–</span>'; })]),
      ['hearing', cands.map(c => { const r = NZ[c.id]; if (!r) return '<span class="uk">–</span>'; if (r === 'load') return '<span class="uk">…</span>'; if (r === 'err') return '<span class="uk">?</span>';
        const lv = r.rows.length ? r.lv : 0; return `<span class="nz" style="background:${['#1F7FDB', '#E65100', '#D32F2F'][lv]}">${r.rows.length ? ['ruhig', 'etwas', 'laut'][lv] : 'ruhig'}</span>`; })],
      ['', cands.map((c, i) => `<div class="acts2"><button class="b3 on" data-cnav="${i}"><span class="ms">navigation</span>Navi</button><button class="b3" data-cmap="${i}"><span class="ms">map</span>Karte</button><button class="b3" data-cdel="${i}"><span class="ms">close</span>Weg</button></div>`)]];
    const lbl = { near_me: 'Entfernung von dir', euro: 'Preis', bolt: 'Strom', water_drop: 'Wasser', toilet: 'Entsorgung', wc: 'WC', shower: 'Dusche', hearing: 'Lärm' };
    body.innerHTML = `<div class="cmpw"><table class="cmpt"><tbody>${rows.map(([ic, cs]) => `<tr><th>${ic ? `<span class="ms" title="${lbl[ic] || ''}" aria-label="${lbl[ic] || ''}">${ic}</span>` : ''}</th>${cs.map((h, i) => cell(i, h)).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="seg" style="margin-top:12px"><button class="b3" data-cnoise><span class="ms">hearing</span>Lärm-Check für alle</button><button class="b3" data-cclear><span class="ms">delete_sweep</span>Alle entfernen</button></div>
      <p class="muted">Blau = am nächsten bzw. am günstigsten. Häkchen = laut OpenStreetMap oder deinen eigenen Angaben vorhanden, Strich = keine Angabe. „Navi“ plant die Route zum Platz im Navi.</p>`;
  };
  render();
  body.onclick = async e => {
    const n = e.target.closest('[data-cnav]'); if (n) { const c = cands[+n.dataset.cnav]; A.routeTo({ lat: c.lat, lon: c.lon, name: c.name }); return; }
    const m = e.target.closest('[data-cmap]'); if (m) { const c = cands[+m.dataset.cmap]; A.page.close(); map.flyTo({ center: [c.lon, c.lat], zoom: Math.max(map.getZoom(), 13) });
      setTimeout(() => { const it = c.u != null ? findLive(c) : null; if (it) A.showPoi(it.u); else if (c.mine && A.showMine) A.showMine(c.mine); else A.showPlace({ lat: c.lat, lon: c.lon, name: c.name, sub: c.kind }); }, 400); return; }
    const d = e.target.closest('[data-cdel]'); if (d) { cands.splice(+d.dataset.cdel, 1); saveC(); render(); return; }
    if (e.target.closest('[data-cclear]')) { cands = []; saveC(); render(); return; }
    if (e.target.closest('[data-cnoise]') && A.noiseCheck) {
      cands.forEach(c => { if (!NZ[c.id] || NZ[c.id] === 'err') NZ[c.id] = 'load'; }); render();
      for (const c of cands) { if (NZ[c.id] !== 'load') continue; try { NZ[c.id] = await A.noiseCheck({ lat: c.lat, lon: c.lon }); } catch (er) { NZ[c.id] = 'err'; } if (body.isConnected) render(); }
    }
  };
};

// ---------- 8. Nachtmodus ----------
document.getElementById('map').insertAdjacentHTML('afterend', '<div id="nightDim" hidden></div>');
let night = store.get('night', 'auto');
function sunAlt(lat, lon, d = new Date()) {
  const r = Math.PI / 180, n = d / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * n) * r, q = 280.459 + 0.98564736 * n, L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * r, e = (23.439 - 0.00000036 * n) * r;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24, ha = (gmst * 15 + lon) * r - ra;
  return Math.asin(Math.sin(lat * r) * Math.sin(dec) + Math.cos(lat * r) * Math.cos(dec) * Math.cos(ha)) / r;
}
A.sunAlt = sunAlt;
function nightApply() {
  let on = night === 'on';
  if (night === 'auto') { const me = A.me, c = map.getCenter(), lat = me ? me[1] : c.lat, lon = me ? me[0] : c.lng; on = sunAlt(lat, lon) < -3; }
  $('#nightDim').hidden = !on; document.body.classList.toggle('night', on);
}
A.nightSet = m => { night = m; store.set('night', m); nightApply(); };
A.nightMode = () => night;
nightApply(); setInterval(nightApply, 5 * 60000);

// ---------- 5. Einstellungen ----------
function setOpen() {
  const body = A.page.open('Einstellungen', ''); body.classList.add('setp');
  const R = A.RAD;
  const seg = (attr, opts, cur) => `<div class="sseg">${opts.map(([v, t]) => `<button class="b3${v === cur ? ' on' : ''}" data-${attr}="${v}" aria-pressed="${v === cur}">${t}</button>`).join('')}</div>`;
  const tg = (attr, on, t) => `<button class="b3${on ? ' on' : ''}" data-${attr} aria-pressed="${on}">${on ? 'An' : 'Aus'}</button>`;
  const render = () => {
    const v = A.vehicle ? A.vehicle() : null, h = v && +v.height, w = v && +v.weight;
    body.innerHTML = `
    <div class="box"><h3>Sprache${I18N.code === 'de' || I18N.code === 'en' ? '' : ' · Language'}</h3><div class="srow"><span><span data-noi18n>${esc(I18N.name)}</span><small>für die App, die Ansagen und die Inhalte</small></span><button class="b3" data-slang>Ändern</button></div></div>
    <div class="box"><h3>Fahrzeug</h3><div class="srow"><span>${esc((v && v.name) || 'Fahrzeug')}<small>${h ? String(h).replace('.', ',') + ' m hoch' : ''}${w ? ' · ' + String(w).replace('.', ',') + ' t' : ''} – zählt für die Höhen- und Gewichtswarnungen</small></span><button class="b3" data-sveh>Ändern</button></div></div>
    <div class="box"><h3>Plätze auf der Karte</h3>
      <div class="srow"><span>Umkreis<small>um die Kartenmitte</small></span>${seg('sradkm', [['0', 'Aus'], ['10', '10 km'], ['30', '30 km'], ['50', '50 km']], R.on ? String(R.km) : '0')}</div>
      <div class="srow"><span>Leistungen</span>${seg('ssvc', [['all', 'Alle'], ['with', 'Mit'], ['without', 'Ohne']], R.svc)}</div>
      <div class="srow"><span>Nur mit Strom</span>${tg('spow', R.power)}</div>
      <div class="srow"><span>Nur bis 15 €</span>${tg('scheap', R.cheap)}</div></div>
    <div class="box"><h3>Karte</h3>
      <div class="srow"><span>Kartenart<small>${esc(A.mapLabel ? A.mapLabel() : '')}</small></span><button class="b3" data-smaps>Wählen</button></div>
      <div class="srow"><span>Nachtmodus<small>Karte abends dunkler, damit sie nicht blendet</small></span>${seg('snight', [['off', 'Aus'], ['auto', 'Automatisch'], ['on', 'Immer']], night)}</div></div>
    <div class="box"><h3>Bedienung</h3>
      <div class="srow"><span>Ort-Karte immer aufgeklappt<small>Fotos und Details sofort zeigen</small></span>${tg('smore', !!store.get('cardMore', false))}</div>
      <div class="srow"><span>Knöpfe auf der Karte<small>Standort und „Mehr“ wieder an den Anfangsplatz</small></span><button class="b3" data-sflt>Zurücksetzen</button></div>
      ${A.barIsDown && A.barIsDown() ? '<div class="srow"><span>Untere Leiste ist eingefahren</span><button class="b3" data-sbar>Zeigen</button></div>' : ''}</div>
    <div class="box"><h3>Daten</h3>
      <div class="srow"><span>Sicherung<small>alle eigenen Daten speichern oder zurückholen</small></span><button class="b3" data-sbak>Öffnen</button></div>
      <div class="srow"><span>Eigene Schlüssel<small>freiwillig: mehr Karten, Spritpreise, Straßenansicht</small></span><button class="b3" data-skeys>Öffnen</button></div>
      <div class="srow"><span>Quellen &amp; Rechtliches</span><button class="b3" data-slegal>Zeigen</button></div></div>
    <p class="muted" style="text-align:center">Camper App${A.version ? ' · Version ' + esc(A.version) : ''}</p>`;
  };
  render();
  body.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('slang' in d) { I18N.pick(); return; }
    if ('sveh' in d) { A.tools.veh(); return; }
    if ('smaps' in d) { A.page.close(); setTimeout(() => $('#mapsBtn').click(), 80); return; }
    if ('sbak' in d) { A.tools.backup(); return; }
    if ('skeys' in d) { if (A.tools.keys) A.tools.keys(); return; }
    if ('slegal' in d) { if (A.tools.legal) A.tools.legal(); return; }
    if ('sflt' in d) { A.fltReset(); render(); return; }
    if ('sbar' in d) { A.barShow(); render(); return; }
    if ('smore' in d) store.set('cardMore', !store.get('cardMore', false));
    else if (d.sradkm != null) { const n = +d.sradkm; A.radSet(n ? { on: true, km: n } : { on: false }); }
    else if (d.ssvc) A.radSet({ svc: d.ssvc });
    else if ('spow' in d) A.radSet({ power: !A.RAD.power });
    else if ('scheap' in d) A.radSet({ cheap: !A.RAD.cheap });
    else if (d.snight) A.nightSet(d.snight);
    render();
  };
}
A.tools.settings = setOpen;
})();
