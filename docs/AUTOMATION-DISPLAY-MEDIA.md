# Automation Display Media and Class Targets

## Direct display media access

Classroom displays use stable direct URLs such as `/display/tv1` and `/display/tv2` without credentials by default. Per-browser enrollment remains an optional administrator-enabled security mode.

Uploaded media remains protected behind signed, short-lived asset URLs. A connected enabled display receives a device-bound HMAC asset token from the backend and uses that token when loading `/media/*` and `/presentations/*` resources. Stable URL mode must not depend on optional display enrollment for those signed asset requests.

A scheduled event can therefore complete at the automation layer while a display still fails to render media if the browser's asset request is rejected. When troubleshooting a media action, validate both the automation execution and the display's subsequent `/media/...` request.

## Linked class default display targets

`Use class default display targets` is a persisted event preference. It must not be silently cleared merely because the primary event action is lighting or another non-display domain.

For linked-class events, the preference is retained so every display-domain action uses the class occurrence's configured display defaults. While enabled, those inherited display targets are authoritative and the action editor shows them read-only. Saved per-action display selections are preserved and become active again if the operator disables class-target inheritance. TV-power and lighting actions keep their independent target selections.

## Linked automation occurrence metadata

A class-linked automation may retain legacy standalone scheduling fields such as `time`, `scheduleMode`, or `anchorDate`, but those fields are not authoritative for how the linked event appears or runs. The resolved class occurrences are authoritative.

The controller normalizes the list-card time to the first `resolvedOccurrences` time and builds the schedule description from every resolved occurrence. This prevents stale values such as an old manual time or `anchor not set` from being shown for a class-linked automation whose real class times are already known.

Do not use the normalized list-card time to replace the linked-class source of truth in the scheduler. It is presentation normalization only; the backend still resolves each linked class independently.

## Stable text sizing with timer overlays

Display auto-fit is a layout operation, not a timer-tick operation. The renderer may recalculate title, subtitle, body text, and timer sizing when content, timer visibility/style, viewport geometry, or display state changes. It must not globally auto-fit those regions for every countdown digit update.

Running countdowns update the visible timer once per second. Routine timer ticks call the timer painter with `refit:false`; creation, replacement, hide/show, and other layout-affecting timer state changes use `refit:true`. This prevents the auto-fit algorithm from repeatedly setting body text to its configured maximum size and shrinking it again, which otherwise appears on classroom TVs as continuous large/small font flashing.

When changing the display runtime, preserve this invariant: dynamic overlays may repaint frequently, but global layout fitting must be event-driven and idempotent. Do not reintroduce a timer interval that directly calls `fitAllContent()`.

## Test checklist

1. Open the target display with its direct URL and confirm it reports connected.
2. Run an automation with `Display -> Show Image / Video / Document`.
3. Confirm the selected media loads on the display, not merely that the automation reports `Completed`.
4. Edit a linked-class event, enable `Use class default display targets`, save it, reopen the event, and confirm the checkbox remains enabled.
5. Confirm every display action shows the linked class targets read-only, runs on those targets, and restores its prior manual selection after class-target inheritance is disabled.
6. For a multi-class linked automation, confirm the list uses the first resolved class time and shows all resolved occurrence schedules instead of legacy standalone metadata.
7. Run a multiline `display.text` automation with a timer overlay for at least 30 seconds and confirm title, subtitle, and body font sizes remain visually stable while the countdown changes.
8. Resize a browser preview or change fullscreen state and confirm a one-time auto-fit still occurs.
9. Hide/show or replace the timer and confirm the body region reserves/releases timer space without a persistent resize loop.


## Action execution modes and persistent video sessions

### Video collections

In **Planning > Automation**, edit an **Image, video or document** action and
enable **Video collection**. Select uploaded videos, then use **Move up** to set
their playback order. A collection contains 1–100 videos and is saved with the
action; it does not require a separate library record.

- **Auto play** starts playback when the action reaches the display. When off,
  start it using the live media playback controls.
- **Loop video collection** returns to the first video after the last one.
- **Play entire video before advancing** waits for each video's natural end.
  When off, **Seconds per video** limits each clip using its playback position.
  A shorter video advances at its natural end.

**Run once** launches a collection once; **Loop video collection** repeats its
videos on the receiver independently. Repeat count is inactive for Run once,
and seconds per video is inactive while Play entire video is enabled. These
controls retain their saved values for later use. Long filenames wrap in the
collection picker and ordered list. With **Use automation targets** enabled,
manual action targets are inactive; the automation or linked-class defaults
provide the effective targets.

Collection looping happens on the receiver and does not reissue preceding
automation actions. The action's execution mode and dwell retain their normal
meaning: a subsequent automation action can replace the collection when that
action becomes due. Put a collection last to leave it playing, or configure
the appropriate dwell before the next action. Full-video playback controls
advancement within the collection, not the automation's schedule or class end.

Every video uses the existing signed uploaded-media path. Announcement priority,
Background Music priority and explicit Stop/Clear controls still apply. Reload
the controller after upgrading. Receivers compare the playback source revision
when reconnecting and refresh stale code even within the same release version.
No database reset is required;
deploy through the normal backed-up updater and use its coordinated rollback
if needed. Physical playback acceptance remains a separate live check.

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
