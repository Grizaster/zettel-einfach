# Zettel-Einfach desktop client in a container.
#
# The Tauri app is a GUI program, so this image runs it under Xvfb with x11vnc and
# noVNC: open http://<host>:6080/vnc.html?autoconnect=true in a browser. The base is
# Ubuntu 22.04 (not Alpine) because the .deb is built against glibc/Ubuntu 22.04
# libraries (WebKitGTK 4.1, GTK 3). The browser client is only a remote view of the
# desktop app; it is not a separate web application.
#
# Build from the repository root after copying the Linux .deb to docker/client/:
#   cp Zettel_<version>_amd64.deb docker/client/Zettel_amd64.deb
#   docker build -f docker/client/Dockerfile --build-arg VERSION=<version> -t zettel-client:<version> .
FROM ubuntu:22.04

ARG VERSION
LABEL org.opencontainers.image.source="https://github.com/Grizaster/zettel-einfach" \
      org.opencontainers.image.description="Zettel-Einfach desktop client (browser via noVNC)" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="${VERSION}"

ENV DEBIAN_FRONTEND=noninteractive
ENV DISPLAY=:99
ENV HOME=/home/zettel
ENV XDG_RUNTIME_DIR=/tmp/runtime-zettel
ENV WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1
ENV WEBKIT_DISABLE_COMPOSITING_MODE=1

# The official Ubuntu image enables main/restricted only; WebKitGTK 4.1 lives in universe.
RUN if [ -f /etc/apt/sources.list.d/ubuntu.sources ]; then \
      sed -i 's/^Components: .*/Components: main restricted universe multiverse/' /etc/apt/sources.list.d/ubuntu.sources; \
    else \
      sed -i 's/main restricted/main restricted universe multiverse/' /etc/apt/sources.list; \
    fi

# Xvfb/x11vnc/noVNC provide the browser-visible desktop; openbox gives the app window
# decorations. WeasyPrint's Pango/Cairo/gdk-pixbuf dependencies come with the .deb.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates curl xvfb x11vnc novnc websockify openbox \
      dbus-x11 dbus-user-session fonts-dejavu-core xauth x11-utils xdg-utils procps \
      libgl1 libegl1 \
 && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 -s /bin/bash zettel \
 && mkdir -p /data /tmp/.X11-unix \
 && chown zettel:zettel /data \
 && chmod 1777 /tmp/.X11-unix

COPY docker/client/Zettel_*.deb /tmp/zettel.deb
RUN apt-get update \
 && apt-get install -y --no-install-recommends /tmp/zettel.deb \
 && rm -f /tmp/zettel.deb \
 && rm -rf /var/lib/apt/lists/*

COPY docker/client/entrypoint.sh /usr/local/bin/zettel-client-entrypoint
RUN chmod 0755 /usr/local/bin/zettel-client-entrypoint

USER zettel
VOLUME /home/zettel /data
EXPOSE 6080
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD curl -fsS http://127.0.0.1:6080/vnc.html >/dev/null || exit 1

ENTRYPOINT ["/usr/local/bin/zettel-client-entrypoint"]