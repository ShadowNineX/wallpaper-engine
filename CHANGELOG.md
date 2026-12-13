# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Release boundaries follow the `version` field of the published package's
`package.json` (`packages/wallpaper-engine/package.json` after the monorepo
migration); tags are used where they exist.

## [Unreleased]

## [2.0.1] - 2026-12-13

### Changed

- The devtools now use Nuxt UI for scrolling, collapsible sections, form fields and a searchable experimental settings picker. Tabs remember their scroll position, expanded groups and unsent Runtime edits.
- Property switches explain which controls they reveal. Folder pickers show how many files match. The launcher and playback buttons have new icons, and the control spacing and dividers are more consistent.

### Fixed

- The package build now generates shared TypeScript declarations once. Concurrent ESM builds could replace the public listener types with the subset used by the Vite plugin.
- Undocking a resized panel preserves its width and follows the pointer without wobbling. Scrolling over a focused number field no longer changes its value, and the audio graph stops drawing when out of view.
- **Flip** and color options now affect the browser preview while keeping the devtools upright. Turning off audio recording suspends simulated callbacks and preserves the selected signal.
- Runtime sends use the last applied FPS limit. The media controls preserve the current artwork until a replacement is ready and accept a nonzero position for tracks of unknown length.
- Aether keeps gallery files in host order, falls back to the generated scene when media fails to load and restores the chosen colors when the media card is hidden.

## [2.0.0] - 2026-12-13

### Added

- Typed `wallpaperGetUtilities()`, optional general `language`, and development settings for locale and screensaver mode.
- Opt-in `WallpaperExperimentalGeneralProperties` and `WallpaperExperimentalSettings` types for 59 extra settings observed in 2.8.52, with validated Vite examples and a Runtime editor. Native screensaver previews confirmed populated values for all five fields that were null in wallpaper mode.
- A JavaScript bridge reference with 2.8.52 preview results, a clear-artwork simulator action and a portable demo build.

### Changed

- **Breaking for combo consumers** — `WallpaperComboValue.text` is optional and identifies the control. Look up the selected label by `value` in the schema options. All editable property types allow optional startup metadata.
- Updated workspace dependencies, including Vite, Vue, Vitest and Astro. Kept the published package free of runtime dependencies.

### Fixed

- Fixed display conditions involving missing keys, signed numbers, text methods, short-circuit evaluation and ternaries.
- Replay includes layout metadata, combo options and both directory modes. Ordinary edits carry only the changed value. The demo retains gallery files delivered before folder settings.
- Simulator audio pauses with the wallpaper. Replaced listeners and disposed hosts no longer receive pending startup events or random-file replies. Stopped playback no longer produces a spurious initial event on registration.
- The demo clears stale artwork and palette colors when a player sends an empty PNG data URL.

## [1.6.0] - 2026-10-23

### Changed

- **Breaking:** replaced the root `DefaultWEProps` definition type with
  `DefaultWEPropertyDefinitions`; the helpers entry retains the runtime
  `DefaultWEProps` value. Update type imports to the new name.
- **Breaking:** `cue.getLedPositionsByDeviceIndex` requires
  `(deviceIndex, callback)`, as enforced by the installed renderer and LED plugin.
  Pass the target device index before the callback.
- **Breaking:** media metadata now requires all seven string fields; use `''`
  for unavailable text. `contentType` also includes `''` for unknown media.
  Update constructed events and exhaustive content-type handling accordingly.

### Fixed

- Matched native single-callback audio/media registration, replacing earlier
  listeners and suppressing superseded simulator startup deliveries.
- Matched native LED image minimum dimensions (2×2) in simulator validation.
- Completed empty random-file requests with the property name and an empty path.
- Matched complete seven-field native media metadata, including empty strings
  for unavailable text and the unknown media content type.
- Matched simulator playback constants and buttons to native stopped `0`, playing
  `1`, and paused `2`, with a shared definition for globals and frontend controls.
- Matched native slider missing-step and precision fallbacks, step-grid rounding,
  and initial-value preservation; distinguished runtime behavior from the native
  editor's separate authoring convention in the property documentation.
- Completed built-in property definitions with the native value-free `_d0`
  divider while preserving Font Awesome `icon` metadata, and rendered the
  divider between built-in and custom controls in devtools (issue #23).
- Updated fallback initialization examples to skip layout definitions and match
  the native scheme-color default.

## [1.5.0] - 2026-10-22

### Added

- Added `WallpaperDividerProperty` and `dividerProperty()` for optional-label
  separators, with simulator rendering and exclusion from inferred callbacks,
  simulator value delivery, and editable bridge state (issue #21).
- Added the optional Font Awesome `icon` field to every property definition and
  builder, preserving it in generated `project.json` (issue #22).
- Added built-in Wallpaper Engine properties to `WallpaperPropertyListenerOf<T>`
  and exported their `DefaultWEProps` definition type from the root entry and
  fallback definitions from `wallpaper-engine/helpers` (issue #23).
- Added built-in property controls and callback delivery to devtools, including
  audio recording unless `supportsAudioProcessing` is explicitly disabled, and
  the configured scheme color.

### Changed

- Uploaded coverage reports from both workspaces to Codecov and expanded
  regression coverage for build, callback, file-state, and media failure paths.
- Reused the same Bun and npm archives across package checks to avoid redundant
  packing and verify manifest parity against the artifacts used by consumers.

### Fixed

- Matched built-in defaults, labels, icons, and simulator property order to
  callbacks captured from native Wallpaper Engine 2.8.42 previews.
- Represented native divider/group callback descriptors in broad property types
  and made hardware plugin globals optional until the plugins load.
- Preserved wallpaper Pinia context during queued and remote callbacks, isolated
  listener registration during delivery, and retained reserved property names
  through simulator state, snapshots, and incremental bridge patches.
- Rejected invalid FPS limits without changing the active frame cap.
- Prevented builds from emitting project entries absent from the output, contained
  nested preview-backup links, and validated serialized configuration consistently
  across development and production.
- Kept property builder types fixed against malformed JavaScript options and
  rejected conflicting explicit and generated scheme-color definitions.
- Preserved ESM module boundaries so small helper and builder imports discard
  unused color/image libraries; added built-output and packed-archive CI checks.
- Handled native encoded-drive paths without double encoding, encoded raw
  filesystem URL characters and UNC paths, rejected non-finite project
  numbers, and isolated devtools watcher cleanup across Vite server instances.
- Prevented stale artwork work from overwriting a remounted Media tab, rolled
  back failed directory refreshes, and synchronized file-dependent visibility
  conditions across the devtools bridge without exposing host-owned Blob URLs.
- Isolated frontend tab storage between tests so native Node local storage does
  not leak the selected tab into subsequent cases.

## [1.4.0] - 2026-10-16

### Added

- Added direction-aware devtools tab transitions, with an immediate switch when
  reduced motion is enabled.
- Added an isolated devtools frontend with right/bottom docking, separate-window
  controls, reconnection, and a TypeBox-validated host message bridge. Simulation
  and selected media remain owned by the wallpaper while views change.
- Added wallpaper performance diagnostics for frame timings, long tasks,
  navigation/resource costs, and basic observed page audits.
- Added a draggable floating island, movable panel, property
  display conditions, and a deterministic virtual LED/iCUE keyboard.
- Added `WallpaperPropertyListenerOf<T>` to the root type entry for contextual
  callback inference with `satisfies`, including partial property updates.
- Added complete typed-property, audio-reactive, and now-playing examples to the
  documentation, with setup files and simulator verification steps.
- Added an interactive property playground, visual example gallery, and tabbed
  source files to the documentation's refreshed reading experience.

### Deprecated

- Deprecated the plugin's `WallpaperUserPropertiesOf<T>` in favor of typing the
  complete listener with `WallpaperPropertyListenerOf<T>`. Existing imports
  continue to work.

### Changed

- Simplified simulator command dispatch, condition parsing, dock geometry, and
  preservation helpers while retaining their validation and cleanup behavior.
- Hardened CI installation with disabled lifecycle scripts while retaining the
  current npm CLI for trusted publication.
- Replaced copied shadcn-vue controls with Nuxt UI, including the workbench shell,
  notifications, fields, and horizontal sliders with tall pill handles and
  uncluttered tracks.
- Send incremental bridge patches so unchanged artwork is not copied with each
  control edit, and synchronize drafts before switching devtools views.
- Isolated tempo tracking from audio frame metrics and instrument classification
  while preserving the public analyzer API and allocation-free processing.
- Refined the devtools audio controls with full-width tracks, vertical capsule
  handles, larger pointer targets, and accessible percentage/BPM readouts.
- Refreshed compatible workspace dependencies, removed the obsolete demo lockfile,
  and made CI use the root frozen lockfile, explicit coverage, lint, and type checks.
- Shortened the README to a package overview and documentation entry point.
- Adapted the docs for phone widths with a compact hero, larger navigation
  targets, accessible mobile preferences, wider source tabs, and clearer reading
  rhythm. Example controls and gallery cards respond to their container width.
- Aligned all workspace package versions at `1.4.0` for the next release.

### Fixed

- Restored the current npm CLI for publication so Node's bundled npm does not
  prevent trusted-publisher authentication.
- Corrected documentation table frames and cell padding while retaining horizontal
  scrolling, restored authored section-heading styles, and improved focus and
  example-preview contrast across light and dark themes.
- Restored Starlight's CSS layer order so its reset no longer removes document
  spacing or desktop centering, and added clearer separation between sections,
  source tabs, list items, and adjacent callouts.
- Restricted devtools iframe URLs to the same HTTP(S) origin before installing
  simulator state, with regression coverage for invalid and crafted URLs.
- Associated the media integration switch with its label and used native
  output, figure, and progress semantics without changing the visual controls.
- Kept the demo's FPS, frame-time, and audio status readouts in fixed-width
  numeric slots so changing values do not move the surrounding pills.
- Matched the devtools expansion and collapse animation to the island's exact
  bounds and pill shape, preventing a rectangular flash around the launcher.
- Kept browser click events out of artwork, metadata, timeline, and FPS bridge
  commands so sending those controls does not fail structured cloning.
- Made audio tempo analysis use measured elapsed time instead of assuming every
  callback arrives at 30 Hz. Zero-time calls retain attacks without manufacturing
  tempo history, and callback gaps of at least four seconds discard stale BPM.
- Coalesced synchronous property-listener registrations so devtools sends startup
  state once to the latest listener, including when the same object is reassigned.
- Made the audio simulator's waiting, stopped, silence, and streaming states
  explicit, including when an active mode has no registered audio listener.
- Advanced the simulator's Track loop from elapsed time so rounded or delayed
  browser timers do not change the configured tempo.
- Kept devtools dropdowns in the styled frontend document and bound host callbacks
  to the simulator's own Pinia instance.
- Made mounting idempotent, added teardown for timers, app state, fonts, local
  media URLs and owned host globals, and cancelled stale registrations and file
  selections after teardown.
- Prevented secondary-button and canceled island drags from swallowing the next
  normal click, and removed unused internal bridge exports and clone helpers.
- Included the root license alongside the README during package preparation so
  both files are present in the published archive.

## [1.3.2] - 2026-09-08

### Fixed

- Made default user-property callback keys optional in TypeScript, matching
  partial host updates even without `noUncheckedIndexedAccess`.
- Preserved public preview bytes when Vite disables public-directory copying,
  and rejected metadata preservation paths that resolve into output via junctions
  or symlinks before writing preservation files.
- Refreshed Workshop metadata and preview preservation on watch rebuilds.
- Simplified the devtools shell and property layout, unified callback feedback,
  and clarified which media controls edit drafts or send immediately.
- Kept the Aether demo usable in ordinary production browser previews without
  host globals, ignored stale random-file responses, and retained its generated
  atmosphere when a selected background source is empty.
- Isolated devtools property, runtime, and plugin callback failures so broken
  wallpaper code cannot interrupt startup delivery or file-selection cleanup.
- Restored keyboard tab-panel semantics, removed collapsed controls from focus
  navigation, and improved narrow-panel layouts, touch targets, reduced motion,
  primary-button contrast, and property-group focus/hover states.
- Removed an unused remote font stylesheet from the self-contained devtools.
- Prevented stale image reuse when changing directories with matching filenames,
  sizes, and timestamps; clean up file pickers if the browser refuses to open them.
- Added artwork preparation feedback, bounded thumbnail canvas dimensions, and
  guarded runtime/media numeric controls against invalid values.
- Reported manual media callback failures without skipping remaining listeners
  or showing a misleading success message.
- Prevented Vite from copying the Node-only simulator client as an unused asset
  when a production wallpaper imports property builders.

- Always emit `general.properties` in generated `project.json` files, including
  an empty object when no wallpaper properties are configured, to prevent
  Wallpaper Engine from crashing while loading the project.

## [1.3.1] - 2026-08-07

### Added

- Added `analyzeAudioFrame()` and `createAudioAnalyzer()` helpers for
  allocation-free normalized loudness, stereo, ordered-spectrum, decaying-peak,
  spectrum-transient kick, clap, hi-hat, beat, and onset analysis, plus
  rolling onset-envelope autocorrelation BPM estimation. The consumer demo now
  drives shader bands, peak envelopes, kick effects, and visible
  RMS/peak/beat/BPM diagnostics from the shared analyzer.

### Fixed

- Improved BPM estimation with log-spectral flux, a four-second analysis start,
  rolling eight-second analysis window, evidence-based octave correction, and
  confirmed tempo transitions. Low-confidence non-silent passages now retain
  the last accepted BPM instead of flickering between a value and `0`.

- Made configured metadata files self-initializing and synchronized Workshop
  identity, version, editor state, and unknown top-level fields from the
  previous output before Vite cleans it. Matching editor preview bytes are now
  synchronized under the sibling `<metadata stem>.assets/<preview>`
  directory so deleting output or cloning the checked-in sources still
  produces the published preview exactly.
  Metadata and preview backup paths that overlap `build.outDir` are rejected
  before Vite cleanup can erase the preservation source.
- Serialized same-destination project-link setup so concurrent Vite
  configurations cannot misclassify a Windows junction while another call is
  creating it.

## [1.3.0] - 2026-08-04

### Added

- Added a deterministic devtools Track loop audio mode with adjustable output,
  tempo, continuous bass, kick, clap, and hi-hat levels.
  Other generated modes expose output and mode-specific rate controls.
- Added a Properties tab action that restores configured defaults, clears local
  file and directory selections, and delivers the reset property state.
- Added a `schemeColor` plugin option that normalizes Color.js input into
  Wallpaper Engine's reserved index-free `general.properties.schemecolor`,
  with valid editor state preserved as the fallback.

### Changed

- Configured the demo's written build to link into Wallpaper Engine as
  `aether-reactive-desktop` through the plugin's `projectLink` option.
- Made the demo's Workshop description, preview, and scheme color reproducible
  from source while retaining editor-owned upload state across rebuilds.
- Made the demo interface and canvas effects scale proportionally across small,
  4K, ultrawide, and portrait displays.
- Redesigned the demo overlay as an ambient TV layout with a calm split clock,
  card-free now-playing lower third, compact idle state, and no masthead.
- Limited demo diagnostics to development mode, added punch-reactive prism
  sparks with dark-color contrast correction, and removed persistent source and
  audio footer labels.
- Replaced flat demo media artwork with an accessible, square-edged six-face
  CSS perspective cube that gently floats and honors reduced-motion
  preferences.
- Rebuilt the demo's generated backdrop with TresJS as an audio-reactive
  crystalline monolith with faceted face planes, layered aurora ribbons,
  non-rotating drift, responsive aspect-ratio framing, resilient media
  palettes, and motion, FPS, pause, and viewport integration. Separate damped
  bass, midrange, and treble envelopes now drive visible ribbon deformation,
  crystal lighting, reflections, threads, and stars without adding rotation or
  high-contrast percussion flashes.
- Made the smoothed, stereo-aware Silk wave the default audio visualizer.
- Made the demo animation loop and shader reliably resume after Wallpaper
  Engine pauses playback for fullscreen or maximized applications.

### Fixed

- Rewrote inverse star and vignette masks without reversed `smoothstep` edges,
  avoiding undefined GLSL behavior across drivers.

## [1.2.0] - 2026-08-04

### Added

- Added typed Steam Workshop author metadata, optional metadata-file merging,
  and pre-clean preservation of editor state and preview assets across Vite
  builds.
- Added opt-in `projectLink` support that discovers Wallpaper Engine
  installations and safely links a written Vite output into `projects/myprojects`.
- Added a comprehensive Astro Starlight documentation site covering all public
  entry points, host workflows, simulator behavior, build integration, and API
  references, with root-path local development and shared favicon branding.
- Added GitHub Pages publishing for the documentation site on pushes to `main`.

### Changed

- Split the demo into focused UI components and expanded its color-property
  examples with HSL, hex, and LCH defaults.
- Added Antfu ESLint configurations, workspace lint scripts, and matching editor
  settings for the library and devtools.
- Reduced the root and npm README to a durable package overview and quick start,
  with the Starlight site as the canonical long-form documentation.

## [1.1.1] - 2026-08-01

### Fixed

- Resolve media playback states against the constants supplied by Wallpaper
  Engine at runtime, with a `getMediaPlaybackStatus` helper, instead of relying
  on incorrect hard-coded numeric states.

## [1.1.0] - 2026-08-01

### Added

- Added collapsible property groups, including typed definitions and animated
  expansion in the devtools.
- Detect `wallpaperRegisterAudioListener` calls in emitted JavaScript and HTML
  and write `general.supportsaudioprocessing` automatically, while retaining an
  explicit override.
- Added browser-native file and directory simulation to the devtools, including
  Wallpaper Engine's on-demand and fetch-all routing, extension filtering, and
  local blob URL handling.
- Added Color.js-compatible property defaults and helpers for normalized
  Wallpaper Engine colors, plus reusable average-color extraction for images,
  video, canvases, image bitmaps, video frames, and raw pixel arrays.
- Display the published package version and Git revision in the devtools.

### Changed

- Overhauled the draggable devtools interface, property controls, audio and
  media simulation, responsive behavior, state management, and automated test
  coverage. The demo now exercises the FPS limiter and reports its configured
  limit, measured rate, and rendered-frame delta.
- Migrated the library build from tsup to tsdown, reorganized its tests, and
  refined the package outputs and embedded devtools build.
- Minify generated `project.json` files in production while keeping development
  output readable; an explicit `minify` option can override either default.
- Derive a slider's `step` from `precision` when no step is supplied and clarify
  how Wallpaper Engine combines both fields.
- Hardened runtime helpers: color parsing now validates, rounds, and clamps
  channels; audio clamping handles non-finite samples without mutating input;
  file URL and color-extraction behavior is more robust.
- Reworked the README around the current package entry points, devtools,
  properties, helpers, host types, and development workflow.

### Fixed

- Report the FPS limiter delta between rendered frames rather than between raw
  animation-frame callbacks.

## [1.0.3] - 2026-05-17

### Changed

- Improved README navigation, status badges, section anchors, and the guidance
  for enabling Wallpaper Engine audio listeners.

## [1.0.2] - 2026-05-16

### Changed

- Include the repository README in local and CI-published npm packages.

## [1.0.1] - 2026-05-16

- Version-only release with no user-facing changes.

## [1.0.0] - 2026-05-16

### Added

- Added an in-browser Vue devtools panel for properties, runtime settings,
  audio, media, and file events, with persistent draggable panel state.
- Expanded the demo with responsive styling, a clock, media controls, and live
  audio visualization.
- Added the MIT license and contributor guidance.

### Changed

- Converted the repository to a Bun workspaces monorepo with separate
  `wallpaper-engine`, devtools, and demo workspaces.
- Updated package metadata and publishing CI for the first stable npm release.
- Use relative Vite asset paths so packaged wallpapers load correctly outside a
  site root.

## [0.0.1] - 2026-05-16

### Added

- Added TypeScript coverage for Wallpaper Engine properties, listeners, media,
  audio, plugin events, iCUE/LED integrations, and browser globals.
- Added a Vite plugin that generates `project.json`, typed property builders,
  localization support, and inferred runtime property values.
- Added runtime helpers for color conversion, audio channels, file URLs, LED
  canvas encoding, and FPS-limited animation loops.
- Added an example wallpaper, automated tests, build configuration, and CI.

[Unreleased]: https://github.com/ShadowNineX/wallpaper-engine/compare/v2.0.1...HEAD
[2.0.1]: https://github.com/ShadowNineX/wallpaper-engine/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.6.0...v2.0.0
[1.6.0]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.3.2...v1.4.0
[1.3.2]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.0.3...v1.1.0
[1.0.3]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/ShadowNineX/wallpaper-engine/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/ShadowNineX/wallpaper-engine/compare/6d99330fd1996e3dd34fab26e4ce7e2b130c0b18...v1.0.1
[1.0.0]: https://github.com/ShadowNineX/wallpaper-engine/compare/129a65621d544e085e8e45bdc717125ee2265241...6d99330fd1996e3dd34fab26e4ce7e2b130c0b18
[0.0.1]: https://github.com/ShadowNineX/wallpaper-engine/commit/129a65621d544e085e8e45bdc717125ee2265241
