# Mario Kart leaderboard in automations

Use the existing **Website** (`display.url`) action to show a published Mario Kart
event leaderboard. No new action type, deployment, display reservation or tunnel
change is required. This page covers manual display, scheduled display and content
rotation; it does not configure or dispatch a physical receiver.

## Publish and select the board

1. Sign in to `/learn/mariokart` with the normal teacher account.
2. Select the owned class/game connection and intended race event.
3. Choose **Publish read-only leaderboard**. Its URL contains
   `/mariokart?event=<event UUID>`; retain that event UUID.
4. Keep the event enabled, assignment open and direct connection enabled. Unpublish,
   disable, closure or owner revocation makes the board unavailable.

The board updates every five seconds and shows reduced aliases and client-reported
racing statistics. No teacher login, participant bearer, enrollment key, grades or
answers belong in the Website action. Teacher controls stay in the protected race desk; published standings and live
graphics are read-only views.

The current development board entry is `/mariokart`; existing
`/mariokart/leaderboard?event=...` links remain compatible. Both standings and
`&view=live` are public read-only projections of explicitly published events.
Live viewers do not need a teacher login or any credentials in the Website field.

## Send a board immediately

In the Mario Kart race desk, choose **Send board to displays**, select the view
and desired receivers, then Send. The Chess Control Center has the matching
**Send leaderboard to displays** action. These actions use the existing protected
command dispatcher and resolve the board on each receiver's own RoomGoblin origin.
They preserve announcement priority, dedicated-display reservations and saved
schedules. They do not power on or reroute displays. Offline receivers receive the
saved selection when they reconnect. Use normal Room controls to resume schedules.

## Saved Website actions

For an existing manually authored Website action, keep the receiver's exact
scheme, host and port and append `/mariokart?event=<published UUID>` or add
`&view=live`. Same-origin URLs retain local availability without Cloudflare.
The published Mario Kart pages/data/assets are deliberately embeddable read-only
content; teacher pages, API authority and frame protections remain separate.
Do not insert teacher or learner credentials into a Website action. These source
changes require deployment before the new viewing/send behavior is available.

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
launch/resume remains unverified. Those historical checks changed no production automation, receiver, game result
or timetable. The development changes described above still require deployment.

See [multiplayer setup and security](MARIO-KART-MULTIPLAYER.md) and
[display media and audio](AUTOMATION-DISPLAY-MEDIA.md).
