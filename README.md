# Zettel-Einfach

**Zettel-Einfach ist ein eigenständiger, vereinfachter Fork von [Zettel](https://github.com/jonax1337/Zettel) – einer lokalen Offline-Anwendung für Rechnungen, Angebote und Steuer-Vorbereitung.**

Der Fork basiert auf Zettel von Jonas Laux und den Zettel-Mitwirkenden (MIT-Lizenz). Er ist **nicht** das ursprüngliche Zettel-Projekt und wird auch nicht von dessen Autor ehrenamtlich mitbetrieben. Die Rechnungs- und E-Rechnungs-Engine bleibt dieselbe; die Oberfläche, Hilfe und der Einstieg werden für Menschen vereinfacht, die von Excel kommen und nicht Buchhalter:in werden wollen.

## Warum dieser Fork?

Zettel kann sehr viel. Genau das ist für viele ältere Umsteiger:innen am Anfang zu viel. Zettel-Einfach sortiert dieselbe Funktionsbasis neu:

- **Einfach- oder Profi-Modus:** Im Einfach-Modus bleiben nur die fünf Bereiche Übersicht, Rechnungen, Kunden, Katalog und Ausgaben in der Seitenleiste. Alles Weitere bleibt über die Suche und den Profi-Modus erreichbar.
- **Lokal und offline:** Daten liegen wie beim Original in einer SQLite-Datei und im Dokumentenordner auf dem eigenen Rechner. Keine Cloud, kein Abo, keine Telemetrie.
- **Hilfe direkt am Bedienelement:** Info-Symbole an den wichtigsten Stellen, eine lokale Hilfe-Seite unter „Hilfe“ bzw. mit **F1**, visuelle Ablaufpläne und kurze Antworten auf Alltagsfragen.
- **Kunden direkt in der Rechnung anlegen:** Mit Adressprüfung und Duplikat-Hinweisen, damit keine doppelten Kunden entstehen.
- **PDF-Design mit Vorschau:** Die drei Designs Klassisch, Modern und Minimal werden in den Einstellungen als Miniatur-Rechnung angezeigt.
- **Bedienung am Bildschirm:** Oberflächengröße 100/115/130 %, Akzentfarben, Favoriten in der Seitenleiste, schnellere Preiseingabe per NumPad/Mausklick, klare Tab-Reihenfolge in den Rechnungspositionen und ein Desktop-Kontextmenü für Ausschneiden/Kopieren/Einfügen.
- **Eigener Update-Weg:** Der Fork nutzt einen eigenen signierten Update-Feed statt des Upstream-Feeds. Weitere Details unter [docs/updates-linux.md](./docs/updates-linux.md).

Alles, was das Original kann – ZUGFeRD/Factur-X, XRechnung, Angebote, Mahnungen, wiederkehrende Rechnungen, Ausgaben, Zeiterfassung, Bank-Import, UStVA/EÜR/ELSTER-Vorbereitung, Backup, KoSIT-Prüfung – bleibt in der Tiefe erhalten. Die [Zettel-Dokumentation](https://jonax1337.github.io/Zettel/) beschreibt diese Funktionen im Detail.

## Plattformen

Zettel-Einfach ist eine **Tauri-2-Anwendung** (Svelte 5, Rust, Python-Sidecar für PDF/ZUGFeRD) und damit für **Linux, Windows und macOS** gebaut.

| Plattform | Stand in diesem Fork |
|---|---|
| **Linux** | Gebauter und getesteter Stand (`.deb`-Paket, auch für Manjaro/Arch per Entpacken). Online-Update über den eigenen Feed und Offline-Update aus einer signierten `.deb` sind eingerichtet. Siehe [docs/updates-linux.md](./docs/updates-linux.md). |
| **Windows** | **CI-Testbuild 0.32.1 vorhanden** (NSIS-`.exe` + `.exe.sig` im selben Update-Share). Online-Update über den Fork-Feed und Offline-Update aus Datei sind implementiert. **Offen:** noch kein Test auf Windows-Hardware, keine OS-Codesignatur (SmartScreen-Warnung), CI-Build ohne ERiC (ELSTER ausgeblendet). |
| **macOS** | **CI-Testbuild 0.32.1 für Apple Silicon vorhanden** (`.app.tar.gz` + `.app.tar.gz.sig` im selben Share). Online- und Offline-Update sind implementiert. **Offen:** noch kein Test auf Mac-Hardware, keine OS-Signierung/Notarisierung (Gatekeeper), kein Intel-Build (`darwin-x86_64`), CI-Build ohne ERiC. |

Kurz: **Der aktuell auf echter Hardware gepflegte und geprüfte Update-Weg ist Linux.** Für Windows (NSIS) und macOS liegen seit 0.32.1 CI-Testbuilds im gemeinsamen Feed; Installer und Updater sind implementiert, aber noch nicht auf Windows-/macOS-Hardware getestet. Die Angaben oben sollen das nicht schönreden.

**ELSTER/ERiC:** In den CI-Builds ohne eigene ERiC-Secrets ist nur der Direktversand ausgeblendet; der XML-Export für Mein ELSTER bleibt nutzbar. Für den Direktversand braucht der Fork einen eigenen ERiC-Vertrag, eine eigene Hersteller-ID und ein privates ERiC-Bundle (`docs/elster-eric.md`; Workflow-Variable `ERIC_REPO` für ein eigenes Bundle-Repository).

## Installation und Update

Die aktuelle Version und die Signaturdatei liegen im öffentlichen Update-Share:

**https://ncp.benibensn.de/s/xCQCyRrGP52zinG**

Die genaue Einmal-Installation und der Update-Ablauf stehen in [docs/updates-linux.md](./docs/updates-linux.md). Ab Version 0.32.1:

- **Online:** Einstellungen → Updates → „Nach Updates suchen“; das signierte Paket wird geprüft und nach Bestätigung eingespielt.
- **Offline (Linux):** `.deb` und die gleichnamige `.deb.sig` herunterladen, in Einstellungen → Updates → „Update aus Datei installieren“ auswählen.
- **Windows/macOS (Teststand 0.32.1):** Im selben Share liegen `Zettel_0.32.1_x64-setup.exe` + `.sig` (Windows, NSIS) und `Zettel_0.32.1_aarch64.app.tar.gz` + `.sig` (macOS Apple Silicon). Online- und Offline-Weg sind implementiert; die Pakete sind unsigniert für Windows/macOS und noch nicht auf echter Hardware getestet.
- **Einmalig:** Versionen bis 0.32.0 kennen den neuen Update-Weg noch nicht und müssen einmal von Hand auf 0.32.1 oder neuer gebracht werden.

## Herkunft, Lizenz und Abgrenzung

- **Basis:** [jonax1337/Zettel](https://github.com/jonax1337/Zettel), MIT-Lizenz. Die Copyright-Hinweise von Jonas Laux und den Zettel-Mitwirkenden bleiben erhalten; siehe [LICENSE](./LICENSE).
- **Dieser Fork:** [Grizaster/zettel-einfach](https://github.com/Grizaster/zettel-einfach).
- **Kein Ersatz für das Original:** Fehler und Wünsche zu diesem Fork gehören in dessen Repository; die Upstream-Dokumentation gilt für die gemeinsame Funktionsbasis, nicht für alle Fork-Änderungen.
- **Keine Steuerberatung:** Die erzeugten Rechnungen und Reports sind wie beim Original ohne Garantie. Die ersten Rechnungen vor dem Versand von der Steuerberatung prüfen lassen. Details in [COMPLIANCE.md](./COMPLIANCE.md) und [PRIVACY.md](./PRIVACY.md).
- **Kein vollständiges Buchhaltungsprogramm:** Kein doppelter Eintrag, kein Kontenrahmen, kein Online-Banking, kein SMTP-Versand; Bank-Import liest CAMT.053/MT940 lokal ein.

## Entwicklung

```bash
pnpm install
pnpm check
pnpm test
pnpm build
```

Build- und Updater-Hinweise: [docs/updates-linux.md](./docs/updates-linux.md), [docs/auto-update-setup.md](./docs/auto-update-setup.md), [CONTRIBUTING.md](./CONTRIBUTING.md). Die vollständige Dokumentation der gemeinsamen Funktionen steht unter https://jonax1337.github.io/Zettel/.

## Danksagung

Basis und große Teile der Arbeit stammen von [Zettel](https://github.com/jonax1337/Zettel): Tauri, Svelte, WeasyPrint, factur-x, Bits UI, Nunito, Phosphor Icons, KoSIT-Validator und den Zettel-Mitwirkenden. Danke an Jonas Laux und alle Beitragenden.