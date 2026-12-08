[Ubuntu VM SCORM pilot](docs/LEARNING-VM-PILOT.md): automatic private VM allocation, generated guest credentials and a browser console. Development only; deployment and live Schoology acceptance remain pending.

Chess Arena: [SCORM play, teacher monitoring and TV standings](docs/CHESS-ARENA.md). Reported Schoology names enroll without a separate password. Teacher workspace: `/learn/chess`; local TV page: `/chess/leaderboard`. Interactive boards, clocks, multiple saved games and optional stone-warrior graphics require the matching backend and freshly exported ZIP. Live Schoology and classroom GPU acceptance remain pending.

Chess learning also includes finished-game replay/review, private study branches and feedback, teacher demonstrations with expiring one-move control, verified PGN final-position import, class events and separate puzzle runs. These source additions require release verification and a matching backend/package; see [implementation and acceptance status](docs/CHESS-ROADMAP-STATUS.md).

Chess teaching adds offline piece guides, lessons and independent practice questions, with requested explanations restricted to owned solo/computer games. Multiplayer receives no position-specific hints. See [teaching and fair-play boundaries](docs/CHESS-TEACHING.md) and [realistic character asset research](docs/CHESS-REALISM-ASSETS.md). The integrated practice bank contains 38 original server-validated drills, private spaced review, teacher sequences and a four-position starting-point check; no title, rating or learning outcome is promised. The optional cinematic cast includes a documented CC0 head derivative, original armor and horse/fortress forms; further realistic models remain research candidates.

# RoomGoblin

[Mario Kart 64 multiplayer](docs/MARIO-KART-MULTIPLAYER.md): ungraded SCORM build
with automatic four-player heats, queues and a teacher race desk. Deployment was
verified December 1, 2026; Schoology/classroom acceptance remains pending. Use the
[leaderboard automation guide](docs/MARIO-KART-LEADERBOARD-AUTOMATIONS.md) for
on-demand or scheduled TV standings. Game assets are supplied locally outside Git.

Chess development now includes fixed and adaptive computer challenges, private
guided practice and coordinate training. See [implementation and release status](docs/CHESS-ROADMAP-STATUS.md)
and [engine source/licensing](docs/CHESS-ENGINE-SOURCE.md). Adaptive profiles never
merge students by reported names or expose another class's private play history.

[Discussion reliability](docs/LEARNING-DISCUSSION-RELIABILITY.md) documents SCORM
readiness, draft recovery, bounded assessment retries and the remaining model/LMS
qualification requirements.

[Music maintenance](docs/MUSIC-MAINTENANCE.md) covers stable Music Assistant and
Apollo CAST-1 updates, cold rollback, bounded service recovery and playback repair.

[Veyon OEM-only integration policy](docs/VEYON-OEM-POLICY.md) defines the supported Veyon boundary: upstream/OEM Veyon configuration and upstream/OEM add-ons only; RoomGoblin does not ship custom Veyon plugin pilots or experimental browser tools.

## Displays & AV

[Ubuntu managed displays](docs/UBUNTU-MANAGED-DISPLAYS.md) enrolls an Ubuntu
computer with an independent RoomGoblin receiver on each connected display output.
Managed Displays includes the SSH setup wizard, screen assignment, preview,
diagnostics, fleet health/history, scheduled Ubuntu/Chromium/agent maintenance,
verified agent rollback and desktop rollback alongside Android devices.

Use the [TV Routing Matrix](docs/TV-ROUTING-MATRIX.md) and its TV/source drawers. Room topology has
been removed. Existing names, receiver IDs, mappings, labels, groups and credentials
are preserved. Receiver setup uses count/IDs again; Settings manages receivers
and AV mappings through the Receiver Settings link. The collapsed receiver editor
under Displays & AV supports mapping repairs and explicit empty legacy-group
cleanup. Reload the controller after upgrading.


**Classroom & Lab Management Hub**  
*Run the room. Manage the lab.*

RoomGoblin is the branded successor to Classroom Control Hub. The product name, operator interface, setup experience, device-facing presentation, and documentation use **RoomGoblin**. Compatibility-sensitive internal identifiers from earlier releases are intentionally retained until an explicit migration is tested and documented.

Background Music development: [Music Studio and recovery](docs/BACKGROUND-MUSIC-STUDIO.md).

Weather displays: [Weather workspace, forecasts and adjustable overlays](docs/WEATHER-WORKSPACE.md).

Sports displays: [School boards, roster imports and approved source refresh](docs/SPORTS.md).

## Compatibility contract

Existing installations must continue to work through the rebrand. The following
legacy-compatible or migrated-and-protected identifiers remain part of the
deployment contract:

- `/opt/classroom-hub`
- `CLASSROOM_HUB_*`
- `org.roomgoblin.display` for alpha.77 and later Android installations
- `classroom-control-hub*` systemd, socket, container, and transitional GHCR aliases
- existing setup/browser storage keys, database identifiers, device enrollment IDs, and public API names

Do not rename these merely for cosmetic consistency. A future internal-identifier migration must provide upgrade, rollback, data-preservation, and device-compatibility tests first. See [`docs/ROOMGOBLIN-REBRAND.md`](docs/ROOMGOBLIN-REBRAND.md) and [`docs/brand/BRAND-GUIDE.md`](docs/brand/BRAND-GUIDE.md).

## Docker network deployment contract

RoomGoblin uses least-privilege networking per service. The core Hub and maintenance containers retain their reviewed host-network contract; host networking is not the default for add-ons. Music Assistant and Govee2MQTT remain host-networked because their upstream LAN discovery/control protocols require it. Mosquitto uses the user-defined `roomgoblin-integrations` bridge with a loopback-only published MQTT listener. Preserve explicit bind addresses, persistent mounts and secrets, never silently recreate adopted containers, and let Docker manage bridge/veth/firewall implementation state. See [Docker networking and migration](docs/HOST-NETWORKING.md) for topology, migration, validation and rollback.

> **Status:** `1.0.0-alpha.86` — alpha software. Production deployment remains limited to reviewed, backed-up `amd64` installations. Normal administration may use the trusted-LAN HTTP deployment; recovery passphrases require loopback or HTTPS through a same-host proxy.

The [direct assignment API](docs/DIRECT-ASSIGNMENT-API.md) reports SCORM activity
and returns controls, automatic responses and rubric-based AI grades without
preapproved rosters or companion windows.

The native [Teacher portal](docs/TEACHER-PORTAL.md) brings assignments, submissions, teacher review, discussions, activity controls, classroom sessions, class accounts, setup and audit
into one class-scoped workspace. Older learning management URLs redirect here. SCORM classroom progress uses an isolated student connection and teacher-controlled celebrations. See [Learning platform](docs/LEARNING-PLATFORM.md) for setup, network presence, and acceptance requirements.

## What it does

RoomGoblin provides a single web controller for classroom and lab operations, including:

- stable URL browser displays with optional individually enrolled credentials and digital signage
- scheduled classroom automations
- priority live/morning announcements
- Background Music through Music Assistant
- AV routing and TV control integrations
- encrypted native [ESPHome devices](docs/ESPHOME-INTEGRATION.md) with verified enrollment, sensor states and supported entity controls (Unreleased)
- lighting integrations through MQTT
- class schedules, cycle days, closures, delays, half-days, and remote-day rules
- automatic upgrade import of existing schedules into Planning drafts, preserving current scheduling and automation records (Unreleased)
- visual [Planning and Scene Studio](docs/PLANNING-STUDIO.md) with temporary/block-based scheduling, shared overlays, drag-and-drop scenes and fitted live widgets (Unreleased)
- unified [Planning workspace](docs/PLANNING.md) with school calendar, A–H/Green/White/Bison mapping, reusable timetables, split class segments and reviewed date changes (Unreleased)
- reusable [special-day timetables](docs/SPECIAL-DAY-SCHEDULES.md) for date-assigned class times (Unreleased)
- lab/client management integrations
- appliance-wide Docker inventory/lifecycle controls
- optional managed integration deployment/adoption
- optional managed Cloudflare Tunnel/DNS/HTTPS provisioning for remote administration
- diagnostics, backup/recovery, and host-management tooling
- optional attached-monitor Securly Pass kiosk with separate admin/SSH recovery

For browser audio troubleshooting, see [Sendspin close diagnostics](docs/MUSIC-ASSISTANT-SENDSPIN.md#browser-reconnect-diagnostics).
Use a unique receiver ID on each active display host.

## Operator interface

The controller groups daily room controls, content, planning and administration
into searchable workspaces. Advanced options expand when needed, with responsive
layouts for smaller screens. Desktop focus mode gives embedded tools more room;
Veyon and Windows inventories support compact views and filters, and Veyon previews
show explicit retry and last-frame states. See [Operator workspaces](docs/GUI-WORKSPACES.md) for
navigation, styling boundaries and the unreleased redesign scope.

## Architecture

```text
Ubuntu host
├── /opt/classroom-hub                    # legacy-compatible install path
├── classroom-hub-host-agent.service      # legacy-compatible service name
│   └── /run/classroom-control-hub/host-agent.sock
└── Docker
    ├── classroom-control-hub
    └── classroom-control-hub-maintenance
```

The application and maintenance service run in containers. Host-level operations are delegated to a narrow authenticated systemd Host Agent instead of giving the main application broad host privileges.

### Appliance control plane

The controller inventories Docker containers already present on the appliance and can perform authenticated lifecycle/diagnostic operations on discovered containers. Existing containers can be adopted without recreation.

First-class optional add-ons can also be deployed/recreated from Setup or Infrastructure & Recovery using reviewed image repositories:

```text
mosquitto                 eclipse-mosquitto:2.0.22
govee2mqtt                ghcr.io/wez/govee2mqtt:2025.04.13-17d43d72
music-assistant-server     ghcr.io/music-assistant/server:2.9.13
nodered                   nodered/node-red:4.1.14-22
```

Native `veyon.service` and `veyon-webapi.service` remain host-managed rather than being deployed as a proxy container. Persistent add-on state remains under the managed services root rather than container writable layers. Removing/recreating a supported add-on preserves its managed data directory.

This is intentionally **not** an unrestricted root Docker-command API: new container creation stays restricted to reviewed supported integration images, while existing containers can be discovered/adopted for safe appliance administration.

### Trusted-LAN HTTP and optional Cloudflare HTTPS

The appliance continues to expose the local RoomGoblin service directly on the trusted classroom/admin network:

```text
http://APPLIANCE-IP:3000/controller/
```

Default network settings remain:

```text
HUB_BIND_ADDRESS=0.0.0.0
HUB_PORT=3000
TRUST_PROXY_HOPS=0
```

Do not expose port 3000 directly to the public Internet. For optional remote HTTPS, RoomGoblin can provision a dedicated outbound Cloudflare Tunnel and proxied DNS hostname from Setup or **Settings -> Integrations & Hardware**. The same-host connector targets loopback, sets the reviewed `TRUST_PROXY_HOPS=1` topology after explicit provisioning/restart, and remains failure-isolated from local classroom operation. See [Cloudflare managed provisioning](docs/CLOUDFLARE-TUNNEL.md).

## One-command appliance install

On a clean `amd64` Ubuntu Server 24.04 LTS machine, download and run the reviewed bootstrap:

```bash
curl --proto '=https' --tlsv1.2 -fsSL \
  https://raw.githubusercontent.com/wagnerks1990/RoomGoblin/main/deploy/bootstrap.sh \
  -o /tmp/classroom-hub-bootstrap.sh
sudo bash /tmp/classroom-hub-bootstrap.sh
```

The bootstrap filename and `/opt/classroom-hub` target remain legacy-compatible
for existing automation. The source repository is now RoomGoblin. The bootstrap
installs Docker Engine and Compose from Docker's signed package repository,
clones `main`, waits for its exact CI-published images, generates unique appliance credentials, installs the
native Host Agent, starts the containers, verifies component health, and prints
the first-time setup URL. Review the downloaded script before running it.

Production images are currently validated only for `amd64`. Do not use the
bootstrap on `arm64` until multi-architecture Hub/maintenance images and the
bundled Android/ADB toolchain have passed the same release validation.

Use the web controller for routine upgrades and rollback after initial installation. The bootstrap refuses to overwrite an existing installation unless `CLASSROOM_HUB_REINSTALL=true` is explicitly supplied.

## Main-based updates

During active development, main is the only integration and update branch. Use
short-lived work branches and checked PRs into main; no staging, development or
production promotion branches are required. The checkout remains
`/opt/classroom-hub`; the historical update script
name remains compatible with existing commands:

```bash
sudo bash /opt/classroom-hub/deploy/update-production.sh
```

The updater selects `origin/main`, checks the exact published image pair, verifies
changed images before advancing source, and uses the native backup/recovery runner.
A failed or still-running main build leaves the existing checkout and services
unchanged; no fallback branch or silent downgrade is used. Do not pull main first.
Only components whose verified runtime inputs changed are recreated; use `--plan`
to inspect decisions or `--full` for repair. See [Main-based updates](docs/PRODUCTION-UPDATES.md)
for the one-time old-updater transition, PR settings and publication troubleshooting.

For a development rebuild after the installer has established host permissions and secrets:

```bash
docker compose build --no-cache
docker compose up -d --remove-orphans
docker compose ps
curl -fsS http://127.0.0.1:3000/health
```

`--remove-orphans` removes the legacy TLS gateway when upgrading from a release that still included it.

Back up production state before upgrades and never overwrite the local `.env`, database, data, uploads, backups, or secrets with repository examples.

## Single-export full recovery

Alpha.80 adds the clean-host **one export, one import** recovery contract. A Full
Recovery Export is a passphrase-encrypted, authenticated `.rgbak` bundle that
contains the active SQLite database and master key, RoomGoblin assets, Android
inventory/ADB trust and signing identity, and allowlisted managed-service state.
The native Host Agent stages and journals the restore, takes a complete safety
snapshot, quiesces affected services, validates the recovered appliance, and
rolls back all changed state on failure.

Creating the export briefly quiesces only verified RoomGoblin-owned add-ons so
their saved data is consistent, then restores their running state. Adopted or
external services are not stopped or copied.

Create or import a Full Recovery bundle only from a browser connected through
loopback or HTTPS terminated by a same-host loopback reverse proxy. Direct HTTP over the LAN remains an
accepted temporary mode for ordinary administration, but it must not carry a
recovery passphrase. Store the `.rgbak` and its 16-character-or-longer
passphrase separately. See
[`docs/DATABASE-FIRST-RECOVERY.md`](docs/DATABASE-FIRST-RECOVERY.md) for exact
contents, ownership/adoption rules, limits, recovery drill, and failure handling.

## Alpha.71 recovery changes

Alpha.71 includes the live-test fixes found while recovering alpha.70:

- installer takes SQLite-safe snapshots of every `data/*.db` before migration;
- an explicitly configured active database is preserved and database filename reconciliation is verified before container recreation;
- built-in access profiles with missing/empty capability arrays are repaired at startup without overwriting valid custom capability lists;
- Administrator remains `capabilities:["*"]`;
- punctuation-heavy passwords are regression-tested through setup/login/scrypt paths;
- maintenance startup health checks the Host Agent directly instead of waiting on the main application;
- missing maintenance secrets, old master-key location, and shared data-root ownership are reconciled by the installer;
- setup receiver IDs remain editable, duplicate IDs are rejected, and display groups are pruned when receivers are removed;
- existing supported integration containers can be adopted without recreation.

## Development deployment

```bash
sudo bash install.sh
```

The installer is required even for a first local appliance deployment because it creates unique credentials, persistent-directory ownership, secret mount files, the native Host Agent, and updater units. Running a raw `docker compose up` from a clean clone is not the supported installation path.

Then open:

```text
http://SERVER-IP:3000/controller/
```

## Persistent data

Runtime state must remain outside the container image. The default Compose configuration stores persistent application data in `./data` and keeps site-specific secrets in `.env`, mounted secret files, or encrypted application storage.

The shared data root uses a deliberate ownership model so both the non-root application and hardened maintenance service can operate:

```text
/opt/classroom-hub/data          root:10001 0770
/opt/classroom-hub/data/backups  root:10001 0700
```

Application-owned files remain `10001:10001`.

The master encryption key remains stored at `/etc/classroom-control-hub/master.key`. Upgrades from older releases preserve the previous `/etc/classroom-hub/master.key` when present.

Never commit production `.env` files, databases, API tokens, private keys, backups, or site-specific secrets.

## Site configuration and branding

The public repository intentionally does **not** include a specific school's internal IP addresses, calendars, credentials, stream URLs, or classroom hardware mappings. Configure school schedules, integrations, devices, school/room labels and theme in the controller; deployment secrets and bootstrap connection fallbacks remain in protected environment or secret files.

Custom product-name, logo and favicon overrides are no longer used. School/room labels and theme remain configurable.

RoomGoblin's fixed product identity is defined by the supplied Brand Package v1. The canonical product name is **RoomGoblin**, descriptor **Classroom & Lab Management Hub**, and tagline **Run the room. Manage the lab.** Built-in UI colors and artwork live under `public/brand/`, with authoritative design/AI rules under `docs/brand/` and `design/`.

Important optional settings include:

- `MORNING_ANNOUNCEMENTS_URL`
- `MUSIC_ASSISTANT_URL`
- `MQTT_URL`
- `PLUTO_URL`
- `VEYON_WEBAPI_URL`
- `VEYON_SCAN_SUBNET`

See `.env.example`, `INSTALL.md`, and `docs/CONFIGURATION.md`.

## Windows lab agents

The optional [daily-code Windows sign-in pilot](docs/WINDOWS-DAILY-SIGNIN.md)
lets selected standard local accounts use a staff-visible daily RoomGoblin code
without contacting the Hub at sign-in. It uses a separate installer and requires
spare-PC/VM acceptance; ordinary Lab Agent updates never enable it.

Because the appliance is temporarily HTTP-only, Windows lab-agent enrollment requires the explicit `-AllowHttp` switch and should be limited to trusted classroom/admin networks.

```powershell
.\Install-Agent.ps1 -HubUrl http://SERVER-IP:3000 -AllowHttp
```

Legacy agent filenames, scheduled-task identifiers, and enrollment contracts are retained where changing them would break upgrades. User-facing descriptions should say **RoomGoblin Lab Agent**.

## Documentation

Start with:

- [`INSTALL.md`](INSTALL.md) — install/migration quick guide
- [`GITHUB-MIGRATION.md`](GITHUB-MIGRATION.md) — Git migration and update workflow
- [`docs/README.md`](docs/README.md) — documentation index
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — current HTTP-only deployment model
- [`docs/DATABASE-FIRST-RECOVERY.md`](docs/DATABASE-FIRST-RECOVERY.md) — encrypted single-export recovery, host transaction/rollback, service ownership rules, and operator drill
- [`docs/ROOMGOBLIN-REBRAND.md`](docs/ROOMGOBLIN-REBRAND.md) — rebrand scope and compatibility contract
- [`docs/brand/BRAND-GUIDE.md`](docs/brand/BRAND-GUIDE.md) — authoritative visual and verbal identity
- [`docs/brand/AI-BRAND-CONTEXT.md`](docs/brand/AI-BRAND-CONTEXT.md) — machine/assistant branding rules
- [`docs/AI-CONTEXT.md`](docs/AI-CONTEXT.md) — compact technical context for AI assistants
- [`docs/SECURLY-KIOSK.md`](docs/SECURLY-KIOSK.md) — optional physical-console Securly kiosk setup, recovery and secret-handling contract
- [`AGENTS.md`](AGENTS.md) — authoritative contributor/AI operating contract
- [`wiki/`](wiki/) — Git-tracked mirror of the GitHub Wiki

## AI-assisted development

AI coding assistants should read `AGENTS.md`, `docs/AI-CONTEXT.md`, and `docs/brand/AI-BRAND-CONTEXT.md` before modifying the project. **RoomGoblin** is the canonical product name. Old Classroom Control Hub/Classroom Hub strings are acceptable only for historical explanation or compatibility-sensitive identifiers that have not yet been migrated.

Project-critical invariants include Morning Announcements priority/recovery, explicitly linked class continuations, Background Music recovery, version convergence, independent integration health, database identity preservation, access-profile integrity, managed integration data preservation, device enrollment continuity, and the current rule that TLS/Caddy must not become a deployment health dependency until HTTPS is intentionally reintroduced.

## Container images

Canonical GHCR image identifiers are:

```text
ghcr.io/wagnerks1990/roomgoblin
ghcr.io/wagnerks1990/roomgoblin-maintenance
```

The `alpha` tag tracks alpha builds. `latest` is intentionally reserved for a
future stable release. During the compatibility transition, CI also publishes
the same immutable image content under
`ghcr.io/wagnerks1990/classroom-control-hub` and
`ghcr.io/wagnerks1990/classroom-control-hub-maintenance`. Those are aliases for
existing automation, not the current product identity. New deployments use the
RoomGoblin names; do not remove the aliases without a separately tested migration.

## Project maturity

RoomGoblin is currently alpha software. Production deployments should pin a specific version or known-good commit and maintain backups before upgrades.

## License

RoomGoblin is open-source software licensed under the [MIT License](LICENSE). You may use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software subject to the MIT License terms and preservation of the required copyright and license notice.

Copyright © 2026 [Kyle Wagner](https://github.com/wagnerks1990).

CI responsibilities and consolidation are documented in [GitHub Actions workflows](docs/CI-WORKFLOWS.md).

See [Learning discussions and SCORM](docs/LEARNING-DISCUSSIONS.md) for the development learning feature, local Ollama grading, and release requirements.
See [Schoology sign-in and grade return](docs/LEARNING-SCHOOLOGY-LTI.md) for the signed External Tool delivery with automatic student access and names.
