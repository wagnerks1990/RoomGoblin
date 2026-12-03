# Learning discussions

Subnet Case Files adds a 20-point shared IPv4 discussion at `/learn/`. Students use
restricted accounts, publish explanations and peer responses, receive
automatic feedback under the configured teacher response name, and receive a
published rubric score. Signed Schoology External Tool launches automatically supply
student access and names, with server-side grade return. SCORM remains a separate
delivery option for assigned accounts. Teachers can participate, moderate, correct feedback, and override
scores. Activity directions disclose automatic processing.

Ollama is the preferred local service for this deployment; Open WebUI is optional.
Use the native `ollama` provider, a loopback `/api` endpoint, and a calibrated model.
The first candidate is `qwen3.5:9b`. No model is assumed trustworthy for grading
solely because it returns valid JSON. Synthetic rubric calibration and live
Schoology acceptance are separate checks.

See the repository's `docs/LEARNING-DISCUSSIONS.md` for full setup, privacy,
late-policy behavior, resource limits, qualification, failure behavior, and rollback.
The implementation is additive and must not grant students appliance access or
alter classroom displays. Source documentation does not imply live deployment.

See `docs/LEARNING-SCHOOLOGY-LTI.md` for the one-time provider configuration,
teacher-first launch, name sharing, grade-service approval, acceptance and rollback.
Student password prompts are unnecessary on the signed-launch route; an uploaded
SCORM ZIP alone does not authenticate a student.

Submissions save immediately and assessments run from a persistent bounded queue,
even after the student closes the page. Revisions replace pending work; temporary
service failures retry twice. Queue delays preserve the original acceptance time
for late policy. Review mode withholds both replies and grades. The model classifies
source evidence; the application checks values, assigns rubric points, and selects
reviewed teacher-style response wording. Teachers retain correction controls.

The lesson-style workspace includes the case, directions, exact rubric, progress
markers, avatars, timestamps, inline replies, and collapsible discussion threads.
Everyone in the assigned class can read student posts and public student/teacher
replies, including automatic replies. Students can answer a teacher response;
follow-ups stay in the original conversation. Grades and private rubric feedback
remain visible only to the student and teachers. Moderation hides descendants too.
Only the designated peer-initial response or permitted independent critique counts
toward reply points; other follow-ups do not replace that evidence or regrade work.
The production pages are being tested with a separate local synthetic-account
launcher before another deployment; a preview does not establish live LMS behavior.

Published and corrected grades sync automatically to an open SCORM launcher.
Unconfirmed commits retry, unchanged receipts do not duplicate commits, and manual
recovery buttons remain available. Reopen the assignment to sync a grade published
after its windows closed. Signed Schoology External Tool outcomes provide the
separate server-to-server path for grades and teacher corrections without an open
student page. Real Schoology gradebook acceptance still needs a live LMS test.

Authored discussion comments now quote the individual main post and ask a specific
next-step question generated from its public assignment context. Generic fallback
comments are not published when generation fails. Missing comments remain pending;
validated nonzero grades are independent of comment generation. All-zero authored
assessments and disputed/mixed support require teacher review. Existing comment
limits, private feedback, budgets and teacher edit history remain authoritative.
See `docs/DIRECT-ASSIGNMENT-API.md` for the current contract.

Feedback uses an object-root provider schema with server-validated source anchors.
Failed or budget-exhausted relevance/coaching requests leave comments pending
without discarding an already validated rubric assessment or earlier comments.
Teacher-review holds and the configured automatic-publication setting still apply.

See [discussion reliability and deployment history](https://github.com/wagnerks1990/RoomGoblin/blob/main/docs/LEARNING-DISCUSSION-RELIABILITY.md)
for merged PRs #396, #397 and #401, recorded test/deployment evidence and unresolved
acceptance work. Post-specific source excerpts do not guarantee unique question
wording: four reviewed coaching questions can repeat. Passing code tests and
holding disputed grades for review do not establish model scoring accuracy or
live Schoology launch, resume, gradebook and existing-attempt preservation.
