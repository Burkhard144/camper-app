# Camper App

App für Camper und Wohnmobil – kostenlos, ohne Anmeldung, ohne Werbung: eine große Karte, unten die Hauptmenüs
(Plätze, Entdecken, Navi, Reise, Notfall). Jede Kachel schaltet eine Ebene auf der Karte ein oder aus, beliebig kombinierbar.

**Herunterladen**
- Android: [Camper-App.apk](https://github.com/Burkhard144/camper-app/releases/latest/download/Camper-App.apk) (neueste Version)
- iPhone und Browser: <https://burkhard144.github.io/camper-app/> – in Safari öffnen → Teilen → „Zum Home-Bildschirm“

Beide nutzen denselben Code (`app/src/main/assets/www`). Jeder Push auf `main` baut die APK (`.github/workflows/apk.yml`)
und veröffentlicht die Web-Version auf GitHub Pages (`.github/workflows/pages.yml`, nur bei öffentlichem Repository).
Der Signierschlüssel steht nicht im Repository: der Bau holt ihn aus den Secrets `KEYSTORE_BASE64` und `KEYSTORE_PASSWORD`.

- Oberfläche: `app/src/main/assets/www/index.html` (läuft auch im Browser)
- Kartenprogramm MapLibre GL und Schriften liegen in `www/vendor/`
- Daten: OpenStreetMap (Overpass), Karte OpenFreeMap, Wetter Open-Meteo,
  Regenradar RainViewer, Rad-/Wanderwege Waymarked Trails, Suche Photon
- Jeder Push auf `main` baut über GitHub Actions eine neue APK (Releases)
- Werkzeuge (je ein Modul in `www/`): Fahrzeuge, Listen, Notfall, Meine Plätze, Nivellieren,
  Solar, Sprachhilfe, Bußgeld, Maut & Vignetten, Saison-Kalender (OpenHolidays), Reparatur-Handbuch,
  Reisetagebuch, Assistent
- Karte: Kartenansicht mit 6 freien Karten (OpenFreeMap Standard/Hell/Schlicht/Nacht, OpenTopoMap, Sentinel-2),
  Namen auf Deutsch, Preis-Abzeichen an Übernachtungsplätzen, Fadenkreuz, Liste „In der Nähe“, Punkt per langem Drücken
- Wetter (unter Reise): 16 Tage, 48 Stunden, Regen der nächsten 2 Stunden, Hinweise fürs Wohnmobil,
  DWD-Warnungen (Bright Sky), Luft und Pollen – Open-Meteo, alles ohne Schlüssel
- Fenster mit Anfasser: halb / ganz offen, nach unten wischen verkleinert und schließt, Kategorien rasten ein
- Grundsatz: alles kostenlos und ohne Anmeldung (Mindestkonfiguration), Aufrüsten freiwillig.
  Der Assistent antwortet ohne Schlüssel aus den App-Daten und gibt andere Fragen an die kostenlose
  KI-App weiter (Teilen-Menü). Ein eigener Claude-/Gemini-Schlüssel ist nur eine Option.

Aus der eigenen Ausgabe „Camper Burkhard“ übernommen (ohne deren eingebaute Schlüssel und ohne die Übergabe an die WoMo Navi –
die Camper App behält ihren Navi-Teil):

- **Bedienung** (`www/schweben.js`): Suche, Kartenansicht, Standort, Liste, Fadenkreuz und Assistent schweben und lassen sich
  frei verschieben (Kartenansicht → „Knöpfe zurücksetzen“); Suchzeile eingefahren, kommt per Lupe; untere Leiste per Anfasser
  wegschieben; Karte mit zwei Fingern drehbar, roter Kompass-Knopf richtet nach Norden; Quellenangabe klappt nach 5 s zum „i“
- **Platzlisten** (`www/importe.js`): TomTom (OV2), Garmin (CSV), GPX, KML/KMZ und ZIP in Meine Plätze einlesen, je Liste Farbe,
  Symbol und Abzeichen T/G, doppelte Plätze zusammenfassen, in der Suche und in „In der Nähe“
- **Höhen & Gewichte** und **Günstig tanken** (Entdecken → Für dein Fahrzeug), **Wikipedia in der Nähe**
- **Sicherung** (Reise → Daten, `www/sicherung.js`): alle Daten in eine Datei, auf Google Drive oder in Downloads, und zurückholen
- **Ortsgeschichten** in der Ort-Karte (`www/ortsgeschichten.js`, Daten und Vorleser aus `www/navi/geschichten.js`): „Erzähl mir was“ mit Reiseführer (Wikivoyage), Geschichte und Sehenswertem (Wikipedia), Sagen (Wikisource) und Fakten (Wikidata), immer mit Quelle; im Navi auf Wunsch unterwegs
- **Preise** (`www/preise.js`, aus Camper Burkhard 1.0.31): eigener Preis in der Ort-Karte (pro Nacht, kostenlos, Strom €/kWh, mit Datum) → OpenStreetMap → bei Listen der Preis aus Name/Beschreibung → Preis und Ausstattung eines OpenStreetMap-Platzes höchstens 150 m daneben; Herkunft steht immer dabei, zählt für „bis 15 €“, Vergleichen und Beste Plätze
- **Kartensymbole** in der Übersicht 1,5-fach groß, beim Hineinzoomen kleiner bis zur alten Größe, doppelt fein gezeichnet – auch für eingelesene Listen und eigene Plätze (aus Camper Burkhard 1.0.33/1.0.34)
- **Panne – Hilfe holen** unter Notfall (`www/pannenhilfe.js`, Daten aus `www/navi/panne.js`): Ort mit Autobahn, Fahrtrichtung, Anschlussstellen und Kilometer, Pannen-Zettel mit Fahrzeugmaßen zum Teilen, Abschleppdienste und Werkstätten
- **Netz & Starlink** in der Ort-Karte (`www/netzcheck.js`, `www/navi/netz.js`): eigene Messungen (Android), Bewertung, Starlink-Sicht nach Norden aus Höhendaten
- **Gassi-Runde** ab dem Platz (`www/gassi.js`): Rundweg durchs Grüne mit Wasserstellen, Mülleimern, Warnung vor Hauptstraßen
- **Sprachen** (`www/i18n.js`, Pakete in `www/lang/`): Sprachwahl beim ersten Start (änderbar in den Einstellungen), Deutsch, Englisch, Niederländisch, Französisch, Dänisch, Italienisch, Schwedisch, Norwegisch, Spanisch, Portugiesisch, Finnisch, Kroatisch, Polnisch, Tschechisch und Russisch –
  Oberfläche, Ansagen, Zahlen und Datum, Ortsnamen auf der Karte, Orts- und Abbiegehinweise, Wikipedia und Ortsgeschichten in dieser Sprache.
  Übersetzungen in `tools/i18n/<code>.json` (deutscher Text → Übersetzung), daraus baut `tools/sprachpaket_bauen.py` die Pakete.
  Der Navi-Teil übernimmt die Sprache (Anpassungen in `tools/navi_uebernehmen.py`); Sprachbefehle bleiben vorerst deutsch.
- **Ort-Karte**: Bilder aus Wikipedia/Commons/OSM (`www/bilder.js`), „Rund um den Ort“ mit Luftbild, Lärm-Check, Sehenswertes
  und park4night/Search for Sites (`www/umgebung.js`, `www/fremdapps.js`)
- **Stand Camper Burkhard 1.0.22** (`www/umkreis.js`, `www/bedienung.js`, `www/suche.js`): rechts nur Standort (mit Kompass) und
  „Mehr“, Start beim Standort; Plätze im Umkreis 10/30/50 km mit Filter nach Leistungen; Schnellfilter oben (Stellplätze, Camping,
  Mit Strom, bis 15 €); Ort-Karte mit Leistungen auf einen Blick, Blättern ‹ › und „Fotos, Details & mehr“; Vergleich von bis zu
  4 Plätzen („Navi“ plant die Route im eingebauten Navi); Einstellungen an einer Stelle (Mehr oder Reise → Daten, mit „Eigene
  Schlüssel“); Suche mit Gedächtnis und Sprachsuche; Nachtmodus; große Wikimedia-Fotos; OV2-Zeichensatz und Umlaut-Reparatur
- **Platz-Check, Beste Plätze, Autarkie** (aus Camper Burkhard 1.0.23, `www/platzcheck.js`, `www/bestplatz.js`, `www/autarkie.js`):
  Platz-Check in der Ort-Karte (Zufahrt der letzten 3 km für das eigene Fahrzeug über Valhalla + OSM, Nacht-Wetter mit DWD-Warnungen,
  Gelände aus dem Höhenmodell, Lärm); „Beste Plätze für heute“ (Plätze → Übernachten oder Mehr) mit Top 3 und Begründung;
  Autarkie-Rechner (Reise → Unterwegs) mit nächster Ver-/Entsorgung, Wasserstelle und Gas; alles ohne Schlüssel
- **Was die App kann** (Reise → Daten, `www/ueberblick.js`): alle Funktionen auf einer Seite, neue mit „Neu“ markiert –
  gleicher Inhalt wie die Info-Mail für Tester; bei neuen Funktionen dort ergänzen
- **Symbole**: Wohnmobil statt Wohnwagen, Toilette für Entsorgung, weitere Listensymbole (`tools/symbole.py`)
- **Eigene Schlüssel** (freiwillig, Kartenansicht → „Eigene Schlüssel“, `www/schluessel.js`): MapTiler (mehr Karten, scharfes
  Luftbild), Mapy.com, Tankerkönig (Spritpreise), Mapillary (Straßenansicht). Die App enthält selbst keinen Schlüssel;
  ohne Schlüssel bleibt alles frei nutzbar (Luftbild dann mit dem freien Sentinel-2-Bild).

Der Navi-Teil (`www/navi/`) ist eine Kopie der Reise-Navi. Neu übernehmen:
`python3 tools/navi_uebernehmen.py <Pfad zum reise-navi-Projekt>` – das Skript kopiert die Seite
und passt sie an (Bibliotheken, Farben, Anbindung an die Camper-Karte). Die Reise-Navi selbst bleibt unverändert.
