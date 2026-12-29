// Camper App – „Was die App kann“ (Reise → Daten): alle Funktionen auf einer Seite, neue mit „Neu“ markiert.
// Gleicher Inhalt wie die Info-Mail für Tester. Bei neuen Funktionen hier ergänzen und NEU_SEIT anpassen.
(() => {
const A = window.App, { esc } = A;
const NEU_SEIT = '1.0.31';
// [Name, Beschreibung, wo zu finden, neu?]
const S = [
  ['map', 'Karte & Bedienung', [
    ['Große Karte mit Ebenen', 'Plätze, Ziele und Versorgung als Ebenen, beliebig kombinierbar. Kostenlose Karten (Standard, Hell, Dunkel, Topografisch, Satellit) mit deutschen Namen. Die Symbole sind in der Übersicht groß und werden beim Hineinzoomen kleiner', 'Mehr → Karten'],
    ['Schwebende Knöpfe', 'Standort mit Kompass und „Mehr“ (Suche, Beste Plätze, Karten, Liste, Fadenkreuz, Assistent, Einstellungen); alle Knöpfe frei verschiebbar, untere Leiste per Anfasser wegschieben, Karte mit zwei Fingern drehen', 'rechts auf der Karte', 1],
    ['Suche mit Gedächtnis und Sprache', 'Orte und Adressen; zeigt sofort die letzten Suchen und deine eigenen Plätze; Mikrofon für Sprachsuche', 'Mehr → Suche', 1],
    ['Schnellfilter und Umkreis', 'Oben Stellplätze, Camping, Mit Strom, bis 15 €; Plätze im Umkreis von 10, 30 oder 50 km, gefiltert nach Leistungen', 'oben auf der Karte, Einstellungen', 1],
    ['Fadenkreuz und Liste', 'Fadenkreuz zeigt, was unter der Kartenmitte liegt; Liste sortiert alles nach Entfernung (bei mir, Kartenmitte oder anderer Ort); lange drücken setzt einen Punkt', 'Mehr → Fadenkreuz / Liste'],
    ['Nachtmodus', 'Nach Sonnenuntergang wird die Karte dunkler (automatisch, immer oder aus)', 'Einstellungen', 1],
  ]],
  ['rv_hookup', 'Plätze', [
    ['Stell-, Camping- und Parkplätze', 'Ganz Europa aus OpenStreetMap, mit Preis-Abzeichen (gratis/kostenpflichtig), Rastplätze und Autohöfe', 'Plätze'],
    ['Ort-Karte', 'Strom, Wasser, Entsorgung, WC und Dusche auf einen Blick (blau = ja, rot = nein, blass = keine Angabe), Preis, Entfernung; mit ‹ › oder Wischen zum nächsten Platz', 'Platz antippen', 1],
    ['Platz-Check', 'Ein Knopf, vier Ampeln: Zufahrt der letzten 3 km für dein Fahrzeug (Gewicht, Höhe, Breite, Verbote, enge Wege, Steigung), Wetter in der Nacht mit Unwetterwarnungen, Gelände (Hanglage) und Lärm', 'Ort-Karte', 1],
    ['Beste Plätze für heute', 'Die 3 besten Übernachtungsplätze in der Nähe mit Begründung', 'Plätze → Übernachten oder Mehr', 1],
    ['Preise', 'Eigener Preis in der Ort-Karte (pro Nacht, kostenlos, Strom €/kWh, mit Datum); sonst der Preis aus OpenStreetMap, bei deinen Listen aus dem Text oder von einem OpenStreetMap-Platz daneben (mit Ausstattung). Woher der Preis kommt, steht immer dabei; er zählt für „bis 15 €“, Vergleichen und Beste Plätze', 'Ort-Karte → Preis eintragen', 1],
    ['Vergleich', 'Bis zu 4 Plätze nebeneinander: Entfernung, Preis, Leistungen, auf Wunsch Lärm-Check; das Beste je Zeile blau', 'Ort-Karte → Vergleichen', 1],
    ['Rund um den Ort', 'Bilder (Wikipedia, Wikimedia, OpenStreetMap), Luftbild, Lärm-Check (Autobahn, Bahn, Flughafen in der Nähe), Sehenswertes, Öffnen in park4night oder Search for Sites', 'Ort-Karte → Fotos, Details & mehr', 1],
    ['Ortsgeschichten', '„Erzähl mir was“: Reiseführer (Wikivoyage), Geschichte und Sehenswertes (Wikipedia), alte Sagen (Wikisource) und „Wussten Sie schon?“ (Wikidata) zum Ort, zum Lesen und Vorlesen, immer mit Quelle', 'Ort-Karte → Ortsgeschichten', 1],
    ['Netz & Starlink', 'Wie gut ist das Netz am Platz? Deine eigenen Messungen (die Android-App misst unterwegs im Navi mit), eigene Bewertung und eine Starlink-Schätzung: freie Sicht nach Norden über Gelände, Bäume und Gebäude', 'Ort-Karte → Fotos, Details & mehr → Netz & Starlink', 1],
    ['Gassi-Runde', 'Rundweg ab dem Platz für 20, 40 oder 60 Minuten durchs Grüne: Anteil im Grünen und abseits der Straße, Schatten, Wasserstellen, Mülleimer, Kotbeutel-Spender und Hundewiesen; warnt vor Abschnitten an Hauptstraßen', 'Ort-Karte → Fotos, Details & mehr → Gassi-Runde', 1],
    ['Meine Plätze', 'Eigene Plätze eintragen, bewerten, mit Fotos', 'Plätze → Eigene Plätze'],
    ['Platzlisten einlesen', 'TomTom (OV2), Garmin (CSV), GPX, KML/KMZ und ZIP; je Liste Farbe und Symbol, doppelte Plätze werden zusammengefasst', 'Meine Plätze', 1],
  ]],
  ['explore', 'Entdecken', [
    ['Freizeit, Kultur und Natur', 'Sehenswürdigkeiten, Museen, Burgen, Zoos, Bäder, Badeseen, Hundestrände, Angelplätze, Rad- und Wanderwege, Wikipedia in der Nähe', 'Entdecken'],
    ['Versorgung', 'Restaurants, Einkaufen, LPG, Gasflaschen-Tausch, Werkstätten, Ladestationen, Frischwasser, Entsorgung, Toiletten', 'Entdecken → Versorgung'],
    ['Höhen & Gewichte', 'Durchfahrtshöhen und Gewichtsgrenzen auf der Karte, rot, wenn dein Fahrzeug nicht passt', 'Entdecken → Für dein Fahrzeug', 1],
    ['Günstig tanken', 'Spritpreise in Deutschland, nur mit eigenem kostenlosem Tankerkönig-Schlüssel', 'Entdecken → Für dein Fahrzeug', 1],
  ]],
  ['navigation', 'Navi', [
    ['Navigation fürs Wohnmobil', 'Route nach deinen Fahrzeugmaßen (Höhe, Breite, Länge, Gewicht), Sprachansagen, Verkehrsmeldungen, Maut und Fähren meiden, GPX-Routen', 'Navi in der unteren Leiste'],
    ['Warnungen unterwegs', 'Hindernis voraus mit Umfahrungsangebot, Engstellen, Glättegefahr entlang der Route, Stau-Umfahrung mit Rückfrage (ja/nein per Sprache), Tempolimit nach Gewicht, Hinweise an der Grenze, Parken am Ziel'],
    ['Panorama-Regler', 'Schieberegler von „Schnell ans Ziel“ bis „Maximales Urlaubsgefühl“: lieber Landstraße statt Autobahn, längere Autobahn-Baustellen werden umfahren; zeigt Autobahn-Anteil und schöne Straßen auf der Strecke. Fahrzeugmaße gelten immer', 'Navi → Route → Regler unter der Fahrzeit', 1],
    ['Netz unterwegs messen', 'Die Android-App merkt sich während der Fahrt Netzart (2G bis 5G) und Empfang – nur auf dem Handy; auf Wunsch als Netz-Karte', 'Navi → Einstellungen → Ansagen & Töne', 1],
    ['Ortsgeschichten unterwegs', 'Erzählt während der Fahrt etwa alle 15, 30 oder 60 Minuten von Burgen, Orten und Sagen an der Strecke – nie kurz vor einer Abbiegung; auch per Sprache „Erzähl mir was“', 'Navi → Einstellungen → Ansagen & Töne', 1],
    ['Sprachbefehle', 'Zum Beispiel „Wann sind wir da?“, „Wie lange noch?“, „Erzähl mir was“, „Panne“, Radio und Lautstärke'],
    ['Unterwegs finden', 'Tanken, Gas, Einkaufen, Sehenswertes, Stell- und Campingplätze entlang der Route'],
  ]],
  ['luggage', 'Reise', [
    ['Planen', 'Fahrzeugprofile (gelten für Karte und Navi), Wunschliste, Saison-Kalender mit Schulferien und Feiertagen', 'Reise → Planen'],
    ['Wetter', 'Ausführlich mit Warnungen, Regenradar, Wetter an jedem Ort der Karte, Tipps für Camper', 'Reise → Wetter'],
    ['Autarkie-Rechner', 'Wie lange reichen Wasser, Abwasser, Toilette, Gas und Batterie? Dazu die nächste Ver- und Entsorgung, Wasserstelle und Gas', 'Reise → Unterwegs', 1],
    ['Unterwegs', 'Packliste, Abfahrts-Checkliste, Nivellieren, Reisetagebuch, Sprachhilfe, Reparatur-Handbuch', 'Reise → Unterwegs'],
    ['Rechner & Erinnerungen', 'TÜV & Wartung, Bußgeldrechner, Maut & Vignetten, Solar & Batterie', 'Reise → Rechner & Erinnerungen'],
  ]],
  ['emergency', 'Notfall', [
    ['Hilfe in der Nähe', 'Krankenhäuser, Apotheken, Polizei', 'Notfall'],
    ['Panne – Hilfe holen', 'Wo stehst du: Autobahn, Fahrtrichtung, zwischen welchen Anschlussstellen, Kilometer. Pannen-Zettel mit GPS und Fahrzeugmaßen per SMS, WhatsApp oder groß zum Vorlesen; Pannendienst anrufen, Abschleppdienste und LKW-/Wohnmobil-Werkstätten in der Nähe. Auch im Navi und per Sprache „Panne“', 'Notfall → Panne', 1],
    ['Vorsorge', 'Notrufnummern aller Länder, Pannendienste, Notfallprofil, QR-Notfallkarte', 'Notfall → Vorsorge'],
  ]],
  ['smart_toy', 'Assistent', [
    ['Camper-Helfer', 'Der rote Knopf beantwortet Fragen wie „Kostenloser Stellplatz in der Nähe“, „Wo kann ich entsorgen?“, Wetter, Maut, Bußgelder oder Pannenhilfe – kostenlos, ohne Anmeldung', 'Mehr → Assistent'],
  ]],
  ['shield', 'Daten & Einstellungen', [
    ['Alles an einer Stelle', 'Fahrzeug, Umkreis, Leistungen, Filter, Kartenart, Nachtmodus, Ort-Karte immer aufgeklappt, Knöpfe zurücksetzen', 'Reise → Daten → Einstellungen', 1],
    ['Sprache der App', 'Deutsch, Englisch, Niederländisch, Französisch, Dänisch, Italienisch, Schwedisch, Norwegisch, Spanisch, Portugiesisch, Finnisch, Kroatisch, Polnisch, Tschechisch oder Russisch, beim ersten Start gewählt – Oberfläche, Ansagen, Ortsnamen auf der Karte, Wikipedia und Ortsgeschichten in dieser Sprache', 'Einstellungen → Sprache', 1],
    ['Sicherung', 'Alle Daten in eine Datei (Google Drive oder Downloads) und auf einem neuen Handy zurückholen', 'Reise → Daten → Sicherung', 1],
    ['Eigene Schlüssel (freiwillig)', 'Mehr Karten und scharfes Luftbild (MapTiler, Mapy.com), Spritpreise (Tankerkönig), Straßenansicht-Fotos (Mapillary) – nur wer möchte', 'Einstellungen → Eigene Schlüssel', 1],
    ['Kostenlos und ohne Anmeldung', 'Keine Werbung, kein Konto, kein eigener Server. Deine Daten bleiben auf deinem Handy', 'Einstellungen → Quellen & Rechtliches'],
  ]],
];

A.tools.about = () => {
  const neu = S.flatMap(([, , it]) => it.filter(x => x[3]).map(x => x[0]));
  A.page.open('Was die App kann', `<div class="abt">
    <div class="box"><p>Die Camper App bündelt, was du unterwegs brauchst: Plätze, Navi, Wetter, Rechner und Notfallhilfe – kostenlos,
      ohne Anmeldung und ohne Werbung. <b>Neu</b> markiert, was seit Version ${NEU_SEIT} dazugekommen ist.</p>
      <p class="muted">Neu: ${neu.map(esc).join(' · ')}</p></div>
    ${S.map(([ic, t, it]) => `<div class="box"><h3><span class="ms">${ic}</span>${esc(t)}</h3><ul>${it.map(([n, d, wo, nu]) =>
      `<li><b>${esc(n)}</b>${nu ? '<span class="neu">Neu</span>' : ''}<br>${esc(d)}${wo ? `<small><span class="ms">arrow_forward</span>${esc(wo)}</small>` : ''}</li>`).join('')}</ul></div>`).join('')}
    <p class="muted" style="text-align:center">Camper App${A.VER ? ' ' + esc(A.VER) : ''}</p></div>
  <style>.abt h3{display:flex;align-items:center;gap:8px;margin:0 0 6px}.abt h3 .ms{color:var(--acc)}
  .abt ul{list-style:none;margin:0;padding:0}.abt li{padding:9px 0;border-top:1px solid rgba(21,93,166,.12);line-height:1.4}
  .abt li:first-child{border-top:0}.abt li small{display:flex;align-items:center;gap:4px;margin-top:3px;color:var(--sub);font-size:12.5px}
  .abt li small .ms{font-size:15px}.abt .neu{display:inline-block;margin-left:8px;padding:1px 8px;border-radius:9px;background:#1F7FDB;color:#fff;font-size:11.5px;font-weight:800;vertical-align:1px}</style>`);
};
})();
