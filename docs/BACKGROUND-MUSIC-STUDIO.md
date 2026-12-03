# Background Music Studio

Unreleased development work. UI/browser fixtures and player-reported progress
do not establish audible playback on a physical receiver.

See [Music maintenance](MUSIC-MAINTENANCE.md) for stable updates, service recovery and Sendspin queue repair.

## Everyday listening

Open **Background music**. **Now playing** shows the selected output, current
title, transport, listening volume, quick favorite stations, queue and sleep
timer. Select a physical player or a Music Assistant group. Selecting an output
does not start it. Play/Resume continues the selected output's existing queue
without replacing it with the scheduled favorite or changing its volume. Choose
a favorite or search result explicitly to start a different source. Starting
managed music on a different output stops the previously owned session first. RoomGoblin manages
one output/group at a time; use Music Assistant groups for synchronized rooms.

Play/Resume also brings an existing queue under Background Music's announcement
priority and sleep controls, even when that output differs from the saved
schedule. An unavailable selection leaves the previously managed output alone.
For an existing queue, the watchdog observes playback without replaying finished
items or substituting the scheduled favorite. **Recover playback** explicitly
resumes that queue. Selecting a favorite or search result retains the source-based
automatic recovery behavior. This queue ownership is process-local, like other
manual listening sessions; it is not restored across a Hub restart.

While a listening command is pending, live transport inputs and queue buttons
remain disabled through the status refresh. Volume, position, repeat, sleep and
output selection cannot silently accept a change that will be discarded. Saved
schedule and connection drafts remain independently editable.

Playback status belongs to the current managed session. Late pause/stop results,
player probes or recovery errors from an earlier session cannot replace the new
session's state. Current errors remain visible, and priority audio is rechecked
after a player lookup before recovery proceeds.

Schedule saves finish in the order they are accepted. A save that is waiting for
an old output to stop cannot overwrite a newer manual Stop or playback session.
Save failures remain visible, and later saves can be retried.

Player readings belong to the connection and session that requested them. If
music changes during a lookup, status asks for a refresh instead of showing the
old output's reading beside the new session. A missing player and an unavailable
status lookup remain distinct.

If connection settings change during an output-status request, refresh to check
the new connection. The earlier request cannot publish its old outputs or retry
against the replacement connection.

One failed start advances recovery backoff once. A lost command response still
waits for player observation before another attempt.

**Find music** filters provider search to songs, stations, albums, artists or
playlists. Results can play now, play next in the current queue, or become a
favorite. A radio URL can be saved explicitly through the expandable stream
form. URLs must use HTTP(S), without embedded credentials. Provider media URIs
remain supported. Search depends on the configured providers and their catalog;
RoomGoblin does not supply or bypass a music subscription.

**Favorites** keeps source IDs and schedule references. Choosing **Use in
schedule** stages a selection; save the Schedule tab to apply it. Removing a
favorite does not abruptly stop music already playing.

The queue shows up to 50 upcoming items, with previous/next, shuffle, repeat and
play-item controls. A seek control appears for finite-duration queue items.
Live radio or dynamic queues may have no upcoming list or may reject shuffle,
repeat or seek. Supporting Music Assistant queue APIs are required; an upstream
rejection remains visible instead of being reported as success.

Queue refreshes retain the newest result for the selected output. An older
response or error cannot replace it, including after switching to another output
and back. Current queue errors remain visible and Refresh queue can retry them.

Changing the Music Assistant connection retires its pending connection work.
Delayed events from the old connection cannot disconnect the replacement, and
an operation from before the change is not retried against the new connection.
Current connection errors remain visible. Unanswered playback changes are not
automatically replayed through the compatibility HTTP API.

Sleep stops the managed session after the chosen interval. Explicit Pause/Stop
and sleep expiry suppress watchdog recovery until the operator resumes or the
next scheduled window begins. Sleep and manual playback intent are process-local;
they are not restored across Hub restart. The saved schedule remains persistent.

## Scheduling and priority

The Schedule tab retains enabled state, weekdays, school days, overnight start /
end times, output, favorite, starting volume and the existing priority setting.
Calendar closures and remote-day suppression remain unchanged. Polling does not
overwrite unsaved schedule edits, connection edits or a focused volume field.

Each settings form permits one pending save. Inputs stay editable; a completed
save applies only to its submitted draft and leaves newer edits visibly unsaved.
Connection completion clears the submitted token only when that field has not
been edited again. Failed saves retain the draft and permit retry. Reload saved
schedule is unavailable during its save, and edits made while reloading survive
the response. Reads started before a save are discarded and followed by a fresh
read before saved settings can repopulate the workspace.

Manual song/station selections now enter the same managed recovery path as the
schedule, including outside scheduled hours. A manual selection remains active
until stopped, replaced, its sleep deadline, or normal finite-track completion;
this intentionally differs from the old untracked direct search command. It
does not automatically replace itself with the scheduled favorite on each poll.

Morning Announcements and an operator classroom-media takeover still have audio
priority. Recovery and queue playback cannot start music while priority owns
the room. Music resumes only after the existing display reconciliation releases
priority. Ordinary silent visuals do not interrupt music. A priority takeover or
operator Stop that arrives while a play request is pending is reasserted after
its late acknowledgement.

### Independent hallway displays

In **Displays & AV → Receiver names, mappings & groups**, set a receiver's
**Audio priority** to **Independent (hallway)** and save. The Display content
configuration editor exposes the same setting. Ordinary Sports, video, web,
voice and sound-effect audio on that receiver no longer pauses classroom
Background Music. A manual command aimed only at independent receivers also
leaves the classroom scheduler and other Music Assistant players running.
Mixed classroom/hallway commands still take over the classroom normally.

Morning Announcements remain mandatory priority, including when their targets
are independent. An already active manual classroom takeover is released with
Resume Scheduled State; changing receiver scope does not silently cancel it.
Changes to scope apply to current audible scenes on the next music tick without
reloading displays. The music status includes `priority.independentTargets`
separately from targets that actually hold classroom priority.

This is audio-priority isolation, not physical AV routing or automatic removal
from schedules, receiver groups or Music Assistant groups. Use a hallway name,
tag/group and explicit automation targets for hallway signage; keep independent
receivers out of the classroom music output group. Existing receivers default
to shared classroom audio. The optional `devices[id].audioScope` value is `room`
or `independent`; omitted fields on older editor saves preserve the saved value.
No migration or restart is needed for configuration changes on a supporting
release. Older releases ignore this field and restore shared audio behavior.

Announcement holds are tracked separately from ordinary audible content.
Finishing an announcement cannot discard a restored video's priority, and an
ordinary media-ended event cannot end the mandatory announcement hold. Failed
release reconciliation retains that hold for independent hallway targets too.

## Recovery model

Provider radio stations are resolved through Music Assistant's read-only
`music/item_by_uri` API before a start/reload can stop another output, set volume
or replace a queue. A missing/unavailable station or provider produces guidance
to check Music Assistant's provider status and sign-in. Scheduled recovery retains
its bounded backoff and checks the original station again; it does not substitute
a similarly named result, change provider credentials or restart a healthy server.
HTTP(S) streams and non-radio media retain their existing playback path.

Explicit Music Assistant API rejections are authoritative. RoomGoblin retains
their error codes and does not repeat them over HTTP, even for reads. HTTP
compatibility remains available for transport failures on read-only requests and
for writes that were never sent. A lost mutation response still requires player
observation before another attempt. Stop, priority audio and connection changes
during station resolution prevent subsequent playback mutations.

An accepted play command is **starting**, not proof of playback. The Hub observes
Music Assistant's player state and timestamped playback position. A missing or
unavailable player is marked waiting and receives no volume/play mutations.
Player reads are single-flight and retain a short cache.

After unexpected idle/paused state, allow an eight-second grace period, then try
resuming the existing queue before reloading the owned source. Allow twenty
seconds for a submitted play to confirm. Failed recovery attempts back off at
15, 30, 60, 120, 240 and at most 300 seconds. Sustained healthy reported playback
resets that backoff after thirty seconds. An uncertain command timeout receives
an observation grace period; mutations are never blindly replayed over HTTP.
Read-only queue/status/search calls may use the existing HTTP fallback.

Music Assistant can retain an unchanged `elapsed_time` plus
`elapsed_time_last_updated` anchor throughout healthy playback. While the player
reports playing, RoomGoblin estimates its current position as the elapsed value
plus time since that timestamp, matching Music Assistant's position contract.
An unchanged anchor must not trigger a recovery restart every two minutes.
Clock-based estimates do not advance the diagnostic **Last progress** timestamp
or count as newly reported progress; the status explicitly identifies estimation.

When position telemetry is supplied, unchanged effective progress for the
configured 60–600 seconds (default 120) is a suspected stall. Fresh timestamped
reports of the same frozen position still qualify, as do unchanged raw positions
from players without a valid numeric timestamp. Missing elapsed telemetry alone
is not a stall. Paused/idle states are never extrapolated and retain the normal
resume-before-reload recovery path. A normally completed finite manual track is not restarted
as though it were a broken radio station. Recovery reloads retain the listener's
current volume/mute; explicit starts apply saved start volume and unmute.

The Schedule tab can disable automatic recovery. **Recover playback** is an
explicit operator request to reload the currently owned source, retaining
volume/mute and honoring priority audio. It does not reboot hardware, reset
providers or reload receiver pages.

**Recovery & listening details** distinguishes reported playback, confirmed
progress, waiting, suspected stall, retry timing, errors and sleep deadline.
It cannot prove that speakers are audible. Device/network buffering, provider
outages and stale upstream telemetry can still require physical investigation.

## Transport, security and compatibility

Keep the existing dedicated Sendspin endpoint, one-use same-Hub tickets,
per-display identities, SDK 3.2.1 pin, managed WebView lifecycle and autoplay
policies. This change neither upgrades Music Assistant nor recreates adopted
containers. Native Apollo/ESPHome players continue through Music Assistant;
browser displays retain their existing bridge and persistent renderer.

Existing favorites and schedule preference keys remain authoritative. Added
`autoRecover` and `stallSeconds` fields normalize on reads/writes; no DDL,
credential rotation or destructive import is required. New media references are
bounded provider/HTTP(S) URIs; script/data/file URIs and URL credentials are
rejected. The queue response projects at most 50 safe metadata rows and omits
stream details/credentials. Classroom control remains required for music;
connection writes retain administrator authorization. Polling and mutations use
the existing distinct appliance-wide Music Assistant rate budgets, registered
directly before authorization on each route, and writer freeze. Connection
settings and a supplied token commit together; a failed save retains the prior
connection identity. An omitted or blank token retains the stored secret.
Audit entries contain command names, not playback URI payloads.

## Validation and deployment

Attach and Detach requests apply in accepted order. Changing the Music Assistant
connection stops remaining bridge deliveries and requires refresh. Partial or
uncertain delivery stays visible; RoomGoblin does not silently replay it.

Late volume or mute responses cannot overwrite newer acknowledged TV settings.
Changing the Music Assistant connection retires pending command completions;
refresh before sending another command. Current priority controls remain intact.

If a TV audio command loses its response, Outputs & connection shows that audio
settings are unconfirmed. RoomGoblin waits for matching receiver telemetry and
does not automatically repeat the command. Reconnecting the display permits a
fresh restore. Saved audio works with configured custom receiver names as well
as legacy TV names; retired restore callbacks cannot change a newer attempt.

Repeating a search restores its result cards even when the results are identical.
Submitting fewer than two characters clears old results and retires a pending
search without sending another request.

TV audio restoration stops if its receiver, Music Assistant connection or saved
audio changes while a command is pending. Only the current restore can report
success. Shutdown and recovery freeze also stop subsequent restore commands.

Targeted tests execute the real tick/start and HTTP queue/command handlers, plus
the recovery monitor: unavailable players, command confirmation/backoff, raw
timestamp anchors across multiple stall windows, frozen-position reports,
progress stalls, track completion, manual Stop, priority races, sleep and safe
queue projections. Browser fixtures cover search/play identity, sleep, responsive
layout, unsaved drafts and stable focused controls. Transport regressions verify
that Play resumes the selected queue, favorites stay explicit, and pending or
failed commands cannot leave live inputs accepting discarded changes. Run the active-worktree Linux
runner and the Chromium/Firefox browser gate before release.

Physical acceptance must include Apollo Cast and managed browser display audio,
a deliberate player reconnect, a provider interruption, station/song changes,
manual Stop, sleep and announcement takeover/release. No fixture establishes
this physical acceptance. If server-reported progress continues while a device
is silent, diagnose the native player/network/provider; avoid restart loops or
fabricated browser activation.

Deploy only the merged commit's exact published images through the guarded
updater with its operational backup. Preserve the current Music Assistant
deployment, data, credentials, networking and LAN-selection compatibility shim.
Rollback uses the updater's previous source/images and matching backup. Older
versions ignore new optional recovery settings; process-local manual/sleep
state is deliberately not carried into a downgrade.
