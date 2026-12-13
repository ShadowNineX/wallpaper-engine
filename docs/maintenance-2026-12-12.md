# Maintenance verification · 2026-12-12

Reviewed all 20 closed issues returned by the [repository issue tracker](https://github.com/ShadowNineX/wallpaper-engine/issues). The table maps each report or request to the behavior checked in this checkout. Tests live under [library tests](../packages/wallpaper-engine/tests/) and [devtools tests](../packages/devtools/tests/).

| Issues | Subject | Verification |
| --- | --- | --- |
| [#1](https://github.com/ShadowNineX/wallpaper-engine/issues/1) | Maintenance | Frozen Bun install, root build, package export tests, ESLint and all four workspace type checks. TypeScript remains on 6.0.3 within the Astro checker peer range. |
| [#2](https://github.com/ShadowNineX/wallpaper-engine/issues/2) | Incorrect frame deltas at a different refresh rate | `helpers.test.ts` checks elapsed time, individual draw intervals, skipped frames, changing limits, jitter and long stalls with deterministic frame timestamps. |
| [#3](https://github.com/ShadowNineX/wallpaper-engine/issues/3), [#9](https://github.com/ShadowNineX/wallpaper-engine/issues/9) | Slider step and precision | `plugin.test.ts` verifies step derivation and explicit precedence. `components/PropertyRow.test.ts` checks runtime rounding, nonzero minima, missing steps and initial values. The README explains why an explicit fractional step also needs sufficient precision. |
| [#4](https://github.com/ShadowNineX/wallpaper-engine/issues/4), [#21](https://github.com/ShadowNineX/wallpaper-engine/issues/21), [#22](https://github.com/ShadowNineX/wallpaper-engine/issues/22), [#23](https://github.com/ShadowNineX/wallpaper-engine/issues/23) | Groups, dividers, icons and default properties | `default-properties.test.ts`, `runtime-properties.test.ts`, `listeners.test.ts`, `tabs/PropertiesTab.test.ts` and `package/exports.test.ts` cover rendered layout, descriptors, public defaults and inferred keys. The native startup payload included built-ins, groups and dividers. |
| [#5](https://github.com/ShadowNineX/wallpaper-engine/issues/5) | Documentation site | Astro and Starlight generated the reference and Pagefind index. Checked generated internal links and heading targets. |
| [#6](https://github.com/ShadowNineX/wallpaper-engine/issues/6), [#18](https://github.com/ShadowNineX/wallpaper-engine/issues/18) | Audio flag and missing properties object | `plugin.test.ts` checks `general.supportsaudioprocessing` and an empty `general.properties` record. The production demo received native audio. No crash reproduction was attempted. |
| [#7](https://github.com/ShadowNineX/wallpaper-engine/issues/7) | Combo dropdown | `components/PropertyRow.test.ts` and `store.test.ts` cover the edit and replay. The real dock changed the clock from 24 to 12 hours and reset it. Native updates contained the selected value alone. |
| [#8](https://github.com/ShadowNineX/wallpaper-engine/issues/8) | Directories | `dev-files.test.ts`, `globals.test.ts`, `store.test.ts` and `components/PropertyRow.test.ts` cover random replies, directory diffs, clear, replay and URL cleanup. Reproduced and fixed startup list loss in the native demo. |
| [#10](https://github.com/ShadowNineX/wallpaper-engine/issues/10) | Playback state | `globals.test.ts`, `helpers.test.ts` and `tabs/MediaTab.test.ts` check the constants, replacement, stopped startup, later playback events and media reset. A native preview received numeric playback and timeline events. |
| [#11](https://github.com/ShadowNineX/wallpaper-engine/issues/11), [#16](https://github.com/ShadowNineX/wallpaper-engine/issues/16) | Workshop metadata and scheme color | `plugin.test.ts`, `plugin-preservation.test.ts` and `workshop.test.ts` cover generated settings, Workshop ID, version, previews, precedence and recovery after cleaning output. |
| [#12](https://github.com/ShadowNineX/wallpaper-engine/issues/12) | Configuration merging | The maintainer explicitly deferred a generic deep merge. Kept shallow field precedence and replacement, exercised in `workshop.test.ts`. |
| [#14](https://github.com/ShadowNineX/wallpaper-engine/issues/14) | Project links | `project-link.test.ts` and `project-link-platform.test.ts` cover link creation, platform handling and conflicts. The live preview used a copy, leaving the installed projects directory alone. |
| [#15](https://github.com/ShadowNineX/wallpaper-engine/issues/15) | Beat detection | Library `audio.test.ts` checks synthetic transients, warm-up, tempo, missed beats and malformed frames. Devtools audio and backend tests cover simulation and pause. |
| [#20](https://github.com/ShadowNineX/wallpaper-engine/issues/20) | Nuxt UI | Vue control and tab tests plus a browser run through Properties, Runtime, Audio, Media and Performance. Right and bottom docking, popup and reattachment preserved active state. |

## Repeating the checks

Run from the repository root with Bun. The library build copies the simulator produced by the preceding devtools build.

```sh
bun install --frozen-lockfile --ignore-scripts
bun run test:run
bun run test:coverage
bun run build
bun run test:package
bun run --filter=demo build:portable
bun run lint
bun run typecheck
bun run build:docs
```

On Windows the link tests need permission to create temporary directory junctions. Bun 1.4.5 and Node 26.12.1 were used. All 290 devtools, 411 library and 9 package tests passed. V8 reported 89.36% line coverage for devtools and 97.44% for the library. Those figures exclude the demo, native host and browser interactions.

### Browser smoke check

Run `bun run dev:demo` and open the local Vite page. In **Properties → Interface**, change the clock format and reset defaults. Enable Media, clear the artwork and send it. The placeholder should replace the image without clearing the track title. Start Noise in Audio. Pause and resume under Runtime and check the audio meters fall to zero and recover. Switch docks, open Performance, detach and return. The active tab, noise mode and media state should survive.

### Native smoke check

Used [Wallpaper Engine command controls](https://help.wallpaperengine.io/en/functionality/cli.html) with a uniquely named 640×360 window. The preview opened an instrumented copy of the portable demo, with local test assets and no Workshop identity. The collector listened on loopback. Checks used event shapes, frame counts and rendered state. Each window was closed by name and the existing desktop host was left running.

1. Supply one PNG and one muted WebM in separate fixture directories. Include spaces, a hash and literal percent escapes in the filenames. Set custom file, random folder and gallery values in the copy of `project.json`.
2. Start on an image gallery. File additions arrived before `applyUserProperties` and the old demo lost the list. After the fix the 1×1 image decoded. Moving the fixture out triggered removal and the generated background. Moving it back restored the image.
3. Start on a video gallery and switch through random video, custom video, image gallery, random image, custom image and generated mode. All three video sources advanced playback at 96×54 with no media error. All three image sources decoded. Generated mode returned to two canvases. A partial update hid the clock. The production page had no simulator overlay.
4. The bridge probe received a 128-number audio frame and all five media event shapes. A separate synthetic empty-thumbnail callback in the native demo verified the placeholder. The browser check used the simulator's **Clear artwork** action.

See the [bridge reference](src/content/docs/reference/javascript-bridge.md) for registration names, private observations and limitations. Hardware LEDs, true screensaver lifecycle, other renderer versions, every third-party media player and a live Workshop upload were outside these checks. Display-condition tests use the documented grammar and Vue controls. The Wallpaper Engine settings UI was not automated.

## Native evidence

Windows x64, Wallpaper Engine 2.8.52. Read-only REA inspection used the following files. The addresses in the bridge reference apply to these builds.

| File | SHA-256 | Scope |
| --- | --- | --- |
| `wallpaper64.exe` | `8e346df5ccf973c93da492263bc265e20ea009cb2f1b82c726f43277ea22b489` | Host name search |
| `bin/webwallpaper64.exe` | `bc91d62b0510029ffdca817e5efa167448d644d2a382f17ec8a096140fa052c4` | CEF registration, dispatch, injected script, settings and plugin binding |
| `plugins/led/ledextensions64.dll` | `73497550d107b4dfeb96d5a4ce2e11664506864e63b6b0971ddd3f1e384cb6a7` | Lighting descriptor |
| `bin/edgewallpaper64.exe` | `0b813042ad45fe07cbb701e0b95784083b533e6410ecfbe947849e8aa6811339` | Limited string search only, API parity unknown |
