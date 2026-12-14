# Camper App

Eigene Android-App für Camper: eine große Karte, unten die Hauptmenüs
(Plätze, Entdecken, Reise, Wetter, Notfall, Mehr). Jede Kachel schaltet eine
Ebene auf der Karte ein oder aus, beliebig kombinierbar.

- Oberfläche: `app/src/main/assets/www/index.html` (läuft auch im Browser)
- Kartenprogramm MapLibre GL und Schriften liegen in `www/vendor/`
- Daten: OpenStreetMap (Overpass), Karte OpenFreeMap, Wetter Open-Meteo,
  Regenradar RainViewer, Rad-/Wanderwege Waymarked Trails, Suche Photon
- Jeder Push auf `main` baut über GitHub Actions eine neue APK (Releases)

Die App ist unabhängig von der Reise-Navi.
