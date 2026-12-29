// Camper App – Saison-Kalender: Schulferien und Feiertage je Land/Region (OpenHolidays API, openholidaysapi.org)
{
const A = window.App, { esc, store, toast } = A;
const API = 'https://openholidaysapi.org';
const LANDS = [['DE', 'Deutschland'], ['AT', 'Österreich'], ['CH', 'Schweiz'], ['NL', 'Niederlande'], ['BE', 'Belgien'], ['LU', 'Luxemburg'], ['FR', 'Frankreich'],
  ['IT', 'Italien'], ['ES', 'Spanien'], ['PT', 'Portugal'], ['PL', 'Polen'], ['CZ', 'Tschechien'], ['SK', 'Slowakei'], ['SI', 'Slowenien'], ['HR', 'Kroatien'],
  ['HU', 'Ungarn'], ['IE', 'Irland'], ['SE', 'Schweden'], ['EE', 'Estland'], ['LV', 'Lettland'], ['LT', 'Litauen'], ['RO', 'Rumänien'], ['BG', 'Bulgarien'], ['MT', 'Malta']];
let S = Object.assign({ cc: 'DE', sub: '', kind: 'school' }, store.get('season', {}));
const save = () => store.set('season', S);
const CACHE = store.get('seasonCache', {});
const iso = d => d.toISOString().slice(0, 10);
const dt = s => new Date(s + 'T12:00:00');
const fmt = s => dt(s).toLocaleDateString(I18N.loc, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const txt = arr => (arr && (arr.find(n => /^de/i.test(n.language)) || arr[0]) || {}).text || '';

async function get(path, maxAgeDays = 7) {
  const c = CACHE[path];
  if (c && Date.now() - c.t < maxAgeDays * 864e5) return c.d;
  try {
    const r = await fetch(API + path, { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    CACHE[path] = { t: Date.now(), d };
    // Zwischenspeicher klein halten
    const keys = Object.keys(CACHE).sort((a, b) => CACHE[b].t - CACHE[a].t); keys.slice(25).forEach(k => delete CACHE[k]);
    store.set('seasonCache', CACHE);
    return d;
  } catch (e) { if (c) return c.d; throw e; }
}
const subs = cc => get(`/Subdivisions?countryIsoCode=${cc}&languageIsoCode=DE`, 60).catch(() => []);
function range() { const a = new Date(), b = new Date(); a.setDate(a.getDate() - 7); b.setMonth(b.getMonth() + 13); return [iso(a), iso(b)]; }

async function load() {
  const [from, to] = range();
  const path = S.kind === 'school' ? 'SchoolHolidays' : 'PublicHolidays';
  const q = `/${path}?countryIsoCode=${S.cc}&languageIsoCode=DE&validFrom=${from}&validTo=${to}` + (S.sub ? `&subdivisionCode=${encodeURIComponent(S.sub)}` : '');
  const d = await get(q, 3);
  return (Array.isArray(d) ? d : []).filter(h => h.endDate >= iso(new Date())).sort((a, b) => a.startDate.localeCompare(b.startDate));
}
function rows(list, subMap) {
  if (!list.length) return `<p class="muted">Keine Einträge für diesen Zeitraum gefunden.</p>`;
  const today = dt(iso(new Date()));
  // gleiche Zeiträume mit gleichem Namen zusammenfassen (bei „alle Regionen“)
  const grp = new Map();
  list.forEach(h => { const k = h.startDate + '|' + h.endDate + '|' + txt(h.name); const g = grp.get(k) || { h, regs: new Set(), all: false }; if (h.nationwide) g.all = true; (h.subdivisions || []).forEach(s => g.regs.add(s.shortName || s.code)); grp.set(k, g); });
  return [...grp.values()].map(({ h, regs, all }) => {
    const s = dt(h.startDate), e = dt(h.endDate), days = Math.round((e - s) / 864e5) + 1, inD = Math.round((s - today) / 864e5);
    const now = s <= today && e >= today;
    const when = now ? '<span class="tag2 red">läuft gerade</span>' : inD <= 30 ? `<span class="tag2 ora">in ${inD} Tag${inD === 1 ? '' : 'en'}</span>` : `<span class="tag2">in ${Math.round(inD / 7)} Wochen</span>`;
    const reg = all ? 'landesweit' : !S.sub && regs.size ? [...regs].map(r => subMap[r] || r).join(', ') : '';
    return `<div class="ckrow" style="align-items:flex-start;padding:8px 0"><div style="flex:1"><b style="color:var(--deep)">${esc(txt(h.name))}</b> ${when}
      <div class="muted" style="margin-top:3px">${h.startDate === h.endDate ? fmt(h.startDate) : `${fmt(h.startDate)} – ${fmt(h.endDate)} · ${days} Tage`}</div>
      ${reg ? `<div class="muted" style="margin-top:2px">${esc(reg)}</div>` : ''}</div></div>`;
  }).join('');
}
async function open() {
  const body = A.page.open('Saison-Kalender', '');
  const render = async () => {
    const sl = await subs(S.cc);
    const top = sl.filter(x => !x.parent || !sl.some(p => p.code === x.parent)), subMap = {};
    sl.forEach(x => { subMap[x.shortName] = txt(x.name); subMap[x.code] = txt(x.name); });
    if (S.sub && !sl.some(x => x.code === S.sub)) S.sub = '';
    body.innerHTML = `<div class="seg"><button class="b3${S.kind === 'school' ? ' on' : ''}" data-k="school"><span class="ms">school</span>Schulferien</button><button class="b3${S.kind === 'public' ? ' on' : ''}" data-k="public"><span class="ms">celebration</span>Feiertage</button></div>
      <div class="two"><div class="fld"><label for="seCc">Land</label><select id="seCc">${LANDS.map(([c, n]) => `<option value="${c}"${c === S.cc ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="fld"><label for="seSub">Region</label><select id="seSub"><option value="">Alle Regionen</option>${top.map(x => `<option value="${esc(x.code)}"${x.code === S.sub ? ' selected' : ''}>${esc(txt(x.name))}</option>`).join('')}</select></div></div>
      <div class="box" id="seList"><p class="muted">Wird geladen …</p></div>
      <p class="muted">Ferien und Feiertage der nächsten 12 Monate. Gut für die Planung: In der Ferienzeit sind Stell- und Campingplätze in der Region voller. Daten: OpenHolidays (openholidaysapi.org), ohne Gewähr.</p>`;
    try { const list = await load(); if (A.$('#seList')) A.$('#seList').innerHTML = rows(list, subMap); }
    catch (e) { if (A.$('#seList')) A.$('#seList').innerHTML = `<p class="muted">Keine Verbindung zum Ferien-Dienst. Später noch einmal versuchen.</p><div class="btns"><button class="b3 btn" id="seRetry"><span class="ms">refresh</span>Nochmal laden</button></div>`; }
  };
  body.onclick = e => {
    const k = e.target.closest('[data-k]'); if (k) { S.kind = k.dataset.k; save(); render(); return; }
    if (e.target.closest('#seRetry')) render();
  };
  body.onchange = e => {
    if (e.target.id === 'seCc') { S.cc = e.target.value; S.sub = ''; save(); render(); }
    if (e.target.id === 'seSub') { S.sub = e.target.value; save(); render(); }
  };
  render();
}
A.tools.season = open;
}
