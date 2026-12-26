// Camper App – „Datenschutz & Quellen“ für die Karte und alle Werkzeuge (der Navi-Teil hat seine eigene Seite in den Einstellungen).
// Herausgeber und Kontakt kommen aus navi/config.js (NAVI_OWNER, NAVI_CONTACT, NAVI_AUTHORITY).
(() => {
const A = window.App, { esc } = A;
const L = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
function open() {
  const owner = (window.NAVI_OWNER || '').trim(), contact = (window.NAVI_CONTACT || '').trim(), auth = (window.NAVI_AUTHORITY || '').trim();
  const ov = ['overpass-api.de', 'overpass.private.coffee', 'overpass.openstreetmap.fr'];
  A.page.open('Datenschutz & Quellen', `<div class="box legal">
  ${owner ? `<h3>Herausgeber und Verantwortlicher</h3><p>${esc(owner)}${contact ? `<br>E-Mail: ${L('mailto:' + contact, esc(contact))}` : ''}</p>
  <p>Die Camper App ist ein privates Projekt, unentgeltlich und ohne kommerzielle Absicht.</p>` : ''}
  <h3>Datenschutz</h3>
  <p>Die Camper App hat keinen eigenen Server, kein Benutzerkonto, keine Werbung, kein Tracking und keine Cookies. Der Herausgeber erhält keine Daten von dir.</p>
  <p>Die Web-Version für iPhone und Browser liegt bei GitHub Pages (GitHub Inc., USA); beim Öffnen sieht GitHub technisch deine IP-Adresse. Die Android-App lädt von dort nichts.</p>
  <p><b>Nur auf deinem Handy gespeichert:</b> Fahrzeuge, Einstellungen, eigene Plätze mit Fotos und Bewertungen, Reisetagebuch mit Fotos, Pack- und Checklisten, Wunschliste, eigene Notrufnummern, das Notfallprofil, eingelesene Platzlisten, der Verlauf des Assistenten und – nur wenn du welche einträgst – eigene Schlüssel (KI, Karten, Spritpreise, Straßenansicht). Eine Sicherung landet nur dort, wo du sie im Teilen-Menü bzw. in Downloads ablegst. Du löschst alles, indem du die App-Daten löschst oder die App deinstallierst.</p>
  <p>Dein Standort wird auf dem Gerät verwendet. An einen Dienst geht nur, was für die jeweilige Funktion nötig ist – zum Beispiel der Kartenausschnitt für die Suche nach Plätzen oder der ungefähre Ort fürs Wetter. Dabei sehen die Dienste technisch deine IP-Adresse und die Anfrage:</p>
  <ul>
    <li>Karten: OpenFreeMap; je nach Auswahl basemap.de des Bundesamts für Kartographie und Geodäsie (BKG, Deutschland), VersaTiles (Deutschland), OpenTopoMap, das Satellitenbild von EOX IT Services (Österreich), mit eigenem Schlüssel auch MapTiler (Schweiz) oder Mapy.com (Seznam.cz, Tschechien)</li>
    <li>Nur mit eigenem Schlüssel: Spritpreise an Tankstellen in Deutschland (Tankerkönig) und Straßenansicht-Fotos (Mapillary)</li>
    <li>Bilder und Beschreibungen in der Ort-Karte, „Sehenswertes“ und „Wikipedia in der Nähe“: Wikipedia, Wikidata und Wikimedia Commons</li>
    <li>Ortsgeschichten (nur wenn du „Erzähl mir was“ antippst, per Sprache fragst oder sie im Navi einschaltest): Wikipedia, Wikivoyage, Wikisource und Wikidata – alle Wikimedia Foundation, USA; dabei geht der ungefähre Ort an diese Dienste. Die zuletzt geladenen Geschichten werden höchstens 14 Tage auf dem Handy zwischengespeichert</li>
    <li>Panne – Hilfe holen: nur wenn du die Seite öffnest, geht dein Standort an die OpenStreetMap-Abfragedienste (Overpass) und an Photon (Komoot), um Straße, Kilometer, Anschlussstellen, Abschleppdienste und Werkstätten zu finden. Kennzeichen und deine anderen Angaben bleiben auf dem Handy, bis du den Pannen-Zettel selbst teilst</li>
    <li>Netz & Starlink: deine Netz-Messungen und Bewertungen bleiben nur auf dem Handy. Für die Starlink-Schätzung gehen die Koordinaten des Platzes an Open-Meteo (Höhendaten) und an Overpass (Bäume, Gebäude)</li>
    <li>Gassi-Runde: die Koordinaten des Platzes gehen an Overpass (Grünflächen, Wasserstellen, Mülleimer) und an den Wege-Dienst Valhalla der FOSSGIS e. V.</li>
    <li>Plätze und Orte: Overpass-Server (${ov.join(', ')}) und Photon von komoot (auch Orts- und Adresssuche); nur wenn Photon keinen Ort kennt, beim Öffnen in park4night/Search for Sites Nominatim (OpenStreetMap)</li>
    <li>Wetter, Luftqualität und Pollen: Open-Meteo</li>
    <li>Unwetterwarnungen in Deutschland: Bright Sky (Daten des Deutschen Wetterdienstes)</li>
    <li>Regenradar (nur wenn eingeschaltet): RainViewer · Rad- und Wanderwege (nur wenn eingeschaltet): Waymarked Trails</li>
    <li>Saison-Kalender: OpenHolidays API</li>
    <li>Preise: bei Plätzen aus deinen Listen ohne Preis fragt die App einmal OpenStreetMap (Overpass), ob gleich daneben ein Platz eingetragen ist; dabei geht der ungefähre Ort an den Overpass-Server. Deine eigenen Preise bleiben nur auf dem Handy</li>
    <li>Nur wenn du es antippst: „KI-App fragen“ gibt deine Frage mit Fahrzeug und ungefährem Ort an die App weiter, die du im Teilen-Menü auswählst; „In anderer App öffnen“ an park4night, Search for Sites oder deine Navi-App</li>
    <li>Nur mit eigenem Schlüssel: Anthropic (Claude) oder Google (Gemini) für den Assistenten</li>
    <li>Sprachaufnahme und Vorlesen erledigen die Sprachdienste deines Handys (meist Google). Die Camper App speichert keine Aufnahmen.</li>
  </ul>
  <p>Für die Navigation gilt zusätzlich die Seite „Datenschutz &amp; Rechtliches“ in den Einstellungen des Navi-Teils.</p>
  <h3>Rechtsgrundlagen und deine Rechte</h3>
  <p>Die Anfragen an die Dienste sind nötig, damit die jeweilige Funktion arbeitet (berechtigtes Interesse, Art. 6 Abs. 1 lit. f DSGVO). Standort, Kamera, Mikrofon und Fotos nutzt die App nur, wenn du sie freigibst (Einwilligung, Art. 6 Abs. 1 lit. a DSGVO) – zurücknehmen kannst du das jederzeit in den Einstellungen deines Handys. Einige Dienste sitzen außerhalb der EU, etwa in den USA; dorthin geht nur die jeweilige Anfrage mit deiner IP-Adresse.</p>
  <p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch (Art. 15–21 DSGVO). Der Herausgeber speichert keine Daten über dich.${contact ? ' Fragen gern per E-Mail.' : ''} Beschweren kannst du dich bei einer Datenschutz-Aufsichtsbehörde${auth ? ', zuständig ist: ' + esc(auth) : ''}.</p>
  <h3>Hinweise zur Nutzung</h3>
  <p>Kostenlos und ohne Gewähr. Plätze, Preise, Öffnungszeiten, Bußgelder, Maut und Vignetten können fehlen, veraltet oder falsch sein – vor Ort und beim Betreiber prüfen. Verkehrszeichen und Straßenverkehrsordnung haben immer Vorrang. Das Reparatur-Handbuch ersetzt keine Fachwerkstatt; Gas- und 230-V-Anlagen nur vom Fachbetrieb reparieren lassen. Im Notfall: 112.</p>
  <h3>Quellen und Lizenzen</h3>
  <ul>
    <li>Kartendaten und Plätze © OpenStreetMap-Mitwirkende, ${L('https://www.openstreetmap.org/copyright', 'Open Database License (ODbL)')} · ${L('https://www.openstreetmap.org/fixthemap', 'Fehler in der Karte melden')}</li>
    <li>Karten „Standard“, „Hell“, „Schlicht“, „Nacht“: ${L('https://openfreemap.org', 'OpenFreeMap')}, © OpenMapTiles</li>
    <li>Topografisch: ${L('https://opentopomap.org', 'OpenTopoMap')} (CC-BY-SA), Höhendaten SRTM</li>
    <li>MapTiler-Karten: ${L('https://www.maptiler.com/copyright/', '© MapTiler')} ${L('https://www.openstreetmap.org/copyright', '© OpenStreetMap-Mitwirkende')} · Mapy.com: ${L('https://api.mapy.com/copyright', '© Seznam.cz a.s. und andere')}</li>
    <li>Spritpreise: ${L('https://creativecommons.tankerkoenig.de', 'Tankerkönig')} / Markttransparenzstelle für Kraftstoffe (MTS-K), CC BY 4.0</li>
    <li>Ortsgeschichten: ${L('https://de.wikipedia.org', 'Wikipedia')} und ${L('https://de.wikivoyage.org', 'Wikivoyage')} (${L('https://creativecommons.org/licenses/by-sa/4.0/deed.de', 'CC BY-SA 4.0')}, Texte gekürzt, Quelle und Link stehen bei jeder Geschichte), Sagen aus ${L('https://de.wikisource.org', 'Wikisource')} (gemeinfreie oder frei lizenzierte Texte), Fakten aus ${L('https://www.wikidata.org', 'Wikidata')} (CC0)</li>
    <li>Höhendaten für die Starlink-Schätzung: ${L('https://open-meteo.com', 'Open-Meteo.com')} (CC BY 4.0) mit dem Copernicus-Höhenmodell (© DLR e.V. 2010–2014 und © Airbus Defence and Space GmbH 2014–2018, bereitgestellt im Rahmen des Copernicus-Programms der EU)</li>
    <li>Pannendienst-Nummern: adac.de und ace.de (Stand Dezember 2026) · Abschleppdienste, Werkstätten, Kilometersteine, Grünflächen und Wasserstellen: OpenStreetMap (ODbL) · Gassi-Runde: Valhalla (FOSSGIS e. V.)</li>
    <li>Bilder und Texte: ${L('https://de.wikipedia.org', 'Wikipedia')} (CC BY-SA 4.0), ${L('https://commons.wikimedia.org', 'Wikimedia Commons')} (Fotograf und Lizenz stehen am Bild), Straßenansicht ${L('https://www.mapillary.com', 'Mapillary')} (CC BY-SA 4.0)</li>
    <li>Lärm-Check: Auswertung von ${L('https://www.openstreetmap.org/copyright', 'OpenStreetMap')}-Daten, nur eine Schätzung nach Entfernung</li>
    <li>Amtliche Karten: ${L('https://basemap.de', '© basemap.de')} / ${L('https://www.bkg.bund.de', 'BKG')} ${new Date().getFullYear()} ${L('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}; Datenquellen: © GeoBasis-DE / BKG ${new Date().getFullYear()} CC BY 4.0; außerhalb Deutschlands (basemap.world): © OpenStreetMap-Mitwirkende ODbL 1.0, © OpenMapTiles, Natural Earth. Kartenstil verändert (Schrift).</li>
    <li>Karte „VersaTiles“: ${L('https://versatiles.org', 'VersaTiles')}, © OpenStreetMap-Mitwirkende</li>
    <li>Satellitenbild: ${L('https://cloudless.eox.at', 'EOxCloudless')} by EOX IT Services GmbH (Contains modified Copernicus Sentinel data), frei für nicht-kommerzielle Nutzung (CC BY-NC-SA 4.0)</li>
    <li>Wetter: ${L('https://open-meteo.com', 'Open-Meteo.com')} (CC BY 4.0) · Luft und Pollen: Copernicus Atmosphere Monitoring Service (CAMS) über Open-Meteo</li>
    <li>Unwetterwarnungen: Deutscher Wetterdienst (Open Data), abgerufen über ${L('https://brightsky.dev', 'Bright Sky')}</li>
    <li>Zufahrts-Check: Routen von ${L('https://valhalla1.openstreetmap.de', 'Valhalla')} (FOSSGIS e. V.), Prüfung mit ${L('https://www.openstreetmap.org/copyright', 'OpenStreetMap')}-Daten</li>
    <li>Gelände: Höhenmodell ${L('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (Mapzen, Amazon Web Services; Quellen u. a. SRTM, EU-DEM, ETOPO1)</li>
    <li>Regenradar: ${L('https://www.rainviewer.com', 'Weather data by RainViewer')} (frei für private, nicht-kommerzielle Nutzung)</li>
    <li>Rad- und Wanderwege: ${L('https://waymarkedtrails.org', 'Waymarked Trails')}, Daten © OpenStreetMap-Mitwirkende</li>
    <li>Suche: ${L('https://photon.komoot.io', 'Photon')} (komoot) · Ferien und Feiertage: ${L('https://www.openholidaysapi.org', 'OpenHolidays API')}</li>
    <li>Bußgelder: Bußgeldkatalog (Stand November 2026) und ADAC-Übersicht Ausland (Stand März 2026); Maut- und Vignettenpreise 2026 nach Angaben der Betreiber – ohne Gewähr</li>
    <li>In der App enthalten (nichts wird von fremden Servern nachgeladen): Kartenprogramm MapLibre GL JS (BSD-3-Clause), Schrift Overpass (SIL Open Font License 1.1), Symbole Material Symbols von Google (Apache License 2.0), QR-Code-Erzeugung qrcode-generator von Kazuhiko Arase (MIT)</li>
    <li>Genannte Marken wie park4night, Search for Sites, MapTiler, Mapy.com, Tankerkönig, Claude, Gemini oder ChatGPT gehören ihren Inhabern. Die Camper App ist mit ihnen nicht verbunden.</li>
  </ul></div>
  <style>.legal p,.legal li{font-size:14px;line-height:1.5}.legal ul{padding-left:20px;margin:4px 0 8px}.legal h3{margin-top:14px}.legal a{color:var(--acc)}</style>`);
}
A.tools.legal = open;
})();
