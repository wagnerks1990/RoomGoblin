# Cloudflare managed provisioning

RoomGoblin supports optional managed Cloudflare remote HTTPS. The setup wizard and Controller can provision or reconcile a remotely managed Cloudflare Tunnel, a proxied DNS hostname, selected safe Cloudflare Free-plan edge settings, optional Cloudflare Access, and the local `cloudflared-roomgoblin.service` connector.

Cloudflare remains an optional edge layer. It must never become a dependency for local classroom operation, Morning Announcements, scheduler recovery, Background Music reconciliation, managed displays, maintenance, updates, or rollback.

The connector setup script retries local Hub readiness for up to 10 seconds
before setup and 90 seconds after an explicitly requested Hub recreation. A
timeout reports failure without printing application logs or credentials. This
bounded setup check does not add Cloudflare to the Hub health contract.

## Student connector exception

The optional [learning platform](LEARNING-PLATFORM.md) publishes a separate
student hostname to **127.0.0.1:3030**, never the full control listener. Its
publication method preserves existing ingress and Access policies, rejects
conflicting DNS/Access coverage, and checks the isolated listener before writes.
No wildcard bypass is added. Signed LMS sessions protect student records.
Local network presence is not forwarded through the tunnel. Full reprovisioning
retains the recorded student route; public disable immediately returns 503.

## Managed architecture

```text
Remote administrator
  -> HTTPS / Cloudflare edge
     -> Universal SSL for eligible proxied hostnames
     -> Cloudflare edge/DDoS protections
     -> optional Cloudflare Access allow policy
  -> proxied CNAME <hostname> -> <tunnel-id>.cfargotunnel.com
  -> outbound Cloudflare Tunnel
  -> cloudflared-roomgoblin.service on RoomGoblin host
  -> http://127.0.0.1:3000   # default HUB_PORT
  -> RoomGoblin Hub
```

The runtime origin follows `HUB_PORT`; port 3000 above is the default example. The main hostname routes only to the Hub HTTP listener. Music Assistant is limited to the explicit protected auxiliary exception below. Never publish maintenance port 3010, the Host Agent socket, Docker, SSH, Veyon, MQTT, or arbitrary appliance-local services.

## Wizard and Controller

Use either Setup -> **Cloudflare Remote HTTPS** or Controller -> Settings -> **Integrations & Hardware -> Cloudflare Remote HTTPS**.

The managed flow can:

1. validate the Cloudflare credential and active zone; if the zone is pending, show the Cloudflare-assigned nameservers that must be set at the registrar;
2. create a dedicated remotely managed tunnel;
3. reuse RoomGoblin's previously recorded tunnel;
4. optionally adopt a same-name existing tunnel only after explicit administrator consent;
5. configure a single RoomGoblin hostname plus a terminal HTTP 404 ingress rule;
6. create a proxied CNAME to `<tunnel-id>.cfargotunnel.com`;
7. refuse conflicting DNS takeover unless explicit replacement is selected;
8. reconcile Always Use HTTPS, Automatic HTTPS Rewrites, HTTP/3, and Brotli;
9. optionally create Cloudflare Access with an explicit allowed email-domain policy;
10. retrieve the connector token server-side and install the local connector without exposing that token to the browser;
11. offer a separate Hub restart so `TRUST_PROXY_HOPS=1` becomes active.

Provisioning is repeatable. RoomGoblin stores resource IDs plus creation/adoption metadata in SQLite so later work can distinguish managed resources from unrelated Cloudflare resources.
Cloudflare-side tunnel and DNS ownership is checkpointed before local connector installation. If host installation fails after Cloudflare resources were created, a later retry reuses the recorded resources instead of treating them as unrelated.

## Authentication

### Scoped API Token — recommended

Prefer an API Token scoped to the intended account and zone. For the full managed feature set, grant only the permissions needed for the selected options:

- Zone Read;
- DNS Write;
- Zone Settings Edit/Write;
- Cloudflare Tunnel / Cloudflare One Connectors Write;
- Access Apps and Policies Write only when Cloudflare Access is enabled.

Cloudflare's UI/API permission wording can vary slightly. Do not add unrelated Workers, billing, registrar, account-user, email, or broad administrative permissions.

### Global API Key — legacy compatibility

RoomGoblin also supports Cloudflare account email + Global API Key. This is intentionally labeled legacy because it grants substantially broader authority than a scoped token. Use it only when a suitable API Token cannot be used.

## Secret handling

The API Token or Global API Key is stored in RoomGoblin's encrypted SQLite secret store:

- `integration.cloudflare.api-token`
- `integration.cloudflare.global-key`

Browser APIs expose only configured/not-configured flags; raw API credentials are never returned to the browser.

The tunnel connector token is different. It is retrieved from Cloudflare only during provisioning and moves server-side through:

```text
administrator route
 -> loopback maintenance API
 -> authenticated Host Agent Unix socket
 -> root-only temporary token file
 -> deploy/configure-cloudflare-tunnel.sh --token-file ...
```

The temporary file is deleted after the installer exits. The durable connector token remains only at:

The native Host Agent remains systemd-sandboxed with `ProtectSystem=full`. Automatic connector provisioning therefore grants write access only to `/etc/cloudflared` and the pre-created `/etc/systemd/system/cloudflared-roomgoblin.service` file; it does not make the rest of `/etc` or `/usr` writable to the Host Agent.

Package installation is deliberately outside that sandbox. `install.sh` and the verified application-update runner install or verify `cloudflared` as root before the Host Agent is refreshed. The Host Agent then invokes `configure-cloudflare-tunnel.sh --skip-install`, so it never writes `/usr/share/keyrings`, APT sources, dpkg state, or `/usr/bin`.

If an earlier failed attempt left `/etc/systemd/system/cloudflared-roomgoblin.service` masked to `/dev/null`, RoomGoblin removes only that exact stale mask and recreates a regular dedicated unit path. Existing valid RoomGoblin Cloudflare unit files are preserved across updates and are not blanked or replaced until explicit connector provisioning rewrites the dedicated unit.

Connector reprovisioning always restarts `cloudflared-roomgoblin.service` after writing the new token and unit. `systemctl enable --now` alone is insufficient because it does not restart an already-running connector; without the explicit restart, cloudflared can continue using an old in-memory token and Cloudflare may return Error 1033 / `Unauthorized: Tunnel not found`.

The Host Agent temporary token file must contain the exact connector token plus one real newline. Never append the literal two-character sequence `\\n`; cloudflared rejects that payload as an invalid tunnel token.

The Controller treats persistence and connectivity as separate states. After reload/reboot it shows saved configuration/credential state and reconstructs the public HTTPS link from the stored hostname, while tunnel health remains based on current Cloudflare status.

Cloudflare API reconciliation retries transient network failures only for idempotent GET/PUT/PATCH/DELETE operations. Resource-creation POST requests are not automatically retried because an ambiguous network failure could otherwise duplicate a tunnel, DNS record, Access application, or policy. Network 502 errors identify the failing Cloudflare method/path so operators can distinguish a transient edge/API call from credential or host-connector failures.

```text
/etc/cloudflared/roomgoblin.token
```

with mode `0600`. It must never enter Git, RoomGoblin `.env`, browser state, shell command arguments, application logs, support bundles, or documentation.

## Safe Free-plan preset

RoomGoblin defaults these managed options on:

- Cloudflare Tunnel;
- proxied DNS;
- Always Use HTTPS;
- Automatic HTTPS Rewrites;
- HTTP/3;
- Brotli.

Cloudflare also supplies Universal SSL for eligible proxied hostnames and its standard DNS/edge protections according to the active plan. RoomGoblin does not copy edge certificates onto the appliance.

For the simplest Free-plan certificate coverage, prefer a first-level hostname such as `roomgoblin.example.org` when `example.org` is the Cloudflare zone. Deeper hostnames can require different certificate coverage depending on the zone/certificate configuration.

Zone settings are zone-wide. On a dedicated lab domain this is usually desirable, but review the impact before enabling them on a shared production zone.

### Deliberately not automatic
### Protected auxiliary HTTPS resources

RoomGoblin can optionally publish **Music Assistant** through the same managed tunnel on a separate hostname. The public hostname routes to the host-local Music Assistant UI/API on port 8095; RoomGoblin's own backend continues to use its local Music Assistant URL and audio streaming/Sendspin remains on the LAN.

Music Assistant publication is fail-closed:

- the hostname must be inside the configured Cloudflare zone and different from the main RoomGoblin hostname;
- an explicit Cloudflare Access allowed email domain is mandatory even when the main RoomGoblin hostname is not protected by Access;
- RoomGoblin creates/reuses only the exact Music Assistant hostname, DNS record, Access app and Allow policy it records;
- disabling publication removes only resources recorded as RoomGoblin-owned and removes the Music Assistant ingress rule;
- Veyon WebAPI, maintenance, Host Agent, media plane, MQTT, ESPHome, ADB, Android Agent v2 and arbitrary localhost ports are never added as auxiliary ingress rules.

Music Assistant's own **External URL** should be set to the provisioned HTTPS hostname when using reverse-proxy access. Keep the internal/backend URL local. The raw LAN 8095 UI remains a fallback on the trusted network.


- **Cloudflare Access** — optional because Access applications are deny-by-default. RoomGoblin requires an allowed email domain before enabling it.
- **Bot Fight Mode** — not automatically enabled because challenges can interfere with APIs, WebSockets, agents, or managed clients.
- **Cache Everything/authenticated-page caching** — not enabled; cached controller/API content can be stale or user-specific.
- **HSTS** — not automatic because it is a durable browser policy and can complicate emergency rollback.
- **WARP/private-network routing** — not part of the public RoomGoblin hostname and would broaden the trust boundary to lab networks.
- **Arbitrary services/ports** — prohibited by this integration.

## Cloudflare Access

Access is an additional outer gate, never a replacement for RoomGoblin login, capabilities, auditing, or recovery authorization.

When enabled, an allowed email domain is mandatory. RoomGoblin creates or reuses a self-hosted Access application for the exact public hostname and ensures an Allow policy for that domain. Complete Cloudflare Zero Trust onboarding and configure the intended identity provider before relying on Access.

Cloudflare's Zero Trust Free plan has user-count limits; verify the current plan terms for the intended staff population.

## Existing-resource safeguards

### Tunnel

A same-name tunnel is not sufficient evidence of RoomGoblin ownership. If RoomGoblin has no recorded tunnel ID and a same-name tunnel already exists, provisioning stops with HTTP 409. The administrator must choose a different tunnel name or explicitly enable adoption. Adoption replaces that tunnel's ingress configuration, so use it only for a tunnel dedicated to RoomGoblin.

### DNS

If the hostname already has a different DNS record, provisioning stops unless explicit conflicting-record replacement is enabled. An already-correct CNAME is safely adopted.

### Access

RoomGoblin matches the exact application hostname and adds the named RoomGoblin Allow policy; it does not delete unrelated Access policies.

## Reverse-proxy and Full Recovery trust

Full Recovery passphrases have a stricter transport boundary than ordinary administration. `src/recovery-transport-policy.js` accepts forwarded HTTPS only when:

1. `TRUST_PROXY_HOPS` is explicitly enabled with an integer from 1 through 5;
2. the immediate TCP peer is loopback; and
3. the complete `X-Forwarded-Proto` chain contains only HTTPS entries, no empty entries, and no more entries than the trusted hop count. Protocol metadata is bounded to 128 characters.

The proxy must overwrite `X-Forwarded-Proto` from the original client connection,
not preserve a client-supplied value. A known forwarding header, even if empty,
disables the direct-loopback exception: HTTP, missing, mixed or malformed
forwarding metadata cannot be accepted merely because the proxy socket is local.
Unforwarded loopback API access, including existing local aliases, remains
supported; Host and Origin are not substitutes for transport authentication.
A proxy that strips every forwarding header is indistinguishable from a direct
local client and is not a supported recovery topology.

The browser additionally checks its own HTTPS/localhost location and the server's
`allowed` decision before transmitting a passphrase. Do not replace that decision
with the `loopback` response field, which describes only the immediate peer.

The same-host `cloudflared` service connects to `127.0.0.1:${HUB_PORT:-3000}`, satisfying the reviewed topology. A LAN client cannot become a trusted recovery transport by spoofing `X-Forwarded-Proto` because its immediate peer is not loopback.

The connector installer sets:

```env
TRUST_PROXY_HOPS=1
```

Do not increase it without a topology/security review and regression tests.

### Unreleased server-side transport hardening

The recovery policy no longer treats every loopback peer as a direct browser or
discards unsafe prefixes/empty protocol entries. This change preserves the normal
managed HTTPS path, direct localhost/SSH forwarding, existing response fields,
and administrator authorization. It does not change encryption, stored data,
recovery transactions, ordinary trusted-LAN administration, or deployment ports.

Run the focused regressions:

```bash
node --check src/recovery-transport-policy.js
node --test test/recovery-transport-policy.test.js test/recovery-transport-boundary.test.js
```

These exercise policy decisions and real local HTTP header handling, not a complete
Hub recovery or a live tunnel. On an isolated authorized appliance, verify the
secure tunnel and direct-localhost paths and reject plaintext forwarding using
only test data. Never transmit a real passphrase to test an insecure path.

## Manual fallback

The host-side installer remains supported:

```bash
cd /opt/classroom-hub
sudo bash deploy/configure-cloudflare-tunnel.sh
```

Useful options:

```bash
sudo bash deploy/configure-cloudflare-tunnel.sh --skip-install
sudo bash deploy/configure-cloudflare-tunnel.sh --token-file /root/private-token-file
sudo bash deploy/configure-cloudflare-tunnel.sh --no-restart
```

The installer verifies local health, installs `cloudflared` from Cloudflare's signed APT repository when needed, writes the mode-0600 connector token, creates the dedicated systemd service, sets `TRUST_PROXY_HOPS=1`, and verifies the connector.

## Verification

On the appliance:

```bash
curl -fsS http://127.0.0.1:3000/health
systemctl is-active cloudflared-roomgoblin.service
systemctl status cloudflared-roomgoblin.service --no-pager
journalctl -u cloudflared-roomgoblin.service -n 100 --no-pager
```

Then verify from an authorized remote client:

1. HTTPS works on the selected hostname;
2. Cloudflare Access is enforced if enabled;
3. RoomGoblin login still occurs;
4. controller live updates and WebSockets work;
5. Full Recovery accepts the secure tunnel/loopback path but not direct remote HTTP;
6. displays and managed agents remain stable on their intended local paths;
7. Morning Announcements retain highest priority;
8. scheduler catch-up/recovery still functions;
9. Background Music reconciles after higher-priority media;
10. a Cloudflare outage removes only the remote path.

## Availability and failure behavior

Do not add Cloudflare or `cloudflared` state to core `/health`, scheduler readiness, update acceptance, maintenance readiness, installer acceptance, or rollback decisions.

If Cloudflare, DNS, the Internet, or the tunnel is unavailable, local RoomGoblin operation, schedules, announcements, Background Music, displays, managed devices, Veyon, and appliance maintenance must continue.

## Rollback

Disable only the connector:

```bash
sudo systemctl disable --now cloudflared-roomgoblin.service
sudo rm -f /etc/systemd/system/cloudflared-roomgoblin.service
sudo rm -f /etc/cloudflared/roomgoblin.token
sudo systemctl daemon-reload
```

If no reviewed loopback reverse proxy remains:

```bash
cd /opt/classroom-hub
sudo sed -i 's/^TRUST_PROXY_HOPS=.*/TRUST_PROXY_HOPS=0/' .env
sudo docker compose up -d --force-recreate classroom-hub
```

Remove Cloudflare DNS, Access, and Tunnel resources separately and only after confirming ownership. Do not delete an adopted or unrelated resource merely because its name resembles a RoomGoblin resource.

## References

- Cloudflare Tunnel: <https://developers.cloudflare.com/tunnel/>
- Cloudflare Tunnel API: <https://developers.cloudflare.com/api/resources/zero_trust/subresources/tunnels/subresources/cloudflared/>
- API token permissions: <https://developers.cloudflare.com/fundamentals/api/reference/permissions/>
- Cloudflare Access policies: <https://developers.cloudflare.com/cloudflare-one/access-controls/policies/>
- Universal SSL: <https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/>
- Always Use HTTPS: <https://developers.cloudflare.com/ssl/edge-certificates/additional-options/always-use-https/>
- HTTP/3: <https://developers.cloudflare.com/speed/optimization/protocol/http3/>

## Public chess on the managed main hostname

An explicitly enabled public chess arena adds only two anchored main-host ingress
rules: `^/learn/chess-public(/.*)?$` and
`^/api/v1/learning/chess-public(/.*)?$`, both to loopback 3030. They precede
the main-host catch-all to the normal Hub listener. Normal managed reprovisioning
retains these fixed paths while public chess is enabled and preserves the recorded
separate learner-host route. Public chess does not publish the teacher workspace.

The isolated listener accepts the validated managed main hostname only for its
exact public-chess transport allowlist. `/learn/chess` and teacher APIs keep native
authentication on the main origin; they remain denied on the learner hostname.
Do not broaden the alias to ordinary direct-learning, administration or arbitrary
assets. No browser-provided hostname controls routing. Existing Cloudflare Access
policies and DNS remain unchanged; a conflicting outer Access policy requires
separate explicit review, never an automatic bypass.

For an existing tunnel, apply the additive merge helper with a private complete
configuration backup and digest verification before/after the write. Revert only
if the current configuration still matches the exact applied digest; otherwise
stop for reconciliation instead of overwriting a concurrent change. Source
implementation does not establish live publication or browser acceptance.
