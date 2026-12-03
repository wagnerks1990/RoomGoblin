# Mario Kart leaderboard in automations

Use the existing **Website** (`display.url`) action to show a published Mario Kart
event leaderboard. No new action type, deployment, display reservation or tunnel
change is required. This page covers manual display, scheduled display and content
rotation; it does not configure or dispatch a physical receiver.

## Publish and select the board

1. Sign in to `/learn/mariokart` with the normal teacher account.
2. Select the owned class/game connection and intended race event.
3. Choose **Publish read-only leaderboard**. Its URL contains
   `/mariokart/leaderboard?event=<event UUID>`; retain that event UUID.
4. Keep the event enabled, assignment open and direct connection enabled. Unpublish,
   disable, closure or owner revocation makes the board unavailable.

The board updates every five seconds and shows reduced aliases and client-reported
racing statistics. No teacher login, participant bearer, enrollment key, grades or
answers belong in the Website action. Teacher controls and live race watching stay
in the protected race desk; this display is a read-only leaderboard.

The development Grand Prix refresh adds podium cards, connected starting-grid
aliases, queue/available counts and finish/DNF statistics to this same public URL.
The separate **Leaderboard + live game** link in the teacher race desk requires
teacher authentication. Do not use that protected link in an anonymous receiver
automation or insert teacher credentials into a Website action. Existing published
board URLs remain compatible; the themed version requires deployment of the source
changes described in [multiplayer documentation](MARIO-KART-MULTIPLAYER.md).

## Use the receiver's RoomGoblin origin

The automation URL must use the **same scheme, host and port as the TV receiver's
RoomGoblin page**. An origin is that three-part address, without `/display/` or its
query string. Append the leaderboard path and the published event UUID.

For example, if the receiver opens
`http://roomgoblin.example:3000/display/?id=DISPLAY_ID`, use:

```text
http://roomgoblin.example:3000/mariokart/leaderboard?event=00000000-0000-4000-8000-000000000001
```

This hostname, display ID and event UUID are placeholders. Replace them with the
receiver's actual RoomGoblin origin and the UUID of your published event. Two
hostnames pointing at the same appliance are still different browser origins;
HTTP/HTTPS and port differences also matter. Use a complete HTTP(S) address in the
Website field; a bare relative leaderboard path is not accepted by command URL
validation.

The public student sharing URL is intended for opening separately. Its frame
policy prevents embedding it in a receiver on another origin. The native board
permits same-origin framing, which the RoomGoblin receiver uses. Do not remove
frame protections, disable authentication, expose teacher pages on the student
gateway or add a proxy to work around an address mismatch. **Direct local display
access** does not rewrite a cross-origin sharing URL into a local one.

## Configure the Website action

Open **Planning → Automation**, then create or edit the intended automation. Choose
the intended receiver targets or existing class-default display targets. Add a
**Website** action (**Display → Show Website** in the legacy editor).

| Setting | Value |
| --- | --- |
| Website address | Complete receiver-origin leaderboard URL above |
| Direct local display access | Enabled |
| Mute | Enabled |
| Volume | 0% |
| Execution | Run once for one insertion; continual for a content rotation |
| Wait before action | 0 unless the sequence needs a pre-action delay |
| Repeat delay / dwell | Time to keep the board before the next eligible action |

Silent settings avoid requesting audible website playback. Existing Morning
Announcements priority, scheduler ownership, dedicated-display exclusions and
Background Music rules remain in force. This action does not power on a TV or
change matrix routing; use separately authorized existing actions when needed.

Example action settings, **not a complete importable automation**:

```json
{
  "id": "mario-kart-board",
  "action": "display.url",
  "targets": ["DISPLAY_ID"],
  "useEventTargets": false,
  "payload": {
    "url": "http://roomgoblin.example:3000/mariokart/leaderboard?event=00000000-0000-4000-8000-000000000001",
    "localDirect": true,
    "muted": true,
    "volume": 0
  },
  "executionMode": "once",
  "delaySeconds": 0,
  "repeatCount": 1,
  "repeatDelaySeconds": 120,
  "continueOnError": true
}
```

Preserve an existing automation's IDs, targets, schedule, class links and other
actions. A published board URL is not authority to change a receiver or schedule.

## Show it when needed

- **On demand:** save the intended automation and choose **Run Now**. Use
  **Resume Scheduled State** to return to currently applicable scheduled content.
  That requires an applicable scheduled state; it does not promise restoration of
  an arbitrary previous manual screen.
- **At a scheduled time or class:** use the normal automation schedule/class links
  and appropriate display targets. Existing school-calendar and class-boundary
  rules still apply.
- **Brief insertion:** put the board before the normal text/media/Website action.
  For example, set the board's `repeatDelaySeconds` to 120, then follow it with the
  normal content. The dwell is the wait after applying the board, not a pre-delay.
- **Repeating rotation:** make both content actions continual and give each its
  desired dwell. For example, board 120 seconds, normal content 300 seconds. A
  lone continual action is not repeatedly reissued; the board polls itself.

A dwell or completed one-action run does **not** clear the board or restore prior
content. Another display action or explicit scheduled-state reconciliation must
replace it. See [automation execution and recovery](AUTOMATION-FRAMEWORK.md).

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Blank or refused frame | Match the receiver's exact origin; do not embed the student sharing hostname. |
| Board unavailable | Check publication, event enablement, assignment closure, direct access and owner permissions. |
| No completed heats yet | The event has no completed results; lobby, loading and aborted heats are not finished standings. |
| Board remains after its dwell | Add the next content action or use Resume Scheduled State. |
| No display change during announcements | Announcement priority is expected; do not bypass it. |
| Receiver is reserved or offline | Check dedicated-board reservation and receiver health; successful command execution alone is not proof of a visible TV picture. |

## Verification and limits

On December 2, 2026, three read-only browser checks passed against deployed
revision `18a819c909c70f6b1113dffd7d6153d6406accbd`:

1. The actual RoomGoblin receiver preview rendered the published native board
   without teacher credentials.
2. The embedded board fetched fresh data after its five-second interval without
   reloading the frame.
3. The student sharing page retained its non-embeddable frame policy.

There were zero browser errors and no mutating requests, WebSocket registration
or physical commands. These checks establish browser/route compatibility, not
physical-TV output, schedule execution or classroom performance. Actual Schoology
launch/resume remains unverified. This documentation adds no production automation
and changes no receiver, game result, authentication policy or timetable.

See [multiplayer setup and security](MARIO-KART-MULTIPLAYER.md) and
[display media and audio](AUTOMATION-DISPLAY-MEDIA.md).
