# Mario Kart 64 multiplayer

Teacher workspace: `/learn/mariokart`. It provides active-grid/queue monitoring,
live read-only game graphics, queue ordering and available-player controls, teacher
queue/play access, racing stats and opt-in leaderboard URLs. Teacher play/watch
tickets are private and bound to native login sessions. Public boards contain
reduced racing data only and use the existing isolated student origin.

Development implementation: a standalone ungraded SCORM game with up to four
human drivers per heat. Students create/join heats automatically; extra drivers
queue and rotate between heats. RoomGoblin supplies a private assignment-scoped
relay. No questions, grades, attendance or physical effects are sent.

See the repository's [setup, build, security and acceptance guide](https://github.com/wagnerks1990/RoomGoblin/blob/main/docs/MARIO-KART-MULTIPLAYER.md).
Game assets remain outside Git. The template requires a downloaded assignment
connection file and matching backend. Live Schoology, student-network and production
acceptance remain pending; local browser checks do not establish those outcomes.
