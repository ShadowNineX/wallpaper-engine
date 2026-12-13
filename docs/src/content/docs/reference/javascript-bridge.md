---
title: JavaScript bridge
description: Wallpaper Engine web globals, event payloads, timing and private CEF names observed in Wallpaper Engine 2.8.52.
---

Wallpaper Engine injects host functions into the wallpaper's window. Importing
`wallpaper-engine` adds [TypeScript declarations](../root/). During Vite
development the [simulator](../../devtools/simulation/) supplies the host.
An ordinary browser opening a production build needs its own fallbacks.

Register at module scope, before waiting for a framework mount or page load.
Keep one object per listener and one callback per audio or media stream.
A second registration replaces the first. Forward events to other consumers
inside that callback.

## Mode, settings and lifecycle

[Utilities](https://docs.wallpaperengine.io/en/web/api/utilities.html) are synchronous.
`window.wallpaperGetUtilities()` returns a `WallpaperUtilities` object with
`isScreensaver()` and `isWallpaper()`. They return complementary booleans for
the lifetime of the page. Feature-test the function for older hosts.

```ts
import 'wallpaper-engine';

const mode = window.wallpaperGetUtilities?.();
if (mode?.isScreensaver())
  document.documentElement.classList.add('screensaver');

window.wallpaperPropertyListener = {
  applyGeneralProperties({ fps, language }) {
    if (fps !== undefined)
      console.log('Frame limit', fps);
    if (language)
      console.log('Wallpaper Engine language', language);
  },
  applyUserProperties(changes) {
    const position = changes.position;
    if (position && 'value' in position)
      console.log('Position', position.value);
  },
  setPaused(paused) {
    document.documentElement.classList.toggle('paused', paused);
  },
};
```

All five [property listener](https://docs.wallpaperengine.io/en/web/api/propertylistener.html)
methods are optional. Merge changes into local state and check key presence so
that `0`, `false` and `''` work.

| Method on `window.wallpaperPropertyListener` | What to handle |
| --- | --- |
| `applyGeneralProperties(settings)` | Optional `fps` (number, 0 removes the cap) and `language` (Wallpaper Engine code such as `en-us` or `zh-chs`). |
| `applyUserProperties(changes)` | Startup definitions and built-ins, then partial updates. Extra metadata can be absent on any update. |
| `setPaused(paused)` | Stop application work and reset elapsed-time tracking on resume. CEF also manages animation frames, timers, audio contexts, media and CSS. Workers and pending work can outlive a pause. |
| `userDirectoryFilesAddedOrChanged(key, paths)` | Upsert the supplied strings for a `fetchall` directory. This arrived before the first property callback in a preview. |
| `userDirectoryFilesRemoved(key, paths)` | Remove matching path strings for this key. Keep original strings for identity. |

### Property payloads

[User properties](https://docs.wallpaperengine.io/en/web/customization/properties.html)
wrap each editable setting in an object. Read `value` as a boolean for `bool`,
a number for `slider`, a space-separated RGB string in the 0–1 range for
`color`, and a string for `combo`, `textinput`, `file` and `directory`.
Startup can also include `group` and `divider` layout records, including the
built-in `_d0` divider. Skip layout records when handling editable settings.

In the 2.8.52 preview a combo initially had `text: 'Position'`, `value: 'right'`,
`options`, `type` and `order`. After a change it contained just
`{ value: 'left' }`. **Use the selected value to look up its label** in the
schema or cached initial options. The optional `text` names the control.

```ts
const label = properties.position.options.find(
  option => option.value === changes.position?.value,
)?.label;
```

A directory's own `value` identifies the folder in either mode. Files arrive
separately. For `ondemand`, call
`window.wallpaperRequestRandomFileForProperty(key, (name, path) => { ... })`.
The asynchronous reply echoes the key. An empty path means no file. An
incidental random reply for a `fetchall` key in this build is outside the
documented contract.

The preview delivered encoded file-property and `fetchall` paths, raw directory
values and a raw random-file path. Pass the original string to
[`toFileUrl`](../../guides/files-and-directories/) when assigning a URL.
The simulator uses temporary browser object URLs.

## Audio and media streams

[Audio visualization](https://docs.wallpaperengine.io/en/web/audio/visualizer.html)
requires `general.supportsaudioprocessing` in the project and user permission.
`window.wallpaperRegisterAudioListener(callback)` supplies a 128-number array
about 30 times per second. Indices 0–63 are left and 64–127 are right, low to
high frequency in each channel. Values can exceed 1. Render independently of
callback frequency.

Each [media registration](https://docs.wallpaperengine.io/en/web/audio/media.html)
takes one callback receiving one event object. Initialize an idle UI before
registration. A stopped player can produce no startup playback event.
Do not assume event order or timeline support from every player.

| Function on `window` | Event fields |
| --- | --- |
| `wallpaperRegisterMediaStatusListener` | `enabled` boolean. Clear stale state when disabled. |
| `wallpaperRegisterMediaPropertiesListener` | Strings `title`, `artist`, `subTitle`, `albumTitle`, `albumArtist`, `genres`, `contentType`. Missing metadata can be empty. Content types include `music`, `video`, `image` and `''`. |
| `wallpaperRegisterMediaThumbnailListener` | PNG data URL `thumbnail` and CSS hex strings `primaryColor`, `secondaryColor`, `tertiaryColor`, `textColor`, `highContrastColor`. A bare `data:image/png;base64,` with all five colors black signals missing art. [Clear the image and palette](../../guides/media/). |
| `wallpaperRegisterMediaPlaybackListener` | Numeric `state`. Compare with `PLAYBACK_STOPPED`, `PLAYBACK_PLAYING` and `PLAYBACK_PAUSED` on `window.wallpaperMediaIntegration`, or use `getMediaPlaybackStatus`. |
| `wallpaperRegisterMediaTimelineListener` | Numeric `position` and `duration` in whole seconds. Check duration before dividing. |

## Plugins and lighting

Assign `window.wallpaperPluginListener.onPluginLoaded(name, version)` by
setting the whole listener object at startup. Both arguments are strings.
Wait for the matching name and check that its object exists. The preview
reported `led` and `cue`. Other plugins may register other names.

| Receiver | Method | Input or callback result |
| --- | --- | --- |
| `window.wpPlugins.led` | `setAllDevicesByImageData(rgb, width, height)` | RGB byte string for all devices |
| `window.cue` | `getProtocolDetails(callback)` | SDK and server versions, protocol versions and breaking-change flag |
| `window.cue` | `getDeviceCount(callback)` | Number of devices |
| `window.cue` | `getDeviceInfo(index, callback)` | Device type, model, physical and logical layouts, LED count and capabilities |
| `window.cue` | `getLedPositionsByDeviceIndex(index, callback)` | LED IDs, names and rectangles for one device |
| `window.cue` | `setLedsColorsAsync(colors)` | Array of `{ ledId, r, g, b }` |
| `window.cue` | `setAllLedsColorsAsync(devices, color)` | One device index or an array, plus a `CueLedColor` |
| `window.cue` | `setLedColorsByImageData(devices, rgb, width, height)` | One device index or an array, plus an RGB frame |

Use three bytes per pixel without alpha and dimensions of at least 2×2.
The installed descriptor requires the device index for the LED positions
query even where an example omits it. See [RGB support](https://docs.wallpaperengine.io/en/web/api/rgb.html),
[iCUE](https://docs.wallpaperengine.io/en/web/api/icue.html) and the
[typed callback records](../root/#rgb-and-icue-types-6).

## Private observations in 2.8.52

These names were visible on a Windows x64 CEF wallpaper before author
registration. They are implementation details. The package deliberately
leaves them out of its ambient types and simulator. Do not call, overwrite or
use them for feature detection.

| Private name | Observed role |
| --- | --- |
| `___STAHP` | Guard against duplicate script installation |
| `___wpxShared` | Shared page readiness state including `onLoadListeners`, `onLoad` and `hasLoaded` |
| `___wpxAnimLocked` | Animation pause flag |
| `___wpxPause`, `___wpxUnpause` | Host lifecycle hooks that control browser work |
| `wallpaperOnVideoEnded` | Renderer notification for completed video playback |
| `__wpxTakeSnapshot` | Host-requested capture helper |
| `wallpaperRequestTakeScreenshotResponse` | Internal reply carrying dimensions and pixel data, or no arguments on failure |

### Extra general settings

The preview exposed 61 top-level keys to `applyGeneralProperties`.
Only `fps` and `language` are represented in the public type. The other
59 names below are grouped by JavaScript `typeof`. Objects may include arrays
or null. Native language handling also referenced `steamlanguage`, which
was absent from the observed callback. These settings can be user-specific.
Avoid logging or transmitting the full object.

| Observed type | Additional keys |
| --- | --- |
| `boolean` | `autostart`, `autostartscheduler`, `autostartx64`, `hasshownwelcomedialog`, `highprecisiontimer`, `mediaintegration`, `overrideimagewarning`, `overridelockscreen`, `overridewallpaper`, `pausevram`, `reflection`, `reloadaudio`, `safemode`, `slideshowkiller`, `uihardwareacceleration`, `uiskinseasonal`, `unpauseaero`, `vdesktopenabled`, `videoaudiooutput`, `videohardwareacceleration`, `videomfstutterhack` |
| `number` | `audioinputthreshold`, `audioinputvolume`, `iconopacity`, `plugindelay`, `windowupdaterate` |
| `string` | `adjustdwmcolormode`, `audioinputdevice`, `cefcommandline`, `loglevel`, `monitordetection`, `msaa`, `playbackaudio`, `playbackfocus`, `playbackfullscreen`, `playbackmaximized`, `playbackonbattery`, `playbacksleep`, `postprocessing`, `preset`, `processpriority`, `resolution`, `shadows`, `uicmd`, `uiquality`, `uiskin`, `videoframework`, `videoloopmode`, `videoreadmode`, `volumetrics` |
| `object` | `anticrash`, `apprules`, `browsetransition`, `location`, `mediablocklist`, `monitormap`, `plugins`, `uieffects`, `webmframework` |

### Evidence and limits

On 2026-12-12 a temporary [named preview](https://help.wallpaperengine.io/en/functionality/cli.html)
confirmed wallpaper mode, startup and partial changes, directory additions,
removals and random replies, 128-sample audio, all five media event shapes and both
plugin namespaces. The production demo also rendered and reacted to a live
clock change. The private functions were inspected without calling them.

Read-only analysis of `bin/webwallpaper64.exe` located registration at
`0x140013280`, dispatch at `0x140014A60`, plugin binding at `0x14001DC10`,
general settings at `0x14001FDA0` and the injected script at `0x14011B6A0`.
The lighting descriptor in `plugins/led/ledextensions64.dll` was at
`0x1800917E0`. Addresses are specific to these builds.

This check did not validate physical RGB output, a live screensaver,
every media player or other renderer versions. A
limited string search in `edgewallpaper64.exe` could not establish its API.
See [API coverage](../web-api-coverage/) for simulator limits and the earlier
host review.
