# Updates on Linux (Zettel-Einfach)

Stand 2026-12-31. Gilt für die Linux-Pakete dieses Forks (`deb`-Archiv, auch manuell auf Manjaro
entpackt). Der Updater des Upstream-Projekts zeigt auf `jonax1337/Zettel`; dieser Fork hat einen
eigenen Signaturschlüssel und einen eigenen Feed.

## Architektur

- **Feed:** `https://ncp.benibensn.de/public.php/dav/files/xCQCyRrGP52zinG/latest.json` (Nextcloud-Share
  `Zettel-Updates`, Token `xCQCyRrGP52zinG`; kein Geheimnis). Beta: `.../beta/latest.json`. Verbundener
  Server-Modus: `.../v<Version>/latest.json`, nur genau die Serverversion.
- **Schlüssel:** Ed25519/minisign, Pubkey in `src-tauri/tauri.conf.json` und `UPDATE_PUBKEY` in
  `src-tauri/src/updates.rs` (gleicher Wert; Test `the_config_pubkey_is_the_fork_key`).
  - Lokal: `~/.tauri/zettel-einfach.key` (private, Passwort in
    `~/.config/zettel/update-signing-password`, beide `chmod 600`).
  - GitHub: Secrets `TAURI_SIGNING_PRIVATE_KEY` (Inhalt der Key-Datei) und
    `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
  - **Schlüssel nicht verlieren:** Alle installierten 0.32.1+ prüfen gegen diesen Pubkey. Ein Wechsel
    braucht eine Übergangsversion mit dem alten Schlüssel.
- **Online:** Einstellungen → Updates → „Nach Updates suchen“ (oder 10 s nach Start). Der Feed wird
  über Tauri geladen, Signatur und signierte Version (`requireSignedVersion`) geprüft. Auf Linux lädt
  `download_update` das verifizierte `.deb` in den Temp-Ordner; `apply_update` startet
  `pkexec /usr/bin/zettel --apply-update <deb> <signatur>`.
- **Offline:** `.deb` und `.deb.sig` auf ein anderes Gerät/USB kopieren; in Einstellungen → Updates →
  „Update aus Datei installieren“ das `.deb` wählen (die `.sig` muss gleichnamig daneben liegen). Der
  Root-Helfer prüft die Signatur erneut und tauscht aus.
- **Root-Helfer (`zettel --apply-update`):** läuft vor Tauri (`lib.rs`), verifiziert Signatur + Version
  (nur neuer als die laufende Version), entpackt `data.tar.gz` aus dem ar/.deb in einen Staging-Ordner,
  lehnt Links/Sondertypen und Pfade mit `..` ab, prüft `/usr/lib/Zettel` + `/usr/bin/zettel`, und
  ersetzt atomar `/usr/lib/Zettel` (Backup bis Erfolg), `/usr/bin/zettel`, die Desktop-Datei und legt
  `/usr/bin/zettel-cli` als Symlink an. Daten im Benutzerprofil bleiben unberührt. `pkexec` fragt nach
  dem Systempasswort (Polkit-Agent auf dem Desktop nötig).
- **Bootstrap:** Installationen bis 0.32.0 haben diesen Code noch nicht. Einmal die neue Version von
  Hand installieren (gleicher Einzeiler wie bisher); ab 0.32.1 funktionieren Online- und Offline-Update.

## Windows und macOS

- **Online:** Dieselbe Feed-URL und derselbe Schlüssel. Tauri wählt `windows-x86_64` (NSIS-`.exe`),
  `darwin-aarch64` (Apple Silicon) bzw. `darwin-x86_64` (Intel); die Pakete werden mit
  `downloadAndInstall` geladen, signiert geprüft und installiert.
- **Offline:** Windows-`.exe` (oder `.msi`) + gleichnamige `.exe.sig` bzw. macOS-`.app.tar.gz` +
  `.app.tar.gz.sig` im selben Ordner ablegen und in Einstellungen → Updates → „Update aus Datei
  installieren“ wählen. Die App prüft Signatur und Version und übergibt die Bytes dem nativen
  Tauri-Installer (`restore_update`/`install`).
- **Bauen:** Der Workflow `Build` (`.github/workflows/build.yml`) baut alle drei Plattformen per
  `workflow_dispatch`. Windows wird nur als NSIS gebaut: MSI/WiX scheitert an zu langen Sidecar-
  Pfaden, NSIS ist ohnehin der Installer des Updaters.
- **Noch offen:** Ohne Windows-/macOS-Developer-Zertifikate gibt es SmartScreen-/Gatekeeper-Warnungen.
  Für die optionale OS-Signierung sind diese GitHub-Secrets vorgesehen (fehlen sie, bleibt der Build
  unsigniert):
  - Windows: `WINDOWS_CERTIFICATE` (Base64-`.pfx`), `WINDOWS_CERTIFICATE_PASSWORD`
  - macOS: `APPLE_CERTIFICATE` (Base64-`.p12`), `APPLE_CERTIFICATE_PASSWORD`, optional
    `APPLE_SIGNING_IDENTITY`; für Notarisierung zusätzlich `APPLE_ID`, `APPLE_PASSWORD`
    (App-spezifisches Passwort), `APPLE_TEAM_ID`
  Der Workflow importiert die Zertifikate automatisch, sobald die Secrets gesetzt sind.
  Außerdem fehlen in diesem Fork die ERiC-Secrets (`ERIC_DEPLOY_KEY` + `ERIC_HERSTELLER_ID` mit
  eigenem Vertrag/Zugang zum ERiC-Entwicklerbereich); CI-Builds ohne sie blenden ELSTER aus.

## Version veröffentlichen

```bash
# 1. Version setzen (alle Manifeste)
pnpm version:set 0.32.1

# 2. Frontend/Tests
pnpm check && pnpm exec vitest run src/lib/device/updater.test.ts src/routes/parts/editor/prices.test.ts

# 3. Rust + Frontend bauen (NixOS; ohne Bundle)
nix-shell -p rustc cargo gcc pkg-config webkitgtk_4_1 libsoup_3 gtk3 librsvg openssl glib pango cairo gdk-pixbuf fontconfig --run \
  'WEBKIT_DISABLE_COMPOSITING_MODE=1 pnpm exec tauri build --config src-tauri/tauri.bundle.conf.json --no-bundle'

# 4. Interpreter/RPATH für Manjaro/Ubuntu richten
patchelf --set-interpreter /lib64/ld-linux-x86-64.so.2 src-tauri/target/release/zettel
patchelf --remove-rpath src-tauri/target/release/zettel

# 5. Paket bauen und signieren
export TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/zettel-einfach.key)"
export TAURI_SIGNING_PRIVATE_KEY_PASSWORD="$(cat ~/.config/zettel/update-signing-password)"
pnpm exec tauri bundle --config src-tauri/tauri.bundle.conf.json --bundles deb
# -> bundle/deb/Zettel_<v>_amd64.deb + .deb.sig

# 6. Feed veröffentlichen (Nextcloud-App-Token in ~/.config/nc-belege.token)
#    Ohne eine Plattform ist --allow-partial nötig; vollständige Feeds haben Linux, Windows und macOS.
node scripts/publish-update.mjs --version 0.32.1 --notes "Kurz und Knapp" \
  --deb src-tauri/target/release/bundle/deb/Zettel_0.32.1_amd64.deb \
  --deb-sig src-tauri/target/release/bundle/deb/Zettel_0.32.1_amd64.deb.sig \
  --windows src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/Zettel_0.32.1_x64-setup.exe \
  --windows-sig src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/Zettel_0.32.1_x64-setup.exe.sig \
  --macos src-tauri/target/aarch64-apple-darwin/release/bundle/macos/Zettel_0.32.1_aarch64.app.tar.gz \
  --macos-sig src-tauri/target/aarch64-apple-darwin/release/bundle/macos/Zettel_0.32.1_aarch64.app.tar.gz.sig \
  --macos-x64 src-tauri/target/x86_64-apple-darwin/release/bundle/macos/Zettel_0.32.1_x86_64.app.tar.gz \
  --macos-x64-sig src-tauri/target/x86_64-apple-darwin/release/bundle/macos/Zettel_0.32.1_x86_64.app.tar.gz.sig
```

**Automatisch über GitHub Actions:** Actions → „Build“ → „Run workflow“ auf dem gewünschten Branch
und `publish_feed=true` setzen. Der Job `publish-feed` lädt die drei Plattform-Artefakte herunter und
ruft `scripts/publish-update.mjs` mit dem Secret `NC_TOKEN` auf. Ohne `publish_feed=true` bleiben die
Builds reine Artifacts; der Tag-Release-Weg ist davon unberührt.

**Ohne Upload prüfen:** `--no-upload` gibt nur das Manifest aus. **Paket prüfen:**

```bash
./src-tauri/target/release/zettel --check-update <deb> "$(cat <deb>.sig)"
```

Das Kommando muss `Update vX ist gültig und neuer als vY.` ausgeben; die Signatur bindet `version:X`.

## Feed-Vertrag

`latest.json`:

```json
{
  "version": "0.32.1",
  "notes": "…",
  "pub_date": "2026-12-31T00:00:00Z",
  "platforms": {
    "linux-x86_64-deb": {"signature": "<base64>", "url": "https://…/Zettel_0.32.1_amd64.deb"},
    "linux-x86_64": {"signature": "<base64>", "url": "https://…/Zettel_0.32.1_amd64.deb"},
    "windows-x86_64": {"signature": "<base64>", "url": "https://…/Zettel_0.32.1_x64-setup.exe"},
    "windows-x86_64-nsis": {"signature": "<base64>", "url": "https://…/Zettel_0.32.1_x64-setup.exe"},
    "darwin-aarch64": {"signature": "<base64>", "url": "https://…/Zettel_0.32.1_aarch64.app.tar.gz"}
  }
}
```

Die Signatur ist die Base64-Minisign-Signatur mit `version:` im Trusted Comment
(`tauri signer sign --app-version <version>`). `requireSignedVersion: true` in `tauri.conf.json`
erzwingt die Bindung.

## Abgrenzung / offen

- Der Linux-Updater tauscht nur die Systemdateien; er braucht weiterhin die System-WebKitGTK/GTK-
  Bibliotheken (siehe `ldd` / `deb`-Depends). Wirklich selbsttragend wäre erst AppImage/Flatpak oder
  das Mitbündeln der Laufzeitbibliotheken.
- Windows/macOS haben einen eigenen Feed-Eintrag und Offline-Weg, aber noch keine OS-Codesignatur.
  Der Feed allein macht sie nicht „fertig“: Vor einer öffentlichen Freigabe müssen Builds, zweiter
  macOS-Build (Intel), Signierung und mindestens ein Installations-/Update-Test auf echter Hardware
  durchlaufen.
- `pkexec` ist auf Manjaro/Desktop mit Polkit-Agent vorhanden; in headless/Container-Umgebungen
  scheitert es ohne Agent.