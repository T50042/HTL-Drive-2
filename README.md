# HTL Drive

Eine deutschsprachige Fahrschul-Lernplattform mit sechs aufeinander aufbauenden Theorie- und Praxislevels. Der bestehende Three.js-Fahrsimulator samt Fahrzeug, Fahrphysik, Tastatur-/Gamepadsteuerung, Getriebe-, Licht-, Kamera- und Tag-/Nachtfunktionen bleibt Bestandteil des Projekts.

## Starten

Im Projektverzeichnis den Node.js-Server starten, damit der Browser alle GLB-Modelle laden kann:

```bash
npm install
npm start
```

`npm install` ist nur beim ersten Start nötig. Danach öffnet `npm start` HTL Drive automatisch im Browser. Zum Beenden im Terminal `Ctrl+C` drücken. Alternativ direkt `node server.js` ausführen.

Das benutzerdefinierte Fahrzeugmodell und sechs unterschiedliche Quaternius-Gebäudemodelle liegen unter `models/`. Die Häuser stehen in ausgerichteten Reihen entlang der Straßen; Gebäudetypen und Größen variieren. Die Stadt enthält außerdem einen Park mit Wegen, Bänken und Brunnen, einen markierten Parkplatz mit abgestellten 3D-Autos, Gehsteige, Straßenlaternen und Schutzwege. Die hochauflösende Minikarte zeigt die Straßenblöcke, den Park und den Parkplatz. Der Three.js-GLTF-Loader wird passend zur verwendeten Three.js-Version von jsDelivr geladen.

## Lernpfad

- Jedes Level enthält ein Theorie-Modul mit fünf Multiple-Choice-Fragen, je vier Antworten und unmittelbarer Erklärung.
- Mindestens vier richtige Antworten (80 %) schalten die zugehörige Praxis frei.
- Praxisfahrten starten mit 100 Punkten und sind ab 70 Punkten bestanden.
- Levels werden in Reihenfolge freigeschaltet. Free Drive wird erst nach allen sechs bestandenen Theorie- und Praxisteilen aktiviert.
- Theorie- und Praxisergebnisse sowie Fehlernotizen werden in `localStorage` gespeichert.

Die Theorie orientiert sich an allgemeinen österreichischen Verkehrsregeln. Verkehrsrecht kann sich ändern; verbindliche und aktuelle Informationen sind den geltenden Vorschriften und amtlichen Quellen zu entnehmen. Die Praxis nutzt die vorhandene Stadt-Kulisse und bewertet die darin abbildbaren Fahrmanöver und Regelverstöße. Die Kulisse simuliert keine KI-Fahrzeuge, Fußgänger, Ampeln oder echte Autobahnfahrt und ersetzt keine Fahrschulausbildung.

## Steuerung

W/S: Gas/Bremse · A/D: Lenken · Leertaste: Handbremse · Enter: Motor · Shift: Kupplung · Q/E: Gang · Z/X: Blinker · H: Warnblinker · L: Licht · C: Kamera · N: Tag/Nacht · Escape: Pause
