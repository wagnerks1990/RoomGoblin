FROM mcr.microsoft.com/dotnet/sdk:8.0-bookworm-slim AS native-agent-build

WORKDIR /src
COPY VERSION ./VERSION
COPY windows-agent ./windows-agent
RUN RELEASE_VERSION="$(cat VERSION)" \
 && mkdir -p /out \
 && for project in \
      windows-agent/RoomGoblin.Agent.Service/RoomGoblin.Agent.Service.csproj \
      windows-agent/RoomGoblin.Agent.Session/RoomGoblin.Agent.Session.csproj \
      windows-agent/RoomGoblin.Agent.Bootstrap/RoomGoblin.Agent.Bootstrap.csproj \
      windows-agent/RoomGoblin.Agent.Updater/RoomGoblin.Agent.Updater.csproj; do \
      dotnet restore "$project" --locked-mode -p:ContinuousIntegrationBuild=true -p:EnableWindowsTargeting=true; \
      dotnet publish "$project" -c Release -r win-x64 --self-contained true --no-restore \
        -p:ContinuousIntegrationBuild=true \
        -p:PublishSingleFile=true \
        -p:EnableWindowsTargeting=true \
        -p:Version="$RELEASE_VERSION" \
        -p:InformationalVersion="$RELEASE_VERSION" \
        -o /out; \
    done \
 && test -s /out/RoomGoblinAgent.exe \
 && test -s /out/RoomGoblinSessionAgent.exe \
 && test -s /out/RoomGoblinAgentBootstrap.exe \
 && test -s /out/RoomGoblinAgentUpdater.exe

# Optional code-only Windows sign-in is a separate package. Never add it to the
# four-file lab-agent update contract or activate it during an agent update.
RUN RELEASE_VERSION="$(cat VERSION)" \
 && dotnet restore windows-agent/daily-signin/RoomGoblin.SignIn.csproj --locked-mode \
 && dotnet publish windows-agent/daily-signin/RoomGoblin.SignIn.csproj -c Release -r win-x64 --self-contained true --no-restore \
      -p:Version="$RELEASE_VERSION" -p:InformationalVersion="$RELEASE_VERSION" -o /signin

# Bookworm's MinGW headers predate credentialprovider.h. Keep the newer Windows
# cross-compiler isolated from both the existing .NET builder and runtime image.
FROM ubuntu:24.04 AS signin-provider-build
RUN apt-get update \
 && apt-get install -y --no-install-recommends g++-mingw-w64-x86-64-posix \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /src
COPY windows-agent/daily-signin/provider.cpp windows-agent/daily-signin/provider.def ./
RUN mkdir -p /signin \
 && x86_64-w64-mingw32-g++ -std=c++17 -O2 -shared -static -DUNICODE -D_UNICODE -D_WIN32_WINNT=0x0A00 \
      provider.cpp provider.def -o /signin/RoomGoblinCredentialProvider.dll \
      -lole32 -luuid -ladvapi32 -lsecur32 -lcredui -lshell32

FROM node:22-bookworm-slim AS browser-build

WORKDIR /build

COPY package*.json ./
RUN npm ci --ignore-scripts

COPY public/display/sendspin-entry.js ./public/display/sendspin-entry.js
RUN npx --no-install esbuild public/display/sendspin-entry.js --bundle --format=esm --target=es2022 --outfile=public/display/sendspin.bundle.js

FROM node:22-bookworm-slim AS chess-engine-source
# Keep exact corresponding source, Debian build rules/patches and network with
# the redistributed GPL engine. APT verifies source hashes against signed indices.
RUN printf 'deb-src [signed-by=/usr/share/keyrings/debian-archive-keyring.gpg] http://deb.debian.org/debian bookworm main\n' > /etc/apt/sources.list.d/chess-source.list \
 && apt-get update \
 && mkdir -p /out \
 && cd /out \
 && apt-get source --download-only stockfish=15.1-4 \
 && test -s stockfish_15.1-4.dsc \
 && test -s stockfish_15.1.orig.tar.gz \
 && test -s stockfish_15.1-4.debian.tar.xz

FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      libreoffice-core \
      libreoffice-writer \
      libreoffice-impress \
      fonts-dejavu-core \
      fonts-liberation \
      poppler-utils \
      util-linux \
      ca-certificates \
      python3-venv \
      stockfish=15.1-4 \
 && rm -rf /var/lib/apt/lists/*

COPY --from=chess-engine-source /out/ /usr/share/doc/roomgoblin-stockfish/source/
COPY docs/CHESS-ENGINE-SOURCE.md /usr/share/doc/roomgoblin-stockfish/README.md
RUN mkdir -p /usr/local/libexec/roomgoblin-stockfish \
 && ln -s /usr/games/stockfish /usr/local/libexec/roomgoblin-stockfish/stockfish \
 && test -s /usr/share/doc/stockfish/copyright

COPY src/esphome/requirements.txt /tmp/esphome-requirements.txt
RUN python3 -m venv /opt/esphome \
 && /opt/esphome/bin/python -m pip install --no-cache-dir --only-binary=:all: -r /tmp/esphome-requirements.txt \
 && /opt/esphome/bin/python -m pip check \
 && /opt/esphome/bin/python -m pip uninstall -y pip setuptools \
 && rm /tmp/esphome-requirements.txt

COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts \
 && rm -rf /usr/local/lib/node_modules/npm \
 && rm -f /usr/local/bin/npm /usr/local/bin/npx

COPY VERSION ./VERSION
COPY src ./src
# Exercise the actual shipped engine under the same bounded adapter as gameplay.
COPY test/learning-chess-stockfish-native.test.js ./test/learning-chess-stockfish-native.test.js
COPY test/helpers/learning-fixture.js ./test/helpers/learning-fixture.js
RUN ROOMGOBLIN_TEST_NATIVE_STOCKFISH=1 node --test test/learning-chess-stockfish-native.test.js \
 && rm /app/test/learning-chess-stockfish-native.test.js /app/test/helpers/learning-fixture.js
# Run native-client contract tests in the exact Python/runtime image being shipped.
# Test sources are removed from the final image and do not touch physical devices.
COPY test/esphome_worker_test.py ./test/esphome_worker_test.py
COPY test/esphome_worker_entry_test.py ./test/esphome_worker_entry_test.py
RUN PYTHONDONTWRITEBYTECODE=1 /opt/esphome/bin/python -m unittest discover -s test -p 'esphome_worker*_test.py' -v \
 && rm -rf /app/test
COPY config ./config
COPY public ./public
COPY --from=native-agent-build /signin/RoomGoblinSignIn.exe ./public/lab-agent/daily-signin/RoomGoblinSignIn.exe
COPY --from=signin-provider-build /signin/RoomGoblinCredentialProvider.dll ./public/lab-agent/daily-signin/RoomGoblinCredentialProvider.dll
COPY tools/package-daily-signin.js ./tools/package-daily-signin.js
COPY tools/reset-learning.cjs ./tools/reset-learning.cjs
RUN node tools/package-daily-signin.js
COPY --from=browser-build /build/public/display/sendspin.bundle.js ./public/display/sendspin.bundle.js
COPY --from=native-agent-build /out/RoomGoblinAgent.exe ./public/lab-agent/native/RoomGoblinAgent.exe
COPY --from=native-agent-build /out/RoomGoblinSessionAgent.exe ./public/lab-agent/native/RoomGoblinSessionAgent.exe
COPY --from=native-agent-build /out/RoomGoblinAgentBootstrap.exe ./public/lab-agent/native/RoomGoblinAgentBootstrap.exe
COPY --from=native-agent-build /out/RoomGoblinAgentUpdater.exe ./public/lab-agent/native/RoomGoblinAgentUpdater.exe
COPY tools/prepare-display-fonts.sh ./tools/prepare-display-fonts.sh
COPY tools/verify-image-permissions.js ./tools/verify-image-permissions.js
COPY tools/start-roomgoblin.sh ./tools/start-roomgoblin.sh
RUN bash tools/prepare-display-fonts.sh

# Stamp independently loaded client/runtime surfaces from the single release
# VERSION file. This prevents backend/display/controller/agent drift when a new
# alpha is cut and keeps version convergence mechanically testable.
RUN RELEASE_VERSION="$(cat VERSION)" \
 && sed -i -E "s/[0-9]+\.[0-9]+\.[0-9]+-alpha\.[0-9]+/${RELEASE_VERSION}/g" \
      public/controller/app.js \
      public/controller/index.html \
      public/controller/display.html \
      public/display/index.html \
      public/lab-agent/ClassroomHubAgent.ps1

# Generate the native update manifest from the exact Windows binaries that are
# packaged into this image. The service verifies every SHA-256 before staging.
RUN RELEASE_VERSION="$(cat VERSION)" node -e 'const fs=require("fs"),crypto=require("crypto"),path=require("path");const dir="public/lab-agent/native";const names=["RoomGoblinAgent.exe","RoomGoblinSessionAgent.exe","RoomGoblinAgentBootstrap.exe","RoomGoblinAgentUpdater.exe"];const files=names.map(name=>{const b=fs.readFileSync(path.join(dir,name));return {name,sha256:crypto.createHash("sha256").update(b).digest("hex"),bytes:b.length}});fs.writeFileSync(path.join(dir,"manifest.json"),JSON.stringify({ok:true,version:process.env.RELEASE_VERSION,files},null,2)+"\n")'

# Publish a browser-downloadable package so first-time enrollment does not need
# PowerShell to download and execute unsigned binaries. The native bootstrap
# re-verifies manifest.json and every executable before creating the service.
RUN node -e 'const AdmZip=require("adm-zip"),path=require("path");const dir="public/lab-agent/native";const names=["RoomGoblinAgent.exe","RoomGoblinSessionAgent.exe","RoomGoblinAgentBootstrap.exe","RoomGoblinAgentUpdater.exe","manifest.json"];const zip=new AdmZip();for(const name of names)zip.addLocalFile(path.join(dir,name));zip.writeZip(path.join(dir,"RoomGoblinNativeAgent.zip"))'

# Local Docker contexts retain file modes. A root-edited 0600 server.js must not
# produce an image that only root can start. Normalize packaged, non-secret
# application files inside the image only; never chmod host data or secrets.
# The isolated, root-owned native-client runtime also needs to tolerate a
# restrictive build umask without giving the application write access.
RUN chmod 0755 /app \
 && find /app/src /app/public /app/config /app/tools -type d -exec chmod 0755 {} + \
 && find /app/src /app/public /app/config /app/tools -type f -exec chmod 0644 {} + \
 && chmod 0644 /app/VERSION /app/package.json /app/package-lock.json \
 && find /opt/esphome -type d -exec chmod 0755 {} + \
 && find /opt/esphome -type f -exec chmod 0644 {} + \
 && find /opt/esphome/bin -type f -exec chmod 0755 {} +

RUN groupadd --gid 10001 classroom-hub \
 && useradd --uid 10001 --gid 10001 --home-dir /tmp/classroom-hub --no-create-home --shell /usr/sbin/nologin classroom-hub \
 && mkdir -p /app/data/media /app/data/convert-tmp /app/data/presentations /app/data/presentation-upload-tmp /tmp/classroom-hub \
 && chown -R 10001:10001 /app/data /tmp/classroom-hub

ENV NODE_ENV=production
ENV ROOMGOBLIN_STOCKFISH=1
ENV HOME=/tmp/classroom-hub
EXPOSE 3000 3020

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "Promise.all([fetch(require('./src/network').localHttpUrl(process.env.PORT||3000,process.env.BIND_ADDRESS)+'/health'),fetch('http://127.0.0.1:'+(process.env.MEDIA_PLANE_PORT||3020)+'/health')]).then(rs=>{if(rs.some(r=>!r.ok))process.exit(1)}).catch(()=>process.exit(1))"

USER 10001:10001
# Fail the build, rather than the deployed container, on unreadable source/assets.
RUN node tools/verify-image-permissions.js && node --check src/server.js && node --check src/media-server.js && node --check tools/reset-learning.cjs \
 && PYTHONPATH=/app/src/esphome /opt/esphome/bin/python -c "from aioesphomeapi import APIClient; import discovery, worker_entry, ast, os; from zeroconf import ServiceStateChange; names=set(); discovery.service_changed(names, zeroconf=None, service_type=discovery.SERVICE, name='fixture.'+discovery.SERVICE, state_change=ServiceStateChange.Added); assert names; ast.parse(open('src/esphome/worker.py').read()); assert not os.access('/opt/esphome', os.W_OK)"
CMD ["sh", "tools/start-roomgoblin.sh"]
