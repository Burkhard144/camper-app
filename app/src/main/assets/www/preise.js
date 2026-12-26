// Camper App – Preise für Stell- und Campingplätze (aus Camper Burkhard 1.0.31 übernommen)
//  Reihenfolge: 1. dein eigener Preis (in der Ort-Karte „Preis eintragen“, mit Strom und Datum)
//               2. Preis aus OpenStreetMap (charge/fee) bei Plätzen aus OpenStreetMap
//               3. bei deinen Listen: Preis aus Name oder Beschreibung („10 €“, „Gebühr 12,- EUR“, „kostenlos“)
//               4. bei deinen Listen: Preis und Ausstattung eines Platzes aus OpenStreetMap höchstens 150 m daneben
//  Der Preis zählt überall: Ort-Karte oben, Filter „bis 15 €“, Vergleichen, Beste Plätze. Immer steht dabei, woher er kommt.
//  Gespeichert nur auf dem Handy (camper.preise, kommt mit in die Sicherung); OpenStreetMap-Nachbarn 60 Tage zwischengespeichert.
(() => {
const A = window.App, { $, esc, store, toast } = A;
const OWN_R = 0.04, NEAR_R = 0.15, NEAR_TTL = 60 * 864e5, SVC_KS = new Set(['stell', 'cheap', 'camp', 'womopark']);
const num = v => { if (v == null || v === '') return null; const m = String(v).replace(',', '.').match(/\d+(?:\.\d+)?/); return m ? +m[0] : null; };
const eur = v => v === 0 ? 'kostenlos' : `ca. ${Number.isInteger(v) ? v : v.toFixed(2).replace('.', ',')} €`;
const mon = d => { const x = new Date(d); return String(x.getMonth() + 1).padStart(2, '0') + '/' + x.getFullYear(); };
const cell = (la, lo) => Math.round(la * 200) + ':' + Math.round(lo * 200);           // ≈ 550 m × 380 m
const near9 = (la, lo) => { const a = Math.round(la * 200), b = Math.round(lo * 200), out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push((a + i) + ':' + (b + j)); return out; };

// ---------- 1. eigene Preise ----------
let OWN = store.get('preise', {}) || {}, OG = null;
const okey = (la, lo) => (+la).toFixed(5) + ',' + (+lo).toFixed(5);
function ogrid() { if (OG) return OG; OG = new Map(); Object.entries(OWN).forEach(([k, o]) => { const [la, lo] = k.split(',').map(Number); const c = cell(la, lo); if (!OG.has(c)) OG.set(c, []); OG.get(c).push({ la, lo, k, o }); }); return OG; }
function ownAt(la, lo) {
  if (la == null || lo == null) return null; let best = null, bd = OWN_R;
  for (const c of near9(+la, +lo)) for (const e of ogrid().get(c) || []) { const d = A.km([+lo, +la], [e.lo, e.la]); if (d <= bd) { bd = d; best = e; } }
  return best;
}
function ownSet(la, lo, o) { const e = ownAt(la, lo); if (e) delete OWN[e.k]; if (o) OWN[okey(la, lo)] = o; store.set('preise', OWN); OG = null; retag(); }

// ---------- 3. Preis aus dem Text einer Liste ----------
function listPrice(s) {
  s = String(s || ''); if (!s.trim()) return null;
  if (/(stellplatz|übernachtung|übernachten|parken|platz|stehen)\s+(?:ist\s+|sind\s+)?(kostenlos|gratis|gebührenfrei|kostenfrei|umsonst|frei\b)/i.test(s)) return 0;
  if (/\b(kostenlos|gratis|gebührenfrei|kostenfrei|umsonst|free of charge|gratuit)\b/i.test(s) && !/\d\s*(?:€|eur)/i.test(s)) return 0;
  const re = /(?:(€|eur(?:o)?)\s*(\d{1,3}(?:[.,]\d{1,2})?)|(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:,-|,–)?\s*(€|eur(?:o)?\b))/gi; let m, best = null;
  while ((m = re.exec(s))) {
    const v = +(m[2] || m[3]).replace(',', '.'), pre = s.slice(Math.max(0, m.index - 18), m.index), post = s.slice(re.lastIndex, re.lastIndex + 16);
    if (/(strom|wasser|dusche|entsorg|waschm|trockn|brötchen|kurtaxe|hund|kaution|frischwasser)[^,;.>|]*$/i.test(pre)) continue;   // Nebenkosten im selben Satzteil
    if (/^\s*(?:\/|pro|je)?\s*(kwh|std|stunde|h\b|l\b|liter|min|person|pers|erw|kind)/i.test(post)) continue;
    if (v > 0 && v <= 150) { const pref = /nacht|24\s?h|übernacht|stellplatz/i.test(post + ' ' + pre); if (best == null || pref) { best = v; if (pref) break; } }
  }
  return best;
}

// ---------- 4. Platz aus OpenStreetMap gleich daneben ----------
let NEAR = store.get('preisNah', {}) || {};
const nkey = (la, lo) => (+la).toFixed(4) + ',' + (+lo).toFixed(4);
const SV = [['power_supply', 'Strom'], ['drinking_water', 'Wasser'], ['sanitary_dump_station', 'Entsorgung'], ['toilets', 'WC'], ['shower', 'Dusche'], ['internet_access', 'WLAN']];
const svcOf = t => SV.filter(([k]) => /^(yes|wlan|wifi|terminal|wired|customers|[0-9]+)$/.test(String(t[k] || ''))).map(([, l]) => l);
let MG = null, MGn = -1;
function memGrid() {      // geladene Plätze aus OpenStreetMap (Ebenen Stellplätze, Camping …) nach Zellen
  let n = 0; A.eachItem(() => n++);
  if (MG && n === MGn) return MG;
  MG = new Map(); MGn = n;
  A.eachItem(it => { if (!SVC_KS.has(it.k)) return; const c = cell(it.lat, it.lon); if (!MG.has(c)) MG.set(c, []); MG.get(c).push(it); });
  return MG;
}
function osmOnly(t) { if (!t) return null; const c = { ...t }; delete c['charge:own']; delete c['charge:near']; return A.priceEUR(c); }
function nearAt(la, lo) {
  let best = null, bd = NEAR_R;
  for (const c of near9(+la, +lo)) for (const it of memGrid().get(c) || []) { const d = A.km([+lo, +la], [it.lon, it.lat]); if (d <= bd) { bd = d; best = it; } }
  if (best) return { f: 1, v: osmPrice(best.t), n: best.t.name || '', d: Math.round(bd * 1000), sv: svcOf(best.t), mem: 1 };
  const c = NEAR[nkey(la, lo)]; if (c && Date.now() - c.at < NEAR_TTL) return c;
  return null;
}
const osmPrice = t => osmOnly(t);
async function nearLoad(la, lo) {
  const k = nkey(la, lo), c = NEAR[k]; if (c && Date.now() - c.at < NEAR_TTL) return c;
  const q = `[out:json][timeout:15];nwr["tourism"~"^(caravan_site|camp_site)$"](around:150,${(+la).toFixed(5)},${(+lo).toFixed(5)});out center tags 8;`;
  let r = { f: 0, at: Date.now() };
  try {
    const j = await A.overpass(q); let best = null, bd = 1e9;
    for (const e of j.elements || []) { const p = e.center || e; const d = A.km([+lo, +la], [p.lon, p.lat]); if (d < bd) { bd = d; best = e; } }
    if (best) { const t = best.tags || {}; r = { f: 1, v: osmPrice(t), n: t.name || '', d: Math.round(bd * 1000), sv: svcOf(t), at: Date.now() }; }
  } catch (e) { return null; }       // Overpass gerade nicht erreichbar: nichts merken, später noch einmal
  NEAR[k] = r; const ks = Object.keys(NEAR); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(x => delete NEAR[x]);
  store.set('preisNah', NEAR); return r;
}

// ---------- zusammen: welcher Preis gilt ----------
const isOSM = k => SVC_KS.has(k);
function priceInfo(o) {
  if (!o || o.lat == null) return null;
  const own = ownAt(o.lat, o.lon);
  if (own) return { v: own.o.v, s: own.o.s, src: 'eigen', d: own.o.d };
  const t = o.t || {};
  if (o.k === 'mine') { const v = num(o.price); if (v != null) return { v, src: 'platz' }; }
  if (isOSM(o.k)) { const v = osmPrice(t); return v != null ? { v, src: 'osm' } : null; }
  if (String(o.k || '').startsWith('imp:') || o.k === 'mine') {
    const lv = listPrice((t.name || '') + ' · ' + (t.description || '') + ' · ' + (o.note || ''));
    if (lv != null) return { v: lv, src: 'liste' };
    const nb = nearAt(o.lat, o.lon); if (nb && nb.f && nb.v != null) return { v: nb.v, src: 'nah', n: nb.n, d: nb.d, sv: nb.sv };
  }
  return null;
}
A.priceInfo = priceInfo;
A.listPrice = listPrice;

// eigene Preise in die Plätze aus OpenStreetMap schreiben, damit Karte und Filter sie kennen
A.priceTag = it => { const e = ownAt(it.lat, it.lon); if (e) it.t['charge:own'] = e.o.v; else delete it.t['charge:own']; };
function retag() { A.eachItem(it => { if (SVC_KS.has(it.k)) A.priceTag(it); }); MG = null; A.redraw(); }

// ---------- Ort-Karte: Preiszeile ----------
document.head.insertAdjacentHTML('beforeend', `<style>
#card .prc{margin:8px 0 4px;padding:10px 12px;border-radius:16px;background:rgba(255,255,255,.72);border:1px solid #fff;box-shadow:0 2px 8px rgba(21,93,166,.1)}
#card .prc .pr1{display:flex;align-items:center;gap:10px}
#card .prc .pic{flex:0 0 38px;height:38px;border-radius:12px;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,#9AD4FF,#4DB0FA 45%,#2490EC);box-shadow:inset 0 -2px 0 #1A6FC2}
#card .prc .ptx{flex:1;min-width:0;line-height:1.3;color:var(--deep)}
#card .prc .ptx b{font-size:15.5px}
#card .prc .ptx small{display:block;font-size:12.5px;color:var(--sub)}
#card .prc .pbt{flex:none;padding:8px 12px;font-weight:800;font-size:13.5px;display:flex;align-items:center;gap:4px}
#card .prc .psv{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}
#card .prc .psv span{padding:3px 9px;border-radius:10px;background:rgba(77,176,250,.16);color:#155DA6;font-weight:700;font-size:12.5px}
#card .prc form{display:grid;gap:9px;margin-top:10px}
#card .prc form label{display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;color:var(--deep)}
#card .prc form input[type=text]{width:92px;padding:9px 10px;border-radius:12px;border:1.5px solid #B9D9F5;font:inherit;font-weight:800;font-size:16px;color:#155DA6;background:#fff}
#card .prc form .row{display:flex;flex-wrap:wrap;gap:8px}
#card .prc form .row .b3{padding:9px 14px;font-weight:800;font-size:14px}
</style>`);
const SRC_T = { eigen: o => `dein Eintrag · Stand ${mon(o.d || Date.now())}`, platz: () => 'aus deinem Platz', osm: () => 'laut OpenStreetMap',
  liste: () => 'aus deiner Liste', nah: o => `laut OpenStreetMap${o.n ? ` („${esc(o.n)}“` : ' ('}${o.d != null ? (o.n ? ', ' : '') + o.d + ' m entfernt' : ''})` };
function chip(body, v) {      // Preis-Schild oben in der Ort-Karte aktualisieren
  const g = body.querySelector('.glance .grow'); if (!g) return; let c = g.querySelector('.gpr');
  if (v == null) { if (c) c.remove(); return; }
  if (!c) { g.insertAdjacentHTML('afterbegin', '<span class="gpr"></span>'); c = g.querySelector('.gpr'); }
  c.textContent = v === 0 ? 'kostenlos' : `ca. ${String(Math.round(v * 10) / 10).replace('.', ',')} €`;
}
function render(box, ctx) {
  const { pl, meta, body } = ctx, pi = priceInfo({ lat: pl.lat, lon: pl.lon, k: meta.k, t: meta.t, price: meta.price });
  const nb = (String(meta.k).startsWith('imp:') || meta.k === 'mine') ? nearAt(pl.lat, pl.lon) : null;
  chip(body, pi ? pi.v : null);
  const viaNear = !!(nb && nb.f && nb.sv && nb.sv.length), sv = pi && pi.src === 'nah' ? pi.sv : viaNear ? nb.sv : null;
  const own = pi && pi.src === 'eigen';
  box.innerHTML = `<div class="pr1"><span class="pic"><span class="ms">euro</span></span><div class="ptx">${pi
      ? `<b>${eur(pi.v)}</b>${pi.v ? ' pro Nacht' : ''}${pi.s ? ` · Strom ${pi.s.toFixed(2).replace('.', ',')} €/kWh` : ''}<small>${SRC_T[pi.src](pi)}</small>`
      : `<b>Preis unbekannt</b><small>${ctx.busy ? 'suche in OpenStreetMap …' : 'trag ihn ein, wenn du ihn weißt'}</small>`}</div>
    <button class="b3 pbt" data-prcedit><span class="ms">${own ? 'edit' : 'add'}</span>${own ? 'Ändern' : 'Preis eintragen'}</button></div>
    ${sv && sv.length ? `<div class="psv">${sv.map(x => `<span>${x}</span>`).join('')}</div>` : ''}
    ${sv && sv.length && !(pi && pi.src === 'nah') ? `<small class="muted" style="display:block;margin-top:4px;font-size:12px">Ausstattung laut OpenStreetMap${nb.n ? ` („${esc(nb.n)}“, ` : ' ('}${nb.d} m entfernt)</small>` : ''}`;
}
function form(box, ctx) {
  const e = ownAt(ctx.pl.lat, ctx.pl.lon), o = e ? e.o : {}, pi = priceInfo({ lat: ctx.pl.lat, lon: ctx.pl.lon, k: ctx.meta.k, t: ctx.meta.t, price: ctx.meta.price });
  const v0 = o.v != null ? o.v : pi && pi.v ? pi.v : '';
  box.insertAdjacentHTML('beforeend', `<form data-prcform>
    <label>Preis pro Nacht <input type="text" inputmode="decimal" name="v" value="${v0 === '' || v0 === 0 ? '' : String(v0).replace('.', ',')}" placeholder="z. B. 12" autocomplete="off"> €</label>
    <label><input type="checkbox" name="free"${o.v === 0 ? ' checked' : ''} style="width:20px;height:20px"> kostenlos</label>
    <label>Strom extra <input type="text" inputmode="decimal" name="s" value="${o.s != null ? o.s.toFixed(2).replace('.', ',') : ''}" placeholder="optional" autocomplete="off"> €/kWh</label>
    <div class="row"><button class="b3 on" type="submit"><span class="ms">check</span>Speichern</button>${e ? '<button class="b3" type="button" data-prcdel><span class="ms">delete</span>Löschen</button>' : ''}<button class="b3" type="button" data-prcno>Abbrechen</button></div></form>`);
  const f = box.querySelector('form'), iv = f.elements.v, fr = f.elements.free;
  fr.addEventListener('change', () => { iv.disabled = fr.checked; });
  iv.disabled = fr.checked; setTimeout(() => { if (!fr.checked) iv.focus(); }, 50);
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    const v = fr.checked ? 0 : num(iv.value), s = num(f.elements.s.value);
    if (v == null || v > 500) { toast('Bitte einen Preis eintragen, z. B. 12 oder 12,50'); iv.focus(); return; }
    ownSet(ctx.pl.lat, ctx.pl.lon, { v, s: s != null && s < 5 ? s : null, d: Date.now(), n: ctx.pl.name || '' });
    toast('Preis gespeichert'); render(box, ctx);
  });
}
A.priceRow = (body, pl, meta) => {
  const g = body.querySelector('.glance');
  (g || body).insertAdjacentHTML(g ? 'afterend' : 'afterbegin', '<div class="prc"></div>');
  const box = body.querySelector('.prc'), ctx = { pl, meta, body, busy: false };
  render(box, ctx);
  box.addEventListener('click', e => {
    if (e.target.closest('[data-prcedit]')) { if (!box.querySelector('form')) form(box, ctx); else render(box, ctx); }
    else if (e.target.closest('[data-prcno]')) render(box, ctx);
    else if (e.target.closest('[data-prcdel]')) { ownSet(pl.lat, pl.lon, null); toast('Eigener Preis gelöscht'); render(box, ctx); }
  });
  // Listenplatz ohne Preis: einmal in OpenStreetMap gleich daneben nachsehen
  const lst = String(meta.k).startsWith('imp:') || meta.k === 'mine';
  if (lst && !nearAt(pl.lat, pl.lon)) {
    ctx.busy = true; render(box, ctx);
    nearLoad(pl.lat, pl.lon).then(r => { ctx.busy = false; if (!box.isConnected) return; render(box, ctx); if (r && r.f && r.v != null && A.RAD && A.RAD.cheap) A.redraw(); });
  }
};
})();
