// Camper App – eigene Zugangsschlüssel (freiwillig)
// Die App läuft komplett ohne Schlüssel. Wer mehr möchte, legt sich selbst kostenlose Schlüssel an und trägt sie hier ein:
//  • MapTiler: weitere Karten und ein scharfes Luftbild (gilt auch im Navi-Teil)
//  • Mapy.com: Karten Mapy.com, Tourist, Winter, Luftbild mit Namen
//  • Tankerkönig: Spritpreise an den Tankstellen in Deutschland, „Günstig tanken“ (gilt auch im Navi-Teil)
//  • Mapillary: Straßenansicht-Fotos in der Ort-Karte und als Ebene
// MapTiler und Tankerkönig stehen in den Navi-Einstellungen (localStorage „navSettings“), damit es nur eine Stelle gibt;
// Mapy.com und Mapillary in „camper.keys“. Nichts davon verlässt das Handy, außer als Teil der Anfrage an den jeweiligen Dienst.
(() => {
const A = window.App, { esc, toast } = A;
const NAV = 'navSettings', OWN = 'camper.keys';
const read = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };
const write = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); return true; } catch (e) { return false; } };
const L = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
const F = [
  { k: 'mtKey', at: NAV, n: 'MapTiler', ic: 'map', what: 'Mehr Karten (Straßenkarte, Outdoor, Topografisch, OpenStreetMap) und ein scharfes Luftbild bei „Luftbild“ in der Ort-Karte. Gilt auch im Navi-Teil.',
    how: `Konto bei ${L('https://cloud.maptiler.com/account/keys/', 'cloud.maptiler.com')} anlegen (kostenloser Tarif) → „API keys“ → Schlüssel kopieren.` },
  { k: 'myKey', at: OWN, n: 'Mapy.com', ic: 'directions_walk', what: 'Karten Mapy.com, Tourist (Wander- und Radwege), Winter (Loipen und Pisten) und Luftbild mit Namen.',
    how: `Konto bei ${L('https://developer.mapy.com/', 'developer.mapy.com')} anlegen → Projekt anlegen → API-Schlüssel kopieren.` },
  { k: 'tkKey', at: NAV, n: 'Tankerkönig', ic: 'local_gas_station', what: 'Aktuelle Spritpreise an den Tankstellen in Deutschland und „Günstig tanken“ (Entdecken → Für dein Fahrzeug). Gilt auch im Navi-Teil.',
    how: `Schlüssel bei ${L('https://onboarding.tankerkoenig.de/', 'onboarding.tankerkoenig.de')} anfordern – er kommt per E-Mail.` },
  { k: 'mlKey', at: OWN, n: 'Mapillary', ic: 'streetview', what: 'Straßenansicht-Fotos der Zufahrt in der Ort-Karte und die Ebene „Straßenansicht-Fotos“.',
    how: `Bei ${L('https://www.mapillary.com/dashboard/developers', 'mapillary.com/dashboard/developers')} anmelden → „Register application“ → den „Client Token“ (beginnt mit MLY|) kopieren.` },
];
const val = f => String(read(f.at)[f.k] || '').trim();

function open(focus) {
  const body = A.page.open('Eigene Schlüssel', `<div class="box keyp">
    <p>Die Camper App braucht <b>keine</b> Schlüssel – alles Wichtige läuft frei und ohne Anmeldung. Mit einem eigenen,
    kostenlosen Schlüssel kommen weitere Karten und Dienste dazu. Die Schlüssel bleiben auf deinem Handy und gehen nur an den jeweiligen Dienst.</p>
    ${F.map(f => `<div class="kf"><h3><span class="ms">${f.ic}</span>${esc(f.n)}<span class="kst${val(f) ? ' on' : ''}">${val(f) ? 'eingetragen' : 'aus'}</span></h3>
      <p class="muted">${f.what}</p>
      <input type="text" data-key="${f.k}" value="${esc(val(f))}" placeholder="Schlüssel einfügen" autocomplete="off" spellcheck="false" autocapitalize="off">
      <p class="muted sm">${f.how}</p></div>`).join('')}
    <div class="btns"><button class="b3 btn on" data-ksave><span class="ms">save</span>Speichern</button><button class="b3 btn" data-kdiag><span class="ms">network_check</span>Prüfen</button></div>
    <p class="muted sm">Nach dem Speichern lädt die Karte kurz neu. „Prüfen“ zeigt, ob die Dienste die Schlüssel annehmen. Ein Feld leeren und speichern schaltet den Dienst wieder ab.
    Für die Nutzung gelten die Bedingungen des jeweiligen Anbieters.</p></div>
  <style>.keyp .kf{margin:14px 0 4px;padding-top:12px;border-top:1px solid rgba(21,93,166,.14)}
  .keyp h3{display:flex;align-items:center;gap:8px;margin:0 0 4px}.keyp h3 .ms{color:var(--acc)}
  .keyp .kst{margin-left:auto;font-size:12px;font-weight:800;padding:2px 9px;border-radius:10px;background:#e3eef9;color:var(--sub)}
  .keyp .kst.on{background:#1F7FDB;color:#fff}
  .keyp input{width:100%;box-sizing:border-box;margin:8px 0 2px;padding:11px 12px;border-radius:12px;border:1px solid #bcd6ef;background:#fff;font-size:15px;font-family:monospace}
  .keyp .sm{font-size:12.5px}.keyp a{color:var(--acc)}</style>`);
  if (focus) { const i = body.querySelector(`[data-key="${focus}"]`); if (i) setTimeout(() => { i.scrollIntoView({ block: 'center' }); i.focus(); }, 250); }
  body.onclick = e => {
    if (e.target.closest('[data-kdiag]')) { A.page.close(); A.mapPicker(); setTimeout(() => { const b = document.querySelector('#card [data-diag]'); if (b) b.click(); }, 150); return; }
    if (!e.target.closest('[data-ksave]')) return;
    const nav = read(NAV), own = read(OWN); let changed = false;
    body.querySelectorAll('[data-key]').forEach(i => {
      const f = F.find(x => x.k === i.dataset.key), v = i.value.trim().replace(/\s+/g, ''), o = f.at === NAV ? nav : own;
      if (String(o[f.k] || '') !== v) { changed = true; if (v) o[f.k] = v; else if (f.at === NAV) o[f.k] = ''; else delete o[f.k]; }
    });
    if (!changed) { toast('Nichts geändert', 1600); return; }
    if (!write(NAV, nav) || !write(OWN, own)) { toast('Speichern nicht möglich'); return; }
    toast('Gespeichert – die Karte lädt neu …', 1800);
    setTimeout(() => location.reload(), 900);
  };
}
A.tools.keys = open;
})();
