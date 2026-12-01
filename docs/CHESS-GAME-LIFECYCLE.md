# Teacher game closure and inactivity policies

The teacher Control Center can close an active game as a draw. This is separate
from a participant resigning or forfeiting. Closing a waiting queue with no opponent
records no result. The service preserves moves, position edits and participant
identity, increments the revision and audits the teacher action. It never rewrites
gradebook evidence. A teacher must have current access to a participating class;
students and public/direct bearer transports cannot use management endpoints.

`GET/PUT /api/v1/learning/teacher/classes/:id/chess/lifecycle` returns `{policy}`.
PUT accepts exactly `revision`, `enabled`, `idleMinutes`, `includeExisting`,
`takeoverEnabled`, `takeoverIdleMinutes`. Revision zero is the unsaved default;
successful writes increment it. Stale saves fail rather than overwrite another
teacher's settings. The class policy owner must remain an enabled authorized
teacher; automatic actions fail closed if that authority disappears.

`POST .../chess/matches/:matchId/close` accepts `{revision}` and returns `{match}`.
Active matches finish with result `draw`, reason `teacher draw`. Empty waiting
queues finish with a null result and reason `queue cancelled`. Pending computer
searches and stale revisions require refresh. Clock expiry is reconciled first.

Automatic closure is **off by default**, with a default threshold of 60 minutes.
Teachers can select 15 minutes through seven days. `includeExisting` defaults
false, protecting games created before the policy was enabled. Including older
saved games is a separate explicit checkbox. Disabling/re-enabling establishes a
fresh cutoff; ordinary threshold changes retain the enabled cutoff.

Automatic closure requires the entire game's last update and every participant's
most recent arena heartbeat to exceed the applicable class threshold. Both classes
must opt in for a cross-class multiplayer game, each with its own threshold and
existing-game setting. A heartbeat in another assignment still protects the player.
Computer/solo practice uses the owner's class policy. Active matches close as
`idle draw`; empty queues remain result-free. Real clocks take precedence.

The minute sweep checks at most 100 candidates with a rotating cursor so old,
ineligible games cannot starve later candidates. Each closure uses its own audited
transaction and revision check. Backup/shutdown freeze and pending computer search
block mutations. Records and policies are not deleted by cleanup.

Computer continuation has independent `takeoverEnabled` (default false) and
`takeoverIdleMinutes` (default 20, permitted range 5–10080). Enabling continuation
does not enable automatic closure. Its separate service must verify inactivity and
current policy authority before creating a computer practice continuation from the
current position. The original multiplayer game remains available; the policy is
not permission to impersonate the missing player or manufacture a forfeit.

Tests: `test/learning-chess-lifecycle.test.js` covers authorization, HTTP policy and
close routes, stale saves, default-off/existing-game protection, presence, cross-class
policy agreement, disabled owners, pending engine work, freeze, timeout precedence,
result-free queue cancellation, history preservation and audit rollback. Live
Schoology and deployment acceptance are separate from these synthetic checks.
