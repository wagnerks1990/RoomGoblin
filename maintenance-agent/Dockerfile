FROM eclipse-temurin:17-jdk-jammy AS android-agent-build

ARG ANDROID_COMMANDLINE_TOOLS=16111833
ARG ANDROID_COMMANDLINE_TOOLS_SHA256=0877a1d048fe4a24efe2eff536ca4223f7adeb58648bb81909d33c446918cfa8
ARG ANDROID_PLATFORM_TOOLS=36.0.2
ARG ANDROID_PLATFORM_TOOLS_SHA256=3afdea91441815ab41254193df0343d92c1b1c0d0237165c3a345c8af8891c31
ARG GRADLE_VERSION=9.6.0
ARG GRADLE_SHA256=bbaeb2fef8710818cf0e261201dab964c572f92b942812df0c3620d62a529a01
ENV ANDROID_HOME=/opt/android-sdk
ENV ANDROID_SDK_ROOT=/opt/android-sdk
# The release APK includes native ADB/Conscrypt libraries and Android's zipflinger
# can exceed Gradle's small default heap during :app:packageRelease. Keep the
# build deterministic on GitHub-hosted runners by giving the single-use Gradle
# JVM enough heap while limiting worker concurrency so total memory stays bounded.
ENV GRADLE_OPTS="-Dorg.gradle.jvmargs=-Xmx3072m\ -XX:MaxMetaspaceSize=512m\ -Dfile.encoding=UTF-8 -Dorg.gradle.workers.max=2"

RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends curl unzip ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /opt/android-sdk/cmdline-tools \
 && curl -fsSL "https://dl.google.com/android/repository/commandlinetools-linux-${ANDROID_COMMANDLINE_TOOLS}_latest.zip" -o /tmp/android-tools.zip \
 && echo "${ANDROID_COMMANDLINE_TOOLS_SHA256}  /tmp/android-tools.zip" | sha256sum -c - \
 && unzip -q /tmp/android-tools.zip -d /opt/android-sdk/cmdline-tools \
 && mv /opt/android-sdk/cmdline-tools/cmdline-tools /opt/android-sdk/cmdline-tools/latest \
 && rm /tmp/android-tools.zip \
 && (yes | /opt/android-sdk/cmdline-tools/latest/bin/sdkmanager --licenses >/dev/null || true) \
 && /opt/android-sdk/cmdline-tools/latest/bin/sdkmanager 'platforms;android-37.2' 'build-tools;36.0.0' \
 && curl -fsSL "https://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip" -o /tmp/gradle.zip \
 && echo "${GRADLE_SHA256}  /tmp/gradle.zip" | sha256sum -c - \
 && unzip -q /tmp/gradle.zip -d /opt \
 && ln -s "/opt/gradle-${GRADLE_VERSION}" /opt/gradle \
 && rm /tmp/gradle.zip
ENV PATH=/opt/gradle/bin:/opt/android-sdk/build-tools/36.0.0:/opt/android-sdk/cmdline-tools/latest/bin:$PATH
WORKDIR /android-agent
COPY agents/android-tv ./
# Maven/Google repository availability has occasionally failed a complete
# dependency graph in one GitHub-hosted build while sibling jobs succeeded.
# Retry the immutable Android build a bounded number of times and force a fresh
# dependency lookup after the first failure. Deterministic build failures still
# fail closed after three attempts.
RUN set -e; \
    build_ok=0; \
    for attempt in 1 2 3; do \
      refresh=""; \
      if [ "$attempt" -gt 1 ]; then refresh="--refresh-dependencies"; fi; \
      if gradle :app:assembleRelease --no-daemon --stacktrace --max-workers=2 $refresh; then \
        build_ok=1; \
        break; \
      fi; \
      echo "Android release build attempt ${attempt}/3 failed; retrying dependency resolution." >&2; \
      sleep $((attempt * 5)); \
    done; \
    test "$build_ok" = 1 \
 && test -s app/build/outputs/apk/release/app-release-unsigned.apk \
 && BADGING="$(aapt dump badging app/build/outputs/apk/release/app-release-unsigned.apk | head -n1)" \
 && printf '%s\n' "$BADGING" | grep -Fq "package: name='org.roomgoblin.display'" \
 && VERSION_NAME="$(sed -n 's/.*versionName = "\([^"]*\)".*/\1/p' app/build.gradle.kts | head -n1)" \
 && VERSION_CODE="$(sed -n 's/.*versionCode = \([0-9][0-9]*\).*/\1/p' app/build.gradle.kts | head -n1)" \
 && test -n "$VERSION_NAME" -a -n "$VERSION_CODE" \
 && printf '%s\n' "$BADGING" | grep -Fq "versionCode='$VERSION_CODE'" \
 && printf '%s\n' "$BADGING" | grep -Fq "versionName='$VERSION_NAME'" \
 && SHA="$(sha256sum app/build/outputs/apk/release/app-release-unsigned.apk | awk '{print $1}')" \
 && printf '{"package":"org.roomgoblin.display","versionName":"%s","versionCode":%s,"unsignedSha256":"%s"}\n' "$VERSION_NAME" "$VERSION_CODE" "$SHA" > /android-agent/agent-build.json

FROM node:22-bookworm-slim

ARG TARGETARCH
ARG ANDROID_PLATFORM_TOOLS=36.0.2
ARG ANDROID_PLATFORM_TOOLS_SHA256=3afdea91441815ab41254193df0343d92c1b1c0d0237165c3a345c8af8891c31
RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get upgrade -y && \
    apt-get install -y --no-install-recommends \
      bash ca-certificates curl zip unzip procps iproute2 dnsutils \
      iputils-ping jq coreutils util-linux sqlite3 python3 adb openssl openjdk-17-jre-headless && \
    rm -rf /var/lib/apt/lists/* && \
    if [ "${TARGETARCH:-amd64}" = "amd64" ]; then \
      curl -fsSLo /tmp/platform-tools.zip "https://dl.google.com/android/repository/platform-tools_r${ANDROID_PLATFORM_TOOLS}-linux.zip" && \
      echo "${ANDROID_PLATFORM_TOOLS_SHA256}  /tmp/platform-tools.zip" | sha256sum -c - && \
      mkdir -p /opt/android-sdk && \
      unzip -q -o /tmp/platform-tools.zip -d /opt/android-sdk && \
      ln -sf /opt/android-sdk/platform-tools/adb /usr/local/bin/adb && \
      rm -f /tmp/platform-tools.zip && \
      adb version && adb help 2>&1 | grep -q "pair HOST"; \
    fi
COPY --from=android-agent-build /opt/android-sdk/build-tools/36.0.0 /opt/android-build-tools
ENV PATH=/opt/android-build-tools:$PATH
RUN apksigner --version && keytool -help >/dev/null
WORKDIR /app
COPY maintenance-agent/package*.json ./
RUN npm ci --omit=dev --ignore-scripts \
 && rm -rf /usr/local/lib/node_modules/npm \
 && rm -f /usr/local/bin/npm /usr/local/bin/npx
COPY maintenance-agent/server.js ./
COPY maintenance-agent/extensions.js ./
COPY maintenance-agent/network.js ./
COPY maintenance-agent/backup-policy.js ./
COPY maintenance-agent/operational-archive.js ./
COPY maintenance-agent/operational-archive.py ./
RUN python3 -c 'import zipfile, hashlib, json'
COPY maintenance-agent/recovery-envelope.js ./
COPY maintenance-agent/android-tv-lib.js ./
COPY maintenance-agent/android-tv-configuration-owner.js ./
COPY maintenance-agent/android-tv-extension.js ./
COPY maintenance-agent/android-tv-persistent-adb.js ./
COPY maintenance-agent/android-tv-agent-v2.js ./
COPY maintenance-agent/android-tv-agent-artifact.js ./
COPY --from=android-agent-build /android-agent/app/build/outputs/apk/release/app-release-unsigned.apk /app/android-agent/agent-release-unsigned.apk
COPY --from=android-agent-build /android-agent/agent-build.json /app/android-agent/agent-build.json
# server.js remains the audited recovery implementation. Stamp its embedded
# diagnostic/health version from package metadata at image build time so the
# wrapper can evolve without duplicating that large file.
RUN RELEASE_VERSION="$(node -p "require('./package.json').version")" \
 && sed -i -E "s/[0-9]+\.[0-9]+\.[0-9]+-alpha\.[0-9]+/${RELEASE_VERSION}/g" server.js
RUN mkdir -p /work/uploads /managed/classroom-hub/data/android-tv /app/android-agent \
 && chmod 0644 /app/android-agent/agent-release-unsigned.apk /app/android-agent/agent-build.json
ENV PORT=3010
ENV ANDROID_TV_DATA_ROOT=/managed/classroom-hub/data/android-tv
ENV ANDROID_AGENT_BUNDLE_APK=/app/android-agent/agent-release-unsigned.apk
ENV ANDROID_AGENT_BUNDLE_META=/app/android-agent/agent-build.json
ENV ANDROID_AGENT_SIGNING_ROOT=/signing
ENV VEYON_RECOVERY_ROOT=/veyon-recovery
ENV HOME=/managed/classroom-hub/data/android-tv
ENV ANDROID_USER_HOME=/managed/classroom-hub/data/android-tv
ENV NODE_OPTIONS=--require=/app/extensions.js\ --require=/app/android-tv-extension.js\ --require=/app/android-tv-persistent-adb.js\ --require=/app/android-tv-agent-v2.js\ --require=/app/android-tv-agent-artifact.js
EXPOSE 3010
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/ready',{headers:{'x-maintenance-token':process.env.MAINTENANCE_TOKEN}}).then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node","server.js"]
