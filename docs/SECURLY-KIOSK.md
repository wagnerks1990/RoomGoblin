# Securly Pass Kiosk on the RoomGoblin Host

RoomGoblin can use the appliance's attached monitor, keyboard and mouse as a dedicated Securly Pass kiosk while preserving SSH and a separate sudo-capable maintenance account.

This is an **optional host configuration**, not part of the RoomGoblin containers. It was live-validated on 2026-09-18 on Ubuntu Server 26.04.1 LTS with Xorg, Openbox, Chromium Snap and an NVIDIA RTX 3060.

## Security boundary

Do not commit the real Securly kiosk URL or code. The query parameter is a persistent kiosk credential in this deployment.

Store the complete URL only on the appliance in:

```text
/etc/roomgoblin/securly-kiosk-url
```

The installer keeps it `root:kiosk 0640`. Public examples must use a placeholder:

```text
https://pass.securly.com/kiosk/login?code=REPLACE_WITH_LOCAL_KIOSK_CODE
```

The kiosk user has no usable password and no sudo membership. Administrative recovery uses a separate sudo-capable account or SSH. Do not disable Linux virtual-terminal switching; `Ctrl+Alt+F2` is an intentional recovery path.

## Validated architecture

```text
Ubuntu Server
├── tty1 autologin: kiosk
│   └── startx
│       └── Xorg :0
│           └── Openbox
│               └── Chromium --kiosk
│                   └── Securly Pass
├── tty2+ normal login
│   └── maintenance administrator + sudo
└── SSH
    └── maintenance / recovery
```

The RoomGoblin application and maintenance containers remain independent of this graphical session.

## Why the exact session model matters

Three implementation details were required during live validation:

1. **Use the systemd user D-Bus session.** `.xinitrc` exports `XDG_RUNTIME_DIR=/run/user/<uid>` and `DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/<uid>/bus`. Do not replace this with a private `dbus-launch` session. Chromium Snap scope creation depends on the systemd user manager.
2. **Do not let Chromium inherit tty1 file descriptors.** The Chromium launch redirects stdin from `/dev/null` and stdout/stderr to files. Snap confinement rejected inherited `/dev/tty1` descriptors and caused a restart loop.
3. **Use the Snap-owned browser profile.** Do not point `--user-data-dir` at an arbitrary path under `~/.config`; AppArmor blocked creation of Chromium singleton/profile files there.

Chromium currently uses `--disable-gpu` for predictable rendering. Xorg still uses the NVIDIA display driver.

## NVIDIA/Xorg note

A host can have a working NVIDIA kernel module while still missing the Xorg display module. The live host initially had that mismatch.

For the validated Ubuntu 26.04 host the final matching package set was:

```text
nvidia-driver-610
nvidia-dkms-610
xserver-xorg-video-nvidia-610
```

with version `610.57.04-0ubuntu0.26.04.3`.

Do not blindly copy that version to another host. Install a mutually compatible kernel, userspace and Xorg driver set from one packaging family. Confirm:

```bash
nvidia-smi
find /usr/lib /lib -name nvidia_drv.so -print
dkms status | grep -i nvidia
```

If the NVIDIA kernel driver exists but `nvidia_drv.so` is missing, `deploy/configure-securly-kiosk.sh` refuses to continue rather than mixing driver families.

## Installation

Create a root-only configuration file. The URL must never be committed:

```bash
sudo install -d -m 0700 /etc/roomgoblin
sudo tee /etc/roomgoblin/securly-kiosk.env >/dev/null <<'EOF'
SECURLY_KIOSK_URL='https://pass.securly.com/kiosk/login?code=REPLACE_WITH_LOCAL_KIOSK_CODE'
SECURLY_KIOSK_ADMIN_USER='your-existing-admin-user'
EOF
sudo chmod 0600 /etc/roomgoblin/securly-kiosk.env
```

Then:

```bash
sudo bash /opt/classroom-hub/deploy/configure-securly-kiosk.sh install
```

The script creates/locks the `kiosk` account, installs the minimal X/Openbox/Chromium stack, configures tty1 autologin, preserves SSH, writes the local secret URL file, configures the NVIDIA Xorg device when an NVIDIA Xorg driver is already available, and installs the management helpers.

## Normal administration

```bash
sudo kiosk-status
sudo kiosk-restart
sudo kiosk-stop
sudo kiosk-start
sudo kiosk-logs
```

Physical recovery:

```text
Ctrl+Alt+F2
login as the maintenance administrator
sudo -i
```

Return to the kiosk:

```text
Ctrl+Alt+F1
```

SSH remains the preferred remote recovery path.

## Expected healthy state

`kiosk-status` should show:

- `getty@tty1.service` active with the `kiosk` session;
- Xorg on display `:0`;
- Openbox running;
- one Chromium browser process containing `--kiosk`;
- the attached output at the expected resolution;
- an X11 window titled similar to `Kiosk System - Securly Pass - Chromium`;
- an empty or stable Chromium restart log;
- SSH enabled/active;
- no failed systemd services.

The 2026-09-18 cold-boot acceptance had zero Chromium watchdog restarts after startup.

## Troubleshooting

### Chromium restarts every three seconds

Check:

```bash
sudo kiosk-logs
journalctl -b | grep -Ei 'chromium|snap-confine|file_inherit|tty1'
```

If Snap reports `file_inherit` against `/dev/tty1`, confirm the autostart command redirects all three standard file descriptors.

If the log says `is not a snap cgroup`, verify `.xinitrc` uses the systemd user bus and not `dbus-launch`.

### Chromium reports SingletonLock/Profile permission denied

Remove any custom `--user-data-dir` outside the Snap profile. The working deployment uses Chromium Snap's default profile beneath the kiosk user's `~/snap/chromium/` tree.

### Xorg loops and tty1 reaches start-limit-hit

Inspect:

```bash
grep -E '\(EE\)|Fatal' /home/kiosk/.local/share/xorg/Xorg.0.log
nvidia-smi
find /usr/lib /lib -name nvidia_drv.so -print
```

A missing Xorg NVIDIA module must be fixed with a matching driver package before restarting tty1.

### Maintenance commands

Do not run `systemctl stop getty@tty1` from a shell that itself is running on tty1; that terminates the shell. Use SSH or `Ctrl+Alt+F2`.

## Rollback

The kiosk is intentionally separate from RoomGoblin application data. To stop it without removing files:

```bash
sudo kiosk-stop
```

To restore a normal tty1 login, remove the getty override, reload systemd and restart tty1 from SSH/another TTY:

```bash
sudo rm -f /etc/systemd/system/getty@tty1.service.d/override.conf
sudo systemctl daemon-reload
sudo systemctl restart getty@tty1.service
```

Removing the kiosk does not require changing RoomGoblin's database, Docker containers, scheduler, Morning Announcements, Background Music, displays, Veyon state or managed-device identities.

## Update contract

RoomGoblin source updates must not overwrite:

- `/etc/roomgoblin/securly-kiosk.env`
- `/etc/roomgoblin/securly-kiosk-url`
- the kiosk home/profile/logs
- local Xorg/NVIDIA state
- the maintenance administrator account

Repository scripts and documentation must never contain the production kiosk code.

## Automatic recovery and screen schedule

The repository monitor replaces the old exit-only browser loop. It runs as
`kiosk`, uses anonymous Chromium debugging pipes (no listening debug port), and
keeps the protected login URL out of process arguments and monitor messages.
Every 30 seconds it checks the actual page's renderer responsiveness, completed
loading and Chromium network-error state. Three failed checks after a 90-second
startup grace stop only its own browser process group. Retries back off from
15 seconds to at most five minutes; five healthy minutes reset the backoff.
A healthy page is never periodically refreshed. Cookies and the Snap profile
remain intact. Provider application errors that still render a normal page and
whole Xorg/OS/display failures cannot be reliably diagnosed by this monitor.

The screen schedule is **Monday-Friday, 07:00 inclusive to 15:00 exclusive,
America/New_York**, including daylight-saving changes. Outside those hours the
monitor stops Chromium and requests X11 DPMS monitor sleep, reasserting sleep
every 30 seconds after accidental input. It wakes the screen and opens Securly
at the next scheduled start. A boot outside hours starts the graphical session
with the screen asleep. Schedule transitions are checked within 30 seconds
normally, plus bounded in-progress browser/power checks. DPMS support and actual
monitor power behavior require physical acceptance. This is monitor sleep, not
an appliance shutdown or a command to other RoomGoblin receivers. No holiday
calendar is implied. The monitor must remain running in the Openbox session.

For an existing kiosk, avoid reinstalling packages or changing the GPU driver:

```bash
sudo bash deploy/configure-securly-kiosk.sh update-monitor
# From SSH or tty2, after approving the brief kiosk interruption:
sudo kiosk-restart
```

Install both the shell script and adjacent `securly-kiosk-monitor.py` from the
same reviewed revision. `update-monitor` installs the monitor and session files
without restarting the active kiosk; it preserves the protected URL, accounts,
getty configuration and browser profile. Python 3 and timezone data must exist.
RoomGoblin's normal source updater does not activate this optional host change.
Before activation, back up `/usr/local/libexec/roomgoblin-securly-kiosk-monitor.py`
if present, the kiosk `.bash_profile`, `.xinitrc`, `.config/openbox` files and
`/usr/local/sbin/kiosk-*` helpers into a root-only local directory. Rollback restores
those files and restarts only the kiosk from SSH/tty2. Never copy protected kiosk
URLs into a source checkout or diagnostic output.

Acceptance: verify the real page after boot, disconnect/reconnect networking,
terminate Chromium, exercise an unresponsive renderer, and check screen sleep
at 15:00/weekends and wake at 07:00. Confirm SSH/tty2 recovery and RoomGoblin
services remain available. Automated fake-browser tests establish protocol and
schedule behavior, not Chromium Snap or physical-monitor acceptance.

### Live acceptance on 2026-12-03

The operator authorized the narrow host kiosk update over the saved SSH connection.
The live host used an embedded startup URL; it was migrated entirely on-host into
the protected URL file without exposing its value. A root-only configuration
snapshot and executable rollback helper were retained on the host. Application
source, containers, databases and networking were not deployed or restarted.

Verified after kiosk activation:

- Real Chromium Snap accepted the private CDP pipes and loaded a responsive
  Securly page; the X11 window title matched Securly.
- A deliberate SIGSTOP of only the owned kiosk browser process group triggered
  the monitor's failed-check recovery. The monitor replaced that group, reopened
  Securly and confirmed a responsive page without manual intervention.
- X11 DPMS reported Monitor Off and Monitor On during a brief sleep/wake test.
  This is driver-reported state, not a person's physical observation.
- RoomGoblin HTTP health remained 200 and SSH remained active during validation.
- The restricted kiosk account remained password-locked and outside sudo.

The weekday policy and DST boundaries passed automated tests. Actual 15:00/07:00
transitions, weekend operation, cold boot and a real network outage/reconnection
were not exercised live. Do not disconnect appliance networking to simulate a
kiosk fault, since that can interrupt unrelated RoomGoblin services.
