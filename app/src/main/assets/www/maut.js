// Camper App – Maut & Vignetten: was das aktive Fahrzeug je Land braucht, Vignettenpreise 2026 (bis 3,5 t)
// Preise: ASFINAG/DARS/ADAC-Angaben für 2026 (Pkw/Kfz bis 3,5 t). Ohne Gewähr – vor der Reise beim Betreiber prüfen.
{
const A = window.App, { esc, store } = A;
// [Code, Name, bis 3,5 t, über 3,5 t, Vignetten bis 3,5 t: [[Dauer, Preis, Währung]], offizielle Seite]
const C = [
 ['DE', 'Deutschland', 'Keine Maut für Wohnmobile.', 'Keine Maut: Die Lkw-Maut gilt nicht für privat genutzte Wohnmobile.', [], ''],
 ['AT', 'Österreich', 'Vignette für Autobahnen und Schnellstraßen (digital oder zum Kleben). Extra Streckenmaut z. B. Brenner, Tauern, Arlberg, Karawanken.', 'Keine Vignette – GO-Box Pflicht. Maut je Kilometer nach Achsen und Emissionsklasse; GO-Box vor der ersten Autobahn besorgen.', [['1 Tag', 9.60, '€'], ['10 Tage', 12.80, '€'], ['2 Monate', 32.00, '€'], ['1 Jahr', 106.80, '€']], 'https://www.asfinag.at'],
 ['CH', 'Schweiz', 'Jahresvignette (E-Vignette) für Autobahnen.', 'Keine Vignette – Pauschale Schwerverkehrsabgabe (PSVA) für jeden Tag im Land, auf allen Straßen und auch wenn das Wohnmobil nur steht. Bezahlen über die Via-App bzw. das Via-Portal.', [['1 Jahr', 40, 'CHF']], 'https://via.admin.ch'],
 ['SI', 'Slowenien', 'E-Vignette (Klasse 2A) für Autobahnen; Karawankentunnel extra.', 'Keine Vignette – elektronische Maut DarsGo mit Gerät im Fahrzeug.', [['1 Woche', 16.00, '€'], ['1 Monat', 32.00, '€'], ['1 Jahr', 117.50, '€']], 'https://evinjeta.dars.si'],
 ['CZ', 'Tschechien', 'Digitale Vignette für Autobahnen.', 'Keine Vignette – streckenabhängige elektronische Maut mit Gerät (Registrierung vorab).', [['1 Tag', 230, 'CZK'], ['10 Tage', 300, 'CZK'], ['30 Tage', 480, 'CZK'], ['1 Jahr', 2570, 'CZK']], 'https://edalnice.cz'],
 ['SK', 'Slowakei', 'Digitale Vignette (E-Známka) für Autobahnen.', 'Keine Vignette – streckenabhängige elektronische Maut mit Gerät.', [], 'https://eznamka.sk'],
 ['HU', 'Ungarn', 'E-Vignette (Kategorie D1).', 'Keine Vignette – streckenabhängige Maut HU-GO.', [['1 Tag', 5550, 'HUF'], ['10 Tage', 6900, 'HUF'], ['1 Monat', 11170, 'HUF'], ['1 Jahr', 61760, 'HUF']], ''],
 ['RO', 'Rumänien', 'E-Vignette (Rovinieta).', 'E-Vignette (Rovinieta) in der Gewichtsklasse über 3,5 t.', [], ''],
 ['BG', 'Bulgarien', 'E-Vignette.', 'Streckenabhängige Maut statt Vignette.', [], ''],
 ['FR', 'Frankreich', 'Maut an Mautstellen (Péage). Bis 3 m Höhe Klasse 2, ab 3 m Höhe Klasse 3 (deutlich teurer). In vielen Städten Crit’Air-Umweltplakette nötig.', 'Maut an Mautstellen (Péage), Klasse 3 (deutlich teurer als Pkw). In vielen Städten Crit’Air-Umweltplakette nötig.', [], ''],
 ['IT', 'Italien', 'Maut an Mautstellen (Autostrada); Klasse nach Achsen und Höhe an der Vorderachse. Innenstädte oft mit Fahrverbot (ZTL).', 'Maut an Mautstellen (Autostrada); Klasse nach Achsen und Höhe an der Vorderachse. Innenstädte oft mit Fahrverbot (ZTL).', [], ''],
 ['ES', 'Spanien', 'Einzelne Autobahnen mautpflichtig (Autopista de peaje).', 'Einzelne Autobahnen mautpflichtig (Autopista de peaje), höhere Klasse.', [], ''],
 ['PT', 'Portugal', 'Maut, teils nur elektronisch (Kennzeichenerfassung) – vorher registrieren oder Via-Verde-Gerät.', 'Maut, teils nur elektronisch (Kennzeichenerfassung) – vorher registrieren oder Via-Verde-Gerät; höhere Klasse.', [], ''],
 ['HR', 'Kroatien', 'Maut auf den Autobahnen.', 'Maut auf den Autobahnen, höhere Klasse.', [], ''],
 ['PL', 'Polen', 'Maut auf einigen Autobahnabschnitten (A1, A2, A4), teils über die e-TOLL-App.', 'Elektronische Maut e-TOLL auf vielen Autobahnen und Schnellstraßen (Gerät oder App).', [], ''],
 ['GR', 'Griechenland', 'Maut an Mautstellen.', 'Maut an Mautstellen, höhere Klasse.', [], ''],
 ['DK', 'Dänemark', 'Brückenmaut Storebælt und Øresund.', 'Brückenmaut Storebælt und Øresund (höherer Tarif nach Länge).', [], ''],
 ['SE', 'Schweden', 'Øresundbrücke mit Maut; City-Maut Stockholm und Göteborg (automatisch per Kennzeichen).', 'Øresundbrücke mit Maut; City-Maut Stockholm und Göteborg (automatisch per Kennzeichen).', [], ''],
 ['NO', 'Norwegen', 'Automatische Maut per Kennzeichen (AutoPASS) – vorher Konto anlegen, sonst Rechnung per Post.', 'Automatische Maut per Kennzeichen (AutoPASS), über 3,5 t höherer Tarif – vorher Konto anlegen.', [], 'https://www.autopass.no'],
 ['GB', 'Großbritannien', 'Dartford Crossing online bezahlen (Dart Charge); London: ULEZ und Congestion Charge.', 'Dartford Crossing online bezahlen (Dart Charge); London: ULEZ und Congestion Charge.', [], '']];

let S = Object.assign({ pick: ['AT', 'CH'], dur: {}, view: null }, store.get('toll', {}));
const save = () => store.set('toll', S);
const veh = () => (A.vehicle ? A.vehicle() : { name: 'Fahrzeug', weight: 3.5, height: 3 });
const heavy = () => S.view != null ? S.view === 'big' : (veh().weight || 0) > 3.5;
const fmt = (v, cur) => (cur === '€' ? v.toFixed(2).replace('.', ',') : Math.round(v).toLocaleString(I18N.loc)) + ' ' + cur;

function summary() {
  const big = heavy(), rows = [], sums = {};
  S.pick.forEach(code => {
    const c = C.find(x => x[0] === code); if (!c) return;
    const opts = big ? [] : c[4];
    let line = big ? c[3] : c[2];
    if (opts.length) {
      const i = Math.min(S.dur[code] ?? 0, opts.length - 1), [d, p, cur] = opts[i];
      sums[cur] = (sums[cur] || 0) + p;
      line = `<div class="seg" style="margin:4px 0">${opts.map(([dd, pp, cc], k) => `<button class="b3${k === i ? ' on' : ''}" data-dur="${code}|${k}">${dd} · ${fmt(pp, cc)}</button>`).join('')}</div>`;
    }
    rows.push(`<div class="ckrow" style="align-items:flex-start"><b style="min-width:7.5em">${esc(c[1])}</b><div style="flex:1">${line}</div></div>`);
  });
  const total = Object.entries(sums).map(([cur, v]) => fmt(v, cur)).join(' + ');
  return rows.join('') + (total ? `<p style="font-weight:800;color:var(--deep);margin:10px 0 0">Vignetten zusammen: ${total}</p>` : '');
}
function open() {
  const v = veh(), body = A.page.open('Maut & Vignetten', '');
  const render = () => {
    const big = heavy();
    body.innerHTML = `<div class="box"><h3>Dein Fahrzeug</h3><p style="margin:2px 0">${esc(v.name)} · ${String(v.weight).replace('.', ',')} t · ${Number(v.height || 0).toFixed(2).replace('.', ',')} m hoch</p>
      <div class="seg"><button class="b3${!big ? ' on' : ''}" data-v="small">Regeln bis 3,5 t</button><button class="b3${big ? ' on' : ''}" data-v="big">Regeln über 3,5 t</button></div>
      ${big ? '<p class="muted">Über 3,5 t gibt es in vielen Ländern keine Vignette, sondern eine Maut nach Strecke (Gerät im Fahrzeug) – unten je Land.</p>' : ''}</div>
      <div class="box"><h3>Meine Reise</h3><div class="chipsel" id="tPick">${C.filter(c => c[0] !== 'DE').map(c => `<button data-p="${c[0]}" class="${S.pick.includes(c[0]) ? 'on' : ''}">${esc(c[1])}</button>`).join('')}</div>
        <div style="margin-top:10px">${S.pick.length ? summary() : '<p class="muted">Länder antippen, durch die du fährst.</p>'}</div></div>
      <h3>Alle Länder</h3>` + C.map(c => `<details class="box"><summary style="font-weight:800;cursor:pointer;color:var(--deep);min-height:26px">${esc(c[1])}</summary>
        <p style="margin:8px 0 4px">${esc(big ? c[3] : c[2])}</p>
        ${!big && c[4].length ? `<p class="muted" style="margin:4px 0">${c[4].map(([d, p, cur]) => `${d}: ${fmt(p, cur)}`).join(' · ')}</p>` : ''}
        ${c[5] ? `<a class="osm" href="${c[5]}" target="_blank" rel="noopener">Offizielle Seite: ${esc(c[5].replace('https://', ''))}</a>` : ''}</details>`).join('') +
      `<p class="muted">Allgemeine Regeln und Preise für 2026 (Kfz bis 3,5 t). Ohne Gewähr – vor der Reise beim Betreiber prüfen. Die Navigation zeigt zusätzlich Hinweise für die Länder auf deiner Route.</p>`;
  };
  render();
  body.onclick = e => {
    const vv = e.target.closest('[data-v]'); if (vv) { S.view = vv.dataset.v; save(); render(); return; }
    const p = e.target.closest('#tPick [data-p]'); if (p) { const c = p.dataset.p; S.pick = S.pick.includes(c) ? S.pick.filter(x => x !== c) : [...S.pick, c]; save(); render(); return; }
    const d = e.target.closest('[data-dur]'); if (d) { const [c, k] = d.dataset.dur.split('|'); S.dur[c] = +k; save(); render(); }
  };
}
A.toll = { info: code => { const c = C.find(x => x[0] === code); return c && { code, name: c[1], small: c[2], big: c[3], vign: c[4], url: c[5] }; }, fmt };
A.tools.toll = open;
}
