# Optional cinematic chess prototype

RoomGoblin can present the same confirmed chess match as an original fantasy stone
board. This is an optional procedural 3D prototype, not a recreation of a movie's
characters, artwork or soundtrack. It does not change rules, enrollment, grades,
leaderboard results, gateway authorization, or room/display controls.

## Current implementation

`public/learn/chess/cinematic/view.mjs` exports `ChessCinema`:

```js
const cinema = new ChessCinema(container, { onSquare, onDrag, onCameraChange, onFailure });
cinema.update(match, {
  orientation: 'white', effects: true, selected: 'e2',
  targets: ['e3', 'e4'], disabled: false
});
cinema.destroy();
```

### Adjustable camera

The renderer exposes `getCameraView()`, `setCameraView(patch)` and
`resetCameraView()`. Camera settings are presentation only. Presets are `angled`
(58-degree elevation), `overhead` (88 degrees) and `player` (38 degrees).
Selecting a preset resets orbit and zoom; individual slider patches preserve the
other settings. Orbit is relative to the player's seat, bounded to -180..180
degrees; elevation is bounded to 25..88 degrees and zoom to 0.7..1.6.

```js
cinema.setCameraView({ preset: 'overhead' });
cinema.setCameraView({ orbit: 35, tilt: 65, zoom: 1.1 });
cinema.setQuality('auto'); // auto, low, medium or high
```

Pointer/touch piece dragging calls `onDrag(from, to)` only after release; the
controller still owns legality and submission. Cancellation, blur and newer
confirmed state restore the authoritative piece position. Right-button or Alt
dragging orbits/tilts the camera, and the wheel zooms. `onCameraChange` lets the
controller retain presentation preferences without storing game identity.

Graphics tiers bound pixel ratio and shadows. Auto begins at Medium and drops
to Low after repeated slow animation frames; it is not a promised frame rate.
Unchanged settled figures and selection geometry are reused between updates.

`camera.mjs` fits the board border and tall pieces to the current viewport at
zoom 1, without wasting space fitting the decorative columns. Deliberate zoom-in
may crop the board; Reset returns to the angled fit while preserving the current
white/black seat orientation. Same-state polling never resets chosen controls or
pulls an active battle camera back to the overview. A temporary battle shot
returns to the chosen camera base. Resize updates the fit without discarding
preferences; camera changes render on demand and do not alter game state.

Pure projection regressions cover every preset, multiple orbits and aspect
ratios, finite input bounds and mirrored player orientation. The separate
`test/browser/chess-cinematic-camera-smoke.cjs` fixture exercises actual camera
matrices, polling, black-side rotated picking, resize/reset and resource cleanup.

The container supplies width and height. `onSquare(square)` is only a selection
callback: the existing board/controller must perform server validation and turn
authorization. The match contains confirmed `id`, `fen`, `moves` (UCI strings),
`revision`, `result` and `reason`. The renderer never submits requests or chooses
legal moves. Only exactly contiguous revisions with one appended confirmed move
animate. Computer play is the one bounded exception: the server atomically
commits the human move and computer reply under one new revision. An exact
two-move history extension in computer mode presents those two confirmed moves
in sequence, with at most one queued successor. A visual-only UCI projection
must reconstruct the exact server-supplied final piece placement; otherwise it
snaps. This is not a second legal-move engine or a predicted computer reply.
Castling moves the rook with the king. First loads, reconnects (`animate:false`),
revision gaps and changed matches snap to the latest board. Same-state polling
preserves presentation progress. Newer snapshots cancel old animation and settle
any intermediate computer diagram before presenting the newer state. Effects off,
reduced motion and hidden pages settle the complete confirmed state. Visual
animation never delays server moves, grading, clocks or match results.

All six piece types are original procedural humanoid stone statues: pawn infantry
with spear/shield, crowned king/queen warriors, robed bishop, armored horse-crest
knight, and turret-helmet fortress guard rook. Four simple jointed limbs create a
heavy stepping motion. A deterministic generated mineral/bump texture, warm/rim
lighting, 512px soft shadows and stone dais add depth without external assets.
Static body parts are merged by material. White/Black camera orientation follows
the player's seat. Captures collapse with a small dust ring rather than depicting
graphic violence; checkmate gets a short ring pulse. No combat outcome comes from
physics. Effects off or the system
reduced-motion preference snaps immediately. Idle scenes render on demand.

### Original sculpture and contact refinement (2026-11-20)

The current forms include actual rearing horses and masonry fortresses, plus
armored infantry and royal/bishop figures. Original royal mantles, shield reliefs,
horse cheek straps and flank armor, staggered masonry seams, and a neutral fill
light improve silhouette and dark-army readability. No new external assets were
acquired. Humanoid walking compensates each figure's sculpted resting hip/knee
angles and levels the soles during the planted gait. At capture contact beats,
held weapons aim in their actual wrist-parent coordinate space toward the other
posed actor's guard, rather than relying only on independent swing angles. This
remains stylized presentation, not collision physics or film-quality animation.

`getTheme()` and `setTheme(name)` expose the original `stone`, `moonlit`, and
`bronze` material palettes. Unknown names return false. Switching palettes changes
no game data, geometry, selected camera, permissions or scoring. Manual camera
controls suppress the current optional battle shot; subsequent captures can
still honor the saved battle-camera preference. Camera shake is limited to that
explicitly enabled cinematic mode, and fast/reduced-motion remain exempt.

The actual local Edge/WebGL smoke verifies paired weapon direction, three themes,
32-piece geometry budget, manual camera precedence, and disposal. A second browser
context verifies actual touch tapping at a 390-pixel viewport and that the system
reduced-motion preference snaps a capture directly to the confirmed 31-piece
position. These are browser emulation checks, not physical phone/GPU acceptance.
Same-view
comparison to the previous bundle retained **208 draw calls and 116 geometries**;
triangles changed from **588,580 to 607,268 (+3.2%)**. A synchronized software
renderer sample reported 0.7 ms versus 0.6 ms median render submission/completion
time, and 399 ms versus 258 ms initialization; this small synthetic sample is not
a school-device FPS claim or proof of a speed improvement. Actual low-end school
hardware and live Schoology acceptance remain separate. Run
`test/browser/chess-cinematic-performance-smoke.cjs` with optional
`CHESS_PERF_BASELINE` pointing to a locally retained prior bundle to compare again.

The constructor requires WebGL2 and throws on initialization failure; context loss
or subsequent rendering failure invokes `onFailure(message)` once. The parent UI
must retain an accessible semantic 2D board, support switching back, and destroy
failed/hidden renderers. The canvas itself is decorative to assistive technology;
it is not the keyboard/screen-reader authority. Pixel ratio is capped at 1.5.

## Reproducible local bundle

Three.js is pinned to **0.187.0**. No CDN, remote assets, decoder, service worker,
WebGPU, or additional browser permissions are needed. The repository's existing
esbuild builds one local ESM. Do not modify repository dependency manifests just
to rebuild this optional renderer. Use an empty temporary prefix outside the repo:

```text
npm install --prefix /absolute/temp/chess-deps --ignore-scripts --no-audit --no-fund three@0.187.0
node tools/build-chess-cinematic.cjs /absolute/temp/chess-deps
```

The build checks the exact version and copies Three.js's MIT license beside the
bundle. Source is `cinematic/source.mjs`; `view.mjs` is the committed generated
artifact. Include view.mjs, NOTICE.txt and THREE-LICENSE.txt in SCORM exports.
The self-contained graphics can load without third-party networks; multiplayer
still requires the RoomGoblin server. Schoology launch/resume and actual low-end
Chromebook/TV GPU performance remain live acceptance requirements.

## Next stage beyond procedural pieces

A high-quality virtual fantasy chess experience needs a separate original or
licensed art pipeline: six distinctive sculpted/rigged piece types, optimized GLB
models, shared materials, authored walk/attack/defeat clips, sound, and optional
short camera vignettes. Prototype two combatants and one skippable capture first.
Keep a license ledger for every acquired asset, including redistribution rights
for complete SCORM games. The procedural prototype does not claim realistic
humanoid animation or movie-level visual quality.

Keep 2D/Fast/Cinematic choices and reduced motion. Measure asset bytes, load time,
frame time, memory, context loss, resize, interrupted animation and touch input on
actual school devices before expanding environments, particles and shadows.
WebGPU is optional future work: ordinary LAN HTTP lacks its required secure
context. Do not change appliance security or require unsafe browser flags for a
visual effect.

Technical sources: [Three.js WebGL renderer](https://threejs.org/docs/pages/WebGLRenderer),
[glTF loader](https://threejs.org/docs/pages/GLTFLoader.html),
[animation mixer](https://threejs.org/docs/pages/AnimationMixer.html),
[render on demand](https://threejs.org/manual/pages/rendering-on-demand.html),
[WebGPU limitations](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips).

## GitHub reference review (2026-11-18)

The requested [UFMiDAS2020/WizardsChess](https://github.com/UFMiDAS2020/WizardsChess)
is a **virtual Unity/Oculus Quest** hackathon game, not physical chess. Its README
describes hand/voice levitation with Photon multiplayer. The inspected
[ChessManager.cs](https://github.com/UFMiDAS2020/WizardsChess/blob/main/Assets/Scripts/ChessManager.cs)
parses spoken coordinates and lifts/translates/lowers Unity objects; it does not
provide RoomGoblin's authoritative legal-move service. Its speech path depends on
Google cloud speech, which is unsuitable as a required offline classroom feature.
The repository root has no project license file in the inspected tree. No code,
models, textures or sounds were copied. Its broad levitation presentation is a
useful reference; the local glide/lift animation here was independently written.

[Terminats/chess-3d](https://github.com/Terminats/chess-3d) has an actual
[MIT license](https://github.com/Terminats/chess-3d/blob/main/LICENSE.MD).
Its README and `ChessGameEngine.ts` show separate pieces/container/game layers and
a worker for computer search. This supports keeping rendering separate from
rules and keeping expensive computer work off the UI thread. It uses local
chess.js/physics state, which must not replace RoomGoblin's server decisions.
Its implementation and models were not imported.

[mrabhin03/3D-Chess-Game](https://github.com/mrabhin03/3D-Chess-Game) demonstrates
GLTF/KTX2 loading, picking, turn presentation and animation in
[main.js](https://github.com/mrabhin03/3D-Chess-Game/blob/main/main.js).
These are useful future asset-pipeline references. Although its README claims
MIT, the inspected recursive tree contains no LICENSE/COPYING file, so no code
or assets were reused. Its global input handlers, local rule authority, high
pixel ratios and animation-delayed moves are not suitable RoomGoblin defaults.

All reference projects are untrusted examples, not correctness/security proof.
The earlier procedural prototype included only the pinned Three.js implementation.
The separate cinematic-next experiment additionally derives CC0 head/neck geometry
from the official MakeHuman basemesh with source/hash/license evidence. See the
[cinematic implementation review](CHESS-CINEMATIC-REVIEW.md) for its changed forms,
choreography, validation, integration requirements and limitations. It has not
been integrated into the frozen teaching release by this experiment.

## Film reference and realistic art gap

The user supplied [this film clip](https://www.youtube.com/watch?v=edG_NsKjE98)
as the desired visual direction. Direct video fetch was throttled and the
available browser inventory was empty during this agent's review; **this exact
clip was not visually verified**. Do not describe shot-specific comparison as an
observed result. The user's stated target is lifelike virtual stone warriors,
not physical hardware. No frames, likenesses, soundtrack or movie models are
incorporated in RoomGoblin.

The revised prototype now has humanoid infantry, crowned warriors, a robed bishop,
armor/horse motif and fortress guard, with mineral grain, shadows, jointed stepping
and a weighted capture collapse. It remains visibly stylized and geometric.
It lacks sculpted anatomy/faces, detailed carved armor, believable skinning,
foot-contact/weight transfer, paired combat choreography, fracture debris,
cinematic set dressing and authored camera staging. Procedural primitives and
bump grain do not meet a photorealistic or film-quality claim.

Concrete next-art candidates researched from official sources:

| Candidate | License evidence and SCORM implications | Remaining work |
| --- | --- | --- |
| MakeHuman bundled human base/rig exports + original armor/animation | [Official asset/output license](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md), sections C/D, releases bundled assets and exports under CC0. This supports redistribution in the app and self-contained SCORM; third-party community clothes/assets have separate licenses. | Best clear-rights route to realistic proportions. Create original armored/clothed statues and walk/attack/defeat clips in Blender; not a finished knight pack. Do not bundle the AGPL application code. |
| Quaternius [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) + [Modular Character Outfits—Fantasy](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html) + [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) | Each official pack page explicitly labels CC0; character page specifies humanoid rig, glTF and about13k triangles. The separate current [QAL](https://quaternius.com/license.html) permits completed incorporated products but restricts standalone assets. Preserve the actual downloaded pack license before import; website inconsistency means raw assets are not cleared for the public repository yet. | Good compatible proof-of-concept rig/armor/motion set, but deliberately stylized rather than realistic stone sculpture. Retarget only a few clips and optimize. Completed-game SCORM distribution is supported under both published license descriptions, while repository/source asset redistribution depends on the acquired license. |
| Adobe Mixamo animation library for an original/MakeHuman humanoid | [Official Adobe FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) explicitly permits royalty-free characters/animations in video games. It does not establish unrestricted raw-asset redistribution or a named pack's complete provenance. | Useful motion candidate, not a fully cleared public-source asset pack. Verify acquired terms and embedded SCORM distribution before import; never distribute animations as a separate asset library. No models were uploaded or downloaded here. |

A more detailed [Medieval Knight with Rig](https://www.fab.com/listings/7d157fbd-e498-474b-8588-d7c2bd4eb2a7)
listing advertises rigged GLB/PBR armor, but its accessible page did not expose the
selected license. [Fab's standard license](https://www.fab.com/eula) permits use
in completed products but forbids standalone redistribution. Consequently this is
an **uncleared candidate**, not an approved import or purchase recommendation.
No paid asset was acquired. There are not yet three fully verified realistic
ready-made model/animation packs in this implementation.

Next: make one original realistically proportioned infantry model and one defender
with a shared rig, stone PBR material and a short paired capture clip; validate
feet/weapon contact, silhouettes at board scale, clip interruption and reduced
motion. Then add the remaining four ranks and a restrained optional close camera.
Every visual remains subordinate to the confirmed server snapshot. Only after
one polished slice passes device/LMS/performance checks should the scene expand.
