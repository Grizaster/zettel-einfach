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
| **Windows** | **CI-Testbuild 0.32.1 vorhanden** (NSIS-`.exe` + `.exe.sig` im selben Update-Share). Der Installer bringt den WebView2-Offline-Installer mit und benötigt **kein Internet** bei der Installation. Online-Update über den Fork-Feed und Offline-Update aus Datei sind implementiert. **Offen:** noch kein Test auf Windows-Hardware, keine OS-Codesignatur (SmartScreen-Warnung), CI-Build ohne ERiC (ELSTER ausgeblendet). |
| **macOS** | **Kein CI-Build und kein Feed-Eintrag in diesem Fork.** macOS-Nutzer bauen die App selbst aus dem Quellcode (Anleitung unten); der Fork liefert dafür keine fertigen Pakete und keinen automatischen Update-Weg. |

Kurz: **Der aktuell gepflegte und geprüfte Update-Weg ist Linux; Windows wird zusätzlich als NSIS-Testbuild gebaut und im Feed angeboten.** macOS bleibt bewusst außen vor: Die CI-Runner und Homebrew-Bottles für Intel sind 2026 zu unzuverlässig; die Anleitung zum Selbstbauen steht unten. Die Angaben oben sollen das nicht schönreden.

**ELSTER/ERiC:** In den CI-Builds ohne eigene ERiC-Secrets ist nur der Direktversand ausgeblendet; der XML-Export für Mein ELSTER bleibt nutzbar. Für den Direktversand braucht der Fork einen eigenen ERiC-Vertrag, eine eigene Hersteller-ID und ein privates ERiC-Bundle (`docs/elster-eric.md`; Workflow-Variable `ERIC_REPO` für ein eigenes Bundle-Repository).

## Installation und Update

Die aktuelle Version und die Signaturdatei liegen im öffentlichen Update-Share:

**https://ncp.benibensn.de/s/xCQCyRrGP52zinG**

Die genaue Einmal-Installation und der Update-Ablauf stehen in [docs/updates-linux.md](./docs/updates-linux.md). Ab Version 0.32.1:

- **Online:** Einstellungen → Updates → „Nach Updates suchen“; das signierte Paket wird geprüft und nach Bestätigung eingespielt.
- **Offline (Linux):** `.deb` und die gleichnamige `.deb.sig` herunterladen, in Einstellungen → Updates → „Update aus Datei installieren“ auswählen.
- **Windows (Teststand 0.32.1):** Im selben Share liegt `Zettel_0.32.1_x64-setup.exe` + `.sig` (NSIS). Der Installer enthält den WebView2-Offline-Installer und braucht bei der Installation kein Internet (Paket dadurch ca. 220 MB). Online- und Offline-Weg sind implementiert; das Paket ist unsigniert für Windows und noch nicht auf echter Hardware getestet.
- **macOS:** Kein Paket im Feed – bitte aus dem Quellcode bauen, siehe unten.
- **Einmalig:** Versionen bis 0.32.0 kennen den neuen Update-Weg noch nicht und müssen einmal von Hand auf 0.32.1 oder neuer gebracht werden.

## macOS selbst bauen

Für macOS gibt es in diesem Fork **keine fertigen Pakete und keinen Updater-Feed**. Wer Zettel auf einem Mac
(Apple Silicon) nutzen will, baut die App selbst. Voraussetzungen: Xcode Command Line Tools
(`xcode-select --install`) und Homebrew. Der Brew-Einzeiler installiert die Abhängigkeiten:

```bash
brew install node pnpm rustup-init python@3.12 openjdk@17 pango gdk-pixbuf libffi cairo && rustup-init -y
```

Danach im geklonten Repository (Terminal, Apple Silicon):

```bash
git clone https://github.com/Grizaster/zettel-einfach.git
cd zettel-einfach
export PATH="$(brew --prefix)/opt/openjdk@17/bin:$PATH"
PYTHON="$(brew --prefix)/opt/python@3.12/bin/python3.12"
pnpm install
cd sidecar
"$PYTHON" -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt pyinstaller==6.22.3
python build.py
cd ..
python cli/build.py
./tools/download-validator.sh
./tools/build-jre.sh
pnpm tauri build --no-sign --config src-tauri/tauri.bundle.conf.json
```

Das Ergebnis liegt unter `src-tauri/target/release/bundle/macos/` (`.app` und `.dmg`). Der Build ist
**nicht OS-signiert** (Gatekeeper-Warnung; mit Rechtsklick → Öffnen starten) und enthält **kein ERiC**
(ELSTER-Direktversand ist ausgeblendet; der XML-Export funktioniert). Wer ERiC selbst bündeln will,
muss es lizenzrechtlich und technisch selbst einrichten (`docs/elster-eric.md`). Für Intel-Macs ist
Homebrew 2026 ohne fertige Bottles; dort baut Homebrew die Bibliotheken aus dem Quellcode oder du
nutzt MacPorts – der übrige Ablauf bleibt gleich.

## Docker: Server und Client

Es gibt zwei Container-Images, die im CI gebaut und auf Anforderung nach GHCR gepusht werden:

- **Server:** `ghcr.io/grizaster/zettel-einfach-server:<version>` (Datenhaltung/Verwaltung; Einrichtung im Browser unter Port 8420).
- **Client:** `ghcr.io/grizaster/zettel-einfach-client:<version>` (Linux-Desktop-App unter Xvfb/x11vnc/noVNC; Browseransicht unter Port 6080).

```bash
docker compose up -d
# Server:  http://127.0.0.1:8420
# Client:  http://127.0.0.1:6080/vnc.html?autoconnect=true&resize=scale
```

Die Compose-Datei liegt unter [docker/compose.yml](./docker/compose.yml), alle Details und
Grenzen in [docs/docker.md](./docs/docker.md). Die Images `0.32.1` und `latest` sind bereits in
GHCR veröffentlicht und anonym pullbar. **Kein Alpine:** Der Stack besteht aus
glibc-Binaries (Node-Server, Rust-Host, PyInstaller/WeasyPrint-Sidecar, Temurin-JRE) und der Client
braucht WebKitGTK 4.1; ein musl-Neubau lohnt sich hier nicht. Der Client-Container ist eine
Browser-Fernsicht auf die Linux-App, kein vollwertiger Web-Client.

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