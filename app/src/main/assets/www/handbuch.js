// Camper App – Reparatur-Handbuch: Hilfe zur Selbsthilfe bei typischen Wohnmobil-Störungen
// Allgemeine Tipps, ersetzen nicht die Bedienungsanleitung. Gas und 230 V: nur prüfen, Reparatur durch Fachbetrieb.
{
const A = window.App, { esc, store } = A;
// [id, Titel, Symbol, Warnung (oder ''), Schritte[], wann in die Werkstatt]
const H = [
 ['gas', 'Gasgeruch im Fahrzeug', 'gas_meter', 'Gefahr! Sofort handeln – nicht nach der Ursache suchen.', [
   'Gasflasche(n) sofort zudrehen.', 'Kein Feuer, nicht rauchen, keine Lichtschalter, keine Geräte ein- oder ausschalten.',
   'Fenster und Türen öffnen, Fahrzeug verlassen.', 'Bei starkem Geruch oder Unsicherheit: Feuerwehr 112 anrufen.',
   'Erst wieder öffnen, wenn ein Fachbetrieb die Anlage geprüft hat.'], 'Immer – Gasanlagen dürfen nur Fachbetriebe reparieren. Die Gasprüfung (G 607) ist alle 2 Jahre fällig.'],
 ['fridge', 'Kühlschrank kühlt nicht', 'kitchen', '', [
   'Richtige Energiequelle gewählt? 12 V läuft meist nur bei laufendem Motor, Gas nur bei offener Gasflasche, 230 V nur mit Landstrom.',
   'Fahrzeug möglichst waagerecht stellen – Absorber-Kühlschränke kühlen schief kaum (Nivellieren-Werkzeug nutzen).',
   'Lüftungsgitter außen frei? Bei Hitze Gitter-Abdeckungen abnehmen, Sonne auf der Kühlschrankseite meiden.',
   'Bei Gasbetrieb: Zündet er (Klicken)? Nach Flaschenwechsel kann Luft in der Leitung sein – mehrmals neu starten.',
   'Viel Eis im Gefrierfach abtauen, Tür nicht zu oft öffnen, nur vorgekühlte Sachen einräumen.'], 'Wenn er auf keiner Energiequelle kühlt, es nach Ammoniak riecht oder gelbe Ablagerungen hinten zu sehen sind.'],
 ['heat', 'Heizung oder Warmwasser startet nicht', 'heat', '', [
   'Gasflasche offen und nicht leer? Bei zwei Flaschen die Umschaltung prüfen.',
   'Gasregler mit Crash-Sensor: Nach einem Stoß sperrt er – Reset-Taste am Regler drücken.',
   'Aufbaubatterie geladen? Unter etwa 11 V schalten viele Heizungen ab.',
   'Kamin außen frei, im Winter Schnee wegräumen, Winterabdeckung nur bei Betrieb ohne Gas.',
   'Fehlermeldung im Bedienteil notieren, Gerät ausschalten, kurz warten und neu starten. Den Code in der Anleitung des Herstellers nachsehen.',
   'Sicherung der Heizung am Elektroblock prüfen.'], 'Wenn die Störung nach Neustart bleibt, Gas riecht oder die Heizung rußt.'],
 ['frost', 'Boiler hat Wasser abgelassen', 'ac_unit', '', [
   'Das ist meist der Frostschutz: Das Sicherheits-/Ablassventil öffnet bei niedrigen Temperaturen von selbst.',
   'Heizung einschalten, warten bis es warm ist, dann das Ventil wieder schließen (Knopf drücken bzw. Hebel umlegen).',
   'Bei Frost ohne Heizung: Wasseranlage ganz entleeren, alle Hähne in Mittelstellung offen lassen.'], 'Wenn das Ventil sich trotz Wärme nicht schließen lässt oder es tropft.'],
 ['pump', 'Wasserpumpe läuft nicht oder dauernd', 'water_pump', '', [
   'Pumpe am Bedienteil eingeschaltet? Wassertank nicht leer?', 'Sicherung der Pumpe am Elektroblock prüfen.',
   'Luft im System: alle Hähne auf warm und kalt öffnen, bis Wasser ohne Spucken kommt.',
   'Läuft die Pumpe dauernd oder springt immer wieder an: irgendwo ist es undicht oder ein Ablassventil ist offen – Boden unter Spüle, Bad und Boiler absuchen.',
   'Filter vor der Pumpe (falls vorhanden) reinigen.'], 'Wenn Wasser im Fahrzeug steht oder die Pumpe nicht mehr anläuft.'],
 ['12v', '12-Volt-Strom weg', 'battery_alert', '', [
   'Hauptschalter am Bedienteil und Batterietrennschalter prüfen.', 'Spannung der Aufbaubatterie ansehen. Lithium-Batterien schalten sich bei zu niedriger Spannung oder Kälte selbst ab.',
   'Sicherungen am Elektroblock und an der Batterie prüfen (Ersatzsicherungen mitnehmen).',
   'Laden: Landstrom anschließen, Motor laufen lassen oder Solar nutzen.'], 'Wenn Sicherungen immer wieder auslösen oder es verschmort riecht.'],
 ['230v', 'Landstrom (230 V) funktioniert nicht', 'electrical_services', 'Vorsicht 230 V: Nur Schalter und Stecker prüfen, nichts öffnen. Reparaturen nur durch Elektro-Fachkraft.', [
   'Säule prüfen: Münzen/Karte, Zeit abgelaufen, eigene Sicherung der Säule ausgelöst?',
   'FI- und Sicherungsautomat im Fahrzeug prüfen und ggf. wieder einschalten.',
   'Kabeltrommel immer ganz abrollen (sonst Überhitzung), Adapter und Stecker auf festen Sitz prüfen.',
   'Zu viele Verbraucher? Säulen haben oft nur 6–10 A – Wasserkocher und Heizung nicht gleichzeitig.'], 'Wenn der FI-Schalter sofort wieder auslöst – nicht wiederholt einschalten.'],
 ['start', 'Motor springt nicht an', 'car_crash', '', [
   'Starterbatterie leer? Licht und Radio aus, nach ein paar Minuten noch einmal versuchen.',
   'Manche Wohnmobile haben einen Notstart, der die Aufbaubatterie zuschaltet – in der Bedienungsanleitung nachsehen.',
   'Starthilfe: Erst Plus an Plus, dann Minus an Masse des leeren Fahrzeugs (nicht an den Minuspol).',
   'Wenn nichts hilft: Pannenhilfe rufen.'], 'Wenn der Motor trotz geladener Batterie nicht dreht oder Warnleuchten dauerhaft leuchten.', 'breakdown'],
 ['tyre', 'Reifenpanne', 'tire_repair', 'Sicherheit zuerst: Warnblinker, Warnweste anziehen, alle Mitfahrer hinter die Leitplanke.', [
   'Warndreieck aufstellen: innerorts etwa 50 m, Landstraße 100 m, Autobahn etwa 200 m vor dem Fahrzeug.',
   'Viele Wohnmobile haben kein Ersatzrad, sondern ein Pannenset – das reicht nur für kleine Löcher in der Lauffläche.',
   'Wohnmobile brauchen viel Luftdruck (oft 4,5 bis 5,5 bar) – Wert am Aufkleber oder in der Anleitung.',
   'Schwere Fahrzeuge nicht selbst anheben: Pannenhilfe rufen.'], 'Nach jedem Pannenset sofort in die Werkstatt.', 'breakdown'],
 ['toilet', 'Toilette: Schieber klemmt, Spülung geht nicht', 'wc', '', [
   'Schieber klemmt: Dichtung mit Dichtungsspray oder Olivenöl pflegen, Kassette regelmäßig leeren.',
   'Spülung ohne Wasser: Frischwassertank oder eigener Spültank leer? Pumpe und Sicherung prüfen.',
   'Kassette voll-Anzeige: Kassette leeren, Schwimmer abspülen.',
   'Geruch: nur passende Zusätze verwenden, Entlüftung der Kassette prüfen.'], 'Wenn die Schieberdichtung undicht ist.'],
 ['smell', 'Abwasser riecht im Fahrzeug', 'sanitizer', '', [
   'Siphons trocknen aus: in jeden Abfluss etwas Wasser laufen lassen.', 'Abwassertank leeren und mit klarem Wasser spülen.',
   'Bei längerem Stehen: Abwasserschieber schließen, Stopfen in die Abflüsse.'], ''],
 ['awning', 'Markise und Wind', 'beach_access', '', [
   'Bei aufkommendem Wind und vor dem Schlafen einfahren.', 'Bei Regen eine Seite tiefer stellen, damit das Wasser abläuft.',
   'Klemmt die Kurbel: nicht mit Gewalt drehen, Kurbel neu einstecken und Richtung prüfen.',
   'Nasse Markise später zum Trocknen wieder ausfahren.'], 'Wenn Arme verbogen sind oder das Tuch eingerissen ist.'],
 ['step', 'Trittstufe fährt nicht ein', 'stairs', '', [
   'Sicherung der Trittstufe prüfen.', 'Notbetätigung: Bei vielen Modellen lässt sie sich von Hand einschieben – Anleitung ansehen.',
   'Schmutz und Steinchen aus der Führung entfernen.'], 'Wenn der Motor brummt, aber nichts passiert.'],
 ['leak', 'Feuchtigkeit oder Wasser tropft', 'water_drop', '', [
   'Kondenswasser (Fensterrahmen, Ecken, kalte Wände) ist oft kein Leck: lüften, beim Kochen Dachluke öffnen.',
   'Tropft es nach Regen: Dachluken, Fenster, Kabeldurchführungen und Leisten prüfen, Stelle markieren und fotografieren.',
   'Notlösung: Dichtband von außen aufkleben.'], 'Bald – Feuchtigkeit im Aufbau wird schnell teuer. Die Dichtigkeitsprüfung ist meist jährlich für die Garantie nötig.']];

// Stichwörter für den Assistenten (Umlaute als ae/oe/ue/ss)
const KW = { gas: /gasgeruch|riecht nach gas|gas riecht|gas stinkt|gasleck/, fridge: /kuehlschrank|kuehlt nicht|absorber/,
  heat: /heizung|truma|warmwasser|heizt nicht|wird nicht warm/, frost: /boiler.*(leer|abgelassen|laeuft aus|tropft)|frostwaechter|frostcontrol|ablassventil/,
  pump: /wasserpumpe|pumpe|kein wasser aus|wasserhahn/, '12v': /12 ?v|aufbaubatterie|strom weg|kein strom|sicherung|licht geht nicht/,
  '230v': /230|landstrom|fi-?schalter|steckdose geht|stromsaeule|saeule geht/, start: /springt nicht an|starterbatterie|starthilfe|startet nicht/,
  tyre: /reifen|platten|plattfuss|reifenpanne|luftdruck/, toilet: /toilette.*(geht|klemmt|kaputt|spuel)|schieber|spuelung/,
  smell: /stinkt|riecht|geruch/, awning: /markise/, step: /trittstufe|stufe faehrt/, leak: /undicht|feucht|tropft|kondens|schimmel|wasser im/ };
let q = '';
function card([id, t, ic, warn, steps, shop, tool]) {
  return `<details class="box" ${q ? 'open' : ''}><summary style="display:flex;align-items:center;gap:10px;font-weight:800;cursor:pointer;color:var(--deep);min-height:30px"><span class="ms" style="color:var(--acc)">${ic}</span>${esc(t)}</summary>
    ${warn ? `<p class="tag2 red" style="display:block;font-size:13.5px;padding:8px 11px;margin:10px 0 4px;line-height:1.35">${esc(warn)}</p>` : ''}
    <ol style="margin:8px 0 4px 0;padding-left:20px;line-height:1.45">${steps.map(s => `<li style="margin:4px 0">${esc(s)}</li>`).join('')}</ol>
    ${shop ? `<p style="margin:8px 0 2px"><b>Werkstatt:</b> ${esc(shop)}</p>` : ''}
    ${tool ? `<div class="btns"><button class="b3 btn" data-tool="${tool}"><span class="ms">support_agent</span>Pannenhilfe-Nummern</button></div>` : ''}</details>`;
}
function list() {
  const s = q.toLowerCase();
  const l = H.filter(h => !s || (h[1] + ' ' + h[3] + ' ' + h[4].join(' ')).toLowerCase().includes(s));
  return l.map(card).join('') || '<p class="muted">Nichts gefunden – anderes Wort versuchen.</p>';
}
function open(init) {
  q = typeof init === 'string' ? init : '';
  const body = A.page.open('Reparatur-Handbuch', `<div class="fld"><label for="hbQ">Problem suchen</label><input id="hbQ" placeholder="z. B. Kühlschrank, Pumpe, Sicherung" value="${esc(q)}"></div>
    <div id="hbList">${list()}</div>
    <p class="muted">Allgemeine Hilfe zur Selbsthilfe, ersetzt nicht die Bedienungsanleitung deines Fahrzeugs und der Geräte. Gas- und 230-V-Anlagen nur von Fachbetrieben reparieren lassen.</p>`);
  body.oninput = e => { if (e.target.id === 'hbQ') { q = e.target.value.trim(); A.$('#hbList').innerHTML = list(); } };
  body.onclick = e => { const t = e.target.closest('[data-tool]'); if (t && A.tools[t.dataset.tool]) A.tools[t.dataset.tool](); };
}
A.manual = { find: n => H.filter(h => KW[h[0]] && KW[h[0]].test(n)).map(([id, t, ic, warn, steps, shop, tool]) => ({ id, t, ic, warn, steps, shop, tool })), open };
A.tools.manual = open;
}
