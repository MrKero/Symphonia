# Symphonia

Klavier lernen mit fallenden Tasten, direkt im Browser. Blau ist die linke Hand, Grün die rechte. Notenlesen ist nicht nötig, und ein Klavier muss nicht verbunden sein.

**[App öffnen](https://mrkero.github.io/Symphonia/)**

## Funktionen

- **Anhören, Lernen, Spielen:** „Lernen" wartet auf die richtige Taste. „Spielen" läuft im Takt weiter und bewertet jeden Ton.
- **Drei Eingaben:** Tasten auf dem Display, Mikrofon für jedes Klavier oder MIDI.
- **Hilfen beim Üben:** Tempo, Schleifen, einzelne Hände, Metronom und Tastennamen.
- **Gehörtraining:** Töne, Intervalle und Akkorde erkennen, dazu Noten lesen.
- **Freies Spiel:** verschiedene Klänge und eine Klaviatur, deren Größe sich anpassen lässt.
- **Aufnehmen:** Aus dem eigenen Spiel wird ein Stück mit fallenden Tasten. Töne, Längen und Farben lassen sich danach ändern.
- **Stücke:** 21 Stücke sind eingebaut, eigene lassen sich als MIDI-Datei laden und teilen.
- **Roland FP-10:** Klang, Lautstärke, Metronom und weitere Einstellungen per MIDI steuern.

## Installieren

**iPhone und iPad:** Seite in Safari öffnen, auf „Teilen" tippen und „Zum Home-Bildschirm" wählen.

**Computer:** Seite in Chrome oder Edge öffnen und in der Adressleiste auf das Installieren-Symbol klicken.

Nach dem ersten vollständigen Laden funktioniert die App auch ohne Internet.

## Was wo funktioniert

| | Display | Mikrofon | MIDI |
|---|---|---|---|
| Chrome oder Edge am Computer | ja | ja | ja |
| Safari auf iPhone und iPad | ja | ja | nein, dafür den MIDIWeb Browser nutzen |

Über das Mikrofon können bei schnellen Stellen, dichten Akkorden oder viel Pedal Töne fehlen oder falsch erkannt werden. MIDI ist genauer.

## Datenschutz

Es gibt kein Konto, keine Werbung und kein Tracking. Das Mikrofonsignal wird auf dem Gerät ausgewertet und nicht hochgeladen. Stücke, Aufnahmen und Fortschritt liegen nur im Browser. Wer die Browserdaten löscht, löscht sie mit. Eigene Stücke lassen sich vorher als MIDI-Datei sichern.

## Selbst starten

Symphonia besteht aus HTML, CSS und JavaScript und braucht keinen Build-Schritt. Ein Doppelklick auf `index.html` reicht nicht, die App braucht einen Webserver:

```bash
python3 -m http.server 8000
```

Danach `http://localhost:8000` öffnen.

Für GitHub Pages alle Dateien in das Hauptverzeichnis des Repositorys legen und unter **Settings → Pages** den Branch `main` mit dem Ordner `/ (root)` auswählen.

## Quellen und Lizenzen

| Bestandteil | Quelle | Lizenz |
|---|---|---|
| Flügelklang | Salamander Grand Piano V3, Alexander Holm (gekürzt, in Mono) | CC BY 3.0 |
| Weitere Instrumente | FluidR3 GM, Frank Wen (gekürzt) | CC BY 3.0 |
| Auswertung von Aufnahmen | Basic Pitch (Spotify) und TensorFlow.js (Google) | Apache 2.0 |
| Notenzeichen | Bravura, Steinberg | SIL OFL 1.1 |
| Mondscheinsonate | Mutopia Project, Notensatz von Stewart Holmes | CC BY-SA 2.5 |
| Weitere Notentexte | MuseTrainer Library | siehe dort |
| Sinfonie Nr. 40 und Morgenstimmung | MIDI-Fassungen unbekannter Bearbeiter aus der Sammlung ADL Piano MIDI | ungeklärt |

Die Kompositionen selbst sind gemeinfrei. Die Adressen für die FP-10-Steuerung stammen aus den Beschreibungen von [fp30remote](https://github.com/bluebrother/fp30remote) und [roland-piano](https://github.com/evanraalte/roland-piano), der Code dafür ist eigenständig geschrieben.

Symphonia ist ein privates Projekt und steht in keiner Verbindung zu Roland.

---

mit ♥ gemacht von Kerem
