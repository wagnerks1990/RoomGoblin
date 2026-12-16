# Automation Display Media

## Overlays and timers

The automation editor's **Overlays** tab retains the main staged countdown and
adds independent countdowns, elapsed timers, clocks, weather, class/period labels
and announcements. Overlay cards separate Content, Appearance and Timing. For a
message shown every five minutes, choose Show for 30 seconds and Repeat every
300 seconds. Visibility changes do not restart the video or countdown.
See [the overlay guide](../docs/AUTOMATION-OVERLAYS.md) for bounds, preview,
compatibility and upgrade guidance. This documentation does not establish a
production deployment or physical-display acceptance.

Classroom display receivers use stable direct URLs (`/display/tv1`, `/display/tv2`, and so on) without credentials by default. Display enrollment is an optional administrator-enabled security mode, not part of the normal receiver workflow.

Uploaded media is still protected. The backend issues each connected enabled display a short-lived signed asset token for `/media/*` and `/presentations/*`. A successful automation result does not by itself prove an image rendered; the receiver must also be able to fetch the protected asset.

For linked-class automations, **Use class default display targets** is a persisted event preference and must survive Save/Edit cycles even when the primary action is lighting. Explicit action-specific targets remain authoritative where selected.

## Verification

- Confirm the direct display URL is connected.
- Test a Show Media action and verify the actual receiver renders the selected file.
- Save a linked-class event with class default display targets enabled, reopen it, and verify the checkbox remains enabled.
- Verify explicit cross-domain targets are preserved.


## Test Now and linked-class behavior

`Test Now` executes every action in order and reports the exact action or timer overlay that failed. When a linked class is not scheduled today, manual testing still uses that class as a deterministic context so display text/media/targets and timer rendering can be validated. This exception applies only to manual testing; scheduled execution still requires the linked class and school cycle to match the actual date.

When **Use class default display targets** is enabled, the class display targets are authoritative for every display-domain action in the automation, including display actions added to a lighting-led event and the timer overlay. The action editor shows the effective per-class display targets read-only. Manual display selections are preserved for reuse if inheritance is disabled. TV-power and lighting targets remain separate.

Alternating-day automations inherit the configured school-cycle anchor. Phase A/B remains the stored phase identity even when the school profile gives those phases friendly labels such as Green Days or Group B Days.


## Action execution modes and persistent video sessions

### Disable an action

In **Planning > Automation**, choose **Disable action** on an action card, then
preview and save the automation. Its settings, position and targets remain
saved. Disabled actions contribute no commands, waits, output ownership or
recovery state. Use **Enable action** to restore participation. The separate
automation-level timer overlay retains its own Enabled setting.

Database migration 12 persists each action's Enabled flag through normalized
SQLite storage and restart. Legacy actions default enabled; explicit saved
primary/canonical flags are preserved. Previously unwritten follow-up flags
cannot be reconstructed and should be reviewed after upgrading.

### Video collections

Edit an **Image, video or document** action and enable **Video collection**.
Select 1–100 uploaded videos and use **Move up** to set their order. **Auto play**
starts playback automatically; otherwise use the live playback controls.
**Loop video collection** returns to the first video after the last.
**Play entire video before advancing** uses each video's natural end. When off,
**Seconds per video** limits each clip; shorter videos advance at their end.

The receiver advances and loops without rerunning earlier automation actions.

Run once starts the collection once; Loop video collection repeats the videos.
Inactive repeat-count, per-video duration and inherited manual-target controls
are disabled while retaining their saved values. Long filenames wrap for review.
Full-video playback governs collection advancement; later automation actions
still follow their normal dwell. Put the collection last to leave it playing.
Signed media access, announcement priority and Background Music behavior remain.
Reload controllers and displays after the normal backed-up update. See
[the automation media guide](https://github.com/wagnerks1990/RoomGoblin/blob/main/docs/AUTOMATION-DISPLAY-MEDIA.md)
for deployment and physical acceptance limits.

Automation follow-up actions now carry an execution policy. **Run once** executes the action one time, **Repeat N times** repeats only that action with an optional delay, and **Loop media continuously** is available for `display.media`. Media looping is receiver-native: RoomGoblin does not restart the automation, so preceding TV power, routing, lighting, or setup actions are not reissued.

Uploaded video playback is a persistent media session identified by a stable `sessionId`. Reissuing the same session updates playback properties rather than replacing the `<video>` element. Operators can change volume, mute state, playback rate, play/pause state, and current position while the MP4 remains loaded.

Video actions support `startAtSeconds`, `endAtSeconds`, `volume`, `muted`, `playbackRate`, and `loop`. When an end boundary is configured, looping seeks back to the configured start boundary instead of restarting the automation. A non-looping bounded clip pauses at the end and emits the normal media-ended signal.

The Media workspace includes a live playback panel for the selected receiver with play, pause, stop/rewind, restart, ±10-second seek, scrubber, volume, playback rate, and receiver telemetry. These commands use `display.media.control` and do not call `display.media`, so they must not reload or restart the active video.

Receivers report bounded `display.media.status` telemetry containing session ID, position, duration, volume, mute, loop and playback-rate state. This telemetry is operational state only; it does not replace persisted automation configuration.

### Live audio controls

Open **Planning > Automation > Live audio**, choose the display, then use
**Volume down**, **Volume up**, the **Live volume (%)** slider, **Mute** or
**Unmute**. Sports provides the same panel filtered to the selected board.
Each button changes volume by ten percentage points. Mute retains the volume;
Unmute restores sound at that level (0% remains silent).

Controls affect the current video, compatible website player and Sports widgets
on that receiver, including scheduled content. They do not rerun the automation,
reset a countdown, seek a video or restart a Sports rotation. Requested settings
survive receiver reconnects and Sports clip/page changes. The next content action
uses its saved settings; change an automation's action to set future-run audio.
The action editor exposes percentage volume and mute for video, website and
Sports scenes. Existing website actions retain their previous behavior until
audio is explicitly configured.

The panel reports requested settings, not proof of audible output. Offline
receivers retain the setting for reconnect and delivery warnings remain visible.
Cross-origin websites must support the existing audio messaging protocol;
RoomGoblin cannot control every embedded player. Previews stay silent.

`GET /api/v1/displays/audio` returns bounded audio summaries and opaque content
identities, without media URLs. `POST /api/v1/displays/:id/audio` accepts `volume`
(0–1), `muted` (boolean) and optional `contentKey`. Both require classroom control
permission and existing scheduler rate limits. The controller always supplies
the identity; a changed screen rejects stale controls. `display.audio.control`
updates persisted receiver state and active playback in place. The command router
rechecks Morning Announcements after asynchronous work, including generic command
API/WebSocket callers. The announcement volume control remains separate.

Muting scheduled classroom audio releases its Background Music priority;
unmuting reacquires it. Independent hallway receivers retain their audio scope.
Manual takeover, explicit Background Music Stop and announcement release
reconciliation keep their existing rules.

Regression coverage: `test/display-audio.test.js`,
`test/hallway-audio-priority.test.js` and `test/browser/test_audio_controls.py`.
Browser fixtures cover operator controls, stable video/iframe/widget instances,
replay and Sports clip changes; they do not verify physical sound output.
No database migration is required. Deploy through the guarded updater after CI
and exact-image publication, reload controllers and receivers, and verify sound
on a selected physical display. Roll back with the normal previous-deployment path.

### Safety and priority invariants

- Morning Announcements remain the highest-priority display/audio owner.
- Normal automation media still participates in existing Background Music priority reconciliation.
- Arbitrary non-media actions are never allowed to run forever. A requested `loop` on a non-media action is normalized to bounded repeat behavior.
- Display clear explicitly destroys the active video session.
- Existing stable display URLs, signed media access, class-target resolution, scheduler recovery, and timer behavior remain unchanged.

## Sequence-pass execution

Scheduled automations now cycle through their ordered actions. Run once participates only on the first pass, Loop X times participates for the configured number of passes, and Loop continually participates on every pass. This applies to display, TV, and lighting actions.

The sequence returns to Action 1 after its final action only while at least two actions remain eligible, or while an explicit finite repeat still has passes remaining. If the only remaining eligible action is `Loop continually`, it is not reissued. A newer overlapping scheduled automation cancels an older continuous loop. Class-linked loops stop at the resolved class end. Timer Overlay starts after the first pass.

The controller shows media settings by content type: images do not display video controls; video exposes clip/audio/rate controls; documents and presentations expose page/slide timing.

### Per-action automation dwell timing

Automation `repeatDelaySeconds` means the dwell/stay time **after an action executes and before advancing to the next eligible action**. `delaySeconds` is a pre-action wait. After the last eligible action, the runner returns to Action 1 only while at least two actions remain eligible; if only one `Loop continually` action remains, sequence processing stops and leaves that action's current state in place. Preserve canonical ordering, class-end cancellation, Morning Announcements priority, timer overlays, recovery, and cancellation behavior.

### Timer Overlay coverage across action sequences

Timer Overlay is event-level. Its `coverage` setting defaults to `all-display-actions`, which means RoomGoblin reasserts the same countdown after every display-content action (text, URL, media, image/document, or clear) so replacing the base display content does not remove the timer. `action-1-only` preserves the one-time overlay behavior. Reasserting a manual-duration timer must keep the original deadline rather than restarting its duration; class-end timers continue to resolve against the same class-end deadline. Morning Announcements priority still wins.


### Manual test isolation

`Resume Scheduled State` cancels and drains active manual continuous Run Now/draft runs before restoring current scheduled content. This prevents a test automation from resurfacing after its dwell timer when it is not currently scheduled.

## Save & Enable conflict checks

Simulation and saving use the same conflict policy. Editing an already-enabled automation preserves exact existing overlaps (same other automation, date, time, and resource set). The editor reports those overlaps as warnings with the other automation's name, date, time, and shared targets. New normal-day overlaps still block saving; newly created or previously disabled automations must pass the normal-day check before enabling. The saved server record supplies the baseline, never a browser-provided baseline.

Checks include the next 90 days. Half-day, one-hour-delay, and two-hour-delay overlaps are separate, non-blocking warnings for every automation: new, edited, or being enabled. Special days use their own timetable and never prevent saving the normal schedule. Normal-day validation is scanned separately so a long list of special-day warnings cannot hide a normal-day conflict. No-school and remote days are suppressed. Warnings do not reschedule events or alter runtime priority.

## Uploaded PDF viewer compatibility

Uploaded PDFs and office documents converted to PDF use
`/document-viewer/?file=...`. The receiver nests its authorized media URL in
`file`; preserve that entire value, including encoded filenames, cache version
and signed access-token query parameters. The existing media authorization
boundary still applies.

PDF.js 6 requires a document initialization object. The viewer must call
`getDocument({url: file})`, not the removed bare-string overload. Passing a
string produces "getDocument - expected either data, range, or url parameter"
before a PDF fetch/parse begins. That error alone does not establish a corrupt
upload or failed automation schedule. Do not ask operators to re-upload their
PDFs merely to fix this API mismatch.

The existing `/vendor/pdfjs/` route serves the locked package's `legacy/build`
module and matching worker. The modern build also fails on Chromium 143 because
it requires `Map.getOrInsertComputed`; the upstream compatibility build supplies
its supported polyfills without downgrading PDF.js or requiring a kiosk update.
Keep the module and worker on the same build/version. This does not promise
support for every historical browser; Chromium and Firefox are exercised in CI.

The viewer binds Previous, Next and Auto/Pause explicitly by element ID.
Do not rely on implicit window properties: the old `next` function shadowed the
button named `next`, leaving the button without a click handler.

### Regression and deployment verification

- `node --test test/document-viewer.test.js` checks initialization arguments,
  signed-URL preservation, button/keyboard navigation, loop/stop behavior,
  pause/resume and loading errors with a small PDF API fixture.
- After `npm ci --ignore-scripts`, install `test/browser/requirements.txt` and
  the appropriate Playwright browser. Run
  `DISPLAY_TEST_BROWSER=chromium python -m unittest discover -s test/browser -p 'test_document_viewer.py' -v`
  and repeat with `DISPLAY_TEST_BROWSER=firefox`.
- These browser tests load the actual locked PDF.js module and worker, render a
  synthetic three-page PDF, inspect canvas pixels, and exercise manual/automatic
  navigation plus missing/unauthorized asset errors. HTTP authorization is a
  fixture; this is not production Hub, scheduler or physical-display acceptance.
- The existing Display browser regression CI gate installs the locked npm
  dependencies and runs these tests in both browsers. Evidence is under
  `test-results/documents/` in its browser artifacts.

No upload, database, receiver-identity or automation migration is required.
Deploy only the exact validated/published Hub and maintenance image pair through
the normal backed-up updater. Then re-run the existing PDF automation on a
selected receiver so it opens the updated viewer. Confirm the first page,
Previous/Next, the configured start page, automatic page timing and loop/stop
behavior. Verify the actual PDF picture; an automation marked Completed only
proves command execution. Preserve Morning Announcements priority, scheduler
recovery and Background Music behavior.

## Scheduled TV power

All TVs, All HDMI TVs and All HDBT TVs retain their selectors through the ordered
action sequence and use the corresponding Pluto broadcast command. This matches
the manual room controls and does not depend on browser receiver count or duplicate
receiver-to-output mappings. Existing automations do not need to be recreated.
Individual selections continue using individual mapped outputs.

Morning Announcements prohibit aggregate broadcasts while any configured receiver
is locked. Locked targets are deferred; unlocked targets retain their original
HDMI/HDBT transport. Stale individual output metadata cannot redirect a filtered
aggregate onto a locked target. Run once, action ordering, cancellation, calendar
suppression and continue-on-error behavior remain unchanged. Failed or uncertain
CEC results remain failures and are not automatically replayed.

Deploy the exact validated and published image pair with the normal backed-up
main updater. Verify the existing automation on physical TVs after installation;
a successful command acknowledgement is not a physical power-state measurement.
See `docs/TV-POWER-AUTOMATION.md` in the source repository for the detailed contract
and executable sequence regression command.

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

## Planning and Scene Studio

See [Planning and Scene Studio](Planning-Studio) for temporary and block-based
schedules, the visual editor, widgets, shared layers and countdown deadlines.
Existing canonical action sequences and native receiver media sessions remain.


## Legacy per-output schedules

Existing HDMI/HDBT per-output schedules use the same physical announcement-lock
helper as canonical automation TV power. Every locked receiver is considered,
including multiple receiver IDs sharing an output. Unmapped or invalid named
receiver locks defer power without guessing a port; known physical locks protect
both transports. Locks are rechecked before each output write.

Each due on/off occurrence saves its exact-minute claim and an unconfirmed
outcome before sending CEC. If that save fails, nothing is sent; a later tick may
retry admission for the still-due unsent occurrence. Once a command may have been
sent, its saved claim prevents replay after restart, even if the final result
could not be saved. An unconfirmed result needs operator verification; it is not
physical power-state confirmation. Rejected/uncertain writes remain single-attempt.

Persistence errors are recorded inside scheduler ownership, and the busy flag is
released on every outcome. Accepted writes remain part of the existing Full
Recovery/shutdown drain. Pause, calendar/day/time eligibility, dry simulation,
transport selection and the 15-second timer remain unchanged. No saved schedule,
receiver identity or database-schema migration is required.

## Continuous sequence timing

Continuing continuous sequences have a minimum one-second pass duration, counting
action execution and configured waits. Fast passes wait only for the remainder;
slow passes still yield to timers without another timed delay. Finished runs,
finite-only repeats and a single remaining continual action get no added cycle
wait. Cancellation, pause and class boundaries are checked at most 500 ms apart
during waits. A monotonic clock keeps configured wait durations stable across
system-clock corrections; class/calendar eligibility uses the scheduler clock.
Receiver-native media looping and persistent playback controls remain unchanged.


Scheduled, recovered and managed manual runs retain task ownership through final
persistence and error reporting. Failed ledger/save operations release the task
and cancellation metadata after settlement, so they cannot leave a phantom run
blocking recovery or shutdown. Failed new manual admission saves preserve existing
accepted work. Live draft continual runs return a managed run ID; use **Stop Run**
to cancel them. Finite manual sequences return their completed result.


## Scheduled sequence test-clock permission

Editor draft simulation is side-effect free. The scheduler test clock is dry by
default and has a separate bounded live-command option. Scheduled sequences
recheck that permission before actions, during waits and before a new timer
overlay. Expiry or a switch to dry mode stops the sequence with a recorded error.
An already accepted action may finish; its effects are not undone. Explicit
manual Run Now and live draft tests remain available.

## Automation resource identity

Conflict checks and replacement use the action's dispatch intent. Empty primary
targets use normal defaults; lighting groups resolve to member devices. Individual
TV power follows its configured connection and valid legacy output override.
All-TV broadcasts reserve all eight ports on both transports; HDMI/HDBT broadcasts
reserve their chosen transport independently of receiver aliases. Announcement
deferral does not shrink the intended resource set. Class display defaults remain
separate from lighting/TV domains. Unknown lighting targets retain their diagnostic
identity and normal dispatch error. No saved mappings or command payloads change.

## Replacement command ordering

Scheduled, recovered and managed manual replacements register immediately and
wait inside task ownership for older overlapping tasks to settle. Already accepted
adapter work finishes before replacement dispatch. Discovery and unrelated
resources remain available; a newer run can cancel an already waiting replacement.
Execution rechecks cancellation and shutdown before class-window decisions or
overlays. Predecessor failure does not poison the replacement. A hung predecessor
keeps overlapping work waiting under the unchanged lifecycle failure deadline.

## TV and lighting recovery timing

TV/lighting recovery respects first-pass pre-action delays and every preceding
dwell across action domains, with exact-second eligibility. Later eligible steps
in the same occurrence replace earlier state; the existing minute/priority/event-ID
precedence between occurrences remains intact. This does not infer adapter latency
or later loop phases.

Restart admission separately keeps a started TV/lighting sequence's pending scope.
It uses occurrence start, priority and event ID, then filters saved Stops. A delayed
winner can recover without sending its future state early or reviving an older loop.

## Cancellation persistence

Stop requests save the complete selected set before changing run cancellation
flags. A save failure leaves that set running. Replacement, Resume and manual-media
run cancellation share this rule; already accepted hardware actions can finish.
Continuous recovery honors retained cancellation requests, including requests
saved just before a restart or followed by a running/interrupted diagnostic row.
Shutdown interruption without Stop remains recoverable. The history retains 500
rows; larger cancellation batches fail before changes. Other manual-media
priority/pause state is a separate boundary.

Scheduled Stop identities survive diagnostic-row eviction in the same atomic
preference. Real local date cleanup retains yesterday, today and future dates;
simulated time cannot purge them. The protected set is bounded to 5,000 identities
and one MiB of UTF-8 JSON. Invalid state or exhausted capacity fails before a Stop
is accepted or recovery starts. Legacy rows migrate on a successful write; manual
IDs retain ordinary history behavior. Older source versions restore their earlier
history-only retention guarantee after rollback.

## Scheduled dispatch permission

The test clock's live permission is checked before each new command in a scheduled
action, timer overlays, reconciliation and later legacy TV writes. If permission
ends during accepted work, that work may finish, but subsequent dispatch stops.
Dry reconciliation reports a skipped result. Explicit manual actions and overlays
remain available. Independent schedulers and manual-media release keep their own
policies. Failed scheduler pause/resume saves preserve the prior runtime flag.

## Physical resources during recovery

Startup and Resume compare lighting group members as individual devices. Only
winning members are restored, so an older group cannot overwrite a newer device
state. Unknown targets still report errors. TV recovery uses physical connection
and output identity, including valid individual output overrides. HDMI and HDBT
remain independent; All TVs covers eight outputs on both transports. Conflict,
replacement and recovery share the same TV command-target calculation.

A complete uncontested All selection keeps its single broadcast. Partial winners
use their exact physical targets and preserve announcement locks on both
transports. Ports without receiver aliases use transport/port diagnostic labels;
these labels do not create receivers or change mappings. Recovery counts now
represent actual devices and physical command targets. An acknowledgement is not
proof of physical TV power state.

## Complete loop ownership on recovery

Recovery restarts a whole sequence only while that occurrence owns every intended
display, lighting device and physical TV target, including explicit event-level
timer displays. Owning part of a group is insufficient: the whole older loop
could otherwise overwrite a newer winner. Desired-state reconciliation can still
restore its winning pieces without restarting that loop. Delayed complete owners
and independent loops remain recoverable; a retained Stop remains terminal.
No saved sequence is split, and no cancellation record is created by this check.

## Display recovery timing

Display reconciliation uses the scheduler clock and only the currently due
prefix of the configured first pass, including pre-action delays and dwell in
all action domains. Future content or timers cannot take a target or clear its
current content. Due composed actions retain their order and class/inherited
target rules. Timer recovery preserves an owned deadline before clearing and
retains the original scheduled-deadline fallback. A resync with no due output
sends nothing and does not mark the occurrence executed.

Continuous-run recovery uses the full current occurrence's intended targets,
including pending actions, so the normal runner can recover a delayed owner.
Stopped winners do not cause an older owner to restart. This first-pass state
projection does not reconstruct later loop phases or adapter execution latency.
Existing announcement priority and dry/live test-clock guards remain in force.

## Class offsets across calendar dates

The live tick, diagnostics and recovery resolve class/block occurrences from the
current date and its neighboring dates, then retain only occurrences scheduled
for the selected scheduler date. A negative offset may therefore prepare a
next-day class before midnight. Its source class/calendar eligibility remains
authoritative, and the current date's closure/remote suppression still applies.
Pre-class display and continuous recovery begin at the scheduled offset, while
the existing resolved class-end cutoff still stops scheduled execution.

TV/lighting recovery does not project a first-pass action whose configured delay
would reach or pass that cutoff. A state that was already due before class end
can remain the winner afterward; recovery does not invent the later action that
the runner would have skipped. Ownership precedence, saved Stop, announcement
priority and the explicit first-pass/adapter-latency limits remain unchanged.

Class-end actions, overlays and explicit continuation chains use the resolved
class's source date. A pre-midnight action keeps the next day's deadline instead
of selecting an already-ended deadline on the dispatch date. Unresolved timers
still validate their current class date. Adjacent ordinary classes never become
continuations merely because their times touch; transition blocks remain terminal.

**Resume Scheduled State** may release a current continuous sequence stopped
only by a manual-media takeover. Its bounded cancellation disposition survives
history eviction and restart. Resume drains the old runner, selects complete
current winners, then durably releases only their proven takeover markers before
starting replacements. Explicit Stops, supersession and unknown legacy
cancellations remain terminal, including across Planning block aliases. Startup
never releases takeover markers. Suppression, dry-run, class boundaries,
announcement priority and Full Recovery writer ownership remain unchanged.
