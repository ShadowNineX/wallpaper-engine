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
Wait for the matching name and check that its object exists. The native
preview probe reported `led` and `cue`. For hardware tests use an applied
wallpaper with the plugin enabled. The editor preview can skip these events.
Check the device count before attempting an update.

| Receiver | Method | Input or callback result |
| --- | --- | --- |
| `window.wpPlugins.led` | `setAllDevicesByImageData(rgb, width, height)` | RGB byte string for all devices |
| `window.cue` | `getProtocolDetails(callback)` | SDK and server versions, protocol versions and breaking-change flag |
| `window.cue` | `getDeviceCount(callback)` | Number of devices |
| `window.cue` | `getDeviceInfo(index, callback)` | Device type, model, physical and logical layouts, LED count and capabilities |
| `window.cue` | `getLedPositionsByDeviceIndex(index, callback)` | LED IDs, names and rectangles for one device |
| `window.cue` | `setLedsColorsAsync(colors)` | Array of `{ ledId, r, g, b }` |
| `window.cue` | `setAllLedsColorsAsync(devices, color)` | One device index or an array, plus RGB. The [package signature](../web-api-coverage/#known-differences) additionally requires an LED ID. |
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

## Extra general settings

The [documented listener](https://docs.wallpaperengine.io/en/web/api/propertylistener.html)
uses `fps` and `language`. The Windows x64 CEF preview in 2.8.52 delivered 61 keys.
The stable `WallpaperGeneralProperties` type stays small. To try the other 59,
annotate the callback parameter with `WallpaperExperimentalGeneralProperties`.
All fields are optional. A later update can omit a key and a different host
version can change its shape. Native code also references `steamlanguage`,
which was absent from the callback and is excluded here.

```ts
import type { WallpaperExperimentalGeneralProperties } from 'wallpaper-engine';

window.wallpaperPropertyListener = {
  applyGeneralProperties(settings: WallpaperExperimentalGeneralProperties) {
    const duration = settings.browsetransition?.transitiontime;
    if (typeof duration === 'number' && Number.isFinite(duration))
      document.documentElement.style.setProperty('--transition-time', `${duration}ms`);
  },
};
```

These settings can include executable names, command lines, file paths and
device identifiers. Avoid logging or transmitting the payload. Use
[synthetic inputs in Runtime](../../devtools/simulation/#experimental-settings)
to exercise specific values. The package does not read your local profile.

| Observed type | Additional keys |
| --- | --- |
| `boolean` | `autostart`, `autostartscheduler`, `autostartx64`, `hasshownwelcomedialog`, `highprecisiontimer`, `mediaintegration`, `overrideimagewarning`, `overridelockscreen`, `overridewallpaper`, `pausevram`, `reflection`, `reloadaudio`, `safemode`, `slideshowkiller`, `uihardwareacceleration`, `uiskinseasonal`, `unpauseaero`, `vdesktopenabled`, `videoaudiooutput`, `videohardwareacceleration`, `videomfstutterhack` |
| `number` | `audioinputthreshold`, `audioinputvolume`, `iconopacity`, `plugindelay`, `windowupdaterate` |
| `string` | `adjustdwmcolormode`, `audioinputdevice`, `cefcommandline`, `loglevel`, `monitordetection`, `msaa`, `playbackaudio`, `playbackfocus`, `playbackfullscreen`, `playbackmaximized`, `playbackonbattery`, `playbacksleep`, `postprocessing`, `preset`, `processpriority`, `resolution`, `shadows`, `uicmd`, `uiquality`, `uiskin`, `videoframework`, `videoloopmode`, `videoreadmode`, `volumetrics` |
| `null` | `anticrash`, `apprules`, `mediablocklist`, `uieffects`, `webmframework` |
| Object | `browsetransition`, `location`, `monitormap`, `plugins` |

### The nine values reported as objects

JavaScript reports `typeof null` as `"object"`. The original wallpaper preview
sent four records and five nulls. Two isolated native screensaver previews
then delivered populated versions of all five fields. The middle column combines
these observations. The right column also includes interpretations from the
native readers and installed UI.

| Key | Live preview | Experimental interpretation |
| --- | --- | --- |
| `anticrash` | `null`, `false`, `true` | Boolean flag checked at app startup. |
| `apprules` | `null` or an array of rules with string `executable`, `condition` and `action` | A load action can also specify a wallpaper, playlist or profile in `file`. Only the pause rule was tested live. |
| `browsetransition` | String `transition`, numeric `transitiontime` | Time is in milliseconds. The reader also accepts a legacy boolean transition. The `random` mode can use a `transitionpool` of string IDs. |
| `location` | `{}` | The host copies the current monitor's entry from `usermonitors` and falls back to an empty record. The monitor UI sets a boolean `videoaudiooutput` override. This is separate from the global field of the same name. |
| `mediablocklist` | `null` or an array of records with string `appid` | Names applications excluded from media integration. |
| `monitormap` | Record keyed by monitor identifier | Each observed entry had six numbers, `absx`, `absy`, `relx`, `rely`, `location` and `timestamp`. The UI uses a different array for editing assignments. Timestamp units are unverified. |
| `plugins` | Record keyed by plugin name with boolean `enabled` | Enabled is optional. The simulator also accepts plugin-specific boolean, numeric and string options. Other plugin schemas remain unverified. |
| `uieffects` | `null`, `true`, `false` | Legacy boolean consulted when initializing `uiquality`. |
| `webmframework` | `null`, `"cef"`, `"native"` | Selects the WebM playback framework. |

The typings suggest menu values where known, including playback policies,
quality presets and video frameworks. Strings remain open to other values.
The simulator validates shapes and finite numbers without enforcing the
installed UI's slider ranges or emulating the effects of those settings.

<details>
<summary>2.8.52 verification and native evidence</summary>

On 2026-12-13 the simulator validator accepted all 59 extra fields inside a
temporary web wallpaper. The probe compared keys and types locally, redacted
dynamic names and returned no personal setting values. The 20 non-null string
settings with known menu choices matched the installed menus.

The follow-up used a separate copy of the same host and CEF renderer with
two synthetic configurations. Both native `applyGeneralProperties` callbacks
contained 54 keys. The probe checked the five values against the inputs and
ran the package validator on those fields. Both times `isScreensaver()`
returned `true` and `isWallpaper()` returned `false`.

| Input | First preview | Second preview |
| --- | --- | --- |
| `anticrash` | `false` | `true` |
| `uieffects` | `true` | `false` |
| `webmframework` | `"cef"` | `"native"` |

Both previews delivered these exact arrays. The probe used fictional names
to check callback values without triggering a rule or blocking a real player.

```json
{
  "apprules": [
    { "executable": "we-verify-7af129.exe", "condition": "running", "action": "pause" }
  ],
  "mediablocklist": [{ "appid": "WE.Example.Ignore.7af129" }]
}
```

The preview setup follows the native path at `0x14001E9B0`
(`ev_212c2368b1e3f00b26fda7db644e9c0160c4803a182d3d294d3734a0b99785c2`).
These checks cover delivery to JavaScript. They do not establish the effect
of each setting or imply that switching modes changes the values.

The table gives REA static analysis references for `wallpaper64.exe` (SHA-256
`8e346df5ccf973c93da492263bc265e20ea009cb2f1b82c726f43277ea22b489`).
These addresses identify native readers on this build. The shipped
`ui/dist/scripts/scripts.js` supplied additional evidence for rule editing,
media IDs, monitor overrides, plugin options and menu choices.

| Field | Function | REA evidence ID |
| --- | --- | --- |
| `anticrash` | `0x14000a0a0` | `ev_71667f470a7706b7cbebfdb4b225434efc218501bc321ca248eb38c2dcbad140` |
| `apprules` | `0x140130e30` | `ev_4d7b498a475ae4d34496db1c71d922af3befa9c7c043b2dce82161ba54eded29` |
| `browsetransition` | `0x1400754d0` | `ev_fd8cff7a0be1ce33f73fb9d662a2772c4335dfa1ce24696c3cbe284af15023c3` |
| `location` | `0x1400464f0` | `ev_a514b4fdcd87a19305613901b27a393da67ad8933bb197a913b1d4b80736ae8c` |
| `mediablocklist` | `0x1400c8810` | `ev_f0018e85934775a2f97ab056dadd63cbef3243cc8185f9af6469bf03c43b6a68` |
| `monitormap` | `0x14012a9d0` | `ev_65e40a39989adcf0379e546bb76b4221a7f22e0d4fa194159731586a483427f4` |
| `plugins` | `0x1400551d0` | `ev_38d629ffc5749ebe142e285f4e25b181f2d1381cb8bf2b5ac3f10e72a3ea9a18` |
| `uieffects` | `0x140046df0` | `ev_a81da8c787a9498da545f8cac919c9f246a443de83bd704ac9704cb013ca02e1` |
| `webmframework` | `0x14006bfc0` | `ev_80907e057c0afd17b33f8597d237fd5d1aa42fabce40aec09ce6b3b32d172e3e` |

</details>

## Evidence and limits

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

This check did not validate physical RGB output, Windows idle activation,
every media player or other renderer versions. A
limited string search in `edgewallpaper64.exe` could not establish its API.
See [API coverage](../web-api-coverage/) for simulator limits and the earlier
host review.
