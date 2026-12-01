# Chess roadmap implementation status

## Deployed baseline

PRs #408 and #411 were merged and deployed at `cf0e082` on 1 December 2026.
The exact Hub and maintenance revisions, backup checksum, database integrity,
75 saved game-history prefixes and participant identities were verified. Public
chess was enabled on the same hostname as the authenticated Control Center.
This deployment evidence does not certify a new live Schoology attempt.

The subsequent review improvements are tracked in
[the follow-up implementation and acceptance record](CHESS-REVIEW-IMPROVEMENTS.md).
They require their own checked release; do not infer deployment from source changes.
The follow-up release is tracked by [PR #414](https://github.com/wagnerks1990/RoomGoblin/pull/414),
including validation and subsequent deployment evidence.

## Roadmap implementation in this branch

- Complete authorized history pagination/filtering, SAN replay and privacy-safe PGN export.
- Finished-only engine explanations, saved batched evaluation evidence, accessible
  graphs, notable moments, isolated legal retries and explained practice suggestions.
- White or Black computer play with preserved legacy owners, moves, clocks and grades.
- Thirty-eight original drills, including six additional multi-step sequences,
  search/topic/level filters, per-concept practice
  evidence, spaced review, a branching opening exercise, daily suggestions and
  teacher-assigned sequences with private assistance-aware reports.
- Teacher-authored validated positions, private saved student branches/notes and
  collection labels, with private feedback on completed games.
- Explicit live demonstration following on a separate board, expiring/revocable
  one-move learner control and bounded teacher roster pagination. Source changes
  preserve private branches until an explicit reset.
- Legally verified PGN mainline final-position study import (unsupported variations
  rejected), and private class concept summaries with a five-contributor threshold.
- Optional four-position starting-point checks with private saved summaries,
  independent/assisted/skipped outcomes and explained learner-chosen practice paths.
- Explicit rematches and private expiring invitation codes with clock preview.
- Class-local consent-based Swiss-style events, balanced pairings, separate byes,
  optional team score overlays and preserved playable games after event closure.
- Teacher-authored daily puzzle runs and untimed survival practice, authoritative
  deadlines and independent/assisted results separate from grades and chess wins.
- Original stone/moonlit/bronze themes, improved sculpted details, grounded stepping,
  paired weapon contact and user-camera precedence over optional battle shots.

## Work still in progress or requiring acceptance

- Combined Linux/browser/security/regression checks, checked PR publication, exact
  image deployment and matching SCORM delivery are release work, not implied by
  source implementation or individual feature tests.
- Actual Schoology launch/resume/grade acceptance needs a permitted test attempt.
- Physical school-device touch/GPU and actual screen-reader acceptance remain
  separate from headless browser and automated keyboard checks.
- The 3D cast remains stylized original art; procedural detail and choreography do
  not establish film-quality realism. No movie models, footage or audio are copied.
- Adaptation is bounded engine/statistical selection. Online neural-network
  retraining, certified Elo, arbitrary variants and public social networking are
  not implemented by this release.

The research inventories remain dated proposals, not a blanket feature-parity
claim. Optional assessed rubrics, public learning milestones and external data
imports beyond the bounded study mainline importer need their own explicit
product/security contracts; practice never
silently changes participation grades, standings or room automation.
