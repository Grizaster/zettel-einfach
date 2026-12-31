# Docker: Zettel-Einfach Server und Client

Stand 2026-12-31. Die Container-Images werden im Fork-CI gebaut und nur auf Anforderung
(`workflow_dispatch` mit `push_images=true`) nach GHCR gepusht:

- `ghcr.io/grizaster/zettel-einfach-server:<version>` (und `:latest`)
- `ghcr.io/grizaster/zettel-einfach-client:<version>` (und `:latest`)

Die Pakete sind öffentlich und ohne Login pullbar (Stand 2026-12-31: `0.32.1` und `latest`).
Neu bauen/pushen: Actions → „Build“ → „Run workflow“ mit `push_images=true`; der Client-Image-Job
baut aus dem Linux-`.deb`-Artefakt und prüft noVNC + laufenden Zettel-Prozess, `docker-push` lädt
beide Image-Archive und pusht sie mit Retry nach GHCR. Lokal:
`docker compose up -d` mit [docker/compose.yml](../docker/compose.yml).

**Basis:** Der Server nutzt das bestehende `server/Dockerfile` auf `debian:bookworm-slim`, der Client
`ubuntu:22.04`. Bewusst **kein Alpine**: Server, `zettel-host`, der PyInstaller/WeasyPrint-Sidecar
und das Temurin-JRE sind glibc-Binaries; der Client braucht WebKitGTK 4.1 aus Ubuntu 22.04. Ein
musl-Neubau dieser Teile wäre ein eigenes Projekt und spart im laufenden Betrieb kaum Speicher.

## Server

```bash
mkdir -p ~/zettel && cd ~/zettel
curl -fsSL https://raw.githubusercontent.com/Grizaster/zettel-einfach/main/docker/compose.yml -o compose.yml
docker compose up -d server
docker compose logs server
```

Die Einrichtung läuft im Browser unter `http://127.0.0.1:8420`; der Einrichtungslink steht im
Protokoll. Port `8420` ist in der Compose-Datei nur an `127.0.0.1` gebunden. Für andere Geräte im
Netz die Bindung bewusst ändern oder einen Reverse Proxy davorsetzen. Der Server ist die
Datenhaltung und Verwaltung; die Desktop-/Handy-App bleibt der Client (ELSTER bleibt auf dem
Gerät).

Das `server/Dockerfile` und die vom Server-Workflow erzeugte Compose-Datei nennen weiterhin den
Upstream-Image-Namen `ghcr.io/jonax1337/zettel-server`; der Fork-Push-Tag heißt
`ghcr.io/grizaster/zettel-einfach-server`. Der Server-Selbst-Update-Profile ist in dieser
Compose-Datei nicht aktiv.

## Client (Desktop-App im Browser)

Der Client-Container startet die Linux-Desktop-App unter Xvfb und zeigt sie über x11vnc + noVNC im
Browser an:

```bash
docker compose up -d client
# Browser: http://127.0.0.1:6080/vnc.html?autoconnect=true&resize=scale
```

- **VNC-Passwort:** in der `.env` (neben `compose.yml`) `VNC_PASSWORD=…` setzen; sonst ist der
  VNC-Zugang ohne Passwort. Port `6080` ist standardmäßig nur auf `127.0.0.1` gebunden.
- **Daten:** `/home/zettel` ist ein Volume mit dem App-Profil; `/data` ist ein Volume für Dateien.
  Dateien für Dialoge im Container sichtbar machen: `-v /pfad/auf/host:/data` in eine
  override-Datei eintragen oder `docker cp` nutzen. Die Dateiauswahl der App sieht nur den
  Container, nicht den Host.
- **Grenzen:** Das ist eine Browser-Fernsicht auf die Linux-App, keine Web-App und kein natives
  Windows-/macOS-/Linux-Fenster. Ton, Zwischenablage, Drag-and-drop und native Dateidialoge sind
  eingeschränkt. Für den Alltag ist die native Desktop-App die bessere Wahl; der Container ist für
  Test/Remote-Zugriff gedacht. Es werden keine macOS-/Windows-Images gebaut.
- **Smoke-Test im CI:** Der Job `client-image` baut das Image aus dem Linux-`.deb`-Artefakt, prüft
  noVNC auf Port 6080 und dass der Zettel-Prozess läuft. Der Job `docker-push` lädt Server- und
  Client-Archiv und pusht beide nach GHCR.

## GHCR-Zugriff

Öffentliche Pakete können ohne Login gepullt werden; falls ein Paket privat bleibt, vorher
`docker login ghcr.io` (GitHub-Benutzername + PAT mit `read:packages`). Die Sichtbarkeit wird in
GitHub unter „Packages“ umgestellt.