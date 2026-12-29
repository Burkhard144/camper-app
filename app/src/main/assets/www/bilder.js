// Camper App – Bilder in der Ort-Karte
//  • Wikipedia: Titelbild und kurze Beschreibung, wenn der Ort in OpenStreetMap mit Wikipedia/Wikidata verknüpft ist
//  • Wikimedia Commons: Fotos, die in OSM eingetragen sind (image, wikimedia_commons, Wikidata-Bild) und – bei Plätzen und
//    Sehenswürdigkeiten – freie Fotos aus der Umgebung (150 m bzw. 300 m)
//  • Mapillary: Straßenansicht der Zufahrt (nur mit eigenem Mapillary-Schlüssel, lädt erst auf Tipp)
//  • Tipp auf ein Bild öffnet es groß, mit Fotograf und Lizenz; wischen = nächstes Bild
(() => {
const A = window.App, { esc, toast } = window.App;
const KEYS = A.KEYS || {};   // eigene Schlüssel (schluessel.js), sonst leer
const ML = KEYS.mlKey || '';
const NEAR = { stell: 150, cheap: 150, camp: 200, womopark: 150, rast: 150, park: 120, sight: 300, museum: 250, castle: 300, zoo: 300, pool: 200, lake: 300, dog: 250, fish: 200, imp: 150 };
const CACHE = new Map();

document.head.insertAdjacentHTML('beforeend', `<style>
.phx{margin:2px 0 10px}
.phx .strip{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch}
.phx .th{position:relative;flex:none;width:138px;height:104px;border-radius:14px;overflow:hidden;border:0;padding:0;background:#dbe9f6;scroll-snap-align:start;cursor:pointer;box-shadow:0 2px 6px rgba(21,93,166,.25)}
.phx .th img{width:100%;height:100%;object-fit:cover;display:block}
.phx .th .tag{position:absolute;left:6px;bottom:6px;padding:2px 7px;border-radius:8px;background:rgba(0,0,0,.55);color:#fff;font:700 10.5px/1.4 sans-serif}
.phx .ml{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#fff;font:800 13px/1.2 sans-serif;background:linear-gradient(#4DB0FA,#2490EC);text-align:center}
.phx .ml .ms{font-size:30px}
.phx .wtx{margin:2px 2px 0;font-size:14.5px;line-height:1.45}
.phx .wtx a{font-weight:700}
.phx .hint{margin:0 2px;font-size:12px;color:var(--sub)}
#phView{position:fixed;inset:0;z-index:20;background:#06101c;display:flex;flex-direction:column;touch-action:none}
#phView[hidden]{display:none}
#phView .img{flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden}
#phView .img{position:relative}
#phView img{max-width:100%;max-height:100%;object-fit:contain;transition:opacity .15s}
#phView .ld{position:absolute;left:0;right:0;top:50%;text-align:center;color:#cfe3f7;font:700 14px sans-serif;pointer-events:none}
#phView .ld[hidden]{display:none}
#phView .cap{padding:10px 16px calc(var(--sb) + 14px);color:#e6f1fb;font-size:13.5px;line-height:1.45}
#phView .cap b{color:#fff;font-size:15px}
#phView .cap a{color:#9AD4FF}
#phView .x,#phView .nav{position:absolute;width:52px;height:52px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;display:grid;place-items:center;cursor:pointer}
#phView .x{top:calc(var(--st) + 12px);right:12px}
#phView .nav{top:45%}#phView .prev{left:8px}#phView .next{right:8px}
#phView .x .ms,#phView .nav .ms{font-size:32px}
#phView .cnt{position:absolute;top:calc(var(--st) + 26px);left:16px;color:#cfe3f7;font:700 13px sans-serif}
</style>`);

// ---------- Hilfen ----------
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const getJ = async (url, ms = 9000) => { const c = new AbortController(), to = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { signal: c.signal }); return r.ok ? await r.json() : null; } catch (e) { return null; } finally { clearTimeout(to); } };
const COMMONS = 'https://commons.wikimedia.org/w/api.php?format=json&origin=*&';
const fileOf = s => { s = decodeURIComponent(String(s || '')); let m = s.match(/(?:^|\/wiki\/)(?:File|Datei|Image):(.+)$/i); if (m) return m[1].replace(/_/g, ' ');
  m = s.match(/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/i); return m ? m[1].replace(/_/g, ' ') : null; };
function fromInfo(p, tag) {
  const ii = p.imageinfo && p.imageinfo[0]; if (!ii || !/^image\/(jpeg|png|webp)$/.test(ii.mime || 'image/jpeg')) return null;
  const md = ii.extmetadata || {};
  // groß: Wikimedia liefert nur feste Bildbreiten aus (andere Größen → Fehler 429). Die offizielle Weiterleitung
  // Special:Redirect wählt selbst eine erlaubte Breite um 1280 px; kleinere Originale direkt.
  const name = p.title.replace(/^File:/, '').replace(/ /g, '_');
  const full = ii.width > 1280 ? `https://commons.wikimedia.org/wiki/Special:Redirect/file/${encodeURIComponent(name)}?width=1280` : ii.url;
  return { thumb: ii.thumburl || ii.url, full, title: strip((md.ObjectName || {}).value) || p.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, ''),
    author: strip((md.Artist || {}).value) || 'unbekannt', license: strip((md.LicenseShortName || {}).value) || 'freie Lizenz', link: ii.descriptionurl, tag };
}
async function commonsInfo(files) {   // files: [[Dateiname, Herkunft], …]
  if (!files.length) return [];
  const j = await getJ(COMMONS + 'action=query&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=420&iiextmetadatafilter=Artist|LicenseShortName|ObjectName&titles=' + encodeURIComponent(files.slice(0, 20).map(f => 'File:' + f[0]).join('|')));
  const pages = Object.values((j && j.query && j.query.pages) || {}), k = s => s.replace(/^File:/, '').replace(/_/g, ' ').toLowerCase();
  const by = new Map(pages.map(p => [k(p.title), p]));
  return files.map(([f, tag]) => { const p = by.get(k(f)); return p ? fromInfo(p, tag) : null; }).filter(Boolean);
}

// ---------- Bilder für einen Ort sammeln ----------
async function collect(o) {
  const t = o.t || {}, out = [], files = [], seen = new Set(); let wiki = null;
  const addFile = (f, tag) => { if (f && !seen.has(f)) { seen.add(f); files.push([f, tag]); } };
  // Wikidata: Bild (P18) und deutscher Wikipedia-Artikel
  let wpLang = null, wpTitle = null;
  if (/^Q\d+$/.test(t.wikidata || '')) {
    const j = await getJ(`https://www.wikidata.org/wiki/Special:EntityData/${t.wikidata}.json`);
    const e = j && j.entities && j.entities[t.wikidata];
    if (e) { const p18 = e.claims && e.claims.P18 && e.claims.P18[0] && e.claims.P18[0].mainsnak.datavalue; if (p18) addFile(String(p18.value).replace(/_/g, ' '), 'Wikidata');
      const sl = e.sitelinks || {}; if (sl.dewiki) { wpLang = 'de'; wpTitle = sl.dewiki.title; } }
  }
  if (!wpTitle && t.wikipedia) { const m = String(t.wikipedia).match(/^([a-z-]{2,8}):(.+)$/); if (m) { wpLang = m[1]; wpTitle = m[2]; } }
  if (wpTitle) {
    const s = await getJ(`https://${wpLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wpTitle.replace(/ /g, '_'))}`);
    if (s && s.extract) { wiki = { text: s.extract.length > 360 ? s.extract.slice(0, 360).replace(/\s+\S*$/, '') + ' …' : s.extract, url: (s.content_urls && s.content_urls.mobile && s.content_urls.mobile.page) || `https://${wpLang}.wikipedia.org/wiki/${encodeURIComponent(wpTitle)}`, lang: wpLang };
      const f = fileOf((s.originalimage || {}).source || (s.thumbnail || {}).source); if (f) addFile(f, 'Wikipedia'); }
  }
  // in OSM eingetragene Bilder
  const wc = t.wikimedia_commons || '';
  if (/^File:/i.test(wc)) addFile(wc.replace(/^File:/i, '').replace(/_/g, ' '), 'OSM');
  else if (/^Category:/i.test(wc)) { const j = await getJ(COMMONS + 'action=query&list=categorymembers&cmtype=file&cmlimit=6&cmtitle=' + encodeURIComponent(wc));
    ((j && j.query && j.query.categorymembers) || []).forEach(m => addFile(m.title.replace(/^File:/, ''), 'OSM')); }
  if (t.image) { const f = fileOf(t.image);
    if (f) addFile(f, 'OSM');
    else if (/^https:\/\/\S+\.(jpe?g|png|webp)(\?\S*)?$/i.test(t.image)) out.push({ thumb: t.image, full: t.image, title: o.name || 'Foto', author: 'aus dem OSM-Eintrag', license: 'Rechte beim Urheber', link: t.image, tag: 'OSM' }); }
  out.push(...await commonsInfo(files));
  // freie Fotos aus der Umgebung (nur bei Plätzen und Sehenswürdigkeiten)
  const rad = NEAR[o.k] || (String(o.k).startsWith('imp:') ? NEAR.imp : 0);
  if (rad) {
    const j = await getJ(COMMONS + `action=query&generator=geosearch&ggsnamespace=6&ggsradius=${rad}&ggslimit=12&ggscoord=${o.lat}|${o.lon}&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=420&iiextmetadatafilter=Artist|LicenseShortName|ObjectName`);
    Object.values((j && j.query && j.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0)).forEach(p => {
      const f = p.title.replace(/^File:/, ''); if (seen.has(f)) return; seen.add(f); const x = fromInfo(p, 'Umgebung'); if (x) out.push(x); });
  }
  return { list: out.slice(0, 14), wiki, rad };
}

// ---------- Anzeige in der Ort-Karte ----------
A.photosFor = async (el, o) => {
  if (!el) return;
  const key = o.id || `${(+o.lat).toFixed(5)},${(+o.lon).toFixed(5)}`;
  let p = CACHE.get(key); if (!p) { p = collect(o); CACHE.set(key, p); }
  const r = await p; if (!el.isConnected) return;
  const mlOk = !!ML && (NEAR[o.k] || String(o.k).startsWith('imp:') || o.k === 'mine' || o.k === 'limits');
  if (!r.list.length && !r.wiki && !mlOk) return;
  el.innerHTML = `${r.list.length || mlOk ? `<div class="strip">${r.list.map((x, i) => `<button class="th" data-phi="${i}" aria-label="Bild ${i + 1} groß zeigen"><img loading="lazy" alt="" src="${esc(x.thumb)}"><span class="tag">${esc(x.tag)}</span></button>`).join('')}
      ${mlOk ? `<button class="th ml" data-mly aria-label="Straßenansicht von Mapillary"><span class="ms">streetview</span>Straßenansicht</button>` : ''}</div>` : ''}
    ${r.wiki ? `<p class="wtx">${esc(r.wiki.text)} <a href="${esc(r.wiki.url)}" target="_blank" rel="noopener">Wikipedia</a></p>` : ''}
    ${r.list.some(x => x.tag === 'Umgebung') ? `<p class="hint">„Umgebung“ = freie Fotos bis ${r.rad} m um den Ort (Wikimedia Commons)</p>` : ''}`;
  el.hidden = false;
  el.onclick = async e => {
    const b = e.target.closest('[data-phi]'); if (b) { view(r.list, +b.dataset.phi); return; }
    if (e.target.closest('[data-mly]')) { const ims = await mapillary(o); if (ims.length) view(ims, 0); }
  };
};

// ---------- Mapillary: Straßenansicht nahe am Ort ----------
// Straßenansicht an einer beliebigen Stelle (Tipp auf die Ebene „Straßenansicht-Fotos“)
A.streetViewAt = async (lat, lon) => { const ims = await mapillary({ lat, lon }, 'vom angetippten Punkt'); if (ims.length) view(ims, 0); };
async function mapillary(o, rel = 'vom Ort') {
  toast('Suche Straßenansicht …', 1500);
  const dLa = 0.0009, dLo = 0.0009 / Math.cos(o.lat * Math.PI / 180);
  const j = await getJ(`https://graph.mapillary.com/images?access_token=${encodeURIComponent(ML)}&fields=id,thumb_1024_url,thumb_2048_url,captured_at,geometry,creator&limit=40&bbox=${(o.lon - dLo).toFixed(6)},${(o.lat - dLa).toFixed(6)},${(+o.lon + dLo).toFixed(6)},${(+o.lat + dLa).toFixed(6)}`, 12000);
  if (!j) { toast('Mapillary antwortet gerade nicht (Schlüssel prüfen)', 3500); return []; }
  const list = (j.data || []).filter(x => x.thumb_1024_url && x.geometry).map(x => ({ x, d: A.km([o.lon, o.lat], x.geometry.coordinates) })).sort((a, b) => a.d - b.d).slice(0, 10);
  if (!list.length) { toast('Keine Straßenansicht in der Nähe', 3000); return []; }
  return list.map(({ x, d }) => ({ thumb: x.thumb_1024_url, full: x.thumb_2048_url || x.thumb_1024_url, title: `Straßenansicht, ${Math.round(d * 1000)} m ${rel}` + (x.captured_at ? ` · ${new Date(x.captured_at).toLocaleDateString(I18N.loc, { month: 'long', year: 'numeric' })}` : ''),
    author: (x.creator && x.creator.username) || 'Mapillary', license: 'CC BY-SA 4.0', link: `https://www.mapillary.com/app/?pKey=${x.id}&focus=photo`, tag: 'Mapillary' }));
}

// ---------- Großansicht ----------
let V = null;
function view(list, i) {
  if (!V) { document.body.insertAdjacentHTML('beforeend', `<div id="phView" hidden><div class="img"><img alt=""><span class="ld" hidden></span></div><div class="cap"></div><span class="cnt"></span>
    <button class="x" aria-label="Schließen"><span class="ms">close</span></button><button class="nav prev" aria-label="Voriges Bild"><span class="ms">chevron_left</span></button><button class="nav next" aria-label="Nächstes Bild"><span class="ms">chevron_right</span></button></div>`);
    const el = document.getElementById('phView'); V = { el, list: [], i: 0 };
    el.querySelector('.x').onclick = close; el.querySelector('.prev').onclick = () => go(-1); el.querySelector('.next').onclick = () => go(1);
    let sx = null; el.addEventListener('pointerdown', e => { if (!e.target.closest('button,a')) sx = e.clientX; });
    el.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
    A.onBack.unshift(() => { if (V && !V.el.hidden) { close(); return true; } return false; });
  }
  V.list = list; V.i = i; V.el.hidden = false; show();
}
function show() {
  const x = V.list[V.i], im = V.el.querySelector('img'), wait = V.el.querySelector('.ld');
  im.style.opacity = .3; wait.textContent = 'Bild wird geladen …'; wait.hidden = false;
  im.onload = () => { im.style.opacity = 1; wait.hidden = true; };
  // großes Bild lädt nicht: wenigstens das Vorschaubild zeigen, nie eine schwarze Fläche
  im.onerror = () => { if (x.thumb && im.dataset.src !== x.thumb) { im.dataset.src = x.thumb; im.src = x.thumb; } else { im.style.opacity = 0; wait.textContent = 'Dieses Bild lässt sich gerade nicht laden.'; } };
  im.dataset.src = x.full || x.thumb; im.src = x.full || x.thumb;
  V.el.querySelector('.cap').innerHTML = `<b>${esc(x.title)}</b><br>Foto: ${esc(x.author)} · ${esc(x.license)} · <a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.tag === 'Mapillary' ? 'Mapillary' : 'Quelle')}</a>`;
  V.el.querySelector('.cnt').textContent = V.list.length > 1 ? `${V.i + 1} / ${V.list.length}` : '';
  V.el.querySelectorAll('.nav').forEach(b => { b.hidden = V.list.length < 2; });
}
function go(d) { if (V.list.length < 2) return; V.i = (V.i + d + V.list.length) % V.list.length; show(); }
function close() { if (V) V.el.hidden = true; }
})();
