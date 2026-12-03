# Music updates and recovery

Administrators open **Updates & recovery** in Background music → Outputs &
connection or ESPHome devices. Automatic updates and service recovery are
independent, opt-in policies. Select each enrolled Apollo CAST-1 separately.
Use **Check stable updates** to load official releases, choose a **Music Assistant
build**, then **Deploy selected Music Assistant build** for a manual installation.
The list includes stable, beta and release-candidate builds; automatic updates
continue to follow stable releases only. Beta/RC builds may contain defects.

Automatic upgrades use the System Updates maintenance window in the appliance
time zone and wait for announcements, priority audio and every Music Assistant
player to be idle. A paused queue is retained. Music commands managed by
Background Music wait while integration maintenance is active. Forward updates
preserve the selected source, volume, provider credentials and device encryption;
an explicitly confirmed downgrade restores the selected snapshot's saved state.
Transient connection-check warnings clear after polling succeeds again. Failed
playback or maintenance commands remain visible until another operator action;
successful polling never implies that a failed command was retried or completed.

## Music Assistant

The Host Agent accepts explicitly listed official `music-assistant/server` 2.x
stable, beta (`bN`) and release-candidate (`rcN`) releases. The catalog is bounded
to 50 recent upstream releases plus the latest stable. Drafts, nightly/dev tags,
arbitrary image names and new major versions are rejected. It pulls the fixed
official image, resolves its immutable digest, and takes a cold data snapshot
before changing the existing Compose image line. It preserves the deployment's
service/project identity, data directory, environment and LAN compatibility gate.

Selecting any older build, including beta → stable, requires a compatible saved
restore point and explicit confirmation. Its data version must be no newer than
the target build; the older data can then migrate forward to that build. Never
start an older image against newer live data. Changes after the restore point
are reverted, including provider/favorite changes. First the worker takes a fresh
cold backup of the current image/data, so a failed switch restores that matching
installation. Interrupted data swaps use the same durable rollback journal.
Without a compatible restore point, downgrade is disabled.

Private `restore-point.json` manifests identify completed cold copies, data
versions, deployment and server identity. Only opaque IDs, versions and dates go
to the administrator UI. The previous worker's latest complete journaled snapshot
can be retained for the same deployment before replacing its journal; unlabelled
older directories are never guessed or adopted. Snapshots are not pruned by this
feature. Keep sufficient disk space and review old snapshots manually.

Supported existing Compose roots are `/opt/music-assistant` and
`/opt/services/music-assistant`, with one explicit Compose file, a matching
`data:/data` bind and host networking. Arbitrary Docker containers, multiple-file
Compose deployments, YAML image interpolation and missing compatibility gates
fail closed. Adoption alone does not permit upgrades: enabling this policy or
requesting Update now explicitly authorizes recreation of that existing service.
New managed deployments still use the separate reviewed deployment image policy.
Before enabling service maintenance, Check stable updates verifies that the Hub
and native updater see the same Music Assistant server identity. Changing the
Hub connection suspends the policy until the local identity is checked again.

The native worker holds the appliance mutation lock, journals each phase under
`/var/lib/classroom-hub/music-updates`, preserves a cold SQLite-checked snapshot,
and verifies the running image identity and reported server version. Failure or
interruption restores the previous image with its matching data, retaining the
migrated data separately for investigation. It never downgrades a migrated
database in place. Host Agent startup serves health before recovery. An unresolved
rollback keeps host mutations locked and reports `rollback-required`.

An `/info` response with the selected version is insufficient while the server
explicitly reports `starting` or `stopping`. Verification waits for `running`
within the existing deadline before checking databases or accepting the update.
Older servers that omit the status field retain their version/image check.
Caught update failures retain their original phase and a fixed safe explanation
alongside the terminal rollback result. Database busy/locked errors, integrity
verification, filesystem permissions, storage exhaustion, host command failure
and readiness timeout remain distinct. Never publish raw subprocess output,
provider exceptions, credentials or file paths as the failure explanation.
Historical generic rollback records cannot reconstruct their discarded exception;
preserve the cold snapshot and failed-data logs for read-only investigation.

Snapshot completion and deployment mutation claims are persisted separately from
error status. Interrupted copies never replace live data, even if restarting the
original service also fails and recovery must continue after a host restart.
Integrity probes explicitly close every SQLite connection before copying data
or starting the service. Ending a Python connection context alone does not
release its WAL reader locks; update and rollback must not depend on garbage
collection to make the restored database usable.

Snapshots remain on the appliance for administrator recovery. They include
credentials and are private to root. Insufficient space fails before the service
stops. Do not remove the most recent snapshot or failed-data directory until the
update has been accepted. A successful server health check does not prove that
each external music provider can authenticate or that speakers are audible.

## Apollo firmware

The enrolled native API must report project `ApolloAutomation.CAST-1`, model
`esp32-s3`, the Stable channel, and an update version matching the official
Apollo CAST-1 GitHub release. Firmware updates use the device's existing vendor
update entity. RoomGoblin does not accept a firmware URL, compile custom code,
erase flash, change Wi-Fi settings or replace encryption keys.

The claim is persisted before dispatch. Only reconnection of the same pinned MAC
and enrollment generation reporting the exact expected project version marks an
update successful. A timeout or interrupted response remains unconfirmed and is
never blindly replayed. Review the device locally if delivery is unconfirmed.
Firmware rollback is not automatic: a device that cannot reconnect may need the
vendor's recovery/USB procedure and the previous official OTA image. Full Recovery
preserves RoomGoblin enrollment but does not restore an ESP32 flash image.

ESPHome entity IDs include their native domain, subdevice and key. This keeps a
firmware button and firmware update entity with the same key distinct. Apollo's
legacy update button is read-only; use the journaled update control instead.

## Recovery and limits

The existing ESPHome worker reconnects with bounded backoff, pins the device MAC,
and restarts after worker failure. It never replays a hardware command. Automatic
device power cycling or factory reset is not part of recovery.

Music Assistant caches position anchors, including Sendspin anchors, during
healthy playback. An old timestamp cannot establish an audio stall. In Updates &
recovery, explicitly select the **Playback health output** connected to each
Apollo. RoomGoblin pins this link to the Music Assistant server and native
enrollment identity; it never guesses matching MAC addresses or friendly names.
The physical Apollo speaker must report idle continuously for the configured
stall interval while Music Assistant reports playing before this evidence can
trigger recovery. Offline, stale, replaced or ambiguous native observations are
ignored. This reports device playback state, not proof of audible sound.

Editing or re-enabling an ESPHome enrollment changes its connection identity.
Its previous playback health link then fails closed even if the same output is
still selected. Background Music and Updates & recovery now report that the link
needs relinking. Use **Check stable updates**, verify the selected **Playback
health output**, then **Save maintenance policy** to bind the current enrollment.
Polling never silently adopts a changed speaker or Music Assistant identity.
Offline or stale speaker readings are reported as waiting, separately from a
link that needs repair. An absent link is reported as unlinked.

After the linked speaker reports idle continuously for the configured stall
interval, recovery reloads the owned source directly rather than first sending
Play to a Music Assistant player that still claims to be playing. Existing queues
retain their current-item recovery path. Retry backoff, uncertainty observation,
manual Stop, sleep, maintenance and announcement priority remain in force.
If both Music Assistant and the physical speaker continue reporting playing,
these state reports alone cannot establish that audio has stopped.

Recover playback can reopen the
current queue item after a stream fails while its group still says playing. It
preserves the queue, repeat/shuffle and volume, and uses Music Assistant's
estimated finite-track queue position (radio restarts at its live edge). An idle/completed existing queue is
not automatically replayed. Repair uses the selected output, including a queue
observed after Hub restart, and preserves announcement priority and bounded retry.
If Music Assistant has already marked the item unavailable, repair reports that
condition without skipping the queue. Start the station again from Favorites or
choose another source after the provider is available. During a reload, Music
Assistant retains its own fallback behavior for newly discovered unplayable media.

Optional service recovery requires three failed Music Assistant reads, no active
announcement/priority audio, and an independent failed host-local health check.
It never starts an intentionally stopped service. The root-owned restart ledger
limits recovery to one attempt per 30 minutes and three per day across Hub/host
restarts. Provider login errors with a healthy service require provider repair;
restarting the service is not a substitute for authentication.

Provider authentication and catalog parsing are separate checks. A SiriusXM
`Successfully authenticated` log followed by `XMChannel.from_dict` raising
`KeyError: 'images'` identifies the older client's channel-artwork parsing path,
not rejected credentials. Preserve the provider record and retained startup log;
repeated password entry or container-update attempts do not establish a repair.
A provider exception alone does not establish why an appliance update rolled
back: inspect the updater's own recorded failure phase/reason separately.

If a station fails with “media item could not be found” or “nothing to play,”
check the Music Assistant container log under Infrastructure & recovery → Logs.
“Skipping … provider is not available” together with authentication/login failures
identifies an unavailable provider, even when the server and speaker are online.
Restore that provider's sign-in through Music Assistant and confirm its catalog
and playback. Do not rotate RoomGoblin's API token for a separate provider login
failure. RoomGoblin's station preflight and bounded recovery can wait for a
provider to return, but cannot repair rejected subscription credentials or promise
uninterrupted upstream service. Covering such an outage requires an explicitly
chosen independent source; RoomGoblin does not silently change the music.

### SiriusXM compatibility check (2026-12-03)

Both the official [2.10.8 provider manifest](https://github.com/music-assistant/server/blob/2.10.8/music_assistant/providers/siriusxm/manifest.json)
and [2.10.15 manifest](https://github.com/music-assistant/server/blob/2.10.15/music_assistant/providers/siriusxm/manifest.json)
pin `sxm==0.2.8`. Updating between these releases does not replace the SiriusXM
authentication client. Upstream [PR #5603](https://github.com/music-assistant/server/pull/5603)
replaces it with `aiosxm` and the web player's newer API. The
[2.10.15 release notes](https://github.com/music-assistant/server/releases/tag/2.10.15)
announce stable 2.11 for December 16; do not present a future/beta release as an
already validated production fix. An upstream login error alone does not prove
incorrect credentials. First verify direct SiriusXM streaming with the same
account, check the configured region and consult the
[provider's login notes](https://www.music-assistant.io/music-providers/siriusxm/).
Successful browser playback with failed plugin login warrants investigation of
the legacy client, session/cache and server network path. Any server upgrade or
cache change remains an explicit production operation with backup and rollback.

Validation must distinguish isolated regression tests, deployed identity checks,
device reconnection/version reports, and physical audible playback.
