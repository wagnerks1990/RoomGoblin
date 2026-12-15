# Main-based updates during active development

`main` is the only integration and update branch. Use short-lived work branches,
checked pull requests into main, and **Publish Main Images**. There is no separate
production, staging or development branch/environment promotion. Existing legacy
branches are retained as history, not fetched or advanced as deployment sources.
The `update-production.sh` filename and native `published` journal action remain
compatibility identifiers; neither selects a production branch.

Main can move before its images finish building. The updater selects one exact
main commit and waits for its validated image pair before source/runtime changes.
Failed CI, missing images, a wrong revision or divergent history stops the update
without changing running services. Never retag another revision to satisfy it.

## Web System Updates

The administrator **System updates** page follows the trusted `main` branch, not semantic-version release tags. **Check GitHub** compares the installed Git commit with the latest merged commit on `wagnerks1990/RoomGoblin:main`. The GUI enables **Install Main Update** only when the installed checkout is a fast-forward ancestor of that exact main commit and has no unsupported tracked source edits. The two legacy tracked device-configuration files retain the native migration exception.

The browser never performs a Git pull itself and never treats a merge alone as deployable. Installation hands the exact 40-character main commit to the native `published` transaction. That transaction re-fetches trusted `origin/main`, re-verifies ancestry, waits for the exact `sha-<commit>` Hub and maintenance image pair, verifies image revision labels, creates the operational recovery backup after preflight, applies the selective component plan, and health-checks or rolls back. If CI images for the newest merge are still building, the install attempt fails closed before source/runtime mutation and can be retried after publication completes.

Automatic application updates use the same main-commit path during the configured maintenance window. The GitHub token remains optional for the public repository and is only used for read-only GitHub metadata access. The previous-release rollback control remains available independently of how the current main commit was selected.

Saving update policy and replacing or clearing its optional GitHub token is one
database transaction. A credential write or commit failure preserves the previous
policy, including its automatic-update setting. Omitting the token retains it.

## Operational backup staging capacity

Operational ZIP inspection and restore extraction use the bounded Python ZIP64
worker in `maintenance-agent/operational-archive.py`. Only the manifest and
central-directory metadata enter Node memory; file contents copy in 1 MiB chunks.
Archive and expanded-size limits remain enforced before extraction. Operational
database entries use the operational expanded-size ceiling, not the separate
256–512 MiB encrypted Full Recovery envelope ceiling. Encrypted `.rgbak` limits
and authentication are unchanged.

Operational archives exclude replaceable MeTube output under
`services/metube/downloads`, including MP4 and WebM videos. MeTube settings and
other service data remain included. Original downloaded files stay in place;
configuration/data rollback does not synchronize service directories. The
existing Hub `data/media` exclusion also remains.

### Bootstrap an installed buffered inspector

An installed maintenance image may be unable to inspect its own large safety
archive, or may incorrectly apply the encrypted envelope's entry ceiling to an
ordinary SQLite snapshot. A reviewed repair must establish a usable backup before
replacing any component; reducing archive size alone does not prove rollback.

For an explicitly authorized deployment of this repair:

1. Require all main checks and the exact published image pair. Verify that the
   replacement maintenance version equals the running Hub version, and retain
   the previous immutable maintenance image as a service-only fallback.
2. Under the appliance mutation lock, require no active update/export/restore or
   pending recovery journals. Record a root-private bootstrap manifest. Quiesce
   the old maintenance process without stopping the Hub or managed add-ons.
3. Start the verified replacement image as a temporary backup-only process on a
   distinct loopback port, with the existing Compose mounts, credentials and
   security restrictions. Use `NODE_OPTIONS=''` and `node /app/server.js` so
   Android artifact preloads cannot change persisted content before backup.
   Validate its authenticated readiness; never expose the listener to the LAN.
4. Create an ordinary operational backup through that process. Inspect it,
   verify its checksum, stream-extract into private staging and require SQLite
   `quick_check`. Record the backup identity and preserve the archive. Confirm
   downloads remain untouched and MeTube configuration remains in the archive.
5. Stop the temporary process. Recreate only canonical maintenance using a
   private Compose image override pointing to the verified immutable image;
   do not edit the checkout or `.env`. Require health and unchanged signing/ADB
   trust identities. On failure before application mutation, restore the previous
   maintenance image and resume the original service.
6. Release the bootstrap lock and run the unchanged guarded main updater. It
   must create a fresh mandatory backup and capture the old-Hub/fixed-maintenance
   rollback pair before changing source or Hub runtime. Verify deployed revisions,
   health, another ordinary backup and the updated controller assets.

The old buffered maintenance image is not a valid data-restore fallback for an
oversized database. Do not use it for database rollback, skip backup validation,
copy code into a live container, or bypass the native updater's journal/lock.

The operational ZIP writer hard-links only its own completed, regular, single-link
0600 SQLite snapshot into its private staging tree. This reuses its existing
allocation inside the bounded maintenance work area; it never links the live
canonical database or changes the SQLite-safe snapshot step. Streaming Info-ZIP,
ZIP64, exclusions, checksum validation and the mandatory pre-update backup remain.
Unsupported link filesystems and readable snapshots with different ownership or
permissions retain copy staging. Other storage failures stop the backup. Cleanup
removes the temporary link on success and failure, leaving snapshot cleanup with
its original owner. Regression coverage checks exact archive bytes, no duplicate
allocation, fallback modes, link/ZIP/capacity failures and unsafe input rejection.

An older installed writer can exhaust temporary space despite ample host disk.
For an explicitly authorized upgrade, first verify host memory headroom and the
maintenance process's exact tmpfs mount/flags. A bounded temporary expansion in
that container's mount namespace can permit the ordinary mandatory backup; record
the original size and flags privately and preserve all access controls. It ends
when the native updater recreates maintenance. Do not edit tracked production
Compose files, skip the backup or delete learner data. Verify another ordinary
operational backup after upgrading to the allocation fix. If the upgrade aborts,
restore the original temporary mount limit after backup staging is empty.

## Normal update

Status polling remains available during a Full Recovery export freeze. It defers
the Hub's history-cache write until the next unfrozen poll, including responses
that arrive after freeze acquisition. The native transaction journal remains the
authoritative update record; installation, backup and rollback policy is unchanged.

### Uploaded content and backup permissions

The Hub's storage/startup modules deliberately set `umask 0077` for private
runtime state. A requested `mode: 0750` or `0640` at creation is still filtered
by that umask; rename preserves the restrictive mode and converters inherit it.
Uploaded presentation originals, rendered PDFs/JPEGs, media and committed
resumable-upload files therefore explicitly apply `0750` directories / `0640`
files before publication through `src/content-permissions.js`. Ownership stays
with the application; no process-wide umask, capabilities or secret modes change.

Installer ownership normalization excludes `data/backups`: maintenance-owned
private `0600` rollback archives must not become application-owned, because the
hardened maintenance container cannot override their owner permissions. Existing
archive ownership is preserved; no unrelated private state is relaxed.

Presentation conversion runs in `data/presentation-upload-tmp`, which operational
backups already exclude. In-flight resumable `.tmp` files/directories are also
excluded consistently from validation and ZIP creation. Complete presentation
assets, session metadata and committed chunks remain in operational backups;
the existing replaceable `data/media` exclusion is unchanged. Backups must still
fail on unreadable committed state instead of skipping it or bypassing the gate.

Existing `0700`/`0600` presentation assets need a separately approved, bounded
repair before an old installed updater can create its required backup. Do not
recursively chmod/chown `data/`, add host users to GID 10001, grant world access,
or weaken the maintenance container. Inventory only the affected presentation
subtrees, reject symlinks/special files/hard-linked files and unexpected ownership,
and save a root-private manifest of each path, inode, owner/group and original
mode before changing only verified application-owned directories to `0750` and
files to `0640`. GID 10001 receives read/traverse access, not write access. Leave
Android trust, signing, credentials, screenshots and all other state untouched.
Restore the recorded modes only on the matching paths/inodes if repair is aborted.

After approved repair, require a successful ordinary operational backup, archive
inspection, checksum verification and SQLite integrity check. Deploy the fix only
after its tests pass, it is reviewed/merged with authorization and the exact main
image pair is published; use the normal updater below. Retain previous immutable
images, environment and matching backup for the runner's normal rollback. Test a
new presentation conversion and an active resumable upload followed by another
operational backup; do not use classroom playback commands as a permission test.

Regression coverage: `node --test test/content-backup-permissions.test.js` on
Linux, including a root-only fixture that drops to a different UID in GID 10001
and invokes the real streaming ZIP writer. It also reproduces the old `EACCES`,
keeps private staging/secrets excluded and checks that `0077` remains unchanged.

```bash
sudo bash /opt/classroom-hub/deploy/update-production.sh --plan
sudo bash /opt/classroom-hub/deploy/update-production.sh
```

The optional plan fetches main and reports component decisions without
changing the checkout or services. A plan is not proof images are ready. Normal updates use the native runner's
appliance lock, durable journal, operational backup and health/rollback checks.
Both published manifests must exist. Only changed images are downloaded and their
OCI revision labels must match the exact selected commit before source switches.
Docker reuses layers it already has; complete images remain the deployment unit.

| Changed inputs | Normal action |
| --- | --- |
| Documentation and tests outside packaged inputs | Advance source; no backup, image download or restart |
| Hub application or controller/display assets | Back up; recreate Hub only |
| Maintenance or Android APK inputs | Back up; recreate maintenance only |
| Native Host Agent Python | Back up; refresh Host Agent only |
| Schema/startup recovery, version, deployment/configuration, unknown inputs | Full installer reconciliation |
| Missing revision history, unverified deployment record, changed resolved Compose configuration | Full installer reconciliation |

Each running image's actual OCI revision is compared independently with the
selected commit. `/var/lib/classroom-hub/deployment.json` records verified host
source and a hash of resolved deployment configuration; it contains no raw
configuration or secrets. A source checkout alone is not proof of deployment.
`ROOMGOBLIN_HUB_TAG` and `ROOMGOBLIN_MAINTENANCE_TAG` retain explicit image choices
in `.env`, falling back to the legacy `CLASSROOM_CONTROL_HUB_TAG` when absent.
Unchanged components may report older source revisions but must still pass version
convergence. Version changes force all components to update.

Use a full reconciliation for repair or to consume rebuilt base/system packages
when application source has not changed:

```bash
sudo bash /opt/classroom-hub/deploy/update-production.sh --full
```

Do not pull `main` before routine updates. Ahead/divergent checkouts fail closed;
there is no silent source downgrade. Tracked edits and unrelated branches are
rejected. A detached checkout left by release/recovery is supported only when
its current commit and any existing local main can fast-forward to the selected
main commit. Successful source updates switch to main without deleting the old
branch. A single-branch production clone's fetch mapping is migrated to main.
The updater never resets an unrelated/divergent main branch to repair it.

## One-time transition from the old production updater

An old on-disk script cannot discover this change because it follows the retired
production branch. Download the reviewed main updater outside the checkout once:

```bash
curl --proto '=https' --tlsv1.2 -fsSL \
  https://raw.githubusercontent.com/wagnerks1990/RoomGoblin/main/deploy/update-production.sh \
  -o /tmp/roomgoblin-main-update.sh
sudo bash /tmp/roomgoblin-main-update.sh --plan
sudo bash /tmp/roomgoblin-main-update.sh
```

Review the downloaded script before execution. It checks the recognized origin,
clean source and fast-forward ancestry. When the installed runner lacks the main
capability marker, it downloads/verifies both exact images, extracts only the
selected commit's runner to a private temporary file, and invokes its journaled
full reconciliation. This is not an unguarded source pull or a local image build.
The runner owns the mutation lock, backup, source switch, health and rollback;
the installer refreshes the installed runner for later efficient updates. Pending
journals are never overwritten. Resume an interrupted transaction before retrying.
Runtime `.env`, data, secrets, ADB/signing identities and managed add-ons remain
protected. Use the normal in-checkout command after this first successful update.

## Pull-request settings

Repository Settings may expose multiple merge methods, but the effective `main`
ruleset is authoritative. The current ruleset permits squash merges only and
requires an up-to-date branch, the `validate` and `windows-agent` checks, and resolved
review threads. Also retain the complete Validate, Display browser regression and
Security gates workflow requirements. Repository checkboxes do not override the
ruleset. Do not bypass checks or enable auto-merge without explicit operator
approval; any change to the ruleset requires a separately reviewed decision.

System Updates quotas charge only requests accepted by the shared administrator
authorization predicate. Rate middleware stays before the administrator guard for
security analysis, but skips rejected callers rather than consuming another
administrator's polling/mutation budget. Forwarded/client addresses do not create
independent update budgets.

## Recovery and limits

Runtime updates retain an operational database/data backup and immutable previous
image IDs. Failures restore source, the saved environment, previous images and
matching database/data backup, then verify health. Recovery tags are separate
from release/SHA aliases. Interrupted deployments roll back from their pending
journal when the native service resumes; they do not replay a partial migration.
The runner executes a private copy so an installer cannot overwrite its active
shell program. A failed rollback retains its journal for diagnosis.

Status remains in `/var/lib/classroom-hub/app-update-status.json` and recovery is
owned by `classroom-hub-app-update.service`. After a terminated transaction, the
Host Agent resumes a still-present durable request journal automatically; a manual
service start is meaningful only when that request file exists. Do not start the
oneshot with no request and do not delete a pending journal to force another
mutation. The web updater accepts only the exact latest merged commit resolved from
the trusted `main` branch, then re-validates it through the native `published`
path. Arbitrary user-supplied commits remain prohibited. Rollback uses the same
verified previous images and matching recovery backup.

The operational ZIP restore format currently targets the canonical
`/app/data/classroom-control-hub.db`. Selective transactions reject another active
database path; use the full installer and its per-database SQLite snapshots for
those deployments. Full Recovery exports retain their separate complete encrypted
identity/transaction guarantees. Selective updates never replace managed add-ons
or copy individual files into live containers. Physical classroom acceptance and
live appliance upgrades must still be checked after deployment.

## Registry failures

Manifest probes are quiet and bounded. Known failed CI stops promptly; unavailable
GitHub metadata never authorizes an image. The publication budget defaults to
20 minutes (`CLASSROOM_HUB_IMAGE_WAIT_ATTEMPTS`, 1–180 ten-second units), each
manifest probe is limited to 20 seconds and each image download to 15 minutes.
A failure before source/runtime mutation leaves running services unchanged.


## Automatic safety-backup retention

After the updated appliance passes health verification, the runner asks the
authenticated maintenance service to retain three automatic operational archives
and one `pre-*` safety archive. Normal source updates create an
`auto-operational-*.zip` backup before mutation. The classification and migration
snapshot policy are described below.

Retention is intentionally conservative:

- the backup currently pinned for application revert is retained inside the
  applicable limit, ahead of newer unpinned archives;
- unavailable or unreadable rollback status, an invalid pin or a missing pinned
  archive stops cleanup before any deletion;
- user-created backups and encrypted Full Recovery `.rgbak` archives are never
  included in automatic pruning;
- cleanup failure is reported as a warning and does not convert an otherwise
  verified deployment into a failed/rolled-back update;
- operators can inspect or invoke the existing backup-retention endpoint
  independently when additional cleanup is needed.

Diagnostic bundles are download artifacts, not recovery points. They are now
created in maintenance temporary storage and deleted after the HTTP download
finishes instead of accumulating beneath `data/backups`.


### Migration snapshot retention

Full reconciliation may create a host-level
`/opt/classroom-hub-backups/migration-*` snapshot before installer changes.
After backend, maintenance, and Host Agent health/version convergence succeeds,
the installer now invokes the existing authenticated Host Agent migration
retention operation and keeps the newest **3** migration snapshots. Cleanup is
best-effort and never runs before successful convergence, so failed-install
rollback evidence is preserved.


### Fixed automatic retention policy

RoomGoblin now distinguishes automatic and manual operational exports. Update
runners request `automatic:true`, producing `auto-operational-*.zip`; an
operator-created operational export uses `manual-operational-*.zip`. Historical
`classroom-hub-operational-*.zip` files are treated as the legacy automatic
naming scheme because earlier update runners created them.

Automatic cleanup after successful maintenance enforces:

- newest 3 automatic operational archives total (new and legacy names);
- newest 1 `pre-*` safety archive;
- newest 3 installer `migration-*` snapshots.

A rollback-pinned archive is preferentially retained inside the applicable
limit. Manual operational exports and encrypted Full Recovery `.rgbak` bundles
are excluded from automatic pruning.

Cleanup fixes its candidate identities before reading rollback authority. It
preserves new or replaced archives that appear during that read and reports the
actual remaining counts; concurrent arrivals can temporarily exceed the limit.
An incomplete update blocks cleanup, except for the native runner's final
verifying phase with its selected active commit and published rollback identity.
The runner retains its existing appliance lock during that automatic cleanup.


### Runtime retention convergence

Full-reconciliation installs apply both retention policies after component
health/version convergence: 3 automatic operational ZIPs, 1 pre-* safety ZIP,
and 3 host migration snapshots. The installer performs this cleanup itself so
the newly installed policy takes effect immediately even when the outer updater
is running a stable snapshot from the prior release.

Host migration and legacy-archive discovery use the configured
`HOST_BACKUP_DIR` rather than a hardcoded historical path. The default is
`/opt/classroom-hub-backups`.

## Host Agent restart during an active update

Restarting the Host Agent during a CLI update is expected. Startup recovery
checks the same appliance mutation lock before asking systemd to resume a pending
journal. If the original transaction owns the lock, it continues uninterrupted.
The native runner also treats a no-argument recovery start with a busy lock, or
with a journal already removed by a completed transaction, as a successful no-op.
It leaves the journal and application status untouched. Explicit new updates
still fail closed on a busy lock or an existing journal.

An orphaned journal with no lock owner still starts the existing rollback/recovery
path. No lock, backup, image verification, or rollback checks are bypassed. After
installing this fix, a stale unit failure from an earlier lock conflict can be
cleared with `systemctl reset-failed classroom-hub-app-update.service` only after
confirming the application update completed and no request journal remains. Do
not start an old updater or delete its journal just to clear a status indicator.

## Manual reinstall transaction ownership

`install.sh` routes existing appliances to `deploy/update-production.sh --full`
before appliance mutations. It rejects unverified source/deployment identity and
pending recovery state. Its native installer admission verifies the inherited
appliance mutation lock, private matching published-update journal, complete
rollback identities and environment snapshot. Restart recovery remains owned by
the existing updater; no second installer journal or metadata-only rollback is
introduced. `--build-local` is available only for fresh isolated development
installation. See `INSTALL.md` for bootstrap and interrupted-install boundaries.

## Planning import after upgrade (Unreleased)

The first Hub startup automatically imports existing schedule/profile/calendar data
into a Planning draft, after SQLite/legacy-file reconciliation. One transaction
saves the original snapshot, converted profile and completion marker. Subsequent
starts preserve operator edits. Class/automation IDs, targets and runtime scheduler
state remain intact; the new resolver is not enabled by import. Invalid or failed
imports retain existing scheduling and report status in Planning. The native
updater backup/rollback contract is unchanged. See [Planning automatic import](PLANNING.md#automatic-import-on-upgrade).
