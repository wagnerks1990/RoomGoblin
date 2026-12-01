# Optional public chess access

Administrators can enable name-only access from **Public chess access** in the
Chess Control Center. The `/learn/chess-public` page uses the Control Center’s current hostname and is separate from SCORM enrollment. This is an opt-in route, disabled by default. Other teachers
receive no configuration or participant roster authority.

The Control Center links to `/learn/chess-public` on its own current hostname,
alongside the authenticated `/learn/chess` page. It does not substitute the
separately configured Schoology/student hostname. The exact public chess route
allowlist also remains compatible with the isolated student listener. Existing
host routing and administrator authentication must be verified at deployment;
do not broaden an administrator Access policy to expose the public page.

Players enter first and last name. These are self-reported attribution, not
verified student identity. Full names stay in administrator participant views;
public standings use first name and last initial. A separate private connection
is stored in the current browser to resume. Losing browser storage does not
permit recovery by entering a matching name. This is not an LMS launch and does
not report Schoology grades or authorize attendance or classroom effects.

The administrator panel saves an explicit enabled boolean, shows availability,
paginates private participants and can revoke a public connection. Revocation
retains saved games; it does not delete history or automatically award forfeits.
Disabling access blocks the public route's participation without deleting its
saved identities. Timeout/save failures lock controls until refreshed rather
than automatically replaying uncertain changes. Participant responses never
contain private tokens or their hashes.

Admin APIs are `/api/v1/learning/teacher/chess-public` (GET/PUT),
`/participants?after=...` (GET) and `/participants/:id/revoke` (POST).
Authorization is enforced on the server, independently of hidden browser UI.
The settings script belongs only to the authenticated Control Center and must
not enter a learner SCORM ZIP or student gateway asset allowlist.

Local automated checks are separate from production exposure, live Schoology
acceptance and physical classroom testing. Enabling this feature does not itself
configure a public hostname, reverse proxy or firewall.

The public game uses the same server chess handlers and bundled board, engines,
animations and teaching components as the SCORM and teacher surfaces. Refresh
this browser page after an update to test the deployed revision. Schoology-specific
launch identity, suspend/resume storage and grade reporting still need an LMS
package test; browser play cannot establish those integrations.

Only the exact page and shared asset allowlist is admitted by the student gateway.
The `RoomGoblin-Chess` authorization scheme is accepted only by the public chess
facade, which derives its activity from the bearer and forwards only allowed chess
operations. Native cookies and direct SCORM tokens never substitute for it.
Registration is bounded globally and per connection address. Unknown routes,
teacher assets, encoded paths and generic learning operations remain denied.

## Admission and capacity visibility

The service permits at most 120 new public connections per minute globally,
including registrations arriving from different network addresses. This supports
normal classroom start bursts while bounding account creation. Transport admission
also has its own shared-network and authenticated-participant limits; valid names
never become authorization or a reusable identity lookup.

The private administrator configuration includes `capacity`: limit (5000), total,
active, revoked, remaining, and near-limit (90 percent) counts. Revoked rows retain
saved games and still count toward capacity. These counts are never exposed by the
anonymous config endpoint. There is no automatic deletion or name-based merging;
future retention policy must preserve active games and explicit recovery needs.
