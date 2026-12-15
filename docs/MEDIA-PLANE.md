# RoomGoblin Media Plane

## Purpose

RoomGoblin separates large uploaded-media payloads from classroom control traffic so MP4 playback cannot starve controller/API/WebSocket access.

The control plane remains on the normal RoomGoblin listener (default `3000`). Uploaded video/audio is served by a dedicated media-plane process (default `3020`) running in the same validated RoomGoblin image but in a separate Node.js process and TCP listener.

## Runtime model

New video commands without an explicit session ID use their normalized command
ID for both dispatch and saved replay. Caller/automation session IDs stay intact;
old saved states are not rewritten. See [default session identity](audits/roomgoblin-modernization/media-default-session.md).

Live video volume, mute and playback rate are saved on the existing receiver
session for reconnect replay. Positive volume unmutes; zero volume preserves
mute intent. Control values must be finite. Playback operations and position
remain receiver-owned; reconnect snapshots do not replay seeks or restarts.
See [the reconnect review](audits/roomgoblin-modernization/media-reconnect-settings.md)
for qualification. Receiver video identity uses the validated source and session
ID, so renewed asset tokens do not replace healthy playback. Failed sources may
use a newer authorized URL with the same element and saved position, bounded to
three consecutive attempts. See [token continuity](audits/roomgoblin-modernization/media-token-continuity.md).

- Control plane: `http://<hub>:3000`
  - controller UI
  - REST API
  - scheduler
  - display WebSockets
  - receiver telemetry and media-session control
- Media plane: `http://<hub>:3020`
  - `GET`/`HEAD /media/*`
  - byte-range delivery for browser video/audio
  - no controller/API routes

`tools/start-roomgoblin.sh` execs the same Node bootstrap used by `npm start`.
`src/media-plane-process.js` supervises the media child while the Hub remains
PID 1. Unexpected child exit fails the application; normal shutdown waits for
the child's exit, escalating a stuck child after six seconds within the Hub's
ten-second deadline. Nonzero/signal exits, signaling errors and forced termination
fail shutdown; accepted Hub writes still drain before SQLite closes. A signal
error retains child ownership until exit. An abrupt owner exit kills the child
synchronously. See
[application lifecycle](APPLICATION-LIFECYCLE.md) for ownership and drain limits.

## Asset authorization

The media plane does not create a second authentication system and does not expose the media directory anonymously.

Every `/media/*` request is first validated by issuing a bounded `HEAD` request to the existing control-plane URL. Physical receivers preserve their signed query string. Authenticated controller/browser requests may also carry the existing RoomGoblin session cookie; the media process forwards that cookie only to the loopback control-plane authorization probe and never treats it as a media-plane credential of its own. The control plane remains the sole authorization authority. Only a successful 2xx authorization response permits the media process to read the requested file.

The media process resolves requested paths beneath `data/media` and rejects traversal outside that root.

Because the browser receiver is loaded from port `3000` and the media payload is intentionally delivered from port `3020`, media responses use `Cross-Origin-Resource-Policy: cross-origin`. Authorization still occurs before any file bytes are served, so this header permits the already-authorized browser media element to embed the separate-port response; it does not make media anonymous or bypass signed-token/session checks.

## Authorization lifecycle hardening (Unreleased)

The loopback probe copies only the requested path and query into a fresh
control-plane URL. A client-supplied authority or URL username/password must not
become an upstream destination or an automatically generated Basic Authorization
header. The existing session cookie and signed query remain supported; arbitrary
Authorization and forwarding headers are not copied.

A probe has a three-second wall-clock deadline, including upstream interim
responses. A disconnected downstream response immediately aborts pending
authorization, and an abandoned request must not proceed to open its media file.
Timeouts and transport failures fail closed with HTTP 503 and `Retry-After: 1`
when the client is still connected. Explicit upstream 401/403 responses remain
401/403; other unsuccessful statuses remain 403. No error response includes media
bytes, cookies, credentials, or signed URLs.

This changes request lifecycle only. It does not change ports, upload limits,
receiver identities, persistent media controls, database schema, or stored media.
Large uploads use resumable sessions on the control plane. The browser sends fixed
45 MiB `application/octet-stream` chunks, so each request remains below
Cloudflare's 100 MB edge limit. RoomGoblin accepts files up to 5 GiB by default,
verifies every chunk and the assembled file with SHA-256, inspects the completed
file signature, and reclaims incomplete sessions after 24 hours. Upload delivery
remains separate from the port `3020` playback plane.

New resumable session directories use `0750`; metadata, chunks, assembly temporaries and completed media use owner-write/group-read `0640`, regardless of umask `0077`. Temporary descriptors receive this mode before payload writes, and only verified files are atomically published. Group access assumes the documented production GID and parent-directory permissions; existing sessions are not migrated.

Operators may lower `MAX_UPLOAD_MB` (1–5120) or change
`UPLOAD_SESSION_TTL_HOURS` (1–168), `UPLOAD_ACTIVE_QUOTA_GB` (5–100), or
`UPLOAD_MIN_FREE_GB` (0–100). Keep Cloudflare Maximum Upload Size at 100 MB;
raising it is unnecessary. Temporary chunk storage can briefly require roughly
the uploaded file size plus the assembled file size during finalization, so keep
at least twice the largest expected upload free beneath the persistent data root.

## Range transport

Completion retains an owner-isolated receipt for the existing session TTL
(24 hours by default). A retry recovers the same registered library item after
a lost reply; completed receipts do not recreate deleted media. Reclaimed
receipts no longer reserve active-upload quota. Expiry/cancellation removes
receipt metadata without deleting published media. See [completion receipts](audits/roomgoblin-modernization/upload-completion-receipts.md).

Upload assembly retains its session lock and verified chunks through library
registration. Failed registration permits an explicit retry; later cleanup or
response errors preserve an already registered file. See [registration ownership](audits/roomgoblin-modernization/upload-registration-ownership.md).

Completion and legacy multipart upload share at most 12 authorized requests per minute across the appliance
and returns HTTP 429 with Retry-After when exhausted. Rejected callers do not
consume the budget. Chunk transfers, resume status and cancellation are unaffected.

Conversion and deletion share per-file operation ownership and a separate
30-per-minute authorized-request budget. Deletion waits for conversion and
removes its generated PDF, while other files remain independent. Upload-linked
deletion saves a private marker before removing files so retries cannot recreate
them. See [media-library ownership](audits/roomgoblin-modernization/media-library-ownership.md).

Upload resume/cancel errors retain the browser's session ID. A confirmed missing
session permits a fresh upload; confirmed cancellation forgets only its own ID.
Same-page startup/cancel sequencing and controller operation ownership preserve
current progress and retry controls. See [upload browser ownership](audits/roomgoblin-modernization/upload-client-ownership.md).

Resumable-upload expiry skips sessions with accepted or queued chunk, assembly
or cancel operations. Idle expired sessions are reclaimed after their final
operation releases ownership. See [the upload cleanup review](audits/roomgoblin-modernization/upload-cleanup-ownership.md).

Browser MP4 playback requires efficient random access. The media plane implements:

- `Accept-Ranges: bytes`
- single-range `Range: bytes=start-end`
- suffix ranges such as `bytes=-4096`
- `206 Partial Content`
- `Content-Range`
- `416 Range Not Satisfiable`, including suffix ranges on an empty file
- streaming with `fs.createReadStream()` rather than buffering entire files
- cancellation of the file stream when the HTTP client aborts

This moves large socket send queues away from port `3000`, preserving clear/stop/controller commands while multiple displays play the same uploaded video.

## Receiver behavior

Buffering and seeking may emit repeated `canplay` events. Once a video session
has requested playback, these events retain its current audio and playback
operation rather than repeating the muted autoplay startup. Initial playback,
explicit Play/Restart and authenticated source renewal retain their startup and
muted-fallback behavior. Operator pauses and intentional mute remain respected.
`test/display-video-audio-recovery.test.js` covers these event sequences with
the receiver functions and a simulated media element. The browser readiness
regression in `test/browser/test_display.py` exercises the receiver DOM with
simulated playback methods; neither test measures physical TV sound. Physical
TV acceptance is still required.

Physical RoomGoblin display pages transparently rewrite same-origin `/media/*` video/audio sources from the control-plane origin to port `3020`. The signed query string is preserved.

The rewrite is currently enabled for HTTP classroom deployments. If the media listener is unavailable, the receiver performs a one-time fallback to the original control-plane URL so existing installations fail gracefully. Persistent fallback should be treated as a media-plane health problem, not the normal operating mode.

Controller preview pages do not decode receiver video locally. The preview renderer short-circuits video before creating a `<video src>`, showing a lightweight `Video active on physical display` state instead. This prevents controller previews from issuing MP4 requests at all while still allowing authenticated image/document previews through the normal control-plane authorization check. Physical receivers remain the playback authority.

## Synchronization

Persistent receiver media sessions remain the synchronization/control mechanism. RoomGoblin can independently control:

- play/pause
- restart/stop
- seek/scrub
- clip start/end boundaries
- volume/mute
- playback rate
- receiver-native loop
- session telemetry

A future synchronized-start protocol can add a common future timestamp and drift correction without coupling media bytes back to the control plane.

## Multicast roadmap

True IP multicast is intentionally not part of the browser transport. Standard browser media elements do not provide a practical UDP/RTP multicast receive path.

For synchronized audio, prefer the existing Music Assistant/Sendspin integration rather than creating another audio transport.

For bandwidth-sensitive video, a future native RoomGoblin receiver may optionally support RTP/UDP multicast on networks where IGMP/multicast is explicitly configured. That mode must remain optional; browser receivers continue to use synchronized HTTP range delivery.

## Configuration

- `PORT` / `HUB_PORT`: control plane, default `3000`
- `MEDIA_PLANE_PORT`: media plane, default `3020`
- `MEDIA_PLANE_BIND_ADDRESS`: defaults to `BIND_ADDRESS`
- `DATA_DIR`: shared RoomGoblin data root

## Verification

After deployment:

```bash
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3020/health
ss -lntp | grep -E ':(3000|3020)\b'
```

For a signed uploaded-media URL, verify byte ranges against port `3020`:

```bash
curl -i -H 'Range: bytes=0-1048575' 'http://HUB:3020/media/FILE?SIGNED_QUERY' -o /dev/null
```

Expected status: `206 Partial Content`.

During multi-display playback, large media send queues should appear on `:3020`, while `:3000` remains responsive for `/health`, controller requests, WebSockets, and clear/stop commands.

### Isolated regression verification

From a Node.js 22 checkout:

```bash
node --check src/media-server.js
node --check test/media-plane-lifecycle.test.js
node --test test/media-plane-lifecycle.test.js
```

The eight tests launch the actual media process and a local authorization fixture.
They cover full/HEAD/suffix/open-ended/invalid ranges, empty files, signed-query
and session-cookie transport, credential/header isolation, upstream denial and
failure, pending-probe cancellation, and a wall-clock timeout despite repeated
HTTP 102 responses. Linux tests also verify that repeated full and ranged client
disconnects release file descriptors using `/proc`; other platforms skip those
two descriptor-accounting tests. This is not a full Hub authentication, browser,
Cloudflare, Docker, or physical-device test.

On 2026-09-19 these eight tests passed locally on Linux with Node.js 22.16.0.
Four defects were reproduced against the unchanged baseline before their fixes;
existing streamed-file descriptor cleanup already passed and was not a confirmed
leak. The historical live acceptance below does not validate these new changes.
Required repository CI and a controlled receiver test are still required.

The hardening needs no data migration or new environment variable. Use the
reviewed exact-image updater and its operational backup/rollback transaction;
do not deploy an unvalidated source-only change. After an authorized upgrade,
verify both health endpoints, authorized and rejected media requests, and receiver
play/pause/seek/stop while the controller remains responsive. Stop testing and use
the documented updater rollback if health, authorization, or playback regresses.

## Controller library behavior

Controller library cards dispatch through the media-library API so PDFs and
converted documents use their viewer. Multi-receiver selection and explicit
image/video options remain intact. Library refreshes retain the newest result
across controller and scheduler consumers; Refresh Media List fetches new data.
These changes have their own current qualification record in
[the modernization audit](audits/roomgoblin-modernization/media-library-controller.md).

Cancelling an upload removes its temporary session. If its file already reached
the library, the controller reports that it was saved and refreshes the library.
If the receipt is missing or its identity cannot be verified, the controller asks
the operator to check the library rather than claiming the file was cancelled.
Saved media is removed only through the library's explicit Delete action.

## Production acceptance — 2026-09-18

Alpha.84 was live-tested on the production classroom appliance after the media-plane, autoplay, preview, and CORP fixes.

Observed acceptance evidence:

- the control-plane health endpoint returned ready/healthy with database and scheduler checks passing;
- the media-plane health endpoint returned healthy on port `3020`;
- physical MP4 playback started successfully without the browser play-circle stall;
- live play/pause, volume, seek/scrub, restart/stop, and playback-rate controls worked without reloading the file;
- controller navigation and command handling remained responsive during playback;
- the active MP4 stream appeared on `:3020` with multi-megabyte socket backpressure isolated there;
- normal controller/API/WebSocket connections remained on `:3000` with negligible send queues;
- the browser console no longer showed the earlier media `401` or `ERR_BLOCKED_BY_RESPONSE.NotSameSite` failures;
- controller media cards no longer need to decode full MP4 files simply to display thumbnails.

This is the expected production architecture. A large `:3020` send queue during active video is not by itself a failure; it shows that media backpressure is isolated from the control plane. Investigate only if `:3000` responsiveness degrades, media health fails, or playback/control telemetry stops.

### Acceptance invariant

Do not collapse video delivery back onto port `3000` as a workaround for media issues. Fix authorization, response policy, receiver routing, or playback behavior while preserving the control/media split.

## Collection media-plane fallback

The receiver installs its media-plane source shim once, even when compatibility
pages load the attribution script more than once. Each logical video source
may fall back once from the media listener to its original authorized
control-plane URL. A collection reuses its video element, so the fallback budget
resets for a different clip or after confirmed playback. Token-only retries
before playback share the existing budget; a failed fallback cannot reset its
own budget. Signed authorization remains present on either route.

Regression coverage in `test/browser/test_video_collection.py` decodes synthetic
WebM clips in Chromium and Firefox, including three-clip collection progression,
looping, pause and an unavailable media listener. Its full-application fixture
uses actual automation dispatch, receiver WebSockets and signed asset requests.
These local tests do not establish physical-device playback acceptance.
