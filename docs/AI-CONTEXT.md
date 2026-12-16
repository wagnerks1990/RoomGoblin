For interactive in-game teaching, read [guided play](CHESS-GUIDED-PLAY.md). Keep prompts beside the board, explanations progressive, suggestions explicit and moves player-confirmed. Clear coaching cues on stale state or lost access; never coach live multiplayer.

Automation overlay editing is documented in [Automation overlays](AUTOMATION-OVERLAYS.md).
Preserve the legacy staged `timerOverlay` while optional `displayOverlays` use
independent server-owned deadlines and absolute visibility phases. Hiding,
repeating or editing overlays must not recreate media, reset countdowns, dispatch
recurring commands or bypass announcement ownership. Reuse the shared scene
model, fixed font choices, weather authorization and single display text fitter.

Teacher Piece Magic, opt-in idle draws and computer continuation: read [game lifecycle](CHESS-GAME-LIFECYCLE.md). Piece changes retain competitive results by operator request; keep internal position history, fresh class authority and inherited-move credit protection.

Chess reliability and classroom-scale follow-up: see [implementation and acceptance](CHESS-REVIEW-IMPROVEMENTS.md). Preserve old SCORM heartbeats, per-participant admission, explicit no-result archival, bounded engine queuing, fresh name/permission projections and presentation-only preferences.

For standalone Mario Kart 64, read [Mario Kart multiplayer](MARIO-KART-MULTIPLAYER.md).
For TV automation, read [leaderboard display setup](MARIO-KART-LEADERBOARD-AUTOMATIONS.md).
Use the existing Website action with the receiver's own origin; do not weaken
frame policies or embed the student sharing URL across origins. Dwell does not
restore previous content, and browser previews do not prove physical TV output.
Preserve four-player VS limits, private assignment bearers, queues, gateway isolation
and no grades/questions. Finishes are client reports; assets stay outside Git.
The `/learn/mariokart` race desk also uses session-bound teacher play/watch tickets.
Spectators are read-only and never occupy seats. Preserve teacher queue bench
semantics and opt-in reduced leaderboards on the existing student origin.

For Chess Arena behavior and remaining LMS acceptance, read [Chess Arena](CHESS-ARENA.md).
Keep server-owned legal moves/results, account-based global multiplayer standings,
separate computer/solo statistics, first-name/last-initial public rankings and class-authorized
teacher aliases. Reported LMS names enroll without passwords but never establish
verified identity or merge participants across assignments. Each seat retains its
original assignment. Recheck closed or paused assignments, revoked participants
and move revisions. Keep teacher chess pages/assets off the learner gateway. Synthetic tests are not live
Schoology, physical classroom or deployment acceptance.

Chess interaction enhancements add bounded computer worker search, persisted
creation request IDs, multiple saved games, server clocks and scoped draw actions.
Preserve returned handler promises and writer-freeze admission. The local TV
leaderboard is a narrow read-only projection, never a learner-gateway route.
Optional locally bundled 3D is presentation only; never let animation own results
or replay skipped revisions. See CHESS-RULES.md and CHESS-CINEMATIC-PLAN.md for
rules coverage, dead-position limitations and asset licensing.

Chess teaching adds locally packaged guides, lessons and independent questions.
Its exact POST hint extension accepts only a saved revision, derives the position
server-side and returns at most three factual legal examples. Require an owned
active solo/computer game, original assignment bearer, human computer turn and
available assignment/seat. Deny every multiplayer hint, including teacher seats
and watchers. Preserve the 12-per-learner/minute bounded limiter and no game,
clock, grade, attendance or standings mutations. Actual position hints now record
private assistance provenance so they cannot inflate adaptive strength evidence.
The coach is not a best-move
engine, a verified mastery score or a route to FIDE titles. See CHESS-TEACHING.md.

Adaptive Live is the default only for newly created computer games. Preserve old
difficulty IDs, exact saved histories and server CAS commits. Adaptive Practice
holds its initial band/style; Live/Coach may change bounded settings per reply.
Keep private profile and last-decision projections owner-only. Aggregate trends
must not reveal names, IDs, cross-class records or counts. Do not claim online
NNUE training or measured Elo. Native engine work stays outside SQLite
transactions and shares the two-search budget with legacy workers. `close`
cancels; ordinary `drain` waits and must never cancel accepted searches. Ship
matching GPL source and notices with the pinned engine. Read
CHESS-ADAPTIVE-BOTS-RESEARCH.md and CHESS-ENGINE-SOURCE.md.

The 32 original guided drills include a branching opening exercise, private spaced
review and assistance-aware teacher sequences. The optional four-position
starting-point check suggests practice without estimating ability or changing
grades, drill totals or adaptive strength. Private class concept summaries require
at least five contributors; never publish individual weaknesses.

Teacher studies validate FEN sanity, retain isolated private learner branches,
and support completed-game feedback. Explicit demonstration following must not
overwrite a private branch or unsaved notes. One-move control grants expire and
recheck original assignment authority; hide other learners' grant identities.
PGN import verifies a bounded mainline and creates only its final-position study;
reject unsupported variations rather than silently dropping them. Finished-game
analysis/retries, invitations, class events and puzzle runs keep their separate
authorization, revision, assistance and result boundaries. Read CHESS-STUDIES.md,
CHESS-LEARNING-PATHS.md and CHESS-STARTING-POINT.md before changing these contracts.

Guided training has a separate exact route allowlist, server-owned positions and
objectives, private revisioned sessions and assisted progress. No lesson, vision
round or profile changes SCORM grades or multiplayer results. Preserve the
original assignment capability/bearer and teacher-only chess workspace.
CHESS-REALISM-ASSETS.md records candidates and unverified downloads; do not treat
a source-page license badge or a public GitHub repository as imported asset rights.

Chess queue cleanup is waiting-only: an unjoined, zero-move multiplayer request
needs 24 hours without an update or owner heartbeat before expiry. Preserve the
row, null result, creation idempotency and transactional system audit. The bounded
minute sweep shares clock freeze/shutdown admission. Never infer forfeiture from
offline presence or delete active saved games. See CHESS-ENGINE-REVIEW.md.

# AI Project Context

Automation action Enabled state is persisted in the normalized SQLite action
table by migration 12. Preserve flags across save/read/reopen and retain default
enabled behavior for legacy records. Recover explicit saved flags only; never
guess previously unwritten follow-up state. Collection looping remains separate
from action sequence execution, and disabled/irrelevant editor controls retain
their saved values. See AUTOMATION-FRAMEWORK.md and AUTOMATION-DISPLAY-MEDIA.md.

Chess presentation supports adjustable local cameras and exact confirmed atomic
computer-pair animation. Never replay reconnect gaps or let visual queues delay
server authority. Multiplayer premoves are one ephemeral intent, scoped to the
own seat and exact match, revalidated against fresh server legal moves and sent
once through the existing revision-checked endpoint. Cancel on disabled, hidden,
blurred, changed or disconnected state; never persist or retry. See CHESS-ARENA.md.
CHESS-COM-FEATURE-ROADMAP.md and CHESS-COM-PLAY-FEATURES-RESEARCH.md are dated
public-source research inventories; use CHESS-ROADMAP-STATUS.md for implemented scope and remaining acceptance, rather than inferring blanket feature parity.

New learning packages use the [direct assignment data API](DIRECT-ASSIGNMENT-API.md):
no preapproved roster, signed launch, companion window or cookie dependency.
Reported SCORM names/IDs are attribution, not identity authorization. Keep private
participant bearers scoped to one assignment, token-free private-network presence,
manual attendance, generic teacher rubrics, server-owned AI jobs and grade privacy.
Never turn an enrollment-only package key into access to existing private records.
The signed-LMS contracts below remain authoritative for legacy signed delivery.


The native teacher entry is `/learn`; read `TEACHER-PORTAL.md`. Keep
the shared class context, retired-page 404s, atomic assignment/gateway saves
and private DOM clearing on session loss. Keep portal records class-scoped and teacher-only. Submission reviews are private
annotations, not automatic LMS grades. Activity pause blocks student writes;
hint/stage messages never authorize device commands. Preserve optimistic review
and command revisions, editable drafts during polling, and formula-safe CSV.

Learning telemetry uses an isolated loopback student gateway (3030), fresh signed
LMS connector flows, and per-event LAN presence challenges. SCORM stays in the
LMS. Retain exact route allowlists, first-name projections, explicit attendance
in manual mode, and signed identity plus fresh LAN presence in opt-in automatic
mode. Local Planning owns automatic class timing; preserve
shutdown/export admission, no effect replay, and native transient display expiry.
Read `docs/LEARNING-PLATFORM.md` before changing this boundary.


TV audio bridge writes return their queued handler promises and normalize the
latest desired targets in accepted order. Validate attach/detach and retain the
admitted Music Assistant generation through route and router awaits. Conditional
generation dispatch is private to bridge commands; preserve announcement guards,
writer drain, one-use tickets and visible partial/uncertain delivery outcomes.

Music command acknowledgments retain per-receiver/per-field order while their
handlers are pending. Later confirmed writes win; failures do not erase older
confirmed values. Release tracking in finally, and recheck connection generation
before compensation or persistence. Preserve returned handler writer ownership.

Music Assistant HTTP transport/body/parse failures retain uncertain execution
through fallback. TV audio restoration must not replay them. Current matching
telemetry may confirm audio without a write; explicit reconnect starts a new
restore owner. Keep operation identity on deferred timers and cleanup, and map
player IDs only to configured enabled receivers using the protected legacy prefix.

Music search submissions always retire prior response ownership, including
short queries. Clear the result-card cache when replacing its DOM with search
progress; the stable Favorites cache is independent.

TV audio restoration must recheck receiver connection identity, Music Assistant
connection generation, saved audio and shutdown/recovery admission after every
await. Retired restores cannot send mute, retry or mark the receiver restored.
See `audits/roomgoblin-modernization/music-tv-restore-ownership.md`.

The supported application bootstrap is shared by `npm start` and the container
wrapper. `src/application-bridges.js` explicitly installs ordered compatibility
routes on the Hub after handler tracking; importing bridges must not mutate
Express prototypes. Media child ownership is in `src/media-plane-process.js`; scheduled
music readiness is explicit, never a global timer override. HTTP handlers must
return their async work; detached writers need explicit tracking. Shutdown drains
accepted work before SQLite close and distinguishes automation interruption from
operator cancellation. Preserve the independent Full Recovery freeze/thaw path.
Full Recovery also drains returned mutating HTTP promises past response closure;
its freeze/thaw and initiating export proxy are excluded to prevent self-wait.
Veyon GET/HEAD routes and administrator config/keyring projections are included
because they can persist identity/key metadata. Keep the maintenance inventory
mirror in that barrier, while the read-only maintenance config mirror stays
available to recovery. Preserve authoritative identity before projection.
Read `APPLICATION-LIFECYCLE.md` before changing startup order or shutdown. The
modernization [audit index](audits/roomgoblin-modernization/README.md) maps the
requested subsystems to scoped source review, validation, delivery receipts and
acceptance limits. Its progress history preserves older status notes; historical
"pending" statements do not override later delivery receipts. Do not infer a
whole-repository line-by-line audit or physical-device acceptance from test counts.

Automation timing and task ownership are documented in `AUTOMATION-FRAMEWORK.md`.
Use monotonic wait duration and a one-second minimum continuing cycle. Keep
scheduled, recovered and manual task registration ahead of execution, with
unconditional cleanup outside fallible ledger/final-save work. Failure diagnostics
remain inside the owned recovery/shutdown task; interruption is not cancellation.

Ubuntu display lifecycle uses bounded background monitoring and the fixed native
maintenance worker, verified package digest/rollback and non-replayed scheduled
jobs. Read `UBUNTU-MANAGED-DISPLAYS.md`; preserve enrollment/receiver identity,
announcement-aware dispatch and Full Recovery drain.

Weather uses the existing scene/layout engine, a bounded server-owned cache and
authorized receiver projection. Keep provider credits in the footer, editable
overlay field selections, integrated sports-hour forecasts and unavailable/stale
states. Weather updates must not replace native media sessions or timer deadlines.
See `WEATHER-WORKSPACE.md` for source, permission and rollback boundaries.

Presentation start clears selected receivers before the first slide; idle Next,
Previous, Go and thumbnails preview locally and set the starting slide. Polling
must preserve a separately selected preview deck. See `PRESENTATION-CONTROLS.md`
for announcement priority, legacy receivers, testing and deployment boundaries.

## Managed Cloudflare remote HTTPS

RoomGoblin has an optional first-class Cloudflare provisioning path. Site-specific domains and Cloudflare resource IDs remain runtime database values; API credentials are encrypted secrets. The connector token is host secret state at `/etc/cloudflared/roomgoblin.token`. Provisioning may manage a remotely managed Tunnel, proxied DNS, Always Use HTTPS, Automatic HTTPS Rewrites, HTTP/3, Brotli, and optional Access. Existing same-name tunnels and conflicting DNS records are fail-closed unless explicit adoption/replacement is selected.

The tunnel exposes only the Hub through same-host loopback and uses `TRUST_PROXY_HOPS=1`; Cloudflare is never allowed to publish maintenance 3010, Host Agent, Docker, SSH, Veyon, MQTT, Music Assistant, or lab subnets. Cloudflare failure affects remote access only and must not gate Morning Announcements, scheduler recovery, Background Music reconciliation, managed displays/devices, local administration, updates, or recovery. Read `docs/ai/CLOUDFLARE-TUNNEL.md` before changing this feature.

## Runtime click-through regression guard

Controller-owned display test cards are served only from `/test-images/tv1.svg` through `/test-images/tv8.svg`. Media-command URL validation must allow those exact built-in assets while continuing to reject arbitrary same-origin paths, credentialed URLs, backslashes, and traversal-like inputs. The live 2026-09-18 controller click-through exposed this boundary when **Test Image** generated HTTP 400 despite the asset being shipped by RoomGoblin. Keep `test/full-project-audit-regressions.test.js` aligned with this allowlist.

## Displays & AV restoration

The operator retired room topology. Use the original TV Routing Matrix, TV/source
drawers, receiver Setup and Settings display editor. Read
`docs/TV-ROUTING-MATRIX.md` and `docs/ai/ROOM-TOPOLOGY.md`. Preserve existing receiver
and AV-label stores; leave `room.topology` archived and untouched. Do not restore
topology scripts, request wrappers or preference projections. Keep unchanged
matrix controls stable across polling and surface save failures.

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


Alpha.82 live-upgrade corrections and acceptance limits are documented in
`ALPHA82-UPGRADE-RECOVERY.md`. Preserve shared SQLite/ADB access under GID 10001
and the pre-rebrand Android signing identity during every install and restore.

## Docker network deployment contract

RoomGoblin uses least-privilege networking per service. The core Hub and maintenance containers retain their reviewed host-network contract; host networking is not the default for add-ons. Music Assistant and Govee2MQTT remain host-networked because their upstream LAN discovery/control protocols require it. Mosquitto uses the user-defined `roomgoblin-integrations` bridge with a loopback-only published MQTT listener. Managed Music Assistant also carries a bounded `/data/.roomgoblin-compat/wait-for-lan.sh` startup gate: it waits up to 60 seconds for the LAN-filtered adapter set to expose a usable IPv4 before execing `/usr/local/bin/entrypoint.sh --data-dir /data --cache-dir /data/.cache`. This prevents the observed early-boot `ip_addresses[0]` `IndexError` without hard-coding a site IP or weakening Docker restart behavior. Preserve explicit bind addresses, persistent mounts and secrets, never silently recreate adopted containers, and let Docker manage bridge/veth/firewall implementation state. See [Docker networking and migration](HOST-NETWORKING.md) for topology, migration, validation and rollback.

This document gives AI assistants a compact operational model of RoomGoblin. `AGENTS.md` is the primary contributor contract; this document expands the technical context.

## Purpose

Ubuntu multi-output enrollment and the restricted SSH kiosk runtime are documented
in [Ubuntu managed displays](UBUNTU-MANAGED-DISPLAYS.md). Keep one unique receiver
per enabled physical connector, stable EDID/connector checks and isolated profiles.
The installer snapshots desktop configuration; activation is explicit. Routine
management uses a forced command under a separate restricted key, never stored
bootstrap passwords or an arbitrary remote root shell.

RoomGoblin is a centralized classroom/lab control platform. It coordinates browser displays, scheduled automations, AV routing, lighting, Morning Announcements, Background Music, class schedules, school-cycle rules, Veyon lab management, diagnostics, backup/recovery, Docker integrations, Android/Google TV managed displays, and host-management functions.

Production installers and main-based updates pull exact CI-built GHCR images;
GUI checks select the latest trusted merged main SHA and recheck stale selections
before the native published transaction. Legacy semantic-release handling remains
a compatibility backend path. Do not reintroduce appliance-local builds as the default. Local compilation
is available only through the explicit `install.sh --build-local` development path.

CI treats secret scanning, pull-request dependency review, and high/critical
fixable vulnerability scans of both built runtime images as release gates. All
third-party actions must remain pinned to full reviewed commit SHAs, and
Dependabot covers npm, GitHub Actions, and the Android Agent Gradle build. The
tracked integration catalog is documentation/discovery metadata; its managed
image set must stay aligned with the executable maintenance/Host Agent allowlist.

## Manual media audio priority

Operator-started video and explicitly audible web/voice/SFX playback is a classroom takeover. It disables scheduled automation, requests cancellation of active occurrences, asserts Background Music priority, and pauses every Music Assistant player currently playing. Music Assistant pause failure must not block display playback.

`Resume Scheduled State` releases this takeover and reconciles managed Background Music. Do not automatically resume arbitrary Music Assistant players; their prior playback may have been manually initiated. Morning Announcements retain higher priority and their independent recovery contract.

## Operator workspaces

The GUI uses grouped navigation and native expandable sections to separate daily
controls from configuration and maintenance. See [Operator workspaces](GUI-WORKSPACES.md)
for styling ownership, responsive behavior and review requirements.
`public/controller/workspace.js` changes navigation presentation only; existing
page activation and authorization remain in `app.js`. Shared operator CSS is
opt-in and must not enter physical display, document or video playback layouts.

Veyon UI code is split into HTML/CSS/JS and uses bounded visible-preview workers,
decode-before-swap and labeled stale/error states. Backend transport is in
`src/veyon-transport.js`; session retries must preserve sensitive-read permissions,
backend-only keys and UID-specific cleanup. See the Veyon integration contract.
Desktop focus mode changes shell layout without reloading embedded tools.
Inventory filters retain hidden selections with explicit counts. Canonical product
marks use the supplied valid192 mascot; old400w/512 URLs are compatibility aliases.

## Optional Securly physical-console kiosk

The appliance may also use its directly attached monitor as an independent Securly Pass kiosk. This is a host-side Xorg/Openbox/Chromium Snap session, not a RoomGoblin container or application-health dependency. The production kiosk URL/code is local secret state under `/etc/roomgoblin/` and must never enter Git, logs, examples, or AI-generated patches. Preserve SSH and a separate sudo-capable maintenance account. The known-good Snap session uses the systemd user D-Bus bus, redirects Chromium away from tty1 file descriptors, uses the Snap-owned browser profile, and currently launches Chromium with `--disable-gpu` while Xorg continues to use the host GPU driver. Read `SECURLY-KIOSK.md` and `ai/SECURLY-KIOSK.md` before changing this path.

## Runtime architecture

```text
Ubuntu host
├── /opt/classroom-hub
├── classroom-hub-host-agent.service
│   └── /run/classroom-control-hub/host-agent.sock
└── Docker Engine
    ├── classroom-control-hub
    └── classroom-control-hub-maintenance
```

The main application must not receive broad host privileges. Host-level operations are delegated through the maintenance service to the native Host Agent over the Unix socket.

### Appliance control plane

The controller is the appliance control plane. It inventories Docker containers already present on the host and may perform authenticated lifecycle/log/inspection operations on discovered containers. New container creation remains restricted to reviewed supported integration image repositories.

First-class optional managed add-ons are:

```text
mosquitto                 eclipse-mosquitto:2.0.22
govee2mqtt                ghcr.io/wez/govee2mqtt:2025.04.13-17d43d72
music-assistant-server     ghcr.io/music-assistant/server:2.9.13
```

Setup and Infrastructure & Recovery expose these services. Existing containers should be **adopted without recreation** unless the administrator explicitly chooses deploy/recreate. Managed persistent data must live beneath the services root rather than container writable layers and should survive container removal/recreation.

The Host Agent extension may dynamically allow safe lifecycle/read operations for an existing discovered container, but `docker run` remains image-allowlisted. Do not replace this with an arbitrary root Docker command surface.

### Current network exposure

The appliance is intentionally **HTTP-only for ordinary administration in the current development/live-test phase**. The main application publishes port `3000` directly, with `HUB_BIND_ADDRESS=0.0.0.0` by default so trusted classroom/admin LAN clients can reach it. Caddy and the built-in HTTPS/TLS gateway were removed after alpha.70 deployment failures and will be redesigned later.

Do not assume an HTTPS reverse proxy exists. Do not add Caddy/TLS dependencies, certificate checks, `HUB_TLS_HOST`, `HUB_HTTP_PORT`, or `HUB_HTTPS_PORT` back into deployment/update health gates unless HTTPS is being deliberately reintroduced as a separate reviewed feature. With no reverse proxy, `TRUST_PROXY_HOPS` defaults to `0`.

HTTP is a temporary trusted-network deployment mode. Avoid exposing the appliance directly to untrusted networks or the public Internet. Windows lab-agent HTTP enrollment keeps an explicit `-AllowHttp` acknowledgement until TLS returns.

Full Recovery passphrases are a stricter boundary: the browser may transmit one
only through loopback or HTTPS terminated by a same-host loopback reverse proxy. A trusted LAN does not
make remote plaintext HTTP acceptable for `.rgbak` export/import.
An HTTPS proxy deployment must set the exact `TRUST_PROXY_HOPS` value and block
direct client access to the backend; forwarded transport headers are not a
security boundary when port 3000 remains directly reachable.

## Media-plane production invariant

Uploaded video/audio payload delivery is split from the controller/control plane. Port `3000` owns the controller, REST API, scheduler, display WebSockets, telemetry and media-session commands. Port `3020` owns authorized `GET/HEAD /media/*` byte-range delivery.

Preserve these rules:

- browser media uploads use owner-isolated resumable sessions and 45 MiB chunks;
- the default total-file ceiling is 5 GiB, while every proxied request must remain below Cloudflare's 100 MB limit;
- preserve chunk/final SHA-256 verification, content-signature validation, idempotent retries, cancellation, and abandoned-session cleanup;

- never move sustained MP4 transfer back onto port `3000` as a convenience fix;
- physical receivers keep signed asset authorization while controller/browser media requests may be authorized through the existing authenticated session;
- `:3020` responses use `Cross-Origin-Resource-Policy: cross-origin` because the receiver page and media listener intentionally use different ports; authorization still happens before bytes are served;
- Today/controller previews must not create live MP4 decoders; show a lightweight video-active placeholder instead;
- Display Studio/media-library cards must not instantiate full MP4 `<video>` elements as thumbnails;
- commanded receiver video starts in an autoplay-safe muted state, then applies the requested audio state after playback starts; if audible autoplay is blocked, continue muted rather than leaving playback stopped;
- live pause/seek/volume/rate/restart controls use the persistent media session and must not reissue the original media command;
- a large socket send queue on `:3020` can be healthy during playback if `:3000` remains responsive.

Alpha.84 received live production acceptance on 2026-09-18: playback, volume and live controls worked; both health endpoints were green; video backpressure appeared on `:3020` while normal control connections remained responsive on `:3000`. Read `docs/MEDIA-PLANE.md` and `docs/ai/MEDIA-PLANE.md` before changing this path.

## Persistent state

Treat these as runtime state, not replaceable source:

- `.env`
- `data/` and the SQLite database
- uploads/media/presentation data
- backups
- private keys and the master encryption key
- managed integration data beneath the services root
- site-specific hardware mappings and credentials
- Android/Google TV managed-device inventory, ADB keys, agent package and policy state beneath `data/android-tv/`

A Git update must preserve them.

The shared `data/` root is intentionally root-owned with group `10001` access so both the non-root application and hardened maintenance container can traverse it. Application-owned files remain UID/GID `10001:10001`; `data/backups` is maintained by the maintenance layer. Do not reintroduce code that chmods the entire shared data root to `0700`.

Upload/conversion publication must explicitly apply `0750` content directories
and `0640` content files after creation: storage/startup's private `0077` umask
filters creation modes, copied modes and converter output. Use the narrowly scoped
content helpers, never relax the global umask or identities. Keep partial
presentation conversion in the excluded `presentation-upload-tmp` root and
uncommitted resumable `.tmp` paths out of both operational validation and ZIP
creation. Existing private assets require separately approved bounded repair;
the updater still fails closed on unreadable committed content. See
`docs/PRODUCTION-UPDATES.md` and `test/content-backup-permissions.test.js`.

The current master key path is `/etc/classroom-control-hub/master.key`. Upgrades from older installations must preserve `/etc/classroom-hub/master.key` by migrating it rather than silently generating a replacement.

## Current known-good baseline

`1.0.0-alpha.84` is the current production-readiness review baseline.

Production deployment is currently validated only on `amd64` Ubuntu Server
24.04 LTS. Treat `arm64` as unsupported until both container images and the
Android/ADB build/runtime path are published and validated for that architecture.

Alpha.71 recovery invariants:

- Host Agent, maintenance, backend and stamped client versions converge;
- `MAINTENANCE_TOKEN` must be non-empty before container recreation;
- maintenance Compose health checks the Host Agent directly and does not wait on the main application;
- database and scheduler readiness must pass before an update is accepted;
- installer takes SQLite-safe backups of every `data/*.db` before migration;
- `DATABASE_FILE` is authoritative and must not silently switch to another existing database filename;
- built-in access profiles are repaired when their capability array is missing/empty; Administrator must resolve to `capabilities:["*"]`;
- password strings containing punctuation survive setup/login/scrypt verification;
- setup receiver IDs remain editable and display groups must be pruned to the saved receiver set;
- supported existing integration containers can be adopted without recreation;
- HTTP-only deployment must not regain a TLS-gateway dependency.

Alpha.80 Full Recovery invariants:

- the portable artifact is one AES-256-GCM `.rgbak` envelope using scrypt
  `N=32768/r=8/p=1`, a random 16-byte salt and 12-byte nonce, and an
  authenticated canonical bounded header;
- passphrases are memory-only, 16 characters minimum/1024 UTF-8 bytes maximum,
  and may cross the browser boundary only over loopback or HTTPS terminated by
  a same-host loopback proxy;
- the buffered payload default is 256 MiB and its absolute ceiling is 512 MiB;
- maintenance stages beneath `/host-backups/recovery-staging`; the Host Agent
  owns final paths, modes and IDs, serializes with
  `/run/classroom-control-hub-appliance-mutation.lock`, and journals under
  `/var/lib/classroom-hub/full-recovery`;
- every affected state root has a safety snapshot and any failed/interrupted
  transaction rolls all changed roots back before normal service resumes;
- the active database/master key, ADB private/public keys/named volume, and
  Android signing keystore/password are indivisible identity pairs/sets;
- acceptance requires SQLite integrity/schema/readiness and successful
  decryption of every `secret_store` row, plus application, scheduler, Host
  Agent, maintenance, version, asset and managed-device verification;
- only explicit `deploymentOwnership: roomgoblin` service state with the fixed
  reviewed image identity may be recreated; adopted/external collisions fail
  closed, and an owned service's saved stopped state is preserved;
- native Veyon identity recovery is restricted to the reviewed
  `VEYON_RECOVERY_ROOT=/veyon-recovery` mount.
- export acquires the Host Agent appliance lock and a one-use application writer
  freeze before database selection; it drains in-flight HTTP/WebSocket and
  scheduler/announcement/presentation/session/audio/update work, queues audits,
  and fails closed after 30 seconds rather than mixing points in time;
- authentication reads pause cleanup/activity writes during export freeze while
  still enforcing expiry/revocation. Update-status reads defer history writes
  until an unfrozen poll; neither read path may mutate a frozen SQLite snapshot;
- master, ADB, signing and native Veyon identities are stable-copied and
  revalidated under that host lock, and both freeze tokens are released on every
  success/failure path (with a bounded crash lease);
- an empty Veyon private-key bind placeholder means Veyon is unconfigured and
  is omitted; native `/opt/services/veyon-webapi` runtime files are not managed
  Docker state and are excluded;
- interrupted rollback serves authenticated Host Agent health before Compose
  reconciliation while rejecting mutation requests;
- pulled production images are accepted only when their OCI revision label
  equals the exact selected Git commit.

Verified classroom behaviors remain:

- HLS is the primary Morning Announcements live/offline signal for Ant Media player URLs.
- A valid HLS playlist is LIVE; a confirmed 404 is OFFLINE; transient network errors are not definitive offline evidence.
- Two consecutive OFFLINE checks are required before automatically ending active Morning Announcements.
- Announcement playback uses a locally controlled media element so volume/mute controls work.
- Morning Announcements are highest priority and pause Background Music.
- When announcements end, the scheduler performs a failsafe resync and re-runs the currently applicable winning display automations before Background Music resumes.
- Timer continuation is limited to an explicitly linked continuation of the same base class or period.

If `VERSION` is newer, use the newer release as the version source while retaining these invariants unless explicitly changed in the changelog.

## Database identity and migrations

Alpha.70 demonstrated that two valid-looking SQLite filenames can cause a successful container recreation to start against stale state. Never infer the active database solely from existence or file age when `.env` specifies `DATABASE_FILE`.

Before migration:

1. create SQLite-safe `.backup` copies for all database files;
2. stop the main application before replacing/canonicalizing an active database;
3. validate the destination with `PRAGMA quick_check`;
4. preserve the previous database file for rollback rather than deleting it;
5. update `.env` before recreating the application;
6. verify the live container's `DATABASE_FILE`, administrator account, scheduler and database health after restart.

Maintenance backup/restore and the application runtime must agree on database identity.

## Authentication and capability profiles

An explicitly assigned access profile is authoritative and fails closed. Missing/disabled profiles must not silently regain role-default permissions.

Startup recovery may restore the default capability array only when a built-in profile exists but has a missing/empty/invalid capability list. It must not overwrite a valid non-empty custom list.

Passwords are opaque application strings. Shell troubleshooting must use safe quoting/hidden input because characters such as `!` and `#` have shell meanings even though they are normal password characters to the browser/API/scrypt implementation.

## Setup wizard invariants

Stable receiver IDs are editable. The wizard validates uniqueness and uses the explicit receiver list rather than assuming `tv1..tvN`. When receivers are removed, every display group's member list must be filtered against the remaining devices before the configuration is saved.

Optional service discovery must distinguish these actions:

- **Adopt Existing** — persist/control an already running supported service without recreation.
- **Deploy/Install** — create a missing supported service using the reviewed template.
- **Recreate/Update** — explicit destructive container replacement while preserving managed data.

Do not show a button whose backend path intentionally rejects the same operation.

## Scheduler and automation model

School calendar state affects scheduled operations. No-school days suppress scheduled classroom operations. Remote days advance the cycle but suppress scheduled classroom operations while manual controls remain available. Delay and half-day rules affect schedule resolution.

Morning Announcements override conflicting display automation. Priority is enforced again at each display delivery, not only when an automation starts, so delayed or multi-step work cannot overwrite a takeover that began mid-run. Non-display portions such as lighting continue while only locked display targets are deferred. On release, do not restore stale snapshots. Re-evaluate the current schedule and select the newest currently applicable automation for each display target. If reconciliation fails, keep Background Music paused and retry rather than resuming audio against an unreconciled display state.

Scheduler readiness validates stored class and automation data. Invalid class times such as an end time before the start time must be rejected or repaired before migration is committed; health diagnostics should identify invalid records rather than returning only a generic failure.

## Integration model

Major integrations include MQTT/Govee, Pluto Mark I, Music Assistant / Sendspin, Veyon, Ant Media / HLS, browser display clients, Android/Google TV managed displays, and the native Host Agent.

Integration health must be independent. A Pluto failure must not make MQTT/Govee appear offline. Optional/slow hardware probes should run asynchronously and must not block the Overview screen.

Govee metadata and discovery-preference saves stage their candidate registry,
persist it, then publish live projections. Rejected validation or persistence
must leave current names, groups and enrollment policy unchanged. Keep physical
IDs, legacy registry keys, configured groups and name normalization compatible;
group names are own data properties during both saves and registry rebuilds.
See [Govee lighting ownership](GOVEE-LIGHTING.md) for read/write and transport
boundaries. Discovery enrollment/reconciliation has separate persistence paths.

Music Assistant managed Docker deployment uses host networking so local multicast discovery works and keeps its persistent `/data` outside the container. Native `veyon.service` and `veyon-webapi.service` are host-managed; the retired Veyon proxy container is not a supported managed add-on or recovery root.
RoomGoblin-managed Music Assistant recreations also install `/data/.roomgoblin-compat/sitecustomize.py` and set `PYTHONPATH` to it. This guard filters only Linux adapters whose `operstate` is explicitly `down` before Music Assistant/ifaddr builds Zeroconf interface lists; it exists to prevent dual-stack startup failure on hosts with Tailscale IPv6 plus inactive addressed Docker bridges. Preserve active/unknown interfaces and fail open when state cannot be read. RoomGoblin-owned containers require an explicit recreate to gain the guard, and that recreate must not be blocked by an offline Music Assistant authentication preflight. Foreign/adopted containers must refuse destructive recreate until their `/data` is migrated into the managed services root.
A live 2026-09-18 appliance also retains a separate legacy Compose deployment at `/opt/music-assistant` with `/opt/music-assistant/data:/data`. Its permanent repair is an in-place `.roomgoblin-compat/sitecustomize.py` plus `PYTHONPATH=/data/.roomgoblin-compat`; do not migrate that data root merely to apply the Zeroconf guard. Post-reboot acceptance proved Tailscale IPv6 can remain enabled, down Docker bridges can remain addressed, and 8095/8097/8927 remain healthy. Background Music scheduled startup must wait until the configured MA player is present/available and back off transient start failures rather than hammering `play_media` during provider initialization.

Background Music runtime tracks the player that actually started playback. Pause, stop, and resume must address that player even if configuration changes or a manual request supplied a player override. Changing the configured player or favorite while active stops the prior playback identity before reconciling the new schedule.

## Android / Google TV managed-display invariants

The first physically validated target is the Onn 4K Streaming Device running Android 14, product `wayne`, build `UKRB.260113.075.A1`.

Preserve these invariants:

- Enrollment/pairing and assignment/configuration are separate workflows.
- Pair once to establish ADB trust and a stable managed-device ID; use Edit for school/building/room/profile/display URL changes.
- Display Agent package is `org.roomgoblin.display`.
- Android inventory and ADB key material under `data/android-tv/` are persistent runtime state.
- The named Docker volume `classroom-control-hub-android-adb` is writable in the Hub at `/app/data/android-tv/.android` and read-only in maintenance at `/managed/classroom-hub/data/android-tv/.android`. Preserve the shared trust identity and this access boundary.
- Any release path that may change core Compose mounts must force-recreate the affected core services. The GUI updater must not rely on plain `docker compose up -d`; its ADB storage check verifies maintenance readability. Release acceptance also checks Hub write access and unchanged trust keys. Do not make the maintenance mount writable to satisfy older guidance.
- A blank Managed Displays page or permanent `Checking ADB…` after deployment may indicate Hub-to-maintenance network/proxy failure rather than lost pairing; inspect persistence before re-pairing.
- Hub and maintenance use host networking; maintenance remains loopback-only at `127.0.0.1:${MAINTENANCE_PORT:-3010}` and token-authenticated. Do not reintroduce `maintenance-agent:3010` service-DNS assumptions.
- Persistent ADB is opt-in and for trusted management networks only. The tested Onn preserves pairing trust but disables Wireless Debugging during reboot; the agent restores it and the managed endpoint returns on fixed port `5555`.
- Reboot is asynchronous. Temporary ADB loss is expected; UI uses bounded `Recovering…` state rather than immediate permanent failure.
- ADB may return before Android allows foreground kiosk launch; agent can transition through `Starting…` before `Running`.
- Hub recovery should verify/accelerate agent launch as soon as ADB reconnects instead of waiting for the normal background policy interval.
- Remote-shell compound scripts must be correctly quoted for Android `/system/bin/sh`; never pass an unquoted pipeline/conditional as a fragmented `sh -c` sequence.
- Android deep sleep is not the default scheduled power method on the validated Onn because it can remove the ADB/network management path. Keep kiosk/content scheduling, HDMI-CEC panel power, and advanced Android sleep separate.
- Managed Minimal Mode is reversible: audit first, disable only audited third-party user-0 apps, preserve `org.roomgoblin.display` and Android/Google TV core services, and provide Restore Apps.

Validated lifecycle: pair/enroll -> configure -> install agent -> persistent ADB bootstrap -> unattended reboot -> Wireless Debugging restored -> fixed `:5555` reconnect -> Hub Online -> agent starts -> assigned `/display/<id>` content returns. HDMI-CEC/physical panel power remains separate follow-up validation.

Canonical references: `docs/ANDROID-TV-DISPLAYS.md`, `docs/PERSISTENT-ANDROID-ADB.md`, `docs/MANAGED-ANDROID-MINIMAL-MODE.md`, `docs/ANDROID-TV-SUPPORT-MATRIX.md`, `docs/MANAGED-DISPLAYS-RECOVERY.md`, `docs/ai/ANDROID-TV-CONTEXT.md`, `wiki/Android-TV-Displays.md`, `wiki/Managed-Displays-Recovery.md`.

## Production configuration

The public repository intentionally uses generic configuration. Production endpoints, credentials, room names, calendar values, stream URLs, device IPs, and school-specific mappings must remain local.

The standard production checkout is `/opt/classroom-hub`. Older documentation or code referring to `/opt/classroom-control-hub` is migration-era configuration unless a deployment explicitly chose it.

School/classroom identity, integration settings and update policy are database-backed. Integration passwords, private keys, and tokens belong in the encrypted secret store and must never be returned by browser APIs. Environment variables remain bootstrap/migration fallbacks and host/container boundary configuration.

Browser displays use enabled stable display IDs without credentials by default. This URL-only behavior is an intentional trusted-classroom-network contract and must not silently become mandatory enrollment during security work. Administrators may opt into individually enrolled, revocable credentials after enrolling every enabled display. Enrollment links are one-use and expiring; raw codes and credentials must never be persisted or returned by administrative read APIs. Protected assets remain signed in either mode.

## Git and release workflow

`main` is the only integration/update source during active development. Work on
short-lived branches, pass PR checks, merge to main, and publish its exact image
pair. No production/staging/development branch or environment promotion is used.
Use the merge strategy permitted by the effective main ruleset (currently squash
only), without bypassing required checks/reviews or up-to-date branch requirements.
System Updates authorizes administrators before consuming shared read/mutation
quotas. Normal supported update flow:

```bash
sudo bash /opt/classroom-hub/deploy/update-production.sh
```

For development rebuilds after host state is established:

```bash
docker compose build --no-cache
docker compose up -d --remove-orphans
docker compose ps
curl -fsS http://127.0.0.1:3000/health
```

The web-managed updater uses GitHub releases and a native systemd job. It must verify backend, maintenance, Host Agent, database/scheduler health, ADB key-storage writability, and version convergence after recreation, and restore the prior source/data state on failure. It force-recreates both core services so new Compose mounts and hardening changes cannot be skipped by an old container. TLS/Caddy is not currently a release-health dependency.

## Documentation map

- `README.md` — public project overview
- `INSTALL.md` — installation/migration quick guide
- `GITHUB-MIGRATION.md` — Git-based migration and update workflow
- `docs/ARCHITECTURE.md` — architecture
- `docs/CONFIGURATION.md` — configuration
- `docs/CONTROLLER.md` — controller UI
- `docs/DATABASE.md` — persistence/database
- `docs/DEPLOYMENT.md` — deployment and rollback
- `docs/DEVELOPMENT.md` — development
- `docs/HOST-AGENT.md` — host agent
- `docs/OPERATIONS.md` — operations
- `docs/TROUBLESHOOTING.md` — troubleshooting
- `docs/ANDROID-TV-DISPLAYS.md` — Android/Google TV management
- `docs/PERSISTENT-ANDROID-ADB.md` — persistent wireless ADB recovery
- `docs/MANAGED-DISPLAYS-RECOVERY.md` — ADB storage/recreation recovery contract
- `docs/MANAGED-ANDROID-MINIMAL-MODE.md` — reversible managed-display cleanup
- `docs/ANDROID-TV-SUPPORT-MATRIX.md` — validated hardware/firmware matrix
- `wiki/` — Git-tracked mirror of GitHub Wiki pages

Update documentation in the same change whenever behavior or operational procedures change.

## Automation execution contract (alpha.72)

- Automation persistence is SQLite-authoritative even though compatibility helpers still use JSON-like file keys. Stale `data/automations.json` files are not authoritative when `LEGACY_JSON_MIRROR=false`.
- `Test Now` is an execution test, not a calendar eligibility test. It may use a linked class as a synthetic manual context when that class is not scheduled on the current day. The real scheduler continues to enforce school-cycle/date eligibility.
- Class-default display targets are a display-domain policy. They apply to primary display actions, display actions embedded in lighting/TV-led automations, and timer overlays. They never become lighting targets.
- Timer overlay failures and action failures must be returned and persisted with actionable details rather than only the generic `Completed with action errors` status.
- A legacy or empty cross-domain step must recover to that domain's `all` selector at execution time and be normalized on its next save. An explicit action target always overrides a linked class's display default. Explicit `all`, `hdmi-all`, and `hdbt-all` TV-power selections use Pluto's matching broadcast CEC command; selected TV subsets use individual output commands.
- Alternating automations use the authoritative school-cycle anchor from the configured schedule profile; the controller must not depend on an editor-only anchor field.

### Maintenance mutation boundary

Authenticated maintenance mutations share an appliance-wide limit of 30 requests per 60 seconds, enforced after token authentication and before both legacy and extension-wrapped routes. Excess writes return HTTP 429 with a Retry-After header; GET/HEAD/OPTIONS polling and health checks do not consume this budget. Forwarding headers cannot create new budgets. The counter is in memory and resets on a maintenance process restart.

## Display merge review boundaries (2026-09-09)

PR #27 retains one logical layout owner and adds `public/display/security.mjs` for receiver URL/proxy/identify validation. Never return a rejected raw URL from a catch block. External media is an explicit HTTP(S) signage feature, not permission to load javascript/data/file schemes or to navigate the top-level receiver. Keep external frames isolated, proxy paths same-Hub and identify resources bounded. See `docs/DISPLAY-LAYOUT-CONTRACT.md` for behavior and browser verification. Renderer revision: `dynamic-fit-20261027-1`; active title/subtitle/body/timer objects dynamically share the logical canvas and hard containment remains mandatory.

## Host installer group prerequisite

Resolve host GID 10001 before backup/data/secret mutation. The group inside the image is not a host group record. Source `deploy/host-group.sh`, reuse an existing GID or create `classroom-hub` only when its name and ID are free, and pass the verified name to install. Fail closed on conflicts/lookup errors; never renumber existing groups, add host users to this secret-readable group, or regenerate keys for this error. Keep `test/installer-host-group.test.js` coverage and `docs/HOST-NETWORKING.md` recovery instructions synchronized.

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
Preserve native encryption for configured keys and explicitly intentional
unencrypted nodes as documented in `ESPHOME-INTEGRATION.md`; never downgrade an
unknown encrypted device. Preserve private literal IPv4 targets, verified MAC
identity, composite subdevice/entity IDs, secret-store transactions, capability
checks and Full Recovery Export writer drain. Unknown/disabled entities are not
arbitrary native methods. Buttons/configuration controls require administrator
confirmation. Commands are never replayed after uncertain delivery, disconnect or
restart. Sensor state/reconnects are memory-only. Firmware, HA actions, automatic
mDNS enrollment and sensor-triggered automations are not implemented by this module.
Do not broaden this boundary or replace native encryption with unauthenticated
HTTP, an exposed worker port, arbitrary service calls, or privileged Docker access.

## Selective main updates and CI

Normal CLI updates select origin/main and use `deploy/update-plan.py` and the journaled native runner. An old installed runner is migrated only after the exact main image pair is verified; the candidate runner forces one full reconciliation and preserves pending-journal recovery. Legacy/deferred branch names are not active update sources. Compare each running image revision and the verified host/deployment record; never infer deployed state from HEAD alone. Preserve per-component image tags and immutable recovery IDs. Unknown deployment/migration inputs or configuration drift trigger full installer reconciliation. Source-only updates preserve the existing rollback point. See `PRODUCTION-UPDATES.md` and `CI-WORKFLOWS.md` for force-full, interruption recovery and the canonical-database limit.

Required publication workflows are now Validate (including Android debug and restrictive-context image coverage), Display browser regression, and Security gates. Semantic releases promote the published SHA image pair instead of rebuilding it. Do not restore duplicate standalone workflows or weaken these gates.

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

Preserve existing Veyon keys, multi-key authentication, inventory and DHCP identity, host package lifecycle, command recovery, standard monitoring/live view, screen/input lock, messaging, website/application launch, login/logoff, reboot/shutdown, and teacher demonstration controls. Retained command status endpoints are appliance-wide rate-limited, and mutation endpoints use a separate bounded write budget. Upstream/OEM add-ons remain installed/configured by the Veyon/OEM mechanism; RoomGoblin must not synthesize its own replacement plugin or bypass licensing. Read `docs/VEYON-OEM-POLICY.md` before changing Veyon behavior. For lifecycle updates, prefer apt; when the configured PPA lags, the only allowed fallback is the exact official Veyon Ubuntu release asset selected from upstream metadata and revalidated by the Host Agent for URL, SHA-256, distro, architecture, package identity, version, and upgrade direction.

## Automation action execution and media-session control

Automation action looping is per-action, never implemented by restarting the whole occurrence. Additional actions persist `executionMode`, `repeatCount`, and `repeatDelaySeconds`; continuous `loop` is native only for `display.media`, while other commands remain bounded repeats. Uploaded video uses a persistent receiver media session. Live play/pause/seek/volume/mute/rate changes use `display.media.control` and must not reissue `display.media`, because replacing the content command restarts playback. Receivers report bounded media-session status for the controller scrubber. Preserve Morning Announcements priority, scheduler winner reconciliation, Background Music recovery, stable receiver IDs and signed media URLs when changing this path.

## Automation sequence runner (schema v3)

Scheduled automation execution is pass-based and canonical on `actionSequence[]`. Every action independently uses `once`, bounded `repeat`, or continuous `loop` participation. The runner starts another pass only while at least two actions remain eligible, or while a bounded `repeat` action still has configured passes remaining. If the only remaining eligible action is `loop`, sequence processing stops and leaves its current state in place rather than reissuing it. Do not restore the old special-primary-action runtime or per-step in-place repeat model.

Continuous loops are valid for every supported action type, not only media. They must be cancellation-aware, class-end-aware, and capped to at most one zero-delay full pass per second. Newer overlapping scheduled occurrences supersede older running loops. Startup reconciliation and operator Resume recover currently applicable continuous occurrences outside the ordinary catch-up window. Manual live draft tests containing a continuous action are bounded to one pass.

Timer Overlay initializes after the first sequence pass so it works with continuous sequences. Morning Announcements still preempt display delivery and post-announcement reconciliation still restores current scheduled winners before Background Music resumes.

The Scheduled workspace uses time-ordered selectors. Media settings are content-aware: image, video, and paged-document controls must not be mixed indiscriminately. The old browser automation hotfix is retired; required compatibility logic belongs in the canonical controller/backend.


### Database and local-storage hygiene

SQLite is the authoritative store for structured configuration, identity,
authorization, scheduler/automation state, encrypted settings and bounded
audit/telemetry metadata. Do not move authoritative relational state to ad-hoc
JSON files as a performance workaround. Conversely, do not put media, diagnostic
archives, screenshots, backups, exports, caches or temporary staging blobs into
SQLite.

High-frequency successful polling belongs in coalesced telemetry rather than
append-only audit rows. Authentication must still validate every request, but
non-security `last_used_at`/last-seen bookkeeping should be rate-limited to
avoid needless WAL churn.

Verified app/host updates retain three automatic operational ZIPs and one
`pre-*.zip` safety archive, with the current revert backup retained inside its
applicable limit. Never prune while rollback authority is unavailable, unreadable
or incomplete, or when its pinned archive is missing. Automatic retention must
never match user-created archives or encrypted Full Recovery bundles. Diagnostic
downloads are temporary and must be removed after transfer.


### Database and local-storage hygiene

SQLite remains authoritative for structured RoomGoblin state. Large/generated payloads such as media, screenshots, diagnostics, backups, exports, caches, and temporary staging remain file-backed. High-frequency successful polling belongs in coalesced telemetry rather than append-only audit rows, and non-security last-seen/last-used bookkeeping should be rate-limited.

Automatic backup classification is explicit: update-generated operational archives use `auto-operational-*`, operator-created operational exports use `manual-operational-*`, and historical `classroom-hub-operational-*` archives are legacy automatic backups. Successful maintenance retains 3 automatic operational backups, 1 `pre-*` safety backup, and 3 `migration-*` snapshots. A pinned rollback archive is preferentially retained inside the applicable limit. Never auto-prune `manual-operational-*` or encrypted Full Recovery `.rgbak` bundles. Diagnostic downloads are temporary and must be removed after transfer.


### Backup retention runtime invariant

A full reconciliation must invoke retention after health/version convergence
from the newly installed maintenance layer itself. Do not rely only on the outer
update runner because that runner intentionally executes a stable snapshot from
the previous release. Enforce 3 automatic operational backups, 1 pre-* backup,
and 3 migration snapshots. Host-side migration and legacy cleanup must resolve
the configured `HOST_BACKUP_DIR` (default `/opt/classroom-hub-backups`) and
must not reintroduce the obsolete `/opt/classroom-control-hub-backups` path.

### Per-action automation dwell timing

Automation `repeatDelaySeconds` means the dwell/stay time **after an action executes and before advancing to the next eligible action**. `delaySeconds` is a pre-action wait. After the last eligible action, the runner returns to Action 1 only while at least two actions remain eligible; if only one `Loop continually` action remains, sequence processing stops and leaves that action's current state in place. Preserve canonical ordering, class-end cancellation, Morning Announcements priority, timer overlays, recovery, and cancellation behavior.

### Timer Overlay coverage across action sequences

Timer Overlay is event-level. Its `coverage` setting defaults to `all-display-actions`, which means RoomGoblin reasserts the same countdown after every display-content action (text, URL, media, image/document, or clear) so replacing the base display content does not remove the timer. `action-1-only` preserves the one-time overlay behavior. Reasserting a manual-duration timer must keep the original deadline rather than restarting its duration; class-end timers continue to resolve against the same class-end deadline. Morning Announcements priority still wins.

Live-TV containment note: renderer `dynamic-fit-20261022-1` retains a browser-independent mathematical ceiling before binary fitting. Title/subtitle are bounded by logical line height and intrinsic single-line width; timer chrome is bounded conservatively for its label/value stack. This guard exists because a live Chromium receiver reported apparently acceptable overflow metrics while visibly clipping glyphs at component caps.




### Manual automation resume boundary

Treat `Resume Scheduled State` as a hard ownership boundary. Any active manual continuous Run Now/draft automation must be cancelled and drained before scheduled state is reasserted. Do not allow a stale manual test loop to survive Resume and later repaint a display.


### Continuous recovery winner filtering

Do not recover every enabled continuous automation whose start time is earlier than now. Recovery must be constrained to current scheduler winners; otherwise an older or manually tested continuous event can be restarted after Resume Scheduled State and overwrite the intended current automation.

Playback watchdogs must track media time and, where available, decoded video
frames independently of network callbacks. Full-buffer/paused freezes require
bounded resume, live seek, decoder recovery and player-local reattachment. A
watchdog seek must not reset escalation as apparent playback progress. Retired
callbacks/retry timers cannot mutate successor HLS sessions. Browser autoplay
denial must be diagnosed separately and may fall back to muted video; never
claim JavaScript can manufacture activation or release announcement priority
because a receiver stalls. See the playback safeguards and physical acceptance
limits in `docs/MORNING-ANNOUNCEMENTS-DIAGNOSTICS.md`.

## PDF document viewer contract

Uploaded/converted PDF playback lives in `public/document-viewer/index.html`.
Serve the locked PDF.js `legacy/build` module and worker together through the
existing `/vendor/pdfjs/` route; kiosk engines may lack new built-in Map methods.
Do not remove upstream compatibility support or downgrade the dependency as a fix.
PDF.js 6 accepts `getDocument({url: file})`; the bare-string overload is removed
and fails before fetching bytes. Preserve the entire nested signed URL and the
existing protected-media policy. Bind viewer buttons explicitly by element ID
so the `next` function cannot shadow the Next button. Keep page timing, loop
semantics, receiver IDs, priority/recovery and stored uploads unchanged.
See `docs/AUTOMATION-DISPLAY-MEDIA.md` for tests and deployment acceptance.
`test/document-viewer.test.js` uses a small API fixture; the Chromium/Firefox
browser gate loads the actual locked PDF.js build/worker and inspects rendered
pixels. Fixture success is not physical-display or production-auth acceptance.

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

## Planning (Unreleased)

Read `PLANNING.md` before changing calendar/cycle/timetable behavior. The new
resolver is opt-in. Preserve A–H cycle identity separately from Green/White groups
and regular/Bison period membership. Repeated teaching segments share one class
ID; preserve per-segment deadlines, legacy fallbacks, transactional profile/class
membership migration and revision-checked preview/save. Calendar imports stage
locally and never infer district dates or dispatch devices.

## Display fallback and recovery status snapshots

Renderer `dynamic-fit-20261022-1` allows visible fallback glyph ink outside its
own line box only when the display region, natural-size probe and painted ranges
still contain it. Do not replace those region checks with a minimum font size or
restore child-height clipping for visible text. See `DISPLAY-LAYOUT-CONTRACT.md`.

Full Recovery status samples worker liveness before reading durable status, under
the job-start guard. A worker finishing during a poll keeps `running:true` until
the next poll rather than pairing stale `quiescing` with `running:false`. Preserve
failed-rollback journals and the event-driven completion-boundary regression in
`host-agent/test_full_recovery.py`; do not mask the race with test sleeps.

Planning startup conversion lives in `src/planning-migration.js` and runs after
class loading, before listeners/scheduler ticks. Preserve its SQLite transaction,
original snapshot, idempotent completion marker and existing-native-plan guard.
Import class-specific timings without merging transition/teaching records by
period. Do not replace saved cycle configuration with the preset, rewrite
automations/classes or enable the new resolver as a side effect of import.

## Planning and Scene Studio

Read `PLANNING-STUDIO.md` for timetable block links, temporary schedules,
shared visual layers, date-only classes, scene limits and widget data. Keep
`public/shared/scene.js` shared by the controller and receiver and continue using
`public/display/layout.mjs` for text fitting. Never load operator workspace CSS
on receivers. Explicit clock/block deadlines are required for lunch timers; an
absent override must never become Unix epoch or restart an elapsed countdown.

## Background Music Studio development

General Music Assistant status retains the connection generation captured with
its settings. Recheck before legacy player-list fallback and before success/error
projection; retired reads return 409 and require refresh. Do not pair old
configuration or players with a replacement connection's transport metadata.

Each Background Music start failure advances recovery once. Its current-generation
outer catch owns failed/requested accounting; an inner failed transition must not
clear the confirmation wait and accidentally count the same command twice.
Preserve uncertain-execution observation and retired-session isolation.

Player probe cache/pending work belongs to its player and Music Assistant
connection generation. Only the latest-started probe publishes the shared cache;
retirement forbids a legacy lookup retry across connection identities. Status
must recheck session/player/connection after awaiting telemetry and omit stale
readings, retaining current errors without attaching another output's failure.

Serialize accepted Background Music schedule writes and return the entire
queued HTTP handler promise through Stop, persistence and reconciliation.
Normalize each write against the preceding committed configuration. Only the
still-current generation acquired by a successful schedule Stop may clear its
schedule key or release manual Stop; preserve newer manual playback intent.

Music Assistant connection metadata and its optional encrypted token are one
SQLite transaction. Reset the persistent connection only after commit; failed
saves leave the prior identity active. Omitted or blank tokens retain the stored
secret, and browser responses never contain it.

Background Music control completions, recovery errors and player probes must
still own the session generation before updating shared runtime. Pause/Stop also
retain their effective player. Recheck current priority after awaited probes;
capture the generation acquired by an invoked control helper before awaiting it.
Late sleep, schedule-end or recovery work cannot overwrite successor intent.
Preserve current errors, manual-source ownership and late-play priority/Stop
compensation; command acknowledgement is not observed playback.

Music Assistant handshake callbacks, pending commands and timer cleanup belong
to their exact socket. Retired events must not clear a successor connection or
settle its requests. Recheck the returned authenticated socket after awaiting
connection. Explicit reset/configuration change/shutdown retires HTTP fallback;
ordinary transport errors retain allowed read/unsent compatibility. Preserve
the prohibition on replaying uncertain mutations and existing timeout bounds.

Music queue reads own a generation and selected-output identity. Ignore obsolete
successes and errors even after switching away and back to the same output;
clearing the selection retires pending reads. Preserve current errors, explicit
refresh recovery and the selected queue/item command boundary.

Read `docs/BACKGROUND-MUSIC-STUDIO.md` before changing recovery. `src/background-music.js` distinguishes command acknowledgement from observed playback, supplies bounded retry/backoff and progress-based stall detection. Manual source selection is owned by the same recovery lifecycle; explicit Pause/Stop, sleep and priority audio suppress recovery. Never infer audible output from server elapsed telemetry. Retain Sendspin identities/transport, provider credentials, existing service ownership and the guarded deployment path.

Reduced-motion scene fitting: shared attribution CSS must disable transitions
with `transition:none!important`, not a tiny nonzero duration. The latter creates
implicit font-size transitions and makes the synchronous receiver fitter measure
stale glyph sizes, collapsing scene bodies. Preserve the single fit engine and
painted-range checks. See `DISPLAY-LAYOUT-CONTRACT.md` and browser test 23.
