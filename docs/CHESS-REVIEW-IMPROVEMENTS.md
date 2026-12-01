# Chess review follow-up

Review baseline: `cf0e082`, 1 December 2026. These changes preserve original
participants, private bearer identities, game histories, participation grades,
teacher permissions and the isolated student gateway. Source implementation is
separate from release and real classroom acceptance.

## Reliability and classroom admission

The old public IP limit of 180 requests/minute was shared by an entire school
egress address. Six visible clients could exceed it with ordinary polling.
Public and direct SCORM transport now have a 6,000/minute network ceiling, with
separate failed-request budgets (180 public, 600 direct) and the existing
180/minute authenticated-user budget. Public enrollment admits 60/minute per
network address and 120/minute globally, retaining the 5,000-record capacity.
These limits are bounded protections, not authentication based on caller-supplied
token text. Unknown, revoked and cross-scope credentials still fail closed.
Direct failures expose only the Retry-After response header through cookie-free
CORS so new clients can back off; failed moves are never automatically replayed.

The classroom regression uses forty public identities behind one address and
twenty direct participants using the existing SCORM heartbeat contract. Teacher
monitoring must show accepted recent heartbeats. Opening a browser tab is not
proof of server connection: hidden/review/disconnected packages do not heartbeat.
New clients send an immediate heartbeat and report failures visibly. Existing
packages retain their original heartbeat endpoint and private identity.

Teacher/SCO persisted page restoration reloads and reauthorizes rather than
reviving disposed boards or replaying writes. A board owns its root handlers,
helper elements, timers and graphics; repeated lesson/scope changes dispose them.

## Game and event lifecycle

Teachers can explicitly archive a class-owned active game only when a seat has a
permanently revoked direct/public participant. Archival preserves moves and
records an audited `unavailable archived` no-result ending. It does not award
wins, losses or draws. Ordinary offline, paused or old untimed games remain saved.
Zero-move resignation/timeout PGN exports now retain their actual terminal result.

Event join limits are per participant rather than a lifetime shared change cap.
Teacher round management, withdrawal and ending remain available. Teachers may
remove an entrant from future rounds with a current revision and idempotent
request identifier; existing games/results are unchanged. Event history paginates.
Public administration shows capacity and revoked-record counts without deleting
participants or inventing name-based account recovery.

The teacher may close a selected active game as a draw. Optional class policies
can close idle games automatically; they default off, require all participating
classes to opt in, and preserve recently connected players. Empty waiting requests
close without awarding a draw. A separate opt-in policy offers a computer
continuation after opponent inactivity (20 minutes by default). It preserves the
original multiplayer game and does not duplicate participation credit from copied
history. See [game lifecycle](CHESS-GAME-LIFECYCLE.md).

Teacher-only Piece Magic transforms an occupied square on an authorized active
board, with revision checks and internal before/after position records. Normal
match identity and competitive results remain intact, with no edited-game badge,
as explicitly requested by the operator. Duplicate non-king types are supported;
king validity, engine-safe material bounds and playable positions remain required.
Position segments drive legal moves, native engine searches, replay and coaching.
PGN exports use legal SetUp/FEN segments rather than inventing a continuous legal
mainline across a teacher transformation. Event pairings and scoring remain intact.

## Performance, teaching and interfaces

Engine admission keeps two concurrent searches, at most 32 waiting jobs and a
four-second queue deadline. Trusted participant/assignment keys serialize each
actor. Waiting gameplay precedes waiting completed-game review; active searches
are not preempted. Cancellation and shutdown drain remain explicit. Capacity
errors still leave saved boards unchanged; this is not unlimited classroom CPU.

Leaderboard aggregates cache at most eight date windows, invalidated by a
transactional chess-data revision rather than unrelated database writes such as
heartbeats. Names and teacher-class authorization are projected fresh. Inclusive
UTC completion/update date filters, bounded pages and a personal-rank row retain
separate checkmate, forfeit, timeout and practice statistics. Dates are flexible
season filters, not a new rating system.

The catalogue now contains 38 original exercises, including six multi-step
sequences. Successful immediate repetition remains practice evidence; spaced
review advances only after due recall, elapsed time and varied exercises where
available. Saved review evidence supplies private practice recommendations.
Survival order varies but is persisted for exact resume. Adaptive explanations
describe bounded outcome/position evidence; no online neural retraining or
certified Elo is claimed.

Play/Learn/Review/Events navigation, consistent explicit joining, saved-game
filters, presentation-only browser preferences, and SCORM board resizing improve
parity. Private credentials and game records never enter presentation preferences.
Connection live regions announce state changes rather than a new timestamp at
every poll. Live multiplayer advice remains prohibited.

The optional “Learn as I play” coach holds a proposed practice move for review.
It marks assistance before bounded engine analysis, explains verified board facts
and an estimated alternative, and requires Reconsider or Play explicitly. Failure
never submits the held move. Authorization, revision and writer availability are
checked again after each search. An original local avatar presents the text;
speech requires an explicit opt-in and an available device-local voice. No live
multiplayer move advice is exposed to players, teachers or spectators.

Private finished-game move statistics distinguish blunders, mistakes,
inaccuracies and legally verified missed mate in one. Coverage, shallow evidence
and mate scores remain explicit. These are versioned RoomGoblin educational
thresholds, not Chess.com Accuracy or an Elo rating. Teacher reports require the
participant's original authorized class and assignment. Solo observations remain
separate from the human's multiplayer/computer totals.

## Cinematic controls and cost

The 3D board supports pointer/touch piece dragging through the same authoritative
move callbacks. Dragging is only a temporary visual preview; cancellation, newer
state or lost focus restores the saved position. Right/Alt dragging adjusts the
camera; the mouse wheel zooms. These gestures never submit chess moves.
Low/medium/high graphics control pixel ratio and shadows; Auto begins at Medium
and reduces quality after repeated slow animation frames. It does not claim to
measure a device's chess strength or guarantee a frame rate.

Unchanged settled figures and selection geometry are retained across updates.
The original pawn capture uses a spear brace/thrust, contact hold and grounded
recovery instead of a sword-like overhead finish. Fast/reduced motion and newer
confirmed state can still settle presentation immediately. The cast is original
stylized art, not film-quality licensed movie characters.

## Validation and remaining acceptance

PR [#414](https://github.com/wagnerks1990/RoomGoblin/pull/414) records the checked
release. Local integrated validation on 1 December 2026 passed `npm run check`
and the supported Linux harness: 3,292 passed, zero failed, seven default skips.
The five opt-in native-engine cases were run separately with the pinned engine
(10 reported passes including subtests); two privileged backup fixtures remain
outside that local run. All 23 chess browser scripts passed (164 check groups),
including real exported SCORM and public computer-continuation flows. These are
source/test results, not a claim of deployed or live Schoology acceptance.

The release audit also upgrades `ws` to 8.23.1 for
[GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr),
which fixes unbounded automatic Pong buffering. The production dependency audit
reports zero vulnerabilities; existing WebSocket authorization stays unchanged.

Run the supported active-worktree Linux harness, all chess browser suites, actual
HTTP gateway/cross-class/legacy SCORM tests, native Stockfish acceptance and the
new independent perft comparison. The native comparison checks exact legal move
sets and two-ply branch counts on special positions and seeded legal games.
Use `tools/chess-engine-benchmark.cjs` for bounded fixed/adaptive legality and
tactical timing evidence; its output is not an Elo calibration.

Physical school-device touch/GPU profiling, assistive-technology usability and
an actual permitted Schoology launch/resume/grade attempt remain separate from
synthetic browser tests. Re-export the matching SCORM after verified deployment,
preserving the original assignment configuration and manifest identity.

Deployment must use exact reviewed main image revisions, an operational backup,
health and data-identity verification and the documented native rollback. Never
discard active games or change school display/automation state for this release.
