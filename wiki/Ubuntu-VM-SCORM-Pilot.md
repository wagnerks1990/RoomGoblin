# Ubuntu VM SCORM pilot

Development pilot, disabled until an administrator configures its provider and a
teacher enables an assignment. Live Schoology and actual teacher-account
acceptance are separate from local tests. This is not a classroom-wide release.

## Learner experience

Opening the SCORM automatically enrolls a private assignment participant and
creates or resumes that participant's VM. No Proxmox or RoomGoblin login is
requested. The package commits its random private bearer into SCORM suspend data
before requesting resources. The API returns a unique `student` password for
that VM; the page displays it beside the embedded serial console. Students log
into Ubuntu with these guest credentials. Hypervisor credentials and console
tickets never reach the browser.

The first Ubuntu boot can take several minutes with networking disconnected.
A connected serial console may initially be blank; wait for the login prompt.

Closing the page retains the VM. Reopening with the saved participant bearer
resumes the same allocation. End lab explicitly confirms permanent deletion.
It does not assign a score or claim learning completion. There is no automatic
expiry/deletion policy yet. Lost or reset LMS suspend data can create another
participant; reported LMS names and IDs are attribution, not authenticated
identity. Teachers can end their class's pilot allocations from Assignments.

The initial pilot has a global limit of **two VMs**, independent of reported
identity. Each clone inherits the approved template's CPU, RAM and disk size.
Every guest network adapter is removed and verified absent before boot. The serial console works without
guest networking, DHCP, public guest addresses or SSH. Do not enable student
networking on a management bridge. A separate isolated lab network and resource
policy are required before expanding this pilot.

## Provider configuration

Use an existing prepared Ubuntu Cloud-Init template with `serial0: socket`,
serial display, a `student` Cloud-Init account and guest password login enabled.
Never put a common guest password into the source template.

An authenticated administrator sends a same-origin learning-header PUT to
`/api/v1/learning/teacher/vm-provider`. The JSON fields are `origin` (exact HTTPS
origin), `node`, `storage`, `pool`, `template` (integer), `firstId`, `lastId`,
`tokenId`, `tokenSecret`, and `ca` (PEM). These are deployment-specific secrets
and infrastructure settings, stored together in the existing encrypted secret
store under `learning.vm.provider`; they must never be committed or included in
a ZIP. The VM range must exclude the template and contain at most ten IDs.
Provider changes are blocked while reservations exist. TLS validates both the
certificate chain and hostname; no insecure TLS option is provided.

Create a dedicated PVE user and privilege-separated API token, with identical
user/token ACLs. Give `PVETemplateUser` only on the source VM; a dedicated pool
role needs `VM.Allocate`, `VM.Audit`, `VM.Config.Cloudinit`, `VM.Config.Network`,
`VM.Config.Options`, `VM.PowerMgmt`, `VM.Console`, and `Pool.Audit`. Grant
`PVEDatastoreUser` only on the chosen storage, and `PVESDNUser` only on the source
template bridge required for cloning. No root credentials, node shell,
host administration or template allocation/power privileges are needed. The
installed PVE must support token-owned termproxy tickets; validate the actual
version rather than weakening authentication to accommodate older versions.

## Teacher setup and testing

In `/learn`, create a dedicated SCORM assignment in a test class. Open Ubuntu VM
pilot, enable automatic launch, and download its VM SCORM package. Publish the
existing isolated student Assignment API before export, then upload the ZIP to
Schoology as SCORM 1.2. Do not repoint the student hostname to the control listener.

The authenticated teacher test opens from the same panel and uses that teacher's
native session and its own VM allocation. A Schoology instructor launch that
supplies a learner ID receives an ordinary private SCORM participant VM. A
preview without an ID offers the native teacher test; absence of a learner ID
never grants teacher rights. Actual Schoology instructor and RoomGoblin teacher
accounts must both be tested before claiming acceptance.

The browser console uses bundled MIT-licensed xterm.js and ordered, authenticated
HTTP exchanges. The backend owns the PVE WebSocket and tickets. Console input
has a sequence number: duplicate successful exchanges return the cached reply
without replaying keystrokes. One window owns a VM console at a time; abandoned
connections expire after one minute. A reopened or lost console reconnects
automatically after that wait, without replaying pending input. A reopened console may retain the prior Ubuntu login session, so
students should log out when finished. No other VM console is exposed.

## Recovery, operations and rollback

Reservations are persisted before provisioning. An uncertain clone/task failure
retains its slot in `attention` instead of replaying an allocation. Process
restarts retain pending reservations for administrator review. Cleanup verifies
the exact generated name and UUID ownership description, and refuses templates
or altered/unrelated VMs. An uncertain delete retains the record and secret;
successful deletion removes both. Do not manually reuse reserved IDs. A stuck
provisioning reservation currently requires administrator reconciliation against
PVE task/config state; automatic recovery and an operator repair UI are future
work. Disabling a lab prevents launch/console use and leaves explicit cleanup
available. Disabling/revoking the direct assignment also disables learner cleanup;
the class teacher can still end its allocations.

Accepted provisioning jobs participate in the existing writer tracking and
shutdown drain. Freeze/shutdown blocks new operations and console input.
Console sockets are closed on shutdown; VM lifetime remains independent of the
Hub process. No in-progress mutation is automatically replayed.

Before any production deployment, take the normal filesystem/database-safe
RoomGoblin recovery backup and retain the previous release. Roll back using the
supported updater; this addition makes no destructive changes to existing
learning tables. Disable the lab and finish or explicitly remove pilot clones
before rolling back. The old release cannot manage these allocations. Revoke
the dedicated token and remove its ACLs/user/pool only after the pool is empty.
Do not remove existing template/storage/network configuration during rollback.

## Verification

`node --test test/learning-vm.test.js` exercises isolation, idempotent allocation,
capacity, teacher/direct route boundaries, failed provisioning, freeze, cleanup,
ordered console input and package contents using synthetic providers. Use the
supported Windows-to-WSL worktree validation helper for the full suite. These
tests do not prove PVE connectivity or Schoology behavior. Separately validate a
real clone, generated-password console login, source-template integrity,
restricted service permissions and removal of that exact test clone. Live LMS
acceptance must cover auto-launch, reopen/resume, displayed guest credentials,
console input and End lab for the intended instructor and learner accounts.
