# Automation overlays and timers

Development implementation. A saved preview or automated browser fixture does
not establish deployment or physical-display acceptance.

## Design

The automation editor keeps its existing staged timer and adds an overlay
collection. Each card answers three questions: what appears, where it appears,
and when it is visible. Routine controls are grouped as Content, Appearance and
Timing. Conflict priority remains a separate advanced setting.

Add an announcement, countdown, elapsed timer, clock, weather, class name or
period/block name. Multiple overlays can be visible together over a video or
screen design. An overlay changes its own visibility; it does not start another
automation action, restart a video, or reset another timer.

The existing primary timer retains its countdown source, presets, threshold
stages, finish behavior, optional cues, targets and compatibility identifiers.
New overlay cards are optional. Existing automations need no database reset.
Shared layers continue to follow their existing cross-automation selection rules.
Additional overlays accompany an enabled screen/text, media, website or clear-screen
action. A device-only routine must add display content before enabling them;
RoomGoblin never guesses display targets from TV-power or lighting targets.

## Content and appearance

Countdowns can use the actual class/timetable end, a fixed countdown length, or
a clock deadline. Elapsed timers count from their occurrence start. The clock
uses the configured school timezone. Class name and period/block name are
separate values; a missing binding is shown as unavailable rather than guessed.

Appearance uses bounded position/size controls, text and background colors,
font size, sans/serif/monospace choices, alignment, emphasis, glow and the existing
scene transitions/effects. No arbitrary CSS, HTML, scripts, remote fonts or new
weather provider is accepted. Weather uses the existing configured location,
authorization, cache, attribution and unavailable/stale states.

Preview is local and silent. Motion is optional and respects reduced-motion
preferences. Each overlay can be disabled without deleting its saved settings.

## Timing

Overlay visibility and countdown length are independent settings.

| Control | Meaning |
| --- | --- |
| Start after | Initial delay from this automation occurrence |
| Show for | Visible duration; zero keeps it visible until the occurrence expires |
| Repeat every | Start-to-start interval; zero displays it once |
| Countdown length | Length of a fixed countdown, regardless of temporary hiding |

For an announcement that appears every five minutes, set **Show for = 30
seconds**, **Repeat every = 5 minutes**, and **Start after = 0**. It is visible
at 0:00–0:30, 5:00–5:30, 10:00–10:30, and so on. Start after five minutes if the
first appearance should wait until 5:00. Show for cannot exceed the repeat
interval; a repeating overlay needs a positive visible duration.

The server supplies an absolute occurrence anchor and each countdown deadline.
Reconnection, Resume Scheduled State, temporary hiding and later actions do not
restart those clocks. A manual Run now creates a new manual occurrence.
Class/block overlays expire at their resolved boundary. Independent clock
automations remain bounded by the normal same-day lifetime.

## Compatibility and limits

`timerOverlay` remains the original primary timer. Optional `displayOverlays`
stores up to 16 additional cards with validated scenes, timer source and visibility
timing. Existing shared layers remain limited to 12; the combined receiver
projection is bounded to 28 rows and 80 scene layers. Saved metadata uses the
existing automation persistence and reviewed Preview/Save transaction.

The receiver uses the existing 1920×1080 stage and scene/text fitter. Visibility
is derived locally from timestamps, without recurring device commands or database
writes. Content replacement and announcement priority retain their existing
ownership. Clearing or replacing a scene retires its visibility work. Weather
refresh changes widget data only, never media or countdown identity.

Renderer revision identity includes overlay script and style assets, ensuring
same-version upgrades refresh stale receivers and invalidate cached dependencies.
Normal deployment requires the backed-up main updater; rollback uses its matched
source/database/image snapshot. This feature does not authorize production sends.

## Research and decisions

- [Yodeck layout guidance](https://www.yodeck.com/docs/user-manual/advanced-settings-scheduling-layouts/)
  separates layout content from availability and scheduling. RoomGoblin applies
  that separation to content cards and visibility timing while preserving its
  own class-aware occurrence and audio-priority rules.
- [W3C Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)
  supports giving operators control over moving and auto-updating content.
  Overlay enable/disable, visible duration and repeat intervals provide explicit
  control; motion is never required to read the content.
- [W3C Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)
  informs optional effects and honoring reduced-motion preferences. Preview
  must not activate real displays or play timer cues.

These sources inform the design; they do not establish accessibility conformance
or physical receiver acceptance.
