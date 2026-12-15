## Chess review follow-up

Read `docs/CHESS-REVIEW-IMPROVEMENTS.md`. Keep authenticated per-player budgets
separate from shared-school network admission. Old SCORM heartbeats must remain
compatible. Archival is explicit, audited and no-result, only for permanently
revoked seats; offline games remain saved unless the teacher explicitly enables
the bounded policy in `docs/CHESS-GAME-LIFECYCLE.md`. Teacher piece transformations
retain competitive results by explicit operator choice; preserve internal position
segments, legal-move validation and teacher-only access. Computer continuations
must preserve the original multiplayer game and exclude inherited moves from new
participation credit. Engine waiting work retains
the two-search bound and shutdown drain. Leaderboard caches must project fresh
names and class authorization. Presentation preferences never contain identities.

## Public chess browser testing

Read `docs/CHESS-PUBLIC.md`. Public chess is explicitly administrator-enabled and
uses a separate synthetic learning scope and private bearer, never direct SCORM
credentials, native cookies or name-based account recovery. Names are unverified
attribution; public projections reduce surnames. Preserve exact public page/asset
and chess-only API allowlists, fresh disable/revoke checks, and teacher-only full
name records. Browser play does not authorize grades, attendance or room effects.

## Chess roadmap continuation

Read `docs/CHESS-ROADMAP-STATUS.md`, `docs/CHESS-COMPLETED-REVIEW.md`,
`docs/CHESS-LEARNING-PATHS.md`, `docs/CHESS-COMPUTER-COLORS.md` and the related
study/event/challenge docs before changing these features. Completed-game analysis
must deny active matches, use the shared bounded engine and reauthorize before
persisting evidence. `white_id` remains the compatibility owner of computer
practice even when `human_color` is black; never rewrite existing histories.
Invites and class events require explicit participation; ending an event does not
end its matches. Lessons, study branches and puzzle runs never change grades or
competitive results. Keep teacher reports and authoring off the student gateway.

## Universal Chess Arena (MVP)

Read `docs/CHESS-ARENA.md` before modifying chess, direct SCORM, or learner identity. The universal chess lobby deliberately spans classes without expanding enrollment, administrative permissions, roster access, grade access, or student gateway reachability. LMS-reported names are attribution, not verified identity. Existing enrollment capability and per-student private bearer remain the only direct SCORM authorization. `/learn/chess` requires normal teacher login and must remain denied by the student gateway. Validate moves server-side and use transaction/revision checks. Before releasing, test actual Schoology launch/resume/grade, gateway denial, cross-class privacy and regression suite. Never use SCORM-reported fields to authorize physical attendance or effects.

Adaptive chess uses private outcome summaries and bounded engine selection, not
online model training or measured Elo. Read `docs/CHESS-ADAPTIVE-BOTS-RESEARCH.md`
and `docs/CHESS-ENGINE-SOURCE.md`. Preserve old game difficulty IDs and exact
histories; only new computer games default to Adaptive Live. No position advice
for live multiplayer. Guided drills and coordinate practice never change grades
or competitive results. Keep native search outside transactions, share the
two-search budget with legacy workers, and distinguish cancellation (`close`)
from waiting (`drain`). Ship matching GPL source with the pinned native engine.

# AI and Contributor Operating Contract

## Presentation start and preview

Read `docs/PRESENTATION-CONTROLS.md` before changing presentation controls.
Start clears only selected receivers before sending the first slide using legacy
compatible commands. Preview navigation must never dispatch live commands or be
overwritten by polling another deck. Preserve announcement priority at start and
dispatch, silent-slide Background Music behavior and flash-free live navigation.

## Securly physical-console kiosk

The optional Securly Pass kiosk is host-side and independent of RoomGoblin application/container health. Read `docs/SECURLY-KIOSK.md` and `docs/ai/SECURLY-KIOSK.md` before changing it. Never commit the production kiosk URL/code. Preserve the password-locked non-sudo `kiosk` account, a separate sudo-capable maintenance account, SSH, and the `Ctrl+Alt+F2` recovery path. Chromium Snap must use the systemd user D-Bus session, must not inherit tty1 standard file descriptors, and must use its Snap-owned profile. Keep kiosk failures from affecting Morning Announcements, scheduler recovery, Background Music, managed displays, Veyon, Docker integrations, or RoomGoblin health.

## Displays & AV restoration

The operator retired room topology. Use the original TV Routing Matrix, TV/source
drawers, receiver Setup and Settings display editor. Read
`docs/TV-ROUTING-MATRIX.md` and `docs/ai/ROOM-TOPOLOGY.md`. Preserve existing receiver
and AV-label stores; leave `room.topology` archived and untouched. Do not restore
topology scripts, request wrappers or preference projections. Keep unchanged
matrix controls stable across polling and surface save failures.
Receiver tools/group saves must require a unique enabled output mapping, never a
guessed `tvN`. Preserve long group keys and references; wrap them for readability
instead of automatically stripping historical `display-` prefixes.

Matrix reads use the shared `src/pluto-transport.js` status owner: one pending
scan, two-second monotonic cache, eight-second total read budgets and bounded
64 KiB response bodies. Keep cancellation active through bodies and retry waits.
Invalidate readings on command/connection changes without replaying uncertain
writes. Preserve returned handler ownership after browser disconnect and the
existing announcement, audit-freeze and shutdown contracts.

Legacy per-output TV schedules must use all physical announcement locks, save an
exact-minute claim before sending CEC and never replay an uncertain write after
restart. Persistence failures must release scheduler ownership and remain visible.
See `docs/TV-POWER-AUTOMATION.md` for the legacy and canonical contracts.


For alpha.84 live-upgrade fixes, read `docs/ALPHA82-UPGRADE-RECOVERY.md`.
Keep SQLite database/WAL/SHM access shared with maintenance (0660), ADB trust
group-readable (0750 directory/0640 keys), and legacy signing keys unchanged.

## RoomGoblin identity and rebrand contract

The current product is **RoomGoblin — Classroom & Lab Management Hub**. The canonical tagline is **Run the room. Manage the lab.** Read `docs/brand/AI-BRAND-CONTEXT.md` and `docs/ROOMGOBLIN-REBRAND.md` before changing product naming, logos, colors, setup copy, installer copy, managed-device presentation, or documentation.

New user-facing copy must say **RoomGoblin**. Do **not** perform blind source-wide renames of legacy compatibility identifiers. Alpha.77 deliberately migrates Android from `org.classroomhub.display` to `org.roomgoblin.display`; this requires uninstalling the old app and installing the new app rather than an in-place update. Appliance paths, environment variables, service/socket/container names, persisted storage keys, API contracts, device IDs, enrollment credentials, and ADB trust material remain protected compatibility identifiers unless a separately reviewed migration supplies rollback and data-preservation tests.

## Managed Cloudflare remote HTTPS

Cloudflare is an optional remote-access layer, never part of RoomGoblin's local classroom availability chain. Read `docs/CLOUDFLARE-TUNNEL.md` and `docs/ai/CLOUDFLARE-TUNNEL.md` before changing Cloudflare provisioning, public exposure, proxy trust, Full Recovery transport, or the connector installer.

Preserve these boundaries: API credentials stay in encrypted SQLite secret storage; tunnel connector tokens stay server-side and ultimately in `/etc/cloudflared/roomgoblin.token` mode 0600; tunnel ingress exposes only the configured RoomGoblin hostname to loopback; `TRUST_PROXY_HOPS=1` is the reviewed topology; same-name tunnel adoption and conflicting DNS takeover require explicit administrator consent; Access requires an explicit Allow selector and never replaces RoomGoblin authentication. Never publish maintenance, Host Agent, Docker, SSH, Veyon, MQTT, Music Assistant, or lab subnets through this feature. Do not make Cloudflare health gate Morning Announcements, scheduler recovery, Background Music reconciliation, display/device stability, updates, recovery, or local administration.

## SCORM student connection

The sole learning operator workspace is `/learn`. Retired teacher/platform,
standalone discussion, companion and old launcher pages return 404, without
redirects. New LMS packages use the direct API. Read `docs/LEARNING-FRESH-START.md`
for an explicitly authorized offline data reset; startup and updates must never
invoke it. Preserve unrelated room/device/media state and working API/AI service
connections. Backend signed-identity contracts remain separate from retired web
apps and must never be replaced by trusting reported SCORM names.

New direct API delivery is explicitly approved: read
`docs/DIRECT-ASSIGNMENT-API.md`. It needs no preapproved roster, signed launch or
companion window. An assignment enrollment-only capability creates an isolated
participant with a separate private bearer; reported SCORM names/IDs never claim
an existing private record or authorize physical attendance. Keep exact route
allowlists, cookie-free CORS, manual attendance plus fresh event-bound private
network proof, server-owned rubric grading jobs and teacher corrections. Tokens
never go to the LAN attester. Preserve the signed-LMS contracts below for legacy
signed delivery; do not require that handshake for direct assignment data.

Direct-package browse/review preview is a narrow shared-read extension: GET
`/api/v1/learning/direct/activities/:id/preview` requires the exact assignment
capability and returns only public instructions and visible shared posts. It
creates no participant and exposes no private assessment or teacher authority.
Keep the explicit method/path allowlist and existing private bearer boundaries.
Mixed or disputed rubric evidence stays in teacher review before publication;
eligible coaching may still post once. See the direct API and reliability docs.


The reviewed student-only exception is a dedicated loopback listener at 3030.
Read `docs/LEARNING-PLATFORM.md`. Preserve the exact route allowlist, signed LMS
identity, fresh per-SCO flow, and private direct-network presence attestations.
Do not route the student hostname to port 3000 or remove administrator Access.
Learning effects use the native renderer transiently; they must never persist
or replay on display reconnect. No physical validation without authorization.
Automatic classroom mode is an explicit one-time administrator configuration:
Planning supplies classes/timetable, signed LMS launches supply identity and
enrollment, and fresh direct-network proofs admit each event. SCORM names never
authorize attendance. Preserve manual mode, calendar suppression, teacher pauses,
class/assignment data and per-session proof binding. The metadata timer respects
shutdown/export freezes and never dispatches hardware or replays progress.
Teachers may opt a continuing arcade campaign into signed leaderboard updates
from any location. This changes only its arcade/completion snapshot, never room
attendance or eligibility for lights, sounds and other classroom effects. Existing
campaigns remain presence-gated until explicitly configured. Keep signed learner
identity, grade privacy, revision checks and scheduled display ownership intact.

An explicitly enabled dedicated arcade display reserves that receiver's content,
including exclusion from announcements and music. Read
`docs/LEARNING-ARCADE-DISPLAY.md`. Keep this opt-in; every other receiver retains
announcement priority. Do not delete saved schedules, enrollment or AV mappings.
Dedicated boards follow active mapped classes, wait between sessions and never
replay learner snapshots after reconnect. Keep maintenance and power controls.

## Docker network deployment contract

RoomGoblin uses least-privilege networking per service. The core Hub and maintenance containers retain their reviewed host-network contract; host networking is not the default for add-ons. Music Assistant and Govee2MQTT remain host-networked because their upstream LAN discovery/control protocols require it. Mosquitto uses the user-defined `roomgoblin-integrations` bridge with a loopback-only published MQTT listener. Preserve explicit bind addresses, persistent mounts and secrets, never silently recreate adopted containers, and let Docker manage bridge/veth/firewall implementation state. See [Docker networking and migration](HOST-NETWORKING.md) for topology, migration, validation and rollback.

This file is the authoritative project context for AI coding assistants and human contributors working on RoomGoblin.

## Source of truth

Read `docs/APPLICATION-LIFECYCLE.md` before changing startup or shutdown.
Install compatibility bridges explicitly through `src/application-bridges.js`
after handler tracking. Preserve their order and per-application registration;
do not restore import-time Express prototype patches.
Return HTTP handler promises and explicitly track detached writers so shutdown
can drain them before SQLite closes. Preserve the independent Full Recovery
freeze/thaw ownership and the ten-second failure deadline. Automation shutdown
is an interruption; never turn it into operator cancellation that prevents
current-winner restart recovery.
Full Recovery must also drain returned mutating HTTP handler promises after
response finish/disconnect. Keep freeze/thaw and the initiating export proxy
outside that mutation count so export cannot wait on itself.

Use the repository on `main` as the source of truth. Read this file before changing application behavior. Then consult, in order:

1. `VERSION` and `CHANGELOG.md`
2. `README.md`
3. `docs/AI-CONTEXT.md`
4. `docs/brand/AI-BRAND-CONTEXT.md`
5. the relevant document under `docs/`
6. implementation source
7. `wiki/` as the Git-tracked mirror of the GitHub Wiki

Do not infer production configuration from public defaults. Site-specific configuration belongs in runtime `.env`, persistent data, mounted secrets, or encrypted application storage.

## Current baseline

The current review baseline is `1.0.0-alpha.86`.

Verified live-test/recovery behaviors inherited by this baseline include:

- direct HTTP appliance mode with Caddy/TLS intentionally deferred;
- SQLite database path reconciliation after alpha.70 left competing database filenames;
- SQLite-safe pre-migration backups for every database file;
- startup repair of incomplete built-in access profiles, including Administrator `capabilities:["*"]`;
- punctuation-heavy local passwords preserved through JSON/scrypt login paths;
- maintenance-token, master-key, Host Agent, data-root ownership, scheduler and database readiness recovery;
- maintenance startup health that checks the Host Agent directly instead of waiting on the main application;
- appliance-wide Docker discovery and lifecycle control for existing containers;
- optional managed Docker integrations for Mosquitto, Govee2MQTT, Music Assistant and Node-RED with adopt-without-recreate and managed deploy/recreate paths; native Veyon services remain host-managed;
- setup receiver IDs remain editable and display groups are pruned when receivers are removed;
- Ant Media Morning Announcements live detection through HLS;
- local HLS playback with working announcement volume/mute control;
- Morning Announcements highest-priority display/audio lock;
- post-announcement failsafe scheduler resync;
- Background Music recovery after priority audio;
- class timer continuation rules and display/client version convergence;
- compatibility-safe RoomGoblin presentation defaults while legacy deployment/device identifiers remain stable.
- passphrase-encrypted/authenticated single-export full recovery with host-owned
  staging, complete safety snapshots, durable journal recovery and all-state
  rollback.
- Full Recovery Export is one cooperative point-in-time transaction: acquire the
  Host Agent appliance lock and one-use Hub writer freeze before database
  selection, drain active writers, snapshot/revalidate identity files, and thaw
  on every outcome. Do not regress to independently walking live roots.

When a later `VERSION` exists, it supersedes this baseline, but these behavioral invariants must remain covered unless a release deliberately changes them.

## Standard production layout

The standard production checkout is:

```text
/opt/classroom-hub
```

The native host agent is:

```text
classroom-hub-host-agent.service
/run/classroom-control-hub/host-agent.sock
```

Docker services/containers are:

```text
service: classroom-hub       container: classroom-control-hub
service: maintenance-agent   container: classroom-control-hub-maintenance
```

These identifiers are intentionally legacy-compatible internals, not the current product name.

Optional RoomGoblin-managed add-ons include:

```text
mosquitto                 eclipse-mosquitto:2.0.22
govee2mqtt                ghcr.io/wez/govee2mqtt:2025.04.13-17d43d72
music-assistant-server     ghcr.io/music-assistant/server:2.9.13
```

Native Veyon services remain host-managed. Existing Docker containers may be discovered and adopted for safe lifecycle/diagnostic control. Creation of new containers remains restricted to these pinned reviewed integration images; do not turn the Host Agent into an arbitrary root Docker command API.

Music Assistant host-network compatibility is part of the managed deployment contract: recreated containers must keep `/data/.roomgoblin-compat/sitecustomize.py` on `PYTHONPATH` so discovery/publish selection is pinned to the default-route LAN instead of Docker/veth/VPN interfaces. Managed recreations must also launch through `/bin/sh /data/.roomgoblin-compat/wait-for-lan.sh`; that gate waits at most 60 seconds for a usable LAN IPv4 and then execs the upstream image contract `/usr/local/bin/entrypoint.sh --data-dir /data --cache-dir /data/.cache`. Do not replace the gate with an unbounded wait, a site-specific IP, or a guessed entrypoint. Adopt-without-recreate remains non-destructive.
The live appliance may instead retain the validated legacy `/opt/music-assistant` Compose deployment and `/opt/music-assistant/data:/data`; preserve that data root and apply the compatibility shim in place. Scheduled Background Music must not issue volume/play commands until its configured Music Assistant player is registered and available; transient scheduled starts use a bounded backoff while manual controls continue to report immediate errors.

Persistent/runtime data must survive source updates. Never replace or commit production `.env`, databases, data, uploads, backups, master keys, private keys, credentials, or site-specific secrets.

Supported installers and update runners must not edit tracked files or change tracked executable bits inside the production checkout. Install executable copies into `/usr/local/libexec`; a completed install must leave `git status --short` empty when the checkout was clean beforehand.

## Upgrade model

During active development, `main` is the sole integration and update branch.
Use short-lived branches and checked pull requests into `main`; do not add
production/staging/development promotion branches or GitHub environment approvals.
The historical update script name is retained for compatibility. Normal flow:

```bash
sudo bash /opt/classroom-hub/deploy/update-production.sh
```

For development rebuilds after host state is established:

```bash
docker compose build --no-cache
docker compose up -d --remove-orphans
docker compose ps
curl -fsS http://localhost:3000/health
```

Take a filesystem/database-safe backup before production upgrades.

Existing-appliance `install.sh` invocations must enter the host-owned main updater
before mutations. Preserve the inherited-lock/private-journal installer admission
in `deploy/installer-transaction.py`, verified selective deployment identity and
fresh-bootstrap behavior. Never add a flag that bypasses the native snapshot or
allow raw `--build-local` to reinstall an existing appliance.


Operational backups intentionally exclude `data/media` and `services/metube/downloads`; uploaded/downloaded media is replaceable and must not block the mandatory pre-update backup. MeTube settings remain included and original downloads stay in place. Top-level `data/*.db`, `*.db-wal`, and `*.db-shm` identities are also excluded from the filesystem pass; the operational archive must contain only the separately created canonical SQLite snapshot, never stale legacy database files. Normal configuration-data restore preserves the live `data/media` directory because current operational archives do not contain it. Interrupted legacy restore recovery is the compatibility exception: older safety archives may contain media, so startup rollback must restore those archived media entries. Preserve the streaming Info-ZIP/ZIP64 writer and bounded Python inspection/extraction worker; never buffer whole operational archives or entries in Node. Operational entry limits use their expanded-size ceiling independently of encrypted `.rgbak` limits.

The GUI updater selects only the latest merged commit on trusted `main` and delegates the exact SHA to the durable `published` transaction in `classroom-hub-app-update.service`; semantic-release handling remains a compatibility backend path. Preserve its invariant: every update has a matching operational backup, version-aware health check, and automatic source/database rollback. Automatic updates remain opt-in and bounded by the database-backed maintenance window.

Core service recreation is also part of the updater contract. A release can change mounts, read-only/writable paths, environment, or networking without changing an image ID. The updater must therefore force-recreate `maintenance-agent` and `classroom-hub` when deployment inputs/configuration change or when rolling back a release. Published-source selective updates may retain unchanged components only after per-running-image source comparison and a verified deployment-configuration hash; unknown inputs/history must trigger full reconciliation. Read `docs/PRODUCTION-UPDATES.md`. Managed Displays shares the dedicated `classroom-control-hub-android-adb` identity volume: the Hub mounts it writable at `/app/data/android-tv/.android`, while maintenance mounts it read-only at `/managed/classroom-hub/data/android-tv/.android`. Preserve that split. The updater checks maintenance readability; release acceptance also verifies Hub write access and unchanged trust keys. Never grant maintenance write access to satisfy an obsolete recovery instruction. Do not replace the force-recreate deployment with a plain `docker compose up -d` unless equivalent tested mount reconciliation exists. See `docs/MANAGED-DISPLAYS-RECOVERY.md`.

## Database identity and recovery

`DATABASE_FILE` is authoritative. Installer/update logic must never silently select another SQLite filename merely because it exists. Before a migration, back up every `data/*.db` with SQLite's `.backup` API. If database filenames are reconciled, stop the application first, verify the destination with `PRAGMA quick_check`, preserve the previous file for rollback, and update `.env` before recreating the container.

The maintenance backup/restore implementation and application runtime must agree on the canonical active database. A release that can start against a stale alternate database is not acceptable.

### Full Recovery transaction

Alpha.80 Full Recovery exports exactly one `.rgbak` envelope. It uses
AES-256-GCM and scrypt (`N=32768`, `r=8`, `p=1`) with a random 16-byte salt and
12-byte nonce; the canonical bounded header is authenticated additional data.
Passphrases are 16 characters minimum and 1024 UTF-8 bytes maximum and must
never be persisted or logged. Buffered recovery payloads default to 256 MiB and
have an absolute 512 MiB limit.

Never accept a recovery passphrase from a remote direct-HTTP browser. Use
loopback or HTTPS terminated by a same-host loopback reverse proxy. Normal trusted-LAN HTTP support does not
weaken this passphrase-transport boundary.

Maintenance stages only authenticated, allowlisted content beneath
`/host-backups/recovery-staging`; the corresponding host root is
`${HOST_BACKUP_DIR}/recovery-staging`. The Host Agent serializes recovery and
updates with `/run/classroom-control-hub-appliance-mutation.lock` and journals
full recovery
under `/var/lib/classroom-hub/full-recovery`. Preserve recovery on restart:
unfinished transactions roll back from their complete safety snapshot before a
new mutation can begin. Bundle paths, UID/GID, and modes are evidence only;
fixed host policy owns destinations and permissions.

Commit the active database and master key as one identity, then require
`PRAGMA quick_check`, schema/readiness checks, and decryption of every
`secret_store` row. Treat ADB private/public keys plus the named
`classroom-control-hub-android-adb` volume as one identity, and the Android
signing keystore/password as another indivisible identity. Do not regenerate
either identity and report success. Native Veyon recovery is bounded to the
configured `VEYON_RECOVERY_ROOT=/veyon-recovery` mount.
The zero-byte `private.pem` created for the optional Compose bind is only an
unconfigured placeholder, not a recoverable identity. Native
`/opt/services/veyon-webapi` runtime files are not RoomGoblin-owned Docker state
and remain outside the portable managed-service archive.

On Host Agent restart, bind and serve the authenticated Unix socket before
resolving an interrupted recovery, while rejecting mutations with `423`.
Maintenance health depends on that socket, so core Compose reconciliation must
not run before the socket can answer health requests.

Only a service whose saved `deploymentOwnership` is `roomgoblin` and whose
image matches the fixed reviewed identity may be recreated. Never replace an
adopted/external service; fail closed on an ownership, name, or image collision.
Preserve the saved running/stopped state of owned services.

## Version convergence

A release is not complete until every user-visible/runtime version surface agrees. `VERSION` is the primary release value. The main image stamps controller, display, and Windows-agent runtime surfaces during the build; the maintenance image stamps its embedded runtime diagnostic version from package metadata; the Host Agent wrapper reports the release version while retaining the audited core implementation.

Published production images must carry
`org.opencontainers.image.revision=<exact Git commit>`. Install and web-update
paths compare that label with the selected trusted commit before deployment;
matching version text is not sufficient source identity.

Run repository validation and search for unintended stale current-baseline version strings before release.

## Operator GUI contract

The optional Windows daily-code sign-in pilot is documented in
`docs/WINDOWS-DAILY-SIGNIN.md`. Keep its installer, SYSTEM service and credential
provider separate from the existing four-file Lab Agent updater. No Hub/agent
update may activate it, change a Windows password or replace a loaded sign-in DLL.
Preserve explicit local installation, a separate administrator recovery account,
encrypted computer-bound enrollment, SYSTEM-only IPC, durable attempt/recovery
state and protected account SID checks. Never expose seeds, Windows passwords or
daily codes through logs, ordinary inventory or receiver projections. Physical
Windows sign-in/recovery and alternate-provider acceptance are required before
production rollout; algorithm tests and compilation do not establish acceptance.

Ubuntu managed display computers use `src/ubuntu-displays.js` and the fixed
`src/ubuntu-display/` SSH installer/control/session package. Read
`docs/UBUNTU-MANAGED-DISPLAYS.md` before changing this feature. Preserve pinned SSH
host identities, ephemeral bootstrap credentials, encrypted per-computer keys,
forced-command management, non-sudo kiosk sessions, first-install rollback and
Full Recovery writer drain. Protocol 2 maintenance is the fixed native
`lifecycle.py` worker, with a computer-wide lock, durable jobs and independent
boot recovery. Agent updates fetch fixed trusted-main files and must match the
running Hub package digest; never accept caller-provided code, URLs or arbitrary
revisions. Keep announcement-aware dispatch, claimed-before-send schedules,
non-replayed uncertain operations, native security-update policies and explicit
OS rollback limits. Every physical output has its own stable receiver;
monitor/connector changes fail closed. Do not share profiles/receiver IDs, guess
AV matrix mappings, expose arbitrary remote root commands, or couple Ubuntu
inventory to ADB health. Existing Android enrollment remains compatible.

Read `docs/GUI-WORKSPACES.md` before changing operator navigation or layout.
Scope shared workspace styles to `body.rg-workspace`; never load them into the
physical display renderer. Preserve capability-hidden navigation, stable control
IDs/handlers and the single display-layout engine when reorganizing controls.

### Veyon previews and condensed inventories

Veyon page code lives in `public/controller/veyon.{html,css,js}`; bounded image
transport is in `src/veyon-transport.js`. Preserve `lab.sensitive.read` on previews,
backend-only keys/UIDs, per-host authentication single-flight, active-reader pool
protection, bounded frame retries and decode-before-swap. Never infer authenticated
status from TCP reachability or swallowed errors. Read
`docs/VEYON-MUSIC-INTEGRATIONS.md` before changing this contract.

Filtered-out selections remain command targets and must be visibly counted.
Retain all commands, confirmations, modal password clearing and keyboard focus
when redrawing inventory. Focus workspace must not recreate iframe sessions.
Keep the supplied valid192 brand image as the default; legacy400w/512 URLs are
compatibility aliases with actual192 dimensions, not new high-resolution artwork.

## Critical behavior invariants

### Access profiles and authentication

An explicitly assigned profile is an authorization boundary and fails closed when invalid. Built-in profiles must remain complete during migration. In particular, `administrator` must be enabled with `capabilities:["*"]`. Startup recovery may repair a built-in profile whose capability array is missing/empty, but must not overwrite an existing non-empty custom capability list.

Passwords are opaque strings to the application. Characters such as `!`, `#`, `$`, quotes, backslashes and semicolons must survive browser JSON, API handling and scrypt verification. Shell tooling must use quoting/hidden input rather than interpolating credentials into unquoted shell commands.

### Setup wizard displays

Receiver IDs are stable identifiers and remain editable. Reducing the receiver list must remove stale references from every display group before saving. Friendly names may change without changing receiver IDs or invalidating optional display credentials. Stable URL-only access for enabled configured displays is the default and must not be changed to mandatory enrollment without an explicit product decision and migration plan.

### Managed integrations and Docker control

The controller is the appliance control plane. It inventories existing Docker containers and can perform authenticated safe lifecycle/log operations on discovered containers. Supported add-ons can be adopted in place without recreation or explicitly deployed/recreated from reviewed image repositories. Persistent integration data must remain outside container writable layers and must be preserved when an add-on container is removed/recreated.

Do not silently recreate an externally discovered service during adoption. Destructive removal/recreation must remain explicit.

### Media plane and persistent receiver playback

Port `3000` is the control plane; port `3020` is the uploaded-media byte plane. Keep large MP4 range traffic off the control/API/WebSocket listener. The media plane remains authorization-gated through the control plane and uses `Cross-Origin-Resource-Policy: cross-origin` only so an already-authorized receiver on port 3000 can consume bytes from port 3020.

Large media uploads use owner-isolated resumable sessions on port `3000` with
45 MiB chunks and a default 5 GiB total-file ceiling. Preserve exact-size and
SHA-256 verification for chunks and completed files, server-side file-signature
inspection, idempotent retries, pause/resume/cancel behavior, and expiry cleanup.
No individual proxied request may approach Cloudflare's 100 MB limit.

Controller previews and media-library cards must not become extra MP4 decoders. Physical receivers are the playback authority. Start commanded receiver video in an autoplay-safe muted state, then apply requested audio after playback begins; fallback to muted playback instead of stopping when audible autoplay is blocked. Live play/pause/seek/volume/rate/restart must mutate the persistent session and not replace the media command.

Production acceptance on 2026-09-18 verified healthy control/media endpoints, working playback and controls, multi-megabyte backpressure isolated on `:3020`, and responsive `:3000` control traffic. See `docs/MEDIA-PLANE.md` and `docs/ai/MEDIA-PLANE.md`.

### Automation action loops and media sessions

Per-action looping must never be implemented by restarting an automation occurrence. `display.media` loop mode is receiver-native and preserves the active HTML5 media session. Live volume/seek/pause/rate changes use `display.media.control`; do not reissue `display.media` for control-only changes because replacing the media command restarts playback. Non-media actions may use bounded repeat only. Preserve Morning Announcements priority, Background Music reconciliation, scheduler occurrence identity and display recovery.

### Morning Announcements

Morning Announcements have highest priority whether started manually or automatically. While active, conflicting display automations must not overwrite announcement targets and Background Music must be paused. When announcements end, the scheduler must re-evaluate the current moment and re-trigger the winning currently applicable display automations before Background Music resumes.

Do not restore a stale display snapshot or blindly replay all earlier events.

### Timer

Timer chaining is allowed only for the matching continuation of the same underlying base period/class. Adjacent normal periods never chain solely because they are close in time. Transition pseudo-classes are terminal standalone timers.

### Background Music

Read `docs/MUSIC-MAINTENANCE.md` before changing integration updates or recovery.
Preserve opt-in stable updates, idle/announcement gates, native appliance locking,
cold Music Assistant image/data rollback and persisted restart budgets. Apollo
playback recovery requires an explicit output binding and sustained native speaker
idle evidence. Music Assistant caches Sendspin position anchors during healthy
playback; their age is never a frame-heartbeat or stall signal. Preserve pinned
server/MAC/enrollment identity and reject stale or ambiguous speaker observations.
Apollo updates require the pinned CAST-1 identity and Stable channel; claim before send,
verify the exact version after reconnect, and never replay uncertain flashing.
Keep native ESPHome domain/subdevice/key entity identities distinct. Existing
unencrypted native API enrollments remain supported without changing their keys.

Normal visual automations do not disturb Background Music. Unmuted priority video/stream/audio pauses it. It resumes only after priority audio ends and display automation reconciliation has completed. Remote days suppress scheduled Background Music while manual controls remain available.

### Display authentication

Classroom receivers use enabled stable display IDs without credentials by default. This is an intentional trusted-network product choice. Individual enrollment is optional and administrator-controlled; when enabled, store only hashes server-side and return a raw credential only once. Configuration saves and display renames must not invalidate optional credentials; removing a display must remove them.

## Hardware and integrations

Public source must stay generic. Do not hardcode production IPs, stream IDs, credentials, school names, calendars, or tokens into tracked defaults.

Important integrations include MQTT/Govee, Pluto Mark I, Music Assistant, Veyon, Ant Media/HLS, displays, and the native Host Agent. Health of one integration must not falsely mark unrelated integrations offline. Slow or optional probes must not block initial Overview rendering.

School and classroom identity and theming are stored in the SQLite site profile and exposed to browser surfaces only through presentation-safe responses. This project is intentionally education-only. Keep the Kyle Wagner attribution present on all current user-facing pages.

## System Updates GUI contract

The administrator System Updates page follows the latest merged commit on trusted `main`; it must not use semantic release channels as its normal selection mechanism. A GUI check may discover a newer main commit before CI publication completes, but installation must pass only that exact SHA into the native `published` transaction. Preserve the two-stage trust boundary: the Hub checks GitHub/local fast-forward state and stale selection, then the native runner independently fetches trusted main, verifies ancestry and the exact immutable image pair before any source/runtime mutation. Never add an arbitrary-SHA input, pull source before image preflight, bypass the mutation lock/journal, or create a backup that substitutes for the runner's post-preflight operational backup. Automatic updates use the same path. Keep previous-deployment rollback available and show commit identity in status/history because multiple main commits may share one VERSION string. Fixed appliance-wide read/mutation quotas must charge only requests accepted by the shared administrator predicate, so rejected callers cannot consume the administrator budget. Keep recognizable rate middleware before `requireAdmin`, and skip rejected callers using the same predicate as the guard.

## CI workflow identity contract

The consolidated required workflows are `Validate`, `Display browser regression`, and `Security gates`. Android debug, native Windows artifact qualification and restrictive-image coverage live inside Validate; see `docs/CI-WORKFLOWS.md`. Only allowlisted Markdown-only PRs may omit expensive platform/browser/image steps through `tools/ci-scope.py`; unknown inputs and every main push require full coverage. Keep Node/policy/security checks on documentation PRs and stable check-emitting jobs. Do not restore the duplicate native Windows workflow or retired source-patching workflow. Workflow `name:` values are consumed by both `.github/workflows/publish-main-images.yml`
and `.github/workflows/docker-publish.yml`. `Display browser regression` also runs
operator GUI tests; describe coverage in job/step names without renaming this gate.
Keep `test/production-image-install.test.js` workflow-identity coverage passing.
A merged source commit is not installable until its exact Hub and maintenance images
are published; never recommend retagging another commit or bypassing validation.
Bootstrap and source updates select `main`, but only its exact published image
pair may be deployed. No workflow creates or advances a deployment branch.
Preserve selective reconciliation, the legacy-runner migration, main ancestry,
image verification, backups and rollback. Keep local branches/commits intact;
legacy production and detached recovery checkouts transition safely to main.
See `docs/PRODUCTION-UPDATES.md`; never replace this with an unconditional pull.
The effective main PR ruleset controls merge methods; it currently permits squash
only. Preserve required checks, up-to-date branches and resolved reviews. Never
bypass protections or claim an administrative setting changed without verifying it.

## Testing before commit/release

At minimum run the validations represented by `.github/workflows/validate.yml`:

```bash
node --check src/server.js
node --check src/storage.js
node --check src/startup-recovery.js
node --check maintenance-agent/server.js
node --check maintenance-agent/extensions.js
node tools/validate-controller.js
python -m py_compile host-agent/server.py host-agent/start.py
docker compose config
docker build -t classroom-control-hub:test .
docker build -t classroom-control-hub-maintenance:test maintenance-agent
npm test
```

The independent `Security gates` workflow scans full Git history for secrets
and reviews pull-request dependency changes at moderate severity or higher.
The main validation also blocks on high/critical fixable vulnerabilities in
both built runtime images. Release and validated-main image publication must
wait for these gates. Keep third-party actions pinned to reviewed full commit
SHAs. Dependabot covers both Node dependency graphs, GitHub Actions, and the
Android Agent Gradle graph.

For behavior changes, add targeted regression checks and document what was actually verified. Never claim production testing that was not performed.

## Documentation contract

Changes that alter architecture, configuration, installation, operations, recovery, APIs, branding, or user-visible behavior must update the corresponding file in `docs/` and, when relevant, the matching page in `wiki/`.

`wiki/` is the repository mirror of the GitHub Wiki. Keep it synchronized with the actual Wiki after documentation changes. Branding changes must also update `docs/brand/AI-BRAND-CONTEXT.md` when they change how future assistants should work.

## Security

Never commit or reproduce live secrets. Keep `.env`, private keys, database files, backups, and secret material out of Git. HTTP-only alpha deployments must be restricted to a trusted classroom/admin LAN until TLS is deliberately reintroduced and tested.

### Maintenance mutation boundary

Authenticated maintenance mutations share an appliance-wide limit of 30 requests per 60 seconds, enforced after token authentication and before both legacy and extension-wrapped routes. Excess writes return HTTP 429 with a Retry-After header; GET/HEAD/OPTIONS polling and health checks do not consume this budget. Forwarding headers cannot create new budgets. The counter is in memory and resets on a maintenance process restart.

## Host installer group prerequisite

Resolve host GID 10001 before backup/data/secret mutation. The group inside the image is not a host group record. Source `deploy/host-group.sh`, reuse an existing GID or create `classroom-hub` only when its name and ID are free, and pass the verified name to install. Fail closed on conflicts/lookup errors; never renumber existing groups, add host users to this secret-readable group, or regenerate keys for this error. Keep `test/installer-host-group.test.js` coverage and `docs/HOST-NETWORKING.md` recovery instructions synchronized.

### Sendspin transport ownership

The backend's dedicated Sendspin relay is in `src/music-assistant-sendspin.js`. It uses the configured audio port (normally 8927), not the API/web-player socket on 8095; the API token never enters raw audio frames. Keep the browser on the existing ticketed same-Hub proxy and preserve the single display-layout engine. Do not reintroduce PR #22's patch scripts or direct-browser/auto-fit experiments. See [Sendspin architecture and selective review](docs/MUSIC-ASSISTANT-SENDSPIN.md).

Keep each active display host on its own receiver ID. Preserve bounded relay
close diagnostics and browser `lastProxyClose`; never log proxy ticket URLs or
raw peer reasons. Stale close callbacks may log but cannot mutate successor
sessions. A browser autoplay warning followed by `ctx=running` is recovered
context state, not evidence that the transport is failing. Read
`docs/ai/BROWSER-DISPLAY-AUDIO-CONTEXT.md` before changing this lifecycle.
Unattended desktop Chrome/Edge requires administrator-managed autoplay policy;
JavaScript must not pretend to manufacture user activation. Keep policy examples
generic and origin-scoped; never commit a production appliance address.

### Managed Android trust boundaries

The exported Android configuration receiver is an ADB bootstrap surface, not a general inter-app API. Keep it guarded by the platform `android.permission.DUMP` permission so `adb shell am broadcast` remains compatible while ordinary apps cannot replace the display URL, Device Agent token, persistent-ADB policy, or root-tools policy.

Treat the staged APK and its JSON metadata as mutable application data. Before every install or artifact-ready response, verify the APK signature and compare its certificate digest with the protected keystore identity under `/signing/android-agent`; metadata alone is never signing authority. Preserve the one-time complete-pair migration from the older direct `/signing` layout.

Wireless ADB endpoint recovery must bind a changed mDNS address to the saved per-device Android ID. A firmware/build fingerprint is shared by devices of the same model and must never authorize reassignment. Device Agent HTTP work must remain bounded by fixed worker, queue, header, body, and socket-timeout limits.

## Fixed product identity

Product name, descriptor, tagline, logo and favicon always use the supplied
RoomGoblin identity. Settings and Setup must not expose custom product-name or
asset-URL controls. Preserve school/room labels, device names, display prefixes,
timezones and theme settings. Old identity overrides are ignored on reads and
canonicalized on normal saves; do not delete uploads or migrate compatibility
identifiers. See `docs/ROOMGOBLIN-REBRAND.md` for the current contract.

## Embedded lab viewport and preview diagnostics

The controller owns normal scrolling for same-origin Veyon/Windows frames through
`embedded-workspaces.js`. Preserve frame nodes/sessions and the published child
viewport when changing layout; a content-height iframe must not poll every screen.
Modal bounds use the visible parent viewport. Standalone lab pages remain usable.
Veyon root reachability (including HTTP 404) is not authentication or screen proof.
Preserve bounded PNG fallback and sanitized failure stage/code responses; do not
expose raw upstream text, keys or UIDs in preview errors.

## Veyon command recovery

Use the server-owned bounded command queue for classroom feature commands.
Preserve per-host ordering, request-ID deduplication, dispatch-time authorization,
latest lock intent and read-back confirmation. One-shot commands with uncertain
outcomes must not be blindly replayed. Only reversible RoomGoblin-owned lock/broadcast mode
metadata belongs in the SQLite journal; never persist login arguments or UIDs.
Fresh Hub startup clears owned locks and broadcast modes instead of restoring
stale classroom intent.
Queue workers must participate in Full Recovery Export pause/drain accounting.
Do not report unavailable feature state as false or broadcast-stop failures as
success. See `docs/VEYON-MUSIC-INTEGRATIONS.md` for recovery semantics.

## Native ESPHome boundary

ESPHome device management uses `src/esphome.js` and the private stdin/stdout
`src/esphome/worker.py` worker with the pinned official `aioesphomeapi` client.
Read `docs/ESPHOME-INTEGRATION.md` (or `ESPHOME-INTEGRATION.md` from docs).
Preserve mandatory native encryption, private literal IPv4 targets, verified MAC
identity, composite subdevice/entity IDs, secret-store transactions, capability
checks and Full Recovery Export writer drain. Unknown/disabled entities are not
arbitrary native methods. Buttons/configuration controls require administrator
confirmation. Commands are never replayed after uncertain delivery, disconnect or
restart. Sensor state/reconnects are memory-only. Firmware, HA actions, automatic
mDNS enrollment and sensor-triggered automations are not implemented by this module.
Do not broaden this boundary or replace native encryption with unauthenticated
HTTP, an exposed worker port, arbitrary service calls, or privileged Docker access.

## Receiver editor recovery

The receiver editor lives in the collapsed `receiverSettings` form under Displays
& AV, linked from Settings and the TV drawer. Keep its `RECEIVERCFG` draft separate
from poll-refreshed `S.avConfig`. Preserve drafts when editing/removing groups.
Do not infer receiver IDs from output numbers or choose the first of several
receivers sharing an output. Receiver tools require a unique saved assignment;
physical matrix routing and power remain independent. Cleanup of empty repeated
`display-` groups is explicit and limited to the draft until saved; never rewrite
schedule references or delete nonempty/custom groups automatically. Follow
`docs/TV-ROUTING-MATRIX.md` for recovery and validation details.

## Veyon OEM-only boundary

RoomGoblin supports the host-managed upstream/OEM Veyon installation, its normal configuration, and upstream/OEM add-ons only. Do not vendor, build, install, restore, or expose custom/community Veyon plugins, RoomGoblin-native Veyon bridges, experimental browser tools, local Veyon analysis services, custom endpoint command shells, or pilot package builders. The Veyon web workspace may use only the reviewed upstream WebAPI operations already mapped in the core command allowlist. Feature discovery is informational and must never auto-enable an unreviewed action.

Preserve existing Veyon keys, multi-key authentication, inventory and DHCP identity, host package lifecycle, command recovery, standard monitoring/live view, screen/input lock, messaging, website/application launch, login/logoff, reboot/shutdown, and teacher demonstration controls. Upstream/OEM add-ons remain installed/configured by the Veyon/OEM mechanism; RoomGoblin must not synthesize its own replacement plugin or bypass licensing. Read `docs/VEYON-OEM-POLICY.md` before changing Veyon behavior. For lifecycle updates, prefer apt; when the configured PPA lags, the only allowed fallback is the exact official Veyon Ubuntu release asset selected from upstream metadata and revalidated by the Host Agent for URL, SHA-256, distro, architecture, package identity, and version.

## Manual media priority

Operator-started video and explicitly audible web/voice/SFX playback is a classroom takeover: pause scheduled automation, request cancellation of active occurrences, assert Background Music priority, and pause every currently playing Music Assistant player. Resume Scheduled State releases the takeover and reconciles managed Background Music, but must not auto-resume arbitrary players. Morning Announcements remain higher priority.

## Automation sequence execution

Automation runtime is canonical on `actionSequence[]`. Do not special-case Action 1. Every action participates per sequence pass: `once` on pass 1, `repeat` through its configured pass count, and `loop` on every pass while the sequence still needs another pass. Start another pass only when at least two actions remain eligible, or when a finite `repeat` action still has configured passes remaining. If the only remaining eligible action is `loop`, stop sequence processing and leave its current state in place instead of reissuing it. Multi-action continuous loops remain cancellable, class-boundary-aware, supersedable by newer overlapping scheduled occurrences, recoverable after process restart/operator Resume, and protected by the zero-delay cycle floor.

Preserve Morning Announcements priority, scheduler occurrence identity/recovery, Background Music reconciliation, stable targets, and database compatibility. Timer Overlay must initialize after the first pass so a continuous sequence cannot starve it. Keep media controls content-aware in the editor. Do not reintroduce `public/shared/automation-hotfix.js` or a second legacy automation editor.

Playback watchdogs must track media time and, where available, decoded video
frames independently of network callbacks. Full-buffer/paused freezes require
bounded resume, live seek, decoder recovery and player-local reattachment. A
watchdog seek must not reset escalation as apparent playback progress. Retired
callbacks/retry timers cannot mutate successor HLS sessions. Browser autoplay
denial must be diagnosed separately and may fall back to muted video; never
claim JavaScript can manufacture activation or release announcement priority
because a receiver stalls. See the playback safeguards and physical acceptance
limits in `docs/MORNING-ANNOUNCEMENTS-DIAGNOSTICS.md`.

## TV-power aggregate intent

Read `docs/TV-POWER-AUTOMATION.md` before changing scheduled TV power. Preserve
explicit All/HDMI-All/HDBT-All selectors through the canonical action sequence;
expanded IDs are for resource/priority checks, not a replacement for broadcast
intent. Never broadcast after announcement filtering or while any configured
receiver is announcement-locked. Keep typed output/connection rows through
partial filtering so forced HDMI/HDBT selection survives. Individual output
metadata must not narrow an aggregate or redirect its last unlocked target.
The override is an internal function option, never a persisted/browser field.
Do not replay uncertain CEC writes. Test the real sequence and single-action
handler together; helper-only and source-string tests missed this regression.

Startup and Resume Scheduled State must preserve the same aggregate intent.
Keep per-target winner scoring unchanged; coalesce to one broadcast only when
the same aggregate step/occurrence owns every current TV winner and its complete
resolved scope, with no receiver locks. Partial overrides retain individual
commands and their typed transports; never broadcast then replay the overriding
TV command. Test real winner selection and reconciliation, not only Run Now.

Announcement TV-power protection is enforced again at the shared CEC dispatch
boundary using every locked receiver's physical `avOutput`, before deduplication
can hide aliases. Known legacy tv1..tv8 IDs may use their implicit same-number
port only when `avOutput` is absent. Explicit blank/invalid mappings and unmapped
named receivers fail closed: TV power is deferred, not guessed. A protected
physical port blocks both transports conservatively. Individual payload output
overrides are checked too, and locks are rechecked between individual writes.
Deferral is surfaced as priority ownership, not an adapter failure. Do not weaken
this boundary to an ID-only filter or automatically retry deferred CEC writes.
