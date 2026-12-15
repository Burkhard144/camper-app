# Camper App

Eigene Android-App für Camper: eine große Karte, unten die Hauptmenüs
(Plätze, Entdecken, Reise, Wetter, Notfall, Mehr). Jede Kachel schaltet eine
Ebene auf der Karte ein oder aus, beliebig kombinierbar.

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

Der Navi-Teil (`www/navi/`) ist eine Kopie der Reise-Navi. Neu übernehmen:
`python3 tools/navi_uebernehmen.py <Pfad zum reise-navi-Projekt>` – das Skript kopiert die Seite
und passt sie an (Bibliotheken, Farben, Anbindung an die Camper-Karte). Die Reise-Navi selbst bleibt unverändert.
