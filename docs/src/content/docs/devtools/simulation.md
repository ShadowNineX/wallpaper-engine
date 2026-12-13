---
title: Development Simulation
description: Use the serve-only Vite overlay to drive property, runtime, audio, media, file, LED, and iCUE host callbacks.
---

Try the [Aether playground](../../examples/aether/) to send property, audio and media events to a running wallpaper.

`wallpaperEnginePlugin()` injects a self-contained host simulator during Vite's `serve` mode. Production builds omit it. To disable development injection, set `devtools` to `false`.

```ts
wallpaperEnginePlugin({
  title: 'My wallpaper',
  properties,
  devtools: false,
});
```

The client installs Wallpaper Engine-compatible globals before your application runs, stores simulated host state, and calls the listeners your wallpaper registers.

## Mounting and isolation

The client runs in two roles. The host installs globals synchronously in the
wallpaper document and owns callbacks, simulated state, audio timers, and selected
media URLs. A separate Vue frontend runs in a same-origin iframe or popup. It
receives an initial state snapshot followed by incremental patches and sends
explicit commands over a dedicated `MessageChannel`; TypeBox schemas validate
messages and editable draft patches. Unchanged artwork is not resent with sliders.

The initial connection checks the frontend's origin, window, protocol version,
and session token before transferring a message port. Callback functions never
cross this boundary. Nuxt UI controls, styles, and portals live in the dedicated
frontend document; the host dock shell uses Shadow DOM. Both documents share an
origin, so this separates lifecycles and styles rather than sandboxing trusted UI.
Selected files cross as browser `File` objects so their URLs remain
valid when the frontend closes.

Repeated host execution reuses the connected instance. Hiding or moving the UI
keeps the simulator running. Full host teardown stops timers and observers,
disposes Pinia, revokes selected URLs, and restores owned host globals. The
standalone devtools development page remains available for working on the UI.

## Shell and listener status

The frontend has five tabs: Properties, Runtime, Audio, Media, and Performance.
The draggable **WE Devtools** button opens the panel. Drag the panel header to
undock it at the current width, or focus the header and use arrow keys. Header buttons dock it on
the right or bottom, open a separate window, and hide it. Drag the dock edge or
focus it and use arrow keys to resize. The launcher also returns a separate window
to the wallpaper.
Closing a separate window restores the dock while retaining simulator state.
Browsers may require popup permission; a blocked window leaves the dock usable.

Use the arrow keys to navigate the tab list and Tab to enter the selected panel.
Each tab remembers its scroll position while the panel is open. Switching tabs
keeps expanded groups and unsent Runtime edits. Scrolling over a focused number
field leaves its value unchanged.
Controls wait for a host connection and reconnect automatically if it is lost.
The panel adapts fields to narrow widths and respects reduced-motion preferences.

Each tab keeps its icon and live status visible and exposes that state to assistive technology. Callback readiness also appears beside the relevant controls; property keys and types remain available on their labels without occupying a second row. Controls show warnings or toasts when their matching callback is missing instead of silently pretending delivery succeeded.

To try a different locale or screensaver mode, pass
`devtools: { language: 'de-de', screensaver: true }` to the plugin. Defaults
are `en-us` and wallpaper mode. The simulator checks the configured language
first when translating property labels. Read the mode synchronously with
`window.wallpaperGetUtilities()`. These options only affect development.

## Properties

The Properties tab renders controls from the same property definitions passed to the plugin:

- **Flip** mirrors the wallpaper horizontally. **Show color options** previews contrast, brightness, saturation and hue. Switching the filters off preserves their values. The simulator applies these CSS effects to the wallpaper body so the dock remains readable.
- **Scheme color** sends a suggested Windows accent color. The configured `schemeColor` overrides the gray fallback (`0.5 0.5 0.5`).
- **Audio recording** controls delivery of the selected Audio signal. The switch is available in both tabs. Setting `supportsAudioProcessing: false` removes the switch and disables signal delivery.
- Startup and **Replay all** deliver the current property definitions, including combo options, group and divider metadata, and both directory modes. Selected `fetchall` files replay through `userDirectoryFilesAddedOrChanged` **before** the definitions. Keep those entries when the folder value arrives. The current FPS, language and pause state follow.
- Changing one editable control sends a partial `applyUserProperties` update with just that key and its `value`. A `fetchall` selection also sends separate file callbacks.
- **Reset defaults** restores editable values in a single value-only payload. It clears selected local files and directories and removes previously delivered `fetchall` files. Runtime settings stay unchanged.
- Groups become collapsible sections. Dividers become separators with optional labels. Both are layout metadata and have no inferred editable key.
- [Display conditions](../../reference/web-api-coverage/#display-conditions) support comparisons, boolean and conditional operators, and text operations. A missing key has no value. Invalid expressions keep controls visible and produce a warning. Hidden values still reach the wallpaper.
- Property labels and combo option labels resolve configured localization tokens.
- File and directory controls filter local selections by configured image/video type. The panel shows how many files match. Choose **Browse** again to refresh the folder.
- Directory controls route `ondemand` requests and `fetchall` add/change/remove callbacks according to the definition.

A missing `wallpaperPropertyListener` produces visible feedback. Treat that as a startup-registration bug, not a reason to delay delivery further.

## Runtime

| Control | Callback |
| --- | --- |
| FPS limit, 0–240 (`0` is unlimited) | `wallpaperPropertyListener.applyGeneralProperties` with FPS, language and any active extras |
| Experimental settings | Replace the extra fields and send the resulting general settings |
| Running / Paused | `wallpaperPropertyListener.setPaused(boolean)` |
| Load LED plugin | `wallpaperPluginListener.onPluginLoaded('led', '0.0.0-dev')` |
| Load iCUE plugin | `wallpaperPluginListener.onPluginLoaded('cue', '0.0.0-dev')` |

The simulator exposes one virtual keyboard with twelve LEDs through the LED and
iCUE APIs. Device queries return its layout; color and RGB image calls update its
simulated frame. It resets when the host adapter installs or tears down. This
does not access hardware or emulate a manufacturer's layouts, SDK timing, or
hardware failures.

Use **Send** beside **FPS limit** to apply a new limit. Other actions, including
**Replay all**, continue to use the previous limit until you send the edit.

### Experimental settings

Open **Runtime → Experimental settings** and search **Insert example setting**
for any of the [59 extra fields](../../reference/javascript-bridge/#extra-general-settings).
**Discard edits** restores the last sent values.
Edit the JSON and click **Send settings**. The editor identifies malformed fields
and keeps invalid drafts out of the callback. Sending replaces the entire set
of extras. To remove them all, use **Clear draft** and then **Send settings**.
The wallpaper receives a new object containing just FPS and language.

To supply values at startup, set `devtools.experimentalGeneralProperties` in
your Vite configuration. The default is an empty object.

```ts
import type { WallpaperExperimentalSettings } from 'wallpaper-engine';
import { wallpaperEnginePlugin } from 'wallpaper-engine/plugin';

const experimentalGeneralProperties = {
  apprules: null,
  browsetransition: { transition: 'random', transitiontime: 500, transitionpool: ['1', '3'] },
  location: { videoaudiooutput: false },
  plugins: { example: { enabled: true } },
} satisfies WallpaperExperimentalSettings;

wallpaperEnginePlugin({
  title: 'Preview',
  devtools: { experimentalGeneralProperties },
});
```

Use fictional data. The dev server delivers the configuration to the browser.
Runtime edits last for the current host page. FPS sends, **Replay all** and new
listeners get fresh copies of the active fields. Reloading restores the Vite
configuration. The simulator sends callback data only. It never writes to
Wallpaper Engine, runs application rules or loads plugins from this object.

## Audio

The Audio tab reports listener count, chooses one of seven modes, visualizes the most recently delivered 128-sample spectrum, and exposes controls for the active generated signal.

| Mode | Signal |
| --- | --- |
| Off | No timer or callbacks |
| Silence | Zero-valued callbacks |
| Noise | Random, frequency-decayed values |
| Sweep | Mirrored sinusoidal sweep |
| Bass pulse | Mirrored low-frequency pulse |
| Stereo pan | Energy moves between channels |
| Track loop | Repeating kick, clap, hi-hat, and bass pattern |

**Output** scales every audible generated mode. Sweep, Bass pulse, and Stereo pan each expose a rate control. Track loop additionally exposes **Tempo**, **Continuous bass**, **Kick**, **Clap**, and **Hi-hat** levels, so frequency bands and beat combinations can be isolated without changing wallpaper code. Silence remains exactly zero-valued.

Property and audio sliders use tall pill handles and uncluttered tracks.
Dragging and keyboard input retain each control's configured increment and
precision.

Active modes send at approximately 30 Hz while running. Pausing suspends simulated audio callbacks and clears the spectrum display. Resume to continue with the selected mode. See [Audio](../../guides/audio/) for channel layout, clamping, detection, and the exact simulator-only generator distinctions.

## Media

The Media tab drives all five media callback streams with controls for:

- Enable or disable media integration.
- Enter title, artist, album title, and content type, including Unknown. Metadata callbacks always include all seven fields; `subTitle`, `albumArtist`, and `genres` start empty and have no dedicated controls.
- Select playing, paused, or stopped using simulator playback constants.
- **Send timeline** reports the current position and duration once. A duration of zero means the length is unknown, so the position can still advance.
- Select local artwork and send the resulting thumbnail. Use **Clear artwork** then **Send artwork** to reproduce an empty PNG data URL with a black palette.
- Inspect and change primary, secondary, tertiary, text, and high-contrast colors.

A local image is decoded in the browser, resized to at most 1024 pixels on its longest side, converted to a PNG data URL, and used to derive a development palette. The artwork controls show progress and prevent sending a partially prepared image. Metadata and artwork remain editable while integration is disabled; enable integration to deliver them. This conversion and palette algorithm are simulator behavior. Wallpaper Engine supplies its own thumbnail and colors in production.

The initial playback callback is skipped when stopped. Enabling integration explicitly sends the current media state. After enabling it, **Send metadata**, **Send timeline**, and **Send artwork** deliver their respective drafts; playback-state controls deliver immediately. Missing callbacks and callback failures produce feedback, and a failing listener does not prevent the others from receiving the event.

## Performance

The Performance tab measures the wallpaper document, rather than the frontend:

- Frame rate, average frame time, and P95 frame time from at most 120 recent
  `requestAnimationFrame` intervals, published at most twice per second.
- Long-task count and duration when the browser supports long-task observation.
- Navigation milestones and the ten most costly resource entries currently
  exposed by the browser's resource timing buffer.
- Basic audits for observed long tasks, large image responses, and missing image
  alternative text.

Reset clears the current frame and long-task samples. Hidden documents suspend
frame sampling and resume with a fresh timing baseline. Zero transfer sizes can
mean cached responses or unavailable timing permissions; they are not evidence
of a zero-cost resource. Navigation milestones remain unavailable until recorded.

These are development diagnostics. Tooling affects scheduling, rAF measures
browser rendering opportunities rather than your application's own render loop,
and the panel does not measure GPU time or replace a browser profiler or Lighthouse.

## Local file privacy and lifetime

Browser file pickers never upload selected files. The simulator creates page-local `blob:` URLs for file-property values and files delivered from directory selections; the selected directory value remains a browser-visible directory name. It keeps only the information needed to simulate callbacks and revokes stale URLs when selections are replaced or cleared, when the simulator unmounts, and when the page unloads.

Application code should use `toFileUrl()` so both native host paths and development object URLs work. A `blob:` URL is temporary and cannot be persisted across reloads or treated as the user's native path.

## Simulator versus real host

| Area | Development simulator | Wallpaper Engine |
| --- | --- | --- |
| Injection | Vite serve only; optional via `devtools` | Host-owned browser environment |
| Listener registration | Compatible globals; current state can replay | Register immediately; rely only on documented host timing |
| Property changes | Deterministic controls and replay-all | User editor changes and startup delivery |
| Directory files | Browser-selected files and object URLs | Native directory paths and host callbacks |
| Audio | Six synthetic modes at a timer cadence | Real host FFT spectrum |
| Media artwork/colors | Local PNG conversion and derived palette | Host media integration output |
| LED/iCUE | Readiness and API stubs | Installed plugins and physical hardware |
| Errors | Callback failures are isolated with `[WE Dev]` logging; explicit property and runtime/plugin actions show failure feedback and startup replay continues through remaining callbacks | Application must own its failure handling |

:::caution[Compatibility is not fidelity]
The simulator matches callback shapes and common event flows. It cannot guarantee host ordering, native filesystem behavior, media-player support, FFT values, Steam integration, or hardware behavior. Complete final testing inside Wallpaper Engine.
:::

## Source

The shell is implemented in [`packages/devtools/src/App.vue`](https://github.com/ShadowNineX/wallpaper-engine/blob/main/packages/devtools/src/App.vue), host globals in [`packages/devtools/src/globals.ts`](https://github.com/ShadowNineX/wallpaper-engine/blob/main/packages/devtools/src/globals.ts), and state delivery in [`packages/devtools/src/store.ts`](https://github.com/ShadowNineX/wallpaper-engine/blob/main/packages/devtools/src/store.ts).

## Next steps

Implement production-safe registration in [Host Listeners](../../guides/host-listeners/), then package output with [Project Metadata](../../build/project-metadata/).
