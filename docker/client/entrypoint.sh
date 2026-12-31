#!/usr/bin/env bash
# Start a small virtual desktop and expose it through noVNC in the browser.
set -euo pipefail

export DISPLAY=:99
export HOME="${HOME:-/home/zettel}"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/tmp/runtime-zettel}"
mkdir -p "$XDG_RUNTIME_DIR" /tmp/.X11-unix /data 2>/dev/null || true
chmod 700 "$XDG_RUNTIME_DIR" 2>/dev/null || true

# Xvfb and the app share the display without an X authority file (-ac); the display is
# only reachable inside this container and through the local x11vnc/noVNC pair.
Xvfb :99 -screen 0 "${VNC_SCREEN:-1440x900x24}" -ac -nolisten tcp >/tmp/xvfb.log 2>&1 &
for _ in $(seq 1 60); do
  if xdpyinfo -display :99 >/dev/null 2>&1; then break; fi
  sleep 0.5
done
xdpyinfo -display :99 >/dev/null 2>&1 || { cat /tmp/xvfb.log >&2; exit 1; }

openbox >/tmp/openbox.log 2>&1 &

if [ -n "${VNC_PASSWORD:-}" ]; then
  x11vnc -display :99 -forever -shared -rfbport 5900 -passwd "$VNC_PASSWORD" -quiet >/tmp/x11vnc.log 2>&1 &
else
  x11vnc -display :99 -forever -shared -rfbport 5900 -nopw -quiet >/tmp/x11vnc.log 2>&1 &
fi
websockify --web=/usr/share/novnc 0.0.0.0:6080 127.0.0.1:5900 >/tmp/websockify.log 2>&1 &

# dbus-run-session gives WebKit/GTK a private session bus. Keep the app in the foreground;
# if it exits, the container exits and Docker's restart policy can bring it back.
exec dbus-run-session -- /usr/bin/zettel