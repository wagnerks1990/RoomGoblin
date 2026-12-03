# Guided chess during play

Learn opens a short guided-game entry instead of the reference library. Start
guided game creates a new owned, untimed Beginner computer game through the
ordinary authorized endpoint. Existing multiplayer and saved games are retained.
The coach is enabled only after successful creation and a current authorized
board refresh. Players may also enable Learn as I play in their own solo or
computer game. Rules, drills and quizzes remain available in the collapsed library.

Guided mode temporarily focuses the game area; End coaching restores the normal
dashboard without ending the game or changing presentation preferences.
The coach stays with the board. It gives one short prompt at a time and marks the
proposed source and destination. The saved position does not change during review.
Show why reveals further explanation; Show suggestion explicitly reveals an
alternative. A suggestion never changes or submits the original proposed move.
Reflection is optional, ungraded and does not assert that a subjective answer is
correct. Reconsider returns to the board; Play confirms the player's original move.
Leaving coaching and Escape dismiss the pending proposal without playing it.

Board markings are presentation only. The server retains legal moves, private
authorization, revision checks, assistance recording and bounded engine analysis.
Live multiplayer and spectators cannot receive these cues or coaching. Polling
the same position must preserve focus and the current teaching step. A changed
identity, match, revision or teacher position edit, lost access, disconnection or
hidden page clears the pending explanation and markings; late responses cannot
restore them. No names or private game data enter presentation preferences.

The shared coach and board are bundled in SCORM and used by teacher and public
chess. Speech stays optional and device-local. Buttons remain keyboard accessible,
square cues have text equivalents, and reduced motion is honored. Synthetic
browser tests do not establish live Schoology or physical classroom-device
acceptance; export a matching package and preserve the assignment identity.

## Regression coverage

- `learning-chess-teaching-coach-smoke.cjs`: progressive explanation, explicit
  confirmation, optional reflection, stale responses, cancellation and local voice.
- `learning-chess-guided-entry-smoke.cjs`: authorized guided entry across teacher,
  public and exported SCORM surfaces.
- `chess-guided-cues-smoke.cjs`: visual cue lifecycle, board orientation, input
  preservation and live-multiplayer denial.
- `chess-guided-3d-smoke.cjs`: actual software-rendered 3D rings, explicit
  suggestion, uncommitted proposal and view preservation on coaching actions.
- Existing coaching, training, gameplay, SCORM, privacy and 3D suites remain required.
