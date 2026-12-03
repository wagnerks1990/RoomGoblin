# Mario Kart 64 multiplayer

Teacher workspace: `/learn/mariokart`. It provides active-grid/queue monitoring,
live read-only game graphics, queue ordering and available-player controls, teacher
queue/play access, racing stats and opt-in leaderboard URLs. Teacher play/watch
tickets are private and bound to native login sessions. Public boards contain
reduced racing data only and use the existing isolated student origin.

A standalone ungraded SCORM game with up to four
human drivers per heat. Students create/join heats automatically; extra drivers
queue and rotate between heats. RoomGoblin supplies a private assignment-scoped
relay. No questions, grades, attendance or physical effects are sent.

See the repository's [setup, build, security and acceptance guide](https://github.com/wagnerks1990/RoomGoblin/blob/main/docs/MARIO-KART-MULTIPLAYER.md).
Game assets remain outside Git. The template requires a downloaded assignment
connection file and matching backend. Multiplayer and the race desk were deployed
and verified December 1, 2026 at revision
`18a819c909c70f6b1113dffd7d6153d6406accbd` (PRs #412/#416); this is a dated
verification record, not every appliance's current revision. Actual Schoology and
separate-device classroom acceptance remain pending.

Use [leaderboard automations](Mario-Kart-Leaderboard-Automations) to show standings
on demand, on a class/time schedule or between other content. The existing Website
action must use the receiver's RoomGoblin origin, not the public sharing hostname.
The guide includes complete setup, action settings, dwell/return behavior,
troubleshooting, privacy/priority boundaries and read-only browser verification.
