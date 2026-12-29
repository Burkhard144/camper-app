// Camper App – Assistent. Grundausstattung kostenlos und ohne Anmeldung:
//  1. Eingebauter Camper-Helfer: beantwortet typische Fragen mit den Daten der App (Plätze, Wetter, Maut, Bußgeld, Notruf, Handbuch …)
//  2. „KI-App fragen“: gibt die Frage mit Fahrzeug und Ort an die kostenlose Gemini-, Claude- oder ChatGPT-App weiter (Teilen-Menü)
// Aufrüsten (freiwillig): eigener Schlüssel für Claude oder Gemini – dann antwortet die KI direkt hier.
{
const A = window.App, { esc, store, toast, $ } = A;
const PROV = {
  claude: { name: 'Claude (Anthropic)', models: [['claude-haiku-5-5', 'Claude Haiku 5.5 – schnell & günstig'], ['claude-sonnet-5-5', 'Claude Sonnet 5.5 – gründlicher']], keyUrl: 'https://console.anthropic.com', keyHint: 'beginnt mit sk-ant-' },
  gemini: { name: 'Gemini (Google)', models: [['gemini-3.8-flash', 'Gemini 3.8 Flash'], ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite – sparsam']], keyUrl: 'https://aistudio.google.com/apikey', keyHint: 'aus Google AI Studio' } };
let S = Object.assign({ mode: 'free', prov: 'claude', model: '', keys: {}, ctx: true }, store.get('ai', {}));
let chat = store.get('aiChat', []);
const save = () => store.set('ai', S);
const saveChat = () => { chat = chat.slice(-30); store.set('aiChat', chat); };
const model = () => S.model || PROV[S.prov].models[0][0];
const key = () => (S.keys[S.prov] || '').trim();
const keyMode = () => S.mode === 'key' && !!key();
let busy = false, lastNear = [];
const norm = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const kmTxt = v => (v < 10 ? v.toFixed(1) : String(Math.round(v))).replace('.', ',') + ' km';
const me = async () => A.me || await Promise.race([A.locate(false).catch(() => null), A.sleep(7000).then(() => null)]);

// ---------- Länder in der Frage erkennen ----------
const ALIAS = { holland: 'NL', england: 'GB', schottland: 'GB', wales: 'GB', grossbritannien: 'GB', uk: 'GB', tschechei: 'CZ' };
function countryIn(n) {
  const names = A.sos ? A.sos.names() : {};
  for (const [cc, name] of Object.entries(names)) if (new RegExp('\\b' + norm(name).split(/[ -]/)[0]).test(n)) return cc;
  for (const [a, cc] of Object.entries(ALIAS)) if (new RegExp('\\b' + a + '\\b').test(n)) return cc;
  return null;
}
async function countryHere() { try { return A.sos ? await A.sos.detect() : 'DE'; } catch (e) { return 'DE'; } }
const cName = cc => (A.sos && A.sos.names()[cc]) || cc;

// ---------- Orte in der Nähe ----------
const PLACES = [
  [/wohnmobil.?park|womo.?park/, 'womopark'], [/campingplatz|camping/, 'camp'],
  [/stellplatz|stellplaetze|uebernacht|schlafen|heute nacht|fuer die nacht|wo kann ich stehen|platz zum stehen/, 'stell'],
  [/entsorg|ausguss|kassette|grauwasser|abwasser|chemie/, 'dump'], [/frischwasser|trinkwasser|wasser (tanken|auffuellen|fuellen|holen|nachfuellen)/, 'water'],
  [/lpg|autogas/, 'lpg'], [/gasflasche|propan|gas (tauschen|kaufen|holen)|flaschentausch/, 'gas'], [/tankstelle|tanken|diesel|sprit/, 'fuel'],
  [/supermarkt|einkaufen|lebensmittel|baecker|edeka|aldi|lidl|rewe|netto/, 'shop'], [/werkstatt|mechaniker/, 'repair'], [/ladesaeule|ladestation|e-?auto/, 'ev'],
  [/toilette|\bwc\b|\bklo\b/, 'wc'], [/restaurant|essen gehen|\bcafe|kneipe|biergarten|imbiss/, 'food'], [/apotheke/, 'pharm'], [/krankenhaus|klinik|notaufnahme/, 'hosp'],
  [/polizei/, 'police'], [/rastplatz/, 'rast'], [/autohof|raststaette|raststation/, 'hof'], [/parkplatz/, 'park'],
  [/museum/, 'museum'], [/burg|schloss/, 'castle'], [/\bzoo|tierpark|aquarium/, 'zoo'], [/badesee|baden|badestelle|strand/, 'lake'], [/therme|schwimmbad|hallenbad|freibad/, 'pool'],
  [/hundestrand|hundewiese|mit dem hund/, 'dog'], [/angeln|angelplatz/, 'fish'], [/sehenswuerd|ausflug|unternehmen|anschauen|besichtig|aussicht/, 'sight']];
const YES = v => v && v !== 'no';
// „Stellplatz in Cochem“: Ort aus der Frage holen
const STOP = /^(der|die|das|dem|den|des|deiner|meiner|meinem|meine|unserer|einer|einem|einen|naehe|der naehe|ruhiger|ruhige|schoener|guter|mit|fuer|ohne|und|heute|morgen|ca|etwa|the|my|a|an|me|here|tonight|today|tomorrow|quiet|nice|good|with|without|and)$/;
async function placeIn(q) {
  const m = q.match(/\b(?:in|bei|um|nahe|rund um|near|around)\s+([^\s,?!]+)(?:\s+([^\s,?!]+))?/i); if (!m) return null;
  let w1 = m[1].replace(/[.]+$/, ''), w2 = (m[2] || '').replace(/[.]+$/, '');
  if (STOP.test(norm(w1))) return null;
  if (!w2 || STOP.test(norm(w2)) || /^\d/.test(w2)) w2 = '';
  const name = (w1 + ' ' + w2).trim();
  try {
    const j = await (await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(name)}&limit=1&lang=de&layer=city&layer=district&layer=locality&layer=county&layer=state`)).json();
    const f = (j.features || [])[0]; if (!f) return null;
    return { name: f.properties.name || name, ll: f.geometry.coordinates };
  } catch (e) { return null; }
}
async function places(k, n, q) {
  const at = await placeIn(q || ''), pos = at ? null : await me();
  const center = at ? at.ll : pos;
  if (center) A.map.jumpTo({ center, zoom: Math.max(A.map.getZoom(), 11) });
  let items = await A.layerOn(k);
  const c = A.map.getCenter(), ref = center || [c.lng, c.lat];
  const flt = [];
  if (/kostenlos|gratis|umsonst|nichts kostet|ohne gebuehr/.test(n)) flt.push(['kostenlos', t => A.priceEUR(t) === 0]);
  else if (/guenstig|billig|preiswert/.test(n)) flt.push(['bis 15 €', t => { const v = A.priceEUR(t); return v != null && v <= 15; }]);
  if (/strom/.test(n)) flt.push(['mit Strom', t => YES(t.power_supply)]);
  if (/mit entsorg|entsorgung (vorhanden|dabei)/.test(n)) flt.push(['mit Entsorgung', t => YES(t.sanitary_dump_station)]);
  if (/hund/.test(n) && k !== 'dog') flt.push(['Hunde erlaubt', t => t.dog === 'yes' || t.dog === 'leashed']);
  if (/dusche/.test(n)) flt.push(['mit Dusche', t => YES(t.shower)]);
  const all = items.length;
  items = items.filter(it => flt.every(([, f]) => f(it.t))).map(it => ({ it, d: A.km(ref, [it.lon, it.lat]) })).sort((a, b) => a.d - b.d).slice(0, 5);
  const lbl = A.label(k), fl = flt.map(f => f[0]).join(', ');
  const where = at ? 'bei ' + esc(at.name) : pos ? 'in deiner Nähe' : 'um die Kartenmitte';
  if (!items.length) return { html: `<p>${all ? `Ich habe ${all} × „${esc(lbl)}“ ${where} gefunden, aber keine${fl ? ' ' + esc(fl) : ''}.` : `${where[0].toUpperCase() + where.slice(1)} habe ich keine „${esc(lbl)}“ gefunden${center ? '' : ' (Standort unbekannt)'}.`} Auf der Karte kannst du weiter herauszoomen.</p>`, acts: [{ t: 'map', l: 'Zur Karte', ic: 'map' }] };
  const rows = items.map(({ it, d }) => {
    const t = it.t, pr = A.priceEUR(t), f = [];
    if (pr === 0) f.push('kostenlos'); else if (pr != null) f.push('ca. ' + Math.round(pr) + ' €');
    if (YES(t.power_supply)) f.push('Strom'); if (YES(t.sanitary_dump_station)) f.push('Entsorgung'); if (YES(t.drinking_water)) f.push('Wasser');
    return `<li><b>${esc(t.name || t.brand || t.operator || lbl)}</b> – ${kmTxt(d)}${f.length ? ' · ' + esc(f.join(', ')) : ''}</li>`;
  }).join('');
  return { html: `<p>${where[0].toUpperCase() + where.slice(1)}${fl ? ' (' + esc(fl) + ')' : ''} – ${esc(lbl)}:</p><ul>${rows}</ul><p class="muted" style="margin:4px 0 0">Luftlinie. Angaben aus OpenStreetMap, vor Ort prüfen.</p>`,
    acts: items.map(({ it }) => ({ t: 'item', u: it.u, lat: it.lat, lon: it.lon, name: it.t.name || lbl, sub: lbl, l: it.t.name || lbl, ic: 'location_on' })).concat([{ t: 'map', l: 'Alle auf der Karte', ic: 'map' }]) };
}

// ---------- Wetter (Open-Meteo) ----------
const WMO = c => c === 0 ? 'klar' : c <= 2 ? 'teils bewölkt' : c === 3 ? 'bedeckt' : c <= 48 ? 'Nebel' : c <= 57 ? 'Nieselregen' : c <= 67 ? 'Regen' : c <= 77 ? 'Schnee' : c <= 82 ? 'Regenschauer' : c <= 86 ? 'Schneeschauer' : 'Gewitter';
async function weather() {
  const c = A.map.getCenter(), pos = await me() || [c.lng, c.lat];
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${pos[1].toFixed(3)}&longitude=${pos[0].toFixed(3)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max&forecast_days=3&timezone=auto&wind_speed_unit=kmh`;
  const [w, place] = await Promise.all([fetch(u).then(r => { if (!r.ok) throw new Error('Der Wetterdienst antwortet gerade nicht.'); return r.json(); }), A.revGeo(pos[1], pos[0])]);
  const d = w.daily, names = ['Heute', 'Morgen', 'Übermorgen'];
  const rows = d.time.map((t, i) => `<li><b>${names[i]}:</b> ${WMO(d.weather_code[i])}, ${Math.round(d.temperature_2m_min[i])} bis ${Math.round(d.temperature_2m_max[i])} °C, Regen ${d.precipitation_probability_max[i] ?? 0} %${d.wind_gusts_10m_max[i] >= 50 ? `, Böen bis ${Math.round(d.wind_gusts_10m_max[i])} km/h – Markise einfahren` : ''}</li>`).join('');
  return { html: `<p>Wetter ${place ? 'in ' + esc(place) : 'hier'}:</p><ul>${rows}</ul>`, acts: [{ t: 'wx', lat: pos[1], lon: pos[0], l: '7-Tage-Vorhersage', ic: 'date_range' }, { t: 'layer', k: 'radar', l: 'Regenradar', ic: 'radar' }] };
}

// ---------- Maut, Bußgeld, Tempo ----------
async function toll(n) {
  const cc = countryIn(n) || await countryHere(), info = A.toll && A.toll.info(cc), big = A.fines ? A.fines.big() : true;
  if (!info) return { html: `<p>Für ${esc(cName(cc))} habe ich keine Maut-Angaben gespeichert.</p>`, acts: [{ t: 'tool', k: 'toll', l: 'Maut & Vignetten', ic: 'toll' }], ask: true };
  const v = !big && info.vign.length ? `<p>Vignetten: ${info.vign.map(([d, p, cu]) => esc(d) + ' ' + esc(A.toll.fmt(p, cu))).join(' · ')}</p>` : '';
  return { html: `<p><b>${esc(info.name)}</b> – ${big ? 'über 3,5 t' : 'bis 3,5 t'}:</p><p>${esc(big ? info.big : info.small)}</p>${v}<p class="muted" style="margin:4px 0 0">Stand 2026, ohne Gewähr.</p>`,
    acts: [{ t: 'tool', k: 'toll', l: 'Maut & Vignetten', ic: 'toll' }].concat(info.url ? [{ t: 'url', url: info.url, l: info.url.replace('https://', ''), ic: 'open_in_new' }] : []) };
}
async function fine(n) {
  const cc = countryIn(n), big = A.fines ? A.fines.big() : true;
  if (cc && cc !== 'DE') {
    const row = A.fines && A.fines.abroad(cName(cc));
    if (!row) return { html: `<p>Für ${esc(cName(cc))} habe ich keine Bußgeld-Übersicht.</p>`, acts: [{ t: 'tool', k: 'fine', l: 'Bußgeldrechner', ic: 'gavel' }], ask: true };
    return { html: `<p><b>${esc(row[0])}</b> (ADAC, Stand 3/2026, Pkw-Werte):</p><ul><li>20 km/h zu schnell: ${esc(row[2])}</li><li>über 50 km/h zu schnell: ${esc(row[3])}</li><li>Rotlicht: ${esc(row[4])}</li><li>Handy am Steuer: ${esc(row[5])}</li><li>Falschparken: ${esc(row[6])}</li><li>Promillegrenze: ${esc(row[1])} ‰</li></ul>`, acts: [{ t: 'tool', k: 'fine', l: 'Bußgeldrechner', ic: 'gavel' }] };
  }
  const m = n.match(/(\d{1,3})\s*(?:km\/?h|kmh|stundenkilometer)?\s*(?:zu schnell|drueber|ueber)/);
  if (m && A.fines) {
    const over = +m[1], where = /innerorts|in der stadt|im ort|geschlossene/.test(n) ? 'in' : 'out', r = A.fines.de(over, where, big);
    if (r) return { html: `<p>${over} km/h zu schnell ${where === 'in' ? 'innerorts' : 'außerorts'} (${big ? 'über' : 'bis'} 3,5 t) in Deutschland:</p><ul><li>Bußgeld: <b>${r.fine} €</b>${r.fine >= 60 ? ' plus 28,50 € Gebühren' : ''}</li><li>${r.pts ? r.pts + ' Punkt' + (r.pts > 1 ? 'e' : '') : 'keine Punkte'}</li><li>${r.ban ? r.ban + ' Monat' + (r.ban > 1 ? 'e' : '') + ' Fahrverbot' + (r.repeat ? ' (nur im Wiederholungsfall)' : '') : 'kein Fahrverbot'}</li></ul><p class="muted" style="margin:4px 0 0">Gemeint ist der Wert nach Abzug der Messtoleranz. Ohne Gewähr.</p>`, acts: [{ t: 'tool', k: 'fine', l: 'Bußgeldrechner', ic: 'gavel' }] };
  }
  return { html: '<p>Im Bußgeldrechner gibst du erlaubtes und gemessenes Tempo ein – er rechnet für dein Fahrzeug Bußgeld, Punkte und Fahrverbot aus. Unter „Ausland“ stehen die Bußgelder für 33 Länder.</p><p>Tipp: Frag mich z. B. „25 km/h zu schnell außerorts“ oder „Bußgeld Italien“.</p>', acts: [{ t: 'tool', k: 'fine', l: 'Bußgeldrechner', ic: 'gavel' }] };
}
async function speed(n) {
  const cc = countryIn(n) || await countryHere(), big = A.fines ? A.fines.big() : true;
  if (cc !== 'DE') return { html: `<p>Die Tempolimits für ${esc(cName(cc))} habe ich nicht gespeichert. Die Navigation zeigt dir unterwegs Hinweise für die Länder auf deiner Route.</p>`, acts: [{ t: 'tool', k: 'route', l: 'Navigation', ic: 'navigation' }], ask: true };
  return { html: big ? '<p>Wohnmobil <b>über 3,5 t</b> in Deutschland:</p><ul><li>innerorts 50 km/h</li><li>außerorts 80 km/h</li><li>Autobahn 100 km/h (bis 7,5 t, als Wohnmobil zugelassen)</li></ul>' : '<p>Wohnmobil <b>bis 3,5 t</b> in Deutschland:</p><ul><li>innerorts 50 km/h</li><li>außerorts 100 km/h</li><li>Autobahn: Richtgeschwindigkeit 130 km/h</li></ul>', acts: [{ t: 'tool', k: 'fine', l: 'Bußgeldrechner', ic: 'gavel' }] };
}

// ---------- Notruf, Handbuch ----------
async function sos(n) {
  const cc = countryIn(n) || await countryHere(), c = A.sos && A.sos.nums(cc);
  if (!c) return { html: `<p>Für ${esc(cName(cc))} habe ich keine eigenen Nummern. In ganz Europa hilft fast überall die <b>112</b>.</p>`, acts: [{ t: 'tel', n: '112', l: 'Notruf 112', ic: 'emergency' }] };
  const [name, pol, rett, fire, extra] = c;
  return { html: `<p>Notrufnummern in <b>${esc(name)}</b>:</p><ul><li>Polizei: <b>${esc(pol)}</b></li><li>Rettungsdienst: <b>${esc(rett)}</b></li><li>Feuerwehr: <b>${esc(fire)}</b></li>${extra ? `<li>${esc(extra)}</li>` : ''}</ul>`,
    acts: [{ t: 'tel', n: rett, l: 'Rettung ' + rett, ic: 'emergency' }, { t: 'tel', n: pol, l: 'Polizei ' + pol, ic: 'local_police' }, { t: 'tool', k: 'nums', l: 'Notfall-Seite', ic: 'sos' }] };
}
function manual(list) {
  const h = list[0];
  return { html: `${h.warn ? `<p class="tag2 red" style="display:block;font-size:13.5px;padding:8px 11px;line-height:1.35">${esc(h.warn)}</p>` : ''}<p><b>${esc(h.t)}</b></p><ul>${h.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ul>${h.shop ? `<p><b>Werkstatt:</b> ${esc(h.shop)}</p>` : ''}`,
    acts: (h.id === 'gas' ? [{ t: 'tel', n: '112', l: 'Feuerwehr 112', ic: 'emergency' }] : []).concat(h.tool ? [{ t: 'tool', k: h.tool, l: 'Pannenhilfe', ic: 'support_agent' }] : [], [{ t: 'manual', q: h.t.split(/[ ,:]/)[0], l: 'Im Handbuch', ic: 'handyman' }]) };
}

// ---------- Route ----------
async function route(dest) {
  const pos = A.me;
  const u = `https://photon.komoot.io/api/?q=${encodeURIComponent(dest)}&limit=3&lang=de` + (pos ? `&lat=${pos[1].toFixed(3)}&lon=${pos[0].toFixed(3)}` : '');
  const j = await (await fetch(u)).json();
  const f = (j.features || [])[0];
  if (!f) return { html: `<p>„${esc(dest)}“ habe ich nicht gefunden. Versuch es mit Ort und Land.</p>`, acts: [{ t: 'tool', k: 'route', l: 'Navigation öffnen', ic: 'navigation' }] };
  const p = f.properties, [lon, lat] = f.geometry.coordinates, name = p.name || dest, sub = [p.city || p.town || p.village, p.state, p.country].filter(x => x && x !== name).join(', ');
  return { html: `<p>Ziel: <b>${esc(name)}</b>${sub ? ' – ' + esc(sub) : ''}${pos ? ` (${kmTxt(A.km(pos, [lon, lat]))} Luftlinie)` : ''}.</p><p>Die Navigation rechnet die Route für dein Fahrzeug (Höhe, Gewicht, Länge).</p>`,
    acts: [{ t: 'route', lat, lon, name, sub, l: 'Route starten', ic: 'navigation' }] };
}

// ---------- Werkzeuge ----------
const TOOLS = [[/uebersetz|was heisst|wie sagt man|sprachhilfe|auf (englisch|franzoesisch|italienisch|spanisch|niederlaendisch|portugiesisch)/, 'lang', 'Sprachhilfe', 'translate', 'Die Sprachhilfe hat die wichtigsten Sätze für unterwegs in 6 Sprachen – mit Vorlesen und Großanzeige zum Zeigen.'],
  [/nivellier|waagerecht|schief|keile|auffahrkeil/, 'level', 'Nivellieren', 'straighten', 'Leg das Handy flach hin – die Wasserwaage zeigt, an welchem Rad du wie viele Zentimeter anheben musst.'],
  [/solar|batterie (reicht|haelt)|wie lange (reicht|haelt) die batterie|strombedarf/, 'solar', 'Solar & Batterie', 'solar_power', 'Der Solar-Rechner schätzt Ertrag, Verbrauch und wie viele Tage deine Batterie reicht.'],
  [/packliste|einpacken|was mitnehmen/, 'pack', 'Packliste', 'luggage', 'Deine Packliste zum Abhaken.'],
  [/checkliste|abfahrt|losfahren/, 'check', 'Abfahrts-Checkliste', 'checklist', 'Vor dem Losfahren alles abhaken: Stützen, Fenster, Gas, Kabel …'],
  [/tagebuch/, 'diary', 'Reisetagebuch', 'menu_book', 'Im Reisetagebuch hältst du Tage mit Ort, Text und Fotos fest.'],
  [/tuev|\bhu\b|gaspruefung|wartung|dichtigkeit|faellig/, 'tuev', 'TÜV & Wartung', 'build', 'Unter TÜV & Wartung trägst du HU, Gasprüfung, Dichtigkeitsprüfung und Service ein – die App erinnert dich.'],
  [/ferien|feiertag|schulferien|hauptsaison/, 'season', 'Saison-Kalender', 'calendar_month', 'Der Saison-Kalender zeigt Schulferien und Feiertage je Land und Region für die nächsten 12 Monate.'],
  [/wunschliste|gemerkt/, 'wish', 'Wunschliste', 'favorite', 'Deine gemerkten Ziele.'],
  [/meine plaetze|eigene plaetze/, 'mine', 'Meine Plätze', 'bookmark', 'Deine eigenen Plätze mit Fotos und Bewertung.'],
  [/fahrzeug|masse|gewicht|hoehe|breite/, 'veh', 'Fahrzeuge', 'airport_shuttle', 'Hier stellst du dein Fahrzeug mit Maßen und Gewicht ein – Navigation, Maut und Bußgeld richten sich danach.']];
const HELP = `<p>Ich bin der kostenlose Camper-Helfer. Ich beantworte Fragen mit den Daten der App, zum Beispiel:</p><ul>
  <li>„Kostenloser Stellplatz in der Nähe“, „Stellplatz mit Strom“</li><li>„Wo kann ich entsorgen?“, „LPG-Tankstelle“, „Supermarkt“</li>
  <li>„Wie wird das Wetter?“</li><li>„Maut in Österreich“, „Bußgeld Italien“, „20 km/h zu schnell außerorts“</li>
  <li>„Notruf hier“, „Kühlschrank kühlt nicht“, „Reifenpanne“</li><li>„Route nach Cochem“</li></ul>
  <p>Für alles andere gebe ich deine Frage an deine KI-App weiter (Gemini, Claude oder ChatGPT – die kostenlose Version reicht).</p>`;

// andere App-Sprache: englische Stichwörter auf die deutschen des Helfers abbilden (i18n.js)
const EN_KEYS = [[/emergenc|accident|ambulance|fire brigade|police number/, 'notruf'], [/break ?down|broken down|broke down|tow truck|towing|roadside assist/, 'panne'],
  [/flat tyre|flat tire|puncture|\btyres?\b|\btires?\b/, 'reifen'], [/smell(s|ing)? (of )?gas|gas smell|gas leak/, 'gasgeruch gas'], [/\btolls?\b|vignette/, 'maut'],
  [/\bfines?\b|speeding|speed camera|drink.?driv|alcohol limit|parking ticket|red light|phone (while|when) driving/, 'bussgeld'], [/speed limit|how fast (can|may)|maximum speed/, 'tempolimit'],
  [/weather|\brain|forecast|temperature|\bwindy?\b|storm|thunder|\bfrost|how warm|how cold|sunny/, 'wetter'], [/motorhome park|rv park/, 'womopark'],
  [/campsite|campground|camping site|caravan park/, 'campingplatz'], [/\bpitch|\baires?\b|stopover|overnight|\bsleep|tonight|where can i (stay|park|stand)/, 'stellplatz'],
  [/dump station|waste ?water|gr[ea]y water|black water|cassette|chemical toilet|empty the toilet/, 'entsorg'], [/fresh water|drinking water|fill (up )?(with )?water|water tap/, 'frischwasser'],
  [/\blpg\b|autogas/, 'lpg'], [/gas bottle|gas cylinder|propane|butane/, 'gasflasche'], [/petrol|diesel|\bfuel|gas station|filling station|refuel/, 'tankstelle'],
  [/supermarket|groceries|grocery|shopping|bakery/, 'supermarkt'], [/garage|workshop|mechanic|repair shop/, 'werkstatt'], [/charging|charger|\bev\b|electric car/, 'ladesaeule'],
  [/toilet|restroom|\bloo\b/, 'toilette'], [/restaurant|eat out|\bcafe|\bpub\b|beer garden|snack/, 'restaurant'], [/pharmacy|chemist/, 'apotheke'],
  [/hospital|clinic|emergency room/, 'krankenhaus'], [/police/, 'polizei'], [/rest area|lay-?by/, 'rastplatz'], [/truck stop|service station|motorway services/, 'autohof'],
  [/car park|parking/, 'parkplatz'], [/museum/, 'museum'], [/castle|palace/, 'burg'], [/\bzoo|wildlife park|aquarium/, 'zoo'], [/swimming lake|bathing|beach|\bswim/, 'badesee'],
  [/thermal bath|\bspa\b|swimming pool|\bpool/, 'schwimmbad'], [/dog beach|dog park|with (the|my|a) dog/, 'hundestrand'], [/fishing/, 'angeln'],
  [/sights|sightseeing|attraction|things to do|excursion|viewpoint|\bvisit/, 'sehenswuerd'], [/translat|how do you say|phrase/, 'uebersetz'], [/levell?ing|\blevel\b|wedges|chocks/, 'nivellier'],
  [/solar|battery/, 'solar'], [/packing list|what to pack/, 'packliste'], [/check ?list|before (leaving|departure)/, 'checkliste'], [/diary|journal|logbook/, 'tagebuch'],
  [/\bmot\b|inspection|service due|gas check/, 'tuev'], [/holidays?\b|peak season/, 'ferien'], [/wish ?list|saved places/, 'wunschliste'], [/my places/, 'meine plaetze'],
  [/vehicle|dimensions|weight|height|width/, 'fahrzeug'], [/nearest|near me|nearby|closest|around here/, 'naechste in der naehe'], [/\bwhere\b/, 'wo']];
// Stichwörter auf Holländisch, Französisch, Dänisch und Italienisch (Text ist schon klein und ohne Akzente: norm())
const ML_KEYS = [[/noodgeval|ongeluk|ambulance|urgence|accident|pompiers|samu|nodsituation|ulykke|ambulance|emergenza|incidente|ambulanza|pronto soccorso/, 'notruf'],
  [/pech|pechhulp|wegenwacht|sleepdienst|panne|depannage|remorquage|nedbrud|vejhjaelp|bugsering|guasto|soccorso stradale|carro attrezzi/, 'panne'],
  [/lekke band|band lek|crevaison|pneu creve|punktering|daek|foratura|gomma bucata|pneumatico/, 'reifen'], [/gaslucht|ruik gas|odeur de gaz|lugter af gas|gaslugt|odore di gas|puzza di gas/, 'gasgeruch gas'],
  [/\btol\b|vignet|peage|bompenge|afgift|pedaggio|casello/, 'maut'], [/boete|flitspaal|amende|\bradar\b(?! de pluie| meteo| pioggia)|\bbode\b|fartbode|multa|autovelox/, 'bussgeld'],
  [/maximumsnelheid|snelheidslimiet|limitation de vitesse|vitesse maximale|hastighedsgraense|fartgraense|limite di velocita/, 'tempolimit'],
  [/weer\b|regen|voorspelling|meteo|pluie|prevision|vejr|regn|vejrudsigt|tempo che fa|pioggia|previsioni/, 'wetter'],
  [/camping(?!-car)|campeggio|campingplads/, 'campingplatz'], [/camperplaats|overnachten|\baire\b|camping-car|stationnement camping-car|bivouac|autocamperplads|overnatning|area sosta|sosta camper|pernottare/, 'stellplatz'],
  [/lozen|stortplaats|vidange|eaux grises|cassette|tomning|toemning|spildevand|scarico|acque grigie|camper service/, 'entsorg'],
  [/drinkwater|vers water|eau potable|drikkevand|frisk vand|acqua potabile/, 'frischwasser'], [/\blpg\b|gpl|autogas/, 'lpg'],
  [/gasfles|bouteille de gaz|gasflaske|bombola/, 'gasflasche'], [/tankstation|benzine|station.service|essence|tankstation|benzin|diesel|distributore|benzinaio|carburante/, 'tankstelle'],
  [/supermarkt|winkel|boodschappen|supermarche|courses|supermarked|indkob|supermercato|spesa/, 'supermarkt'], [/garage|werkplaats|mecanicien|vaerksted|mekaniker|officina|meccanico/, 'werkstatt'],
  [/toilet|wc|toilette|toilet|bagno|gabinetto/, 'toilette'], [/apotheek|pharmacie|apotek|farmacia/, 'apotheke'], [/ziekenhuis|hopital|sygehus|hospital|ospedale/, 'krankenhaus'],
  [/politie|police|gendarmerie|politi|polizia|carabinieri/, 'polizei'], [/parkeerplaats|parking|parkering|parcheggio/, 'parkplatz'], [/museum|musee|museo/, 'museum'],
  [/kasteel|chateau|slot|castello/, 'burg'], [/strand|plage|baignade|badested|spiaggia/, 'badesee'], [/hond|chien|hund|cane/, 'hundestrand'],
  [/bezienswaardig|attractie|a voir|a visiter|seevaerdig|attraktion|da vedere|attrazioni/, 'sehenswuerd'], [/vertalen|traduire|oversaet|tradurre/, 'uebersetz'],
  [/waterpas|nivelleren|niveau|cales|vaterpas|livella|cunei/, 'nivellier'], [/zonnepaneel|batterij|solaire|batterie|solcelle|batteri|pannello solare|batteria/, 'solar'],
  [/paklijst|liste de bagages|pakkeliste|lista bagagli/, 'packliste'], [/voertuig|vehicule|koretoj|veicolo|hoogte|hauteur|hojde|altezza/, 'fahrzeug'],
  [/dichtstbij|in de buurt|plus proche|a proximite|naermeste|i naerheden|piu vicino|qui vicino/, 'naechste in der naehe'], [/\bwaar\b|\bou\b|\bhvor\b|\bdove\b/, 'wo']];
// Stichwörter auf Schwedisch, Norwegisch, Spanisch und Portugiesisch (klein, ä→ae, ö→oe, ohne Akzente, ø→o, æ→ae, å→a)
const ML2_KEYS = [[/noedsituation|noedlaege|olycka|ambulans|brandkar|nodsituasjon|ulykke|ambulanse|brannvesen|emergencia|accidente|ambulancia|bomberos|acidente|bombeiros/, 'notruf'],
  [/motorstopp|baergning|vaegassistans|haveri|veihjelp|borttauing|tauebil|bilberging|averia|grua|asistencia en carretera|remolque|avaria|reboque|assistencia em viagem/, 'panne'],
  [/punktering|daeck|\bdekk|pinchazo|rueda pinchada|neumatico|pneu furado|\bfuro\b/, 'reifen'], [/luktar gas|gaslukt|lukter gass|gasslukt|olor a gas|huele a gas|cheiro a gas|cheiro de gas|cheira a gas/, 'gasgeruch gas'],
  [/vaegtull|traengselskatt|\btull\b|bompenger|bomstasjon|peaje|vineta|portagem|pedagio|vinheta/, 'maut'], [/boeter|fortkoerning|fartkamera|\bbot\b|fartsbot|fotoboks|multa|exceso de velocidad|excesso de velocidade/, 'bussgeld'],
  [/hastighetsgraens|fartsgrense|limite de velocidad|velocidad maxima|limite de velocidade|velocidade maxima/, 'tempolimit'],
  [/vaeder|vaedret|\bvaer\b|vaeret|\bregn|prognos|varsel|\btiempo\b|lluvia|pronostico|\bclima\b|\btempo\b|chuva|previsao/, 'wetter'],
  [/campingplats|campingplass|campamento|parque de campismo|campismo/, 'campingplatz'],
  [/staellplats|husbilsplats|husbil|bobilplass|bobilparkering|bobil|autocaravana|area de autocaravanas|pernoctar|pernoitar/, 'stellplatz'],
  [/toemning|gravatten|latrin|tomming|gravann|septik|vaciado|aguas grises|vaciar|despejo|aguas cinzentas|esvaziar/, 'entsorg'],
  [/dricksvatten|faerskvatten|drikkevann|ferskvann|agua potable|agua potavel/, 'frischwasser'],
  [/gasolflaska|\bgasol\b|gassflaske|bombona|botija|garrafa de gas/, 'gasflasche'],
  [/bensinstation|bensinmack|\bmack\b|bensinstasjon|drivstoff|gasolinera|estacion de servicio|gasolina|gasoil|posto de gasolina|bomba de gasolina|combustivel|gasoleo/, 'tankstelle'],
  [/mataffaer|livsmedel|matbutikk|dagligvare|butikk|supermercado|\btienda\b|\bloja\b|compras/, 'supermarkt'], [/verkstad|verksted|mekaniker|taller|mecanico|oficina/, 'werkstatt'],
  [/toalett|\baseo|servicios|\bbano\b|casa de banho|sanitarios/, 'toilette'], [/apotek|farmacia/, 'apotheke'], [/sjukhus|sykehus|legevakt|hospital|urgencias/, 'krankenhaus'],
  [/\bpolis\b|politi|policia/, 'polizei'], [/parkeringsplats|parkering|aparcamiento|parking|estacionamento/, 'parkplatz'], [/museum|museo|museu/, 'museum'],
  [/\bslott|\bborg\b|castillo|castelo/, 'burg'], [/badplats|badeplass|\bstrand|playa|praia/, 'badesee'], [/\bhund|perro|\bcao\b/, 'hundestrand'],
  [/sevaerdhet|severdighet|que ver|monumento|o que ver|atraccion|atracoes/, 'sehenswuerd'], [/oeversaett|oversett|traducir|traduzir/, 'uebersetz'],
  [/vattenpass|nivellera|\bkiler|nivelar|calzos|calcos/, 'nivellier'], [/solpanel|solcell|batteri|placa solar|bateria|painel solar/, 'solar'],
  [/packlista|pakkeliste|lista de equipaje|lista de bagagem/, 'packliste'], [/fordon|kjoretoy|vehiculo|veiculo|hoejd|hoyde|altura/, 'fahrzeug'],
  [/naermaste|i naerheten|naermeste|i naerheten|mas cercan|cerca de aqui|mais proxim|perto/, 'naechste in der naehe'], [/\bvar\b|\bhvor\b|\bdonde\b|\bonde\b/, 'wo']];
// Stichwörter auf Finnisch, Kroatisch, Polnisch, Tschechisch und Russisch (klein, ä→ae, ö→oe, ohne Akzente, ł→l, đ→d, й→и, ё→е; Kyrillisch ohne \b)
const ML3_KEYS = [[/haetae|onnettomuus|ambulanssi|palokunta|hitno|nesreca|hitna pomoc|vatrogas|pogotowie|wypadek|karetka|straz pozarna|nouze|nehoda|zachranka|hasici|tisnov|экстренн|скорая|пожарн|неотложн|дтп/, 'notruf'],
  [/hajosi|hinaus|tiepalvelu|\bkvar|pokvar|\bslep|vucna|pomoc na cesti|awaria|holowan|laweta|pomoc drogowa|zepsul|porucha|odtah|asistencni sluzb|поломк|сломал|эвакуатор|техпомощ|буксир/, 'panne'],
  [/rengas|puhjen|\bgum[aeu]\b|probusen|opona|przebit|kapec|kapc|pneumati|pichl|defekt|шина|прокол|колес/, 'reifen'],
  [/kaasun haju|haisee kaasu|miris plina|mirise plin|smrdi na plin|osjecam plin|curi plin|zapach gazu|czuc gaz|smierdzi gaz|zapach plynu|citim plyn|smrdi plyn|unika plyn|запах газа|пахнет газ|утечка газа/, 'gasgeruch gas'],
  [/tietulli|tiemaksu|vinjet|cestarin|naplat|oplat[aye]? drogow|oplat[aye]? za autostrad|winiet|\bmyto|mytne|dalnicni znamk|vinet|платн|виньет|оплата проезда/, 'maut'],
  [/sakko|ylinopeu|nopeuskamer|kazna|prekoracenje brzin|mandat|fotoradar|przekroczenie predkosci|pokuta|prekroceni rychlosti|штраф|превышени/, 'bussgeld'],
  [/nopeusrajoitu|ogranicenje brzin|ograniczenie predkosci|limit predkosci|rychlostni limit|povolena rychlost|ограничени|разрешенная скорост/, 'tempolimit'],
  [/saeae|\bsade|ennuste|vrijeme|\bkisa|prognoz|pogoda|deszcz|pocasi|\bdest|predpoved|погод|дожд|прогноз/, 'wetter'],
  [/leirintaealue|\bkamp\b|autokamp|kemping|pole namiotowe|\bkemp\b|autokemp|кемпинг/, 'campingplatz'],
  [/matkailuauto|asuntoauto|yoepy|kamper|nocenje|nocleg|obytn|karavan|prespat|автодом|дом на колесах|ночлег|кемпер/, 'stellplatz'],
  [/tyhjennys|harmaavesi|kasetti|praznjenje|otpadn|zrzut|szara woda|oprozni|vypousten|seda voda|vylevk|слив|серои вод/, 'entsorg'],
  [/juomavesi|raikasvesi|pitka voda|voda za pice|woda pitna|swieza woda|pitna voda|питьев/, 'frischwasser'],
  [/kaasupullo|plinsk|butla|plynova lahev|propan|баллон/, 'gasflasche'],
  [/huoltoasema|bensa|polttoaine|tankata|benzinsk|gorivo|crpk|stacja paliw|paliw|tankowa|cerpaci stanic|benzink|natankova|palivo|заправк|азс|бензин|топлив|дизел/, 'tankstelle'],
  [/kauppa|supermarket|trgovin|ducan|sklep|zakupy|obchod|potravin|\bnakup|магазин|продукт|супермаркет/, 'supermarkt'], [/korjaamo|mekaanik|servis|mehanicar|radionic|warsztat|mechanik|автосервис|мастерск|механик/, 'werkstatt'],
  [/vessa|kaeymaelae|toalet|lazienk|zachod|туалет/, 'toilette'], [/apteek|ljekarn|apteka|lekarn|аптек/, 'apotheke'], [/sairaala|paeivystys|bolnic|szpital|nemocnic|больниц/, 'krankenhaus'],
  [/poliisi|policij|policj|policie|полици/, 'polizei'], [/parkkipaikka|pysaekoeinti|parkki|parking|parkiralist|parkowan|parkovist|parkovan|парковк|стоянк/, 'parkplatz'], [/museo|muzej|muzeum|музе/, 'museum'],
  [/linna|dvorac|utvrd|tvrdav|zamek|twierdz|\bhrad|zamk|замок|крепост/, 'burg'], [/uimaranta|\branta|\bplaz|kupalist|kapielisk|koupalist|пляж/, 'badesee'], [/koira|\bpas\b|\bpsa\b|\bpsi\b|\bpies\b|\bpsem\b|\bpes\b|собак/, 'hundestrand'],
  [/naehtaevyy|mitae naehdae|znamenitost|sto vidjeti|zabytk|atrakcj|co zobaczyc|pametihodnost|pamatk|co videt|достопримечательн|что посмотреть/, 'sehenswuerd'], [/kaeaennae|kaeaentae|prevedi|prijevod|przetlumacz|tlumacz|preloz|preklad|перевед|перевод/, 'uebersetz'],
  [/vaaitu|vaakasuor|kiila|nivelir|libela|klinov|poziomowan|poziomic|\bkliny|vyrovnan|vodovah|выравнива|уровен|клин/, 'nivellier'], [/aurinkopaneel|\bakku|solar|baterij|akumulator|panel sloneczn|fotowoltai|bateri|solarn|солнечн|аккумулятор|батаре/, 'solar'],
  [/pakkauslista|pakiranj|lista pakowania|spakowa|seznam veci|baleni|список вещеи|что взять/, 'packliste'], [/ajoneuvo|korkeus|vozil|visina|pojazd|wysokosc|vozidl|vyska|транспорт|высот/, 'fahrzeug'],
  [/laehin|laehellae|laeheltae|najbliz|u blizini|w poblizu|niedaleko|nejblizsi|v okoli|pobliz|ближаиш|рядом|поблизост/, 'naechste in der naehe'], [/missae|\bgdje\b|\bgdzie\b|\bkde\b|где/, 'wo']];
const plainN = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/å/g, 'a').replace(/ł/g, 'l').replace(/đ/g, 'd');
const enKeys = n => I18N.code === 'de' ? '' : (n = plainN(n), EN_KEYS).concat(['nl', 'fr', 'da', 'it'].includes(I18N.code) ? ML_KEYS : ['sv', 'nb', 'es', 'pt'].includes(I18N.code) ? ML2_KEYS : ['fi', 'hr', 'pl', 'cs', 'ru'].includes(I18N.code) ? ML3_KEYS : []).filter(([re]) => re.test(n)).map(x => x[1]).join(' ');
async function helper(q) {
  const n0 = norm(q), n = (I18N.code === 'de' ? n0 : n0.replace(/camping-?cars?/g, 'wohnmobil') + ' ' + enKeys(n0));   // frz. „camping-car“ = Wohnmobil, nicht Campingplatz
  if (/^(hilfe|hallo|hi|was kannst du|wie funktionierst du|was weisst du)\b/.test(n.trim()) || (I18N.code !== 'de' && /^(help|hello|hi|hey|what can you do|how do you work|hallo|hulp|wat kun je|bonjour|salut|aide|que sais-tu faire|hej|hjaelp|hvad kan du|ciao|aiuto|cosa sai fare|hjaelp|vad kan du|hei|hjelp|hva kan du|hola|ayuda|que puedes hacer|qué puedes hacer|olá|ola|ajuda|o que podes fazer|o que você pode fazer)\b/.test(plainN(n0).trim().replace(/^¿/, ''))
    || /^(moi|apua|ohje|mitae osaat( tehdae)?|bok|zdravo|pomoc|sto znas|sto mozes|czesc|dzien dobry|co umiesz|ahoj|dobry den|napoveda|co umis|привет|помощь|что ты умеешь|что умеешь|здравствуи(те)?)[\s!?.]*$/.test(plainN(n0).trim()))) return { html: HELP, acts: [] };
  const man = A.manual ? A.manual.find(n) : [];
  if (man.length && man[0].id === 'gas') return manual(man);
  if (/notruf|notfall|unfall|krankenwagen|rettungsdienst|feuerwehr|\b112\b|polizei.*(nummer|rufen|anrufen)|notrufnummer/.test(n)) return sos(n);
  if (man.length && /reifen|platten|plattfuss/.test(n)) return manual(man.filter(h => h.id === 'tyre').concat(man));
  if (/panne|liegengeblieben|abschlepp|\badac\b|pannenhilfe|pannendienst/.test(n)) return { html: '<p>Bei einer Panne: Warnblinker an, Warnweste anziehen, alle hinter die Leitplanke, Warndreieck aufstellen. Dann die Pannenhilfe rufen.</p>', acts: [{ t: 'tool', k: 'breakdown', l: 'Pannenhilfe-Nummern', ic: 'support_agent' }, { t: 'tel', n: '+49 89 20 20 40 00', l: 'ADAC', ic: 'call' }] };
  if (/was heisst|wie sagt man|uebersetz|auf (englisch|franzoesisch|italienisch|spanisch|niederlaendisch|hollaendisch|portugiesisch)\b/.test(n)) return { html: `<p>${esc(TOOLS[0][4])}</p>`, acts: [{ t: 'tool', k: 'lang', l: 'Sprachhilfe', ic: 'translate' }] };
  const placeHit = PLACES.find(([re]) => re.test(n));
  if (man.length && !(placeHit && /\bwo\b|naechste|in der naehe/.test(n))) return manual(man);
  if (/maut|vignette|go-?box|psva|peage|autobahngebuehr|pickerl/.test(n)) return toll(n);
  if (/bussgeld|strafe|blitzer|geblitzt|zu schnell|knoellchen|strafzettel|promille|alkohol|handy am steuer|falsch ?park|rotlicht|rote ampel/.test(n)) return fine(n);
  if (/tempolimit|wie schnell darf|hoechstgeschwindigkeit|geschwindigkeitsbegrenzung/.test(n)) return speed(n);
  if (/wetter|regen|regnet|temperatur|\bsonne|\bwind|gewitter|vorhersage|wie warm|wie kalt|\bfrost/.test(n)) return weather();
  const rt = q.match(/(?:route|navigation|navi|fahr(?:e|en)?|wie komme ich|wie weit ist es|bring mich)\b.*?\b(?:nach|zu|zum|zur|bis)\s+(.{2,60})$/i)
    || (I18N.code !== 'de' ? q.match(/(?:^|\s)(?:route|navigate|directions|drive|take me|how do i get|how far is it|rijd|navigeer|itin[ée]raire|aller|conduis|kør|kor|rute|vej|percorso|portami|naviga|kör|navigera|vägen|kjør|naviger|veien|llévame|llevame|ir|navegar|ruta|conducir|leva-me|leve-me|rota|vozi|navigiraj|odvedi me|jedź|jedz|nawiguj|trasa|zabierz mnie|prowadź|prowadz|jeď|jed|naviguj|cesta|vezmi mě|vezmi me|маршрут|поехали|едем|отвези меня|проложи|навигация|как добраться)(?=\s).*?\s(?:to|naar|vers|a|à|au|til|till|per|para|hacia|do|u|w|v|в|до|к)\s+(.{2,60})$/i)
      || (I18N.code === 'fi' ? q.replace(/(\S{3,}?)(?:iin|hin|een|seen|aan|ään|lle|ille)$/i, '$1').match(/^(?:aja|navigoi|reitti|vie minut|opasta|ajo-ohjeet)\s+(?:kohteeseen\s+)?(.{2,60})$/i) : null) : null);
  if (rt && !(placeHit && /naechst|in der naehe/.test(n))) return route(rt[1].replace(/[?!.]+$/, '').trim());
  if (placeHit) return places(placeHit[1], n, q);
  const tl = TOOLS.find(([re]) => re.test(n));
  if (tl) return { html: `<p>${esc(tl[4])}</p>`, acts: [{ t: 'tool', k: tl[1], l: tl[2], ic: tl[3] }] };
  return { html: '<p>Dazu habe ich keine eingebaute Antwort. Deine kostenlose KI-App kann das beantworten – ich gebe die Frage mit deinem Fahrzeug und Ort dorthin weiter.</p>', acts: [], miss: true };
}

// ---------- Frage an die KI-App weitergeben (kostenlos) ----------
async function askText(q) {
  const v = A.vehicle ? A.vehicle() : null, lines = ['Ich bin mit dem Wohnmobil unterwegs.'];
  const de = (x, d) => Number(x).toFixed(d).replace('.', ',');
  if (v) lines.push(`Fahrzeug: ${v.name}, ${de(v.height, 2)} m hoch, ${de(v.width, 2)} m breit, ${de(v.length, 1)} m lang, ${de(v.weight, 1)} t.`);
  if (S.ctx && A.me) {
    const pl = await Promise.race([A.revGeo(A.me[1], A.me[0]), A.sleep(3000).then(() => '')]), cc = A.sos ? A.sos.country() : '';
    if (pl) lines.push(`Ich bin gerade ungefähr in: ${pl}${cc ? ' (' + cName(cc) + ')' : ''}.`);
  }
  lines.push('', 'Meine Frage: ' + q, '', 'Bitte antworte kurz und praktisch auf Deutsch.');
  return lines.map(l => I18N.t(l)).join('\n');
}
async function askApp(q) {
  if (!q) return;
  const text = await askText(q), B = window.CamperBridge;
  try { if (window.AndroidBridge && AndroidBridge.copyText) AndroidBridge.copyText(text); else if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {}); } catch (e) {}
  if (B && B.shareText) { B.shareText(text, 'Frage an deine KI-App'); toast('Die Frage ist auch kopiert – zur Not in der KI-App einfügen', 3500); return; }
  if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
  toast('Frage kopiert – in deiner KI-App einfügen', 3500);
}

// ---------- Direkte KI mit eigenem Schlüssel (freiwillige Aufrüstung) ----------
async function context() {
  const v = A.vehicle ? A.vehicle() : null, lines = [];
  lines.push('Heute: ' + new Date().toLocaleDateString(I18N.loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.');
  if (v) lines.push(`Fahrzeug: ${v.name}, Höhe ${v.height} m, Breite ${v.width} m, Länge ${v.length} m, Gewicht ${v.weight} t${v.fuel ? ', ' + v.fuel : ''}.`);
  lastNear = [];
  if (S.ctx) {
    const c = A.me ? { lng: A.me[0], lat: A.me[1] } : A.map.getCenter();
    const place = await Promise.race([A.revGeo(c.lat, c.lng), A.sleep(3000).then(() => '')]);
    lines.push(`${A.me ? 'Standort' : 'Kartenausschnitt'}: ungefähr ${c.lat.toFixed(2)}, ${c.lng.toFixed(2)}${place ? ' (' + place + ')' : ''}.`);
    lastNear = A.nearby ? A.nearby(25) : [];
    if (lastNear.length) lines.push('Orte aus der Karte der App (Name – Art – Entfernung von der Kartenmitte – Preis falls bekannt):\n' + lastNear.map(o => `- ${o.name} – ${o.kind} – ${o.km.toFixed(1)} km${o.price != null ? ' – ' + (o.price ? o.price.toFixed(0) + ' €' : 'kostenlos') : ''}`).join('\n'));
  }
  return lines.join('\n');
}
const SYSTEM = `Du bist der Camping-Assistent der „Camper App“ für Reisen mit dem Wohnmobil. Antworte auf ${I18N.code === 'de' ? 'Deutsch' : I18N.name + ' (Sprache „' + I18N.code + '“)'}, kurz, freundlich und praktisch – die Antwort wird auf einem Handy gelesen (höchstens etwa 150 Wörter, kurze Listen sind gut).
Berücksichtige die Maße und das Gewicht des Fahrzeugs bei Straßen, Plätzen, Fähren und Regeln (z. B. über 3,5 t).
Erfinde keine Plätze, Adressen, Preise oder Öffnungszeiten. Nutze bevorzugt die mitgeschickten Orte aus der Karte und nenne sie mit genau diesem Namen. Wenn du unsicher bist, sag es und empfiehl, es vor Ort oder beim Betreiber zu prüfen.
Bei Gasgeruch, Gas- oder 230-V-Problemen zuerst auf Sicherheit hinweisen und einen Fachbetrieb empfehlen. Bei Notfällen: Notruf 112.`;
function errText(code, text) {
  let msg = ''; try { const j = JSON.parse(text); msg = (j.error && (j.error.message || j.error.type)) || j.message || ''; } catch (e) { msg = String(text || '').slice(0, 160); }
  if (code === 0) return 'Keine Verbindung zum KI-Dienst. Internet prüfen und nochmal versuchen.';
  if (code === 401 || code === 403) return 'Der Schlüssel wurde nicht angenommen. Bitte in den Einstellungen prüfen.' + (msg ? ` (${msg})` : '');
  if (code === 429) return 'Zu viele Anfragen oder das Guthaben/Kontingent ist aufgebraucht. Später nochmal versuchen.' + (msg ? ` (${msg})` : '');
  if (code === 404) return 'Dieses Modell gibt es beim Anbieter nicht (mehr). Bitte in den Einstellungen ein anderes wählen.' + (msg ? ` (${msg})` : '');
  return `Fehler ${code}${msg ? ': ' + msg : ''}`;
}
async function askClaude(sys, msgs) {
  const url = 'https://api.anthropic.com/v1/messages';
  const body = JSON.stringify({ model: model(), max_tokens: 1024, system: sys, messages: msgs.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })) });
  const hdr = (ver, bearer) => Object.assign({ 'anthropic-version': ver }, bearer ? { authorization: 'Bearer ' + key() } : { 'x-api-key': key() },
    window.CamperBridge ? {} : { 'anthropic-dangerous-direct-browser-access': 'true' });
  let r = await A.aiPost(url, hdr('2026-10-21'), body);
  if (r.code === 400 && /version/i.test(r.text)) r = await A.aiPost(url, hdr('2023-06-01'), body);
  if (r.code === 401) { const r2 = await A.aiPost(url, hdr('2026-10-21', true), body); if (r2.code !== 401) r = r2; }
  if (r.code < 200 || r.code > 299) throw new Error(errText(r.code, r.text));
  const j = JSON.parse(r.text);
  return (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
}
async function askGemini(sys, msgs) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model())}:generateContent`;
  const body = JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: msgs.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })), generationConfig: { maxOutputTokens: 1024 } });
  const r = await A.aiPost(url, { 'x-goog-api-key': key() }, body);
  if (r.code < 200 || r.code > 299) throw new Error(errText(r.code, r.text));
  const j = JSON.parse(r.text), c = j.candidates && j.candidates[0];
  const t = c && c.content && (c.content.parts || []).map(p => p.text || '').join('').trim();
  if (!t) throw new Error(c && c.finishReason === 'SAFETY' ? 'Der Anbieter hat die Antwort blockiert. Bitte anders fragen.' : 'Keine Antwort erhalten.');
  return t;
}

// ---------- Senden ----------
async function send(q) {
  q = (q || '').trim(); if (!q || busy) return;
  busy = true; chat.push({ role: 'user', text: q, t: Date.now() }); saveChat(); render(true);
  try {
    if (keyMode()) {
      const sys = SYSTEM + '\n\n' + await context();
      const msgs = chat.filter(m => m.role === 'user' || m.role === 'assistant').slice(-12);
      const a = S.prov === 'gemini' ? await askGemini(sys, msgs) : await askClaude(sys, msgs);
      const near = lastNear.filter(o => o.name.length > 3 && a.includes(o.name)).slice(0, 6).map(o => ({ t: 'place', name: o.name, sub: o.kind, lat: o.lat, lon: o.lon, l: o.name, ic: 'location_on' }));
      chat.push({ role: 'assistant', text: a, acts: near, t: Date.now() });
    } else {
      const r = await helper(q);
      chat.push({ role: 'help', html: r.html, acts: r.acts || [], q, miss: !!r.miss, t: Date.now() });
    }
  } catch (e) {
    chat.push({ role: 'err', text: e.name === 'AbortError' ? 'Die Antwort hat zu lange gedauert. Bitte nochmal versuchen.' : (e.message || 'Das hat gerade nicht geklappt – Internet prüfen.'), q, t: Date.now() });
  }
  busy = false; saveChat(); render(true);
}

// ---------- Darstellung ----------
function md(t) {
  const out = []; let list = null;
  esc(t).split('\n').forEach(line => {
    const l = line.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4}\s*(.+)$/, '<b>$1</b>');
    const m = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (m) { if (!list) list = []; list.push(`<li>${m[1]}</li>`); return; }
    if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
    out.push(l.trim() ? `<p>${l}</p>` : '');
  });
  if (list) out.push(`<ul>${list.join('')}</ul>`);
  return out.join('');
}
document.head.insertAdjacentHTML('beforeend', `<style>
.aiw{display:flex;flex-direction:column;gap:10px;padding-bottom:6px}
.aib{max-width:92%;padding:10px 13px;border-radius:18px;line-height:1.45;font-size:15px;box-shadow:0 3px 10px rgba(21,93,166,.12)}
.aib p{margin:4px 0}.aib ul{margin:4px 0;padding-left:20px}.aib li{margin:2px 0}
.aib.u{align-self:flex-end;background:linear-gradient(180deg,#4DB0FA,#2490EC);color:#fff;border-bottom-right-radius:6px}
.aib.a{align-self:flex-start;background:rgba(255,255,255,.9);border:1px solid #fff;border-bottom-left-radius:6px}
.aib.e{align-self:flex-start;background:#fde3e1;color:#b3261e}
.aib .tools{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.aib .tools button{border:1.5px solid #b4d3f1;background:#fff;border-radius:14px;padding:6px 10px;font-weight:700;color:var(--deep);font-size:13px;display:inline-flex;align-items:center;gap:4px;cursor:pointer;max-width:100%;text-align:left}
.aib .tools button.ask{background:linear-gradient(180deg,#4DB0FA,#2490EC);border-color:#1A6FC2;color:#fff}
.aib .tools .ms{font-size:17px;flex:none}
#aiIn{display:flex;gap:8px;align-items:flex-end;position:sticky;bottom:0;padding:8px 0 4px;background:linear-gradient(180deg,rgba(232,243,253,0),rgba(232,243,253,.96) 30%)}
#aiIn textarea{flex:1;font:inherit;font-size:16px;padding:11px 12px;border-radius:16px;border:1.5px solid #b4d3f1;background:#fff;min-height:48px;max-height:140px;resize:none}
#aiIn .b3{width:48px;height:48px;display:grid;place-items:center;color:var(--acc);border-radius:15px;flex:none}
#aiIn .b3.on{color:#fff}
.dots::after{content:'…';animation:aiDots 1.2s infinite steps(4)}@keyframes aiDots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}
</style>`);
const QUICK = ['Kostenloser Stellplatz in der Nähe', 'Wo kann ich entsorgen?', 'Wie wird das Wetter?', 'Maut hier', 'Notrufnummern hier', 'Kühlschrank kühlt nicht', 'Was kannst du?'];
const btn = (a, i, k) => `<button data-act="${i}|${k}"${k === 'ask' ? ' class="ask"' : ''}><span class="ms">${a.ic || 'arrow_forward'}</span>${esc(a.l)}</button>`;
function bubbles() {
  if (!chat.length) return `<div class="box"><h3>Frag einfach</h3><p style="margin:2px 0 8px">${keyMode() ? 'Die KI antwortet direkt hier.' : 'Kostenlos und ohne Anmeldung. Zum Beispiel:'}</p><div class="chipsel">${QUICK.map(q => `<button data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>`;
  return chat.map((m, i) => {
    if (m.role === 'user') return `<div class="aib u">${esc(m.text)}</div>`;
    if (m.role === 'err') return `<div class="aib e">${esc(m.text)}${m.q ? `<div class="tools">${btn({ l: 'KI-App fragen', ic: 'smart_toy' }, i, 'ask')}</div>` : ''}</div>`;
    const acts = (m.acts || []).map((a, k) => btn(a, i, k)).join('');
    const own = m.role === 'help'
      ? btn({ l: m.miss ? 'KI-App fragen (kostenlos)' : 'KI-App fragen', ic: 'smart_toy' }, i, 'ask')
      : btn({ l: 'Vorlesen', ic: 'volume_up' }, i, 'say') + btn({ l: 'Kopieren', ic: 'content_copy' }, i, 'copy');
    return `<div class="aib a">${m.role === 'help' ? m.html : md(m.text)}<div class="tools">${acts}${own}</div></div>`;
  }).join('') + (busy ? `<div class="aib a"><span class="dots">${keyMode() ? 'Denke nach' : 'Suche'}</span></div>` : '');
}
let body = null;
function render(scroll) {
  if (!body || !A.page.isOpen || !$('#aiList')) return;
  $('#aiList').innerHTML = bubbles();
  if (scroll) body.scrollTop = body.scrollHeight;
}
function doAct(m, k) {
  if (k === 'ask') { askApp(m.q); return; }
  if (k === 'say') { say(m.text); return; }
  if (k === 'copy') { copy(m.text); return; }
  const a = (m.acts || [])[+k]; if (!a) return;
  if (a.t === 'tool') { if (A.tools[a.k]) A.tools[a.k](); return; }
  if (a.t === 'manual') { if (A.manual) A.manual.open(a.q); return; }
  if (a.t === 'tel') { location.href = A.sos ? A.sos.tel(a.n) : 'tel:' + a.n; return; }
  if (a.t === 'url') { window.open(a.url, '_blank'); return; }
  if (a.t === 'route') { A.routeTo({ name: a.name, sub: a.sub, lat: a.lat, lon: a.lon }); return; }
  A.page.close();
  if (a.t === 'item') { if (!A.openItem(a.u)) { A.map.flyTo({ center: [a.lon, a.lat], zoom: Math.max(A.map.getZoom(), 13) }); A.showPlace({ name: a.name, sub: a.sub, lat: a.lat, lon: a.lon }); } return; }
  if (a.t === 'place') { A.map.flyTo({ center: [a.lon, a.lat], zoom: Math.max(A.map.getZoom(), 13) }); A.showPlace({ name: a.name, sub: a.sub, lat: a.lat, lon: a.lon }); return; }
  if (a.t === 'wx') { A.weather(a.lon, a.lat); return; }
  if (a.t === 'layer') { A.toggleLayer(a.k); return; }
}
function open() {
  body = A.page.open('Assistent', `<div class="seg" style="justify-content:space-between;align-items:center;flex-wrap:nowrap"><span class="muted" style="min-width:0">${keyMode() ? esc(PROV[S.prov].name) + ' · ' + esc(model()) : 'Kostenlos · ohne Anmeldung'}</span>
      <span style="display:flex;gap:7px;flex:none"><button class="b3" id="aiNew" style="padding:8px 12px;font-weight:700;color:var(--deep)"><span class="ms" style="font-size:19px;vertical-align:-4px">add_comment</span> Neu</button><button class="b3" id="aiSet" style="padding:8px 12px;color:var(--acc)" aria-label="Einstellungen"><span class="ms" style="font-size:20px">settings</span></button></span></div>
    <div class="aiw" id="aiList"></div>
    <div id="aiIn"><textarea id="aiQ" rows="1" placeholder="Frage stellen …"></textarea>${window.AndroidBridge && AndroidBridge.listen ? '<button class="b3" id="aiMic" aria-label="Sprechen"><span class="ms">mic</span></button>' : ''}<button class="b3 on" id="aiSend" aria-label="Senden"><span class="ms">send</span></button></div>`);
  render(true);
  const q = $('#aiQ');
  const go = () => { const t = q.value; q.value = ''; q.oninput(); send(t); };
  q.oninput = () => { q.style.height = 'auto'; q.style.height = Math.min(140, q.scrollHeight) + 'px'; };
  q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } };
  body.onclick = e => {
    const qq = e.target.closest('[data-q]'); if (qq) { send(qq.dataset.q); return; }
    if (e.target.closest('#aiSend')) { go(); return; }
    if (e.target.closest('#aiSet')) { settings(); return; }
    if (e.target.closest('#aiNew')) { chat = []; saveChat(); render(); return; }
    if (e.target.closest('#aiMic')) { listen(); return; }
    const a = e.target.closest('[data-act]'); if (a) { const [i, k] = a.dataset.act.split('|'); if (chat[+i]) doAct(chat[+i], k); }
  };
}
const plain = t => t.replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/^\s*[-*•]\s+/gm, '');
function say(t) {
  const p = plain(t);
  try { if (window.CamperBridge && CamperBridge.speak) { CamperBridge.speak(p); return; } } catch (e) {}
  try { const u = new SpeechSynthesisUtterance(p); u.lang = 'de-DE'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { toast('Vorlesen ist hier nicht möglich'); }
}
function copy(t) {
  try { if (window.AndroidBridge && AndroidBridge.copyText) { AndroidBridge.copyText(plain(t)); toast('Kopiert'); return; } } catch (e) {}
  (navigator.clipboard ? navigator.clipboard.writeText(plain(t)) : Promise.reject()).then(() => toast('Kopiert'), () => toast('Kopieren nicht möglich'));
}
function listen() {
  const mic = $('#aiMic'); if (!mic) return;
  window.naviVoiceState = st => { const m = $('#aiMic'); if (m) m.classList.toggle('on', st === 'listen'); };
  window.naviVoice = (text, err) => { const m = $('#aiMic'); if (m) m.classList.remove('on'); text = (text || '').split('\n')[0].trim(); if (text) send(text); else if (err) toast(err); };
  mic.classList.add('on');
  try { AndroidBridge.listen(); } catch (e) { mic.classList.remove('on'); toast('Spracheingabe nicht verfügbar'); }
}

// ---------- Einstellungen ----------
function settings() {
  const b = A.page.open('Assistent – Einstellungen', '', () => setTimeout(open, 0));
  let showUp = keyMode() || !!key();
  const render = () => {
    const P = PROV[S.prov];
    b.innerHTML = `<div class="box"><h3>Kostenlos (Grundausstattung)</h3>
        <p style="margin:2px 0 6px">Ohne Anmeldung und ohne Schlüssel:</p>
        <ul style="margin:0 0 4px;padding-left:20px;line-height:1.45"><li><b>Camper-Helfer:</b> antwortet sofort mit den Daten der App – Plätze, Versorgung, Wetter, Maut, Bußgeld, Notruf, Handbuch, Route.</li>
        <li><b>KI-App fragen:</b> gibt deine Frage mit Fahrzeug und Ort an deine KI-App weiter (Gemini, Claude oder ChatGPT). Die kostenlose Version der App reicht.</li></ul>
        <div class="ckrow"><button class="ck${S.ctx ? ' on' : ''}" id="aiCtx" aria-label="Ort mitgeben"><span class="ms">check</span></button><span class="tx">Ungefähren Ort mitgeben (beim Weitergeben nur der Ortsname)</span></div></div>
      <details class="box"${showUp ? ' open' : ''} id="aiUp"><summary style="font-weight:800;cursor:pointer;color:var(--deep);min-height:26px">Aufrüsten (freiwillig): eigener KI-Schlüssel</summary>
        <p style="margin:8px 0">Nur wenn du möchtest: Mit einem eigenen Schlüssel antwortet die KI direkt hier in der App und kennt die Orte auf deiner Karte. Der Anbieter rechnet die Nutzung über dein Konto ab.</p>
        <div class="seg">${Object.entries(PROV).map(([k, p]) => `<button class="b3${S.prov === k ? ' on' : ''}" data-p="${k}">${esc(p.name)}</button>`).join('')}</div>
        <div class="fld"><label for="aiModel">Modell</label><select id="aiModel">${P.models.map(([id, l]) => `<option value="${id}"${model() === id ? ' selected' : ''}>${esc(l)}</option>`).join('')}${S.model && !P.models.some(m => m[0] === S.model) ? `<option value="${esc(S.model)}" selected>${esc(S.model)}</option>` : ''}</select></div>
        <div class="fld"><label for="aiOwn">Anderes Modell (optional, Modell-ID)</label><input id="aiOwn" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.model && !P.models.some(m => m[0] === S.model) ? S.model : '')}"></div>
        <div class="fld"><label for="aiKey">Schlüssel (${esc(P.keyHint)})</label><div style="display:flex;gap:8px"><input id="aiKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.keys[S.prov] || '')}" style="flex:1"><button class="b3" id="aiEye" style="width:46px;height:46px;display:grid;place-items:center;color:var(--acc);border-radius:14px;flex:none" aria-label="Schlüssel zeigen"><span class="ms">visibility</span></button></div></div>
        <a class="osm" href="${P.keyUrl}" target="_blank" rel="noopener">Schlüssel gibt es hier: ${esc(P.keyUrl.replace('https://', ''))}</a>
        <div class="ckrow"><button class="ck${S.mode === 'key' ? ' on' : ''}" id="aiUse" aria-label="Schlüssel verwenden"><span class="ms">check</span></button><span class="tx">Schlüssel verwenden (sonst bleibt alles kostenlos)</span></div>
        ${S.keys[S.prov] ? '<div class="btns"><button class="b3 btn" id="aiDelKey"><span class="ms">delete</span>Schlüssel löschen</button></div>' : ''}
        <p class="muted">Der Schlüssel und der Verlauf bleiben nur auf diesem Handy. KI-Antworten können falsch sein – Regeln, Preise und Öffnungszeiten vor Ort prüfen.</p></details>
      <div class="btns"><button class="b3 btn on" id="aiSave"><span class="ms">check</span>Fertig</button></div>`;
  };
  const grab = () => { if (!$('#aiKey')) return; S.keys[S.prov] = $('#aiKey').value.trim(); const own = $('#aiOwn').value.trim(); S.model = own || $('#aiModel').value; if (S.model === PROV[S.prov].models[0][0]) S.model = ''; };
  render();
  b.onclick = e => {
    if (e.target.closest('summary')) { showUp = !$('#aiUp').open; return; }
    const p = e.target.closest('[data-p]'); if (p) { grab(); S.prov = p.dataset.p; S.model = ''; save(); render(); return; }
    if (e.target.closest('#aiEye')) { const k = $('#aiKey'); k.type = k.type === 'password' ? 'text' : 'password'; return; }
    if (e.target.closest('#aiCtx')) { S.ctx = !S.ctx; save(); e.target.closest('#aiCtx').classList.toggle('on', S.ctx); return; }
    if (e.target.closest('#aiUse')) { grab(); if (S.mode !== 'key' && !key()) { toast('Erst einen Schlüssel eintragen'); return; } S.mode = S.mode === 'key' ? 'free' : 'key'; save(); render(); return; }
    if (e.target.closest('#aiDelKey')) { delete S.keys[S.prov]; S.mode = 'free'; save(); render(); toast('Schlüssel gelöscht – der Assistent ist wieder kostenlos'); return; }
    if (e.target.closest('#aiSave')) { grab(); if (S.mode === 'key' && !key()) S.mode = 'free'; save(); A.page.close(); }
  };
}
A.tools.ai = open;

// ---------- schwebender Knopf auf der Karte (durchsichtig rot, verschiebbar) ----------
document.head.insertAdjacentHTML('beforeend', `<style>
#aiFab{position:fixed;z-index:4;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;color:#fff;touch-action:none;cursor:pointer;
  background:radial-gradient(circle at 35% 30%,rgba(255,138,128,.72),rgba(211,47,47,.58) 60%,rgba(154,27,27,.62));border:2px solid rgba(255,255,255,.65);
  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);box-shadow:0 4px 0 rgba(154,27,27,.45),0 8px 18px rgba(160,20,20,.32),inset 0 2px 0 rgba(255,255,255,.45)}
#aiFab .ms{font-size:31px;text-shadow:0 1px 2px rgba(0,0,0,.25)}
#aiFab.drag{opacity:.85;transform:scale(1.08)}
body:has(#sheet.open) #aiFab,body:has(#card.open) #aiFab{display:none}
</style>`);
document.body.insertAdjacentHTML('beforeend', '<button id="aiFab" aria-label="Assistent – kostenlos"><span class="ms">smart_toy</span></button>');
A.aiOpen = open;   // Aufruf aus dem „Mehr“-Knopf
(() => {
  const f = $('#aiFab'), lim = (x, y) => [Math.max(4, Math.min(innerWidth - 62, x)), Math.max(4, Math.min(innerHeight - 62, y))];   // überall hin verschiebbar
  const place = () => { const p = store.get('aiFab', null) || { x: 0, y: .42 }, [x, y] = lim(p.x * innerWidth + (p.x ? 0 : 12), p.y * innerHeight); f.style.left = x + 'px'; f.style.top = y + 'px'; };
  place(); addEventListener('resize', place);
  let d = null;
  f.addEventListener('pointerdown', e => { f.setPointerCapture(e.pointerId); const r = f.getBoundingClientRect(); d = { dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, moved: false }; });
  f.addEventListener('pointermove', e => { if (!d) return; if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9) return;
    d.moved = true; f.classList.add('drag'); const [x, y] = lim(e.clientX - d.dx, e.clientY - d.dy); f.style.left = x + 'px'; f.style.top = y + 'px'; });
  const up = () => { if (!d) return; const m = d.moved; d = null; f.classList.remove('drag');
    if (m) { const r = f.getBoundingClientRect(); store.set('aiFab', { x: r.left < 20 ? 0 : r.left / innerWidth, y: r.top / innerHeight }); }
    else open(); };
  f.addEventListener('pointerup', up); f.addEventListener('pointercancel', () => { d = null; f.classList.remove('drag'); });
})();
}
