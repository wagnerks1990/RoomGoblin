# Mario Kart 64 classroom multiplayer

Multiplayer and the teacher race desk were deployed and verified on December 1,
2026 at revision `18a819c909c70f6b1113dffd7d6153d6406accbd` (PRs #412 and #416).
This is a dated verification record, not a claim about every appliance's current
revision. Actual Schoology and separate-device classroom acceptance remain pending.
The standalone game has no questions, CFU overlay, grade writes or completion
reporting. Existing CFU packages are preserved. All game assets remain local in
the SCO. RoomGoblin supplies private matchmaking, relay and reported standings.

## Teacher race desk

The dedicated authenticated workspace is `/learn/mariokart`, linked from `/learn`.
Select an owned class/game connection to monitor current grids, waiting queues,
connected available drivers, race counts, finishes, wins, podiums, DNFs and best
times. The page refreshes every three seconds without replacing event-setup drafts.
All monitoring APIs recheck class ownership and teacher capability.

Backend reconnect admission first reauthorizes the exact private bearer and event.
A healthy connection remains exclusive. If its previous connection is already
closed/disconnected or has exceeded the existing 15-second heartbeat budget,
a reconnect can replace it. A still-retained queue/available-player entry keeps
its FIFO position and teacher entry ID; a teacher-benched learner stays benched.
A stale racing seat becomes a disconnect/DNF and the new connection queues rather
than entering the active grid. No reported name or learner ID permits takeover.

Readiness has two ordered, idempotent phases: all drivers load, one mesh signal is
sent, then all mesh acknowledgements permit GO. Duplicated acknowledgements do not
restart a race or disconnect its drivers. Leaving during loading invalidates the
announced grid and aborts that unstarted heat; queued drivers enter a fresh grid.
If the last unfinished racer leaves a running heat with at least two finished
racers remaining, their recorded finishes close the heat and release the queue.
The existing below-two-driver abort rule and no-result aborted heats remain.
Expected relay rejections include a bounded public-safe status/message; internal
storage or application failures retain a generic response.

Student multiplayer retries transient fetch/timeout failures with one connection
attempt in flight, bounded exponential backoff and jitter. Retry-After is honored
up to two minutes. Offline launches wait for the browser's online event. Transient
failures retain the saved private bearer; authentication rejection still requires
fresh authorization and never claims another learner. Network/filter failures and
unreadable proxy responses are reported in the visible connection panel. Explicit
solo selection cancels retry intent; late responses cannot undo that choice.

**Join race / queue for next heat** is available from the standalone dashboard,
including after solo practice. Extra connected drivers receive their queue
position on the game surface and are promoted automatically in FIFO order when a
new heat opens. Repeated Join clicks do not disconnect an already queued learner.
Keep the activity open and visible; leaving a live race still disconnects it.

Multiplayer launch holds the connection screen until the selected classroom game
is ready to load. It never opens solo as an implicit fallback during enrollment.
LMS-save/network errors appear in the launch panel as well as the dashboard, with
explicit retry and solo choices. Blocked presentation storage defaults the driver
to Mario and does not prevent joining. A failed LMS credential save still blocks
enrollment; the package never bypasses private-credential persistence.
Existing uploaded SCORM ZIPs contain their own launcher/client and need replacement
with the updated configured package; a Hub update alone does not replace LMS files.

In the multiplayer waiting lobby, Enter selects the game's local CPU race. This
intentionally leaves the private relay and disables automatic matchmaking so the
CPU race can continue. Choose **Play multiplayer** again to reconnect, or open
**Classroom races & leaderboard** and join a heat. CPU races do not report
multiplayer finishes or grades. The teacher play window follows the same rule.

### Standings, live game and display selection (development)

Public viewing starts at `/mariokart`. It lists at most 100 explicitly published,
enabled events whose assignment and publishing owner retain access. Select an
event and choose standings or standings plus live game. Direct links are
`/mariokart?event=<event UUID>` and the same URL with `&view=live`. Neither view
requires a login. The previous `/mariokart/leaderboard` paths remain compatible;
old `/learn/mariokart/board?activity=...&event=...` links redirect only when the
assignment matches the published event. Teacher controls stay in `/learn`.

**Send board to displays** opens the same picker used by the Chess Control Center.
Choose a view and one or more enabled receivers, then Send. If needed, sending
explicitly publishes the event's reduced read-only views. The command uses normal
teacher/control authorization, fresh publication checks, announcement priority and
dedicated-display reservations. Selection remains stable while the race desk polls.
Offline receivers retain the selected content for reconnect. No power, routing,
saved schedule, grade or attendance action is added. Return to scheduled content
through the existing Room controls command.

Modern receivers resolve the validated board selection against their own origin,
keeping local availability independent of Cloudflare or internet connectivity.
Published pages and their read-only data/assets also permit embedding in the
receiver's cross-origin opaque iframe sandbox. Native teacher pages keep their
existing frame/authentication boundaries. Public viewers never receive cookies,
teacher tickets or participant bearers from the board APIs.

The TV live view uses one full-size race camera and batches rendering at 30 fps,
while retaining the poses of all drivers. This reduces scene draws from two/four
split views to one. Unchanged standings do not rebuild their DOM. A receiver
state replay for the same board preserves its existing iframe; changing the event
or view still replaces it. These are renderer limits, not measured TV frame rates.

Temporary sample failures retry in place with 0.5–4 second backoff instead of
reloading the game assets. An opaque reconnect cover hides race graphics after
eight seconds without fresh data and reduces drawing to 1 fps until recovery.
Confirmed publication/permission denial or pause clears the viewer immediately.
A separate transient standings failure cannot restart a healthy live renderer;
stale standings clear after 15 seconds. Unpublishing still clears both projections.
Physical TV acceptance remains required, especially on lower-powered receivers.

Live graphics use the matching reviewed game build with a standalone read-only
adapter. Four-seat poses and at most 32 recent item events are sampled every
150 ms after the prior response, with one request at a time and an eight-second deadline. New viewers skip
historical item events. Every sample and game asset request rechecks publication,
event enablement, assignment closure and publishing-owner access; paused events
stop the live sample. No socket authentication, player seat, enrollment or write
endpoint is exposed to anonymous viewers. The game uses ephemeral presentation
storage and anonymous image loads, so receiver sandbox restrictions do not break
storage or canvas texture reads. Teacher play/watch assets remain private; the
public game files use a distinct event-scoped exact route/extension allowlist and
real-path containment inside the installed reviewed game tree.

Race statistics count terminal finished/aborted heats; wins, podiums and best times
require a finished heat. Boards retain the Grand Prix styling and refresh rankings
every five seconds. These are client-reported racing results, not server-authority
simulation or verified identities. Changes require validation and deployment;
Schoology/device/physical-TV acceptance is separate from local browser checks.

Teachers can move a waiting driver up/down, remove that driver to **Available online
players**, and add that connected driver back to a heat/queue. Removal keeps the
socket connected and prevents automatic requeue from undoing the teacher's action.
Offline browsers cannot be forced into a race. Running grids are not reordered.
These changes are audited and subject to the normal freeze/mutation controls.

**Join this event & play** opens the same game and queue for the teacher. A private
play ticket is bound to the real enabled teacher account, owned assignment and
current native login session. It expires after four hours or earlier when that
session/account/capability is revoked. It does not create a student account, grant
control-plane access through the socket or write a grade. Tickets never enter URLs.

**Watch live race** opens actual game graphics with all karts driven exclusively
by relayed poses. Spectators occupy no racing seat and cannot send gameplay or
start packets. Teacher watch tickets have separate read-only scope, the same
session revocation boundary and a maximum of 16 simultaneous watchers. The initial
snapshot contains the latest bounded pose per active seat; item events then arrive
live. Teacher assets/pages stay off the isolated public student gateway.

The game assets for teacher play/watch are a separate private persistent tree,
installed from the reviewed package rather than committed to Git:

```bash
setpriv --reuid=10001 --regid=10001 --clear-groups \
  python3 tools/install-kart-assets.py /readable/staging/reviewed-game.zip /opt/classroom-hub/data
```

The installer validates game-only paths, file limits and symlinks, stages a new
version atomically, applies application/group read permissions and refuses to
overwrite differing existing assets. Include this added tree in operational backup
capacity planning. SCORM still carries its own complete game assets.
The tool refuses root execution. Stage only the reviewed ZIP in an application-
readable private directory, then import as the normal application UID/GID.

**Publish read-only leaderboard** opts an event into
`/mariokart/leaderboard?event=<event UUID>` on the already configured student origin.
The standings update every five seconds and show the event title, reduced aliases,
racing stats and starting grid. The optional live view adds read-only race graphics. It contains no participant IDs, private tokens, answers or grades.
Unpublish, event disable, assignment closure, owner revocation or disabled direct
access removes the projection. No new tunnel routes or administrator Access changes
are required; `/learn/mariokart` remains on the protected teacher origin.

For on-demand, scheduled or rotating TV content, use the existing Website action
with the board on the receiver's own RoomGoblin origin. Published Mario Kart views can be embedded without viewer credentials; native
receiver-local URLs keep classroom availability independent of remote access. Follow the [complete leaderboard automation
guide](MARIO-KART-LEADERBOARD-AUTOMATIONS.md) for URL construction, silent settings,
dwell/return behavior, priority rules, troubleshooting and verified limits.

Focused portal regressions: `node --test test/learning-kart-portal.test.js` and
`py -3.11 test/kart-portal-browser.py <built-source> <reports>`. Browser tests use
synthetic loopback sessions, actual spectator WebGL rendering, queue changes,
leaderboard publication and a teacher joining the player queue.

## Automatic play

Choose **Play multiplayer**. The game enrolls privately in its configured
assignment, creates a default event if none exists, and creates or joins its heat.
The default is Luigi Raceway, 100cc, VS, four human seats. Four is the online
maximum in the matching v0.0.17 game/lobby logic. There are no CPU filler karts.
Four connected drivers start immediately; two or three start after a 15-second
lobby wait. One waits or chooses solo. Teachers can create other course events.

Additional drivers receive FIFO queue positions and rotate into the next heat.
Lobby seats can be filled immediately. Running grids keep their original seats:
disconnects become DNF; fewer than two remaining connections aborts the heat.
Queued drivers then receive a new heat. Finished drivers automatically reconnect
behind already queued drivers. **Return to solo play** opts out until multiplayer
is explicitly selected again. The race list allows joining another enabled event.
Leaving the visible race disconnects the driver. No one joins a race mid-lap.

## Teacher setup and build

Use a dedicated SCORM connection assignment, separate from graded CFUs. In
**Assignments → Mario Kart races & leaderboard**, download the connection file.
This contains an assignment enrollment capability, not teacher credentials. Keep
real connection files out of Git and public issues. Publish the HTTPS student
Assignment API before use outside loopback development.

Game assets are intentionally not committed. Build from the reviewed local solo
CFU asset directory and matching v0.0.17 solo game source with installed npm
dependencies:

```powershell
py -3.11 tools/build-kart-scorm.py <local-asset-source> <v0.0.17-solo-source> <new-output-directory>
node tools/configure-kart-scorm.cjs <template.zip> <downloaded-connection.json> <new-configured.zip>
```

Upload the configured ZIP as SCORM 1.2. The template alone supports solo play and
has no production connection key. Its distinct manifest identity is
`RG-MK64-MULTIPLAYER-1`. Runtime game assets/scripts are bundled; only enrollment,
matchmaking, relay and board requests leave the SCO. Schoology saves private
participant credentials in suspend data. Standalone testing uses temporary browser
guests. Reported identities do not verify identity or merge accounts by name.

Teacher controls can open/start/end a heat or disable an event. Disabled events
cannot be recreated by students. End heat is a one-heat action; use assignment
pause/closure or disable events to stop new racing. There are no attendance,
grading, display, hardware or classroom-effect actions. Teacher UI remains beside
its assignment and is excluded from the student gateway.

## Transport and security

The relay uses the existing `ws` dependency, updated to 8.23.1 after the
[automatic-pong memory advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)
was included in the production dependency audit. The dependency gate remains enabled.

Upstream uses WebSocket signaling with WebRTC peer channels. The replacement Net
adapter uses a dedicated RoomGoblin WebSocket relay, avoiding direct peer reachability
and STUN/TURN. The parent SCO owns the connection, while the child game keeps its
self-only network CSP and cannot contact the public upstream lobby.

Only the configured student hostname on the loopback gateway accepts
`/api/v1/learning/direct/activities/:id/kart/socket`. Native control sockets stay
inaccessible. A bounded first message supplies a private participant bearer;
credentials never enter URLs. Every packet and periodic sweep recheck direct
authorization, assignment membership, closure, pause and revocation.

Limits: 128 sockets, 32 concurrent heats, 64 queued drivers/event, 2 KiB packets,
80 packets/second/socket, bounded output buffering, five-second authentication
deadline, 50 events/activity and 1,000 heats/event. Poses are sent at about 30 Hz;
heartbeats run every four seconds. Waiting queues are memory-only. Heat/seat/time
records persist in three additive SQLite tables. Restart aborts unfinished heats
without replay. Freeze rejects packet writes and defers disconnect persistence
until thaw; shutdown closes sockets through the learning service lifecycle.

Finishes require a seated active driver, finite bounded time, increasing lap
sequence, three completed laps and no reported autopilot. Duplicate finishes
cannot create duplicate rows. Only finished heats appear in the board. Events fix
course/cc; builds pin online jump physics and disable its runtime toggle. These
are plausibility checks, not cheat-proof simulation. Results remain client-reported.
Reduced aliases/times appear in boards, without full learner IDs, private tokens,
answers or grades.

## Validation and deployment

Run `node --test test/learning-kart.test.js`, `npm run check`, and the supported
Linux worktree runner for the complete suite. Real browser validation requires
Python Playwright and installed Edge:

```powershell
py -3.11 test/kart-browser.py <built-source-directory> <report-directory>
```

The harness uses synthetic loopback RoomGoblin data and real WebGL clients for
automatic matching/start, live poses, credential persistence and solo fallback.
It does not contact production or Schoology. Software rendering does not establish
classroom performance. Actual Schoology resume and separate student devices over
HTTPS/WSS remain acceptance steps. Existing tunnel rules must route the dedicated
socket to port 3030, without exposing port 3000 or removing administrator Access.

Deployment requires separate owner authorization. Before deployment, back up the
database/configuration and retain the current validated image/revision. Review the
additive schema and normal recovery procedure. Roll back to that image to close
the new socket surface, retaining additive history and all existing assignments.

## Research sources

- [Matching Net interface](https://github.com/AgentiLoop/MarioKart64JS/blob/v0.0.17/src/net.js)
- [Matching lobby/four-player limit](https://github.com/AgentiLoop/MarioKart64JS/blob/v0.0.17/website/src/lobby.js)
- [Cloudflare WebSocket compatibility](https://developers.cloudflare.com/network/websockets/)
- [Direct assignment authorization](DIRECT-ASSIGNMENT-API.md)

Upstream/assets retain their attribution and rights boundaries. No new asset
redistribution permission is asserted by this integration.
