import type {
  WallpaperBoolProperty,
  WallpaperColorProperty,
  WallpaperComboProperty,
  WallpaperDirectoryProperty,
  WallpaperDividerProperty,
  WallpaperFileProperty,
  WallpaperGroupProperty,
  WallpaperSliderProperty,
  WallpaperTextInputProperty,
} from './project';

// ---------------------------------------------------------------------------
// Runtime property values (received inside applyUserProperties)
// ---------------------------------------------------------------------------

/**
 * Runtime value of a color property.
 * `value` is `"R G B"` where each channel is in the **0–1** range.
 * Multiply by 255 to convert for CSS `rgb()`.
 *
 * @example
 * const [r, g, b] = props.myColor.value.split(' ').map(c => Math.ceil(+c * 255));
 * el.style.color = `rgb(${r},${g},${b})`;
 */
export interface WallpaperColorValue extends Partial<WallpaperColorProperty> {
  /** Color string `"R G B"` — each channel 0.0–1.0. */
  value: string;
}

/** Runtime value of a slider property. */
export interface WallpaperSliderValue extends Partial<WallpaperSliderProperty> {
  value: number;
}

/** Runtime value of a checkbox (`bool`) property. */
export interface WallpaperBoolValue extends Partial<WallpaperBoolProperty> {
  value: boolean;
}

/**
 * Runtime value of a combo (dropdown) property.
 * `value` is the hidden key configured in the editor;
 * `text` is the property title. Look up the selected label in the initial
 * `options` or your schema. Updates may include only `value`.
 *
 * @example
 * const label = properties.mode.options.find(option => option.value === update.mode?.value)?.label;
 */
export interface WallpaperComboValue extends Partial<WallpaperComboProperty> {
  /** The hidden value configured on the combo option. */
  value: string;
}

/** Runtime value of a text-input property. */
export interface WallpaperTextValue extends Partial<WallpaperTextInputProperty> {
  value: string;
}

/**
 * Runtime value of a file property.
 * Normalize the original path with `toFileUrl` before using it as a URL.
 *
 * @example
 * import { toFileUrl } from 'wallpaper-engine/helpers';
 * if (props.myImage?.value)
 *   img.src = toFileUrl(props.myImage.value);
 */
export interface WallpaperFileValue extends Partial<WallpaperFileProperty> {
  /** Host path or browser object URL. An empty string clears the selection. */
  value: string;
}

/**
 * Runtime value of a directory property in either mode.
 * An empty string means no directory is currently selected.
 * Use `wallpaperRequestRandomFileForProperty` for `ondemand` and the file
 * change callbacks for `fetchall`.
 */
export interface WallpaperDirectoryValue extends Partial<WallpaperDirectoryProperty> {
  /** Directory path, or empty string when no directory is selected. */
  value: string;
}

/** Union of editable runtime property values delivered by `applyUserProperties`. */
export type WallpaperPropertyRuntimeValue
  = | WallpaperColorValue
    | WallpaperSliderValue
    | WallpaperBoolValue
    | WallpaperComboValue
    | WallpaperTextValue
    | WallpaperFileValue
    | WallpaperDirectoryValue;

/**
 * Layout metadata that the native host may include in property callbacks.
 * Dividers have no `value`; groups carry the empty layout placeholder `''`.
 * Inferred listeners expose only value-bearing property keys.
 *
 * @example
 * function readProperty(property: WallpaperPropertyRuntimeValue | WallpaperPropertyRuntimeDescriptor) {
 *   if ('value' in property)
 *     console.log(property.value);
 * }
 */
export type WallpaperPropertyRuntimeDescriptor = WallpaperDividerProperty | WallpaperGroupProperty;

/**
 * Map of property key → current runtime value or layout metadata passed to
 * `wallpaperPropertyListener.applyUserProperties`.
 * On first load definitions include metadata. Later changes can contain just
 * the changed keys and their `value` fields. Guard with `if (properties.key)`.
 * Before reading `.value` on this broad map, check `'value' in property`.
 */
export type WallpaperUserProperties = Record<
  string,
  WallpaperPropertyRuntimeValue | WallpaperPropertyRuntimeDescriptor
>;

/**
 * Documented app settings delivered by `wallpaperPropertyListener.applyGeneralProperties`.
 * To opt into version-specific extra fields, annotate the callback parameter with
 * `WallpaperExperimentalGeneralProperties` from the package root.
 *
 * @example
 * const settings: WallpaperGeneralProperties = { fps: 60, language: 'en-us' };
 */
export interface WallpaperGeneralProperties {
  /** Current FPS limit set by the user in Wallpaper Engine settings. `0` = unlimited. */
  fps?: number;
  /** Wallpaper Engine language code, such as `en-us` or `zh-chs`. */
  language?: string;
}

/**
 * Synchronous mode queries for the lifetime of this page.
 *
 * @example
 * const utilities = window.wallpaperGetUtilities();
 * if (utilities.isScreensaver())
 *   document.body.classList.add('screensaver');
 */
export interface WallpaperUtilities {
  /** True when running as a screensaver. */
  isScreensaver: () => boolean;
  /** True when running as a desktop wallpaper. */
  isWallpaper: () => boolean;
}

// ---------------------------------------------------------------------------
// wallpaperPropertyListener
// ---------------------------------------------------------------------------

/**
 * Assign to `window.wallpaperPropertyListener` to receive property and
 * app-settings updates. **Must be a top-level global** — never assign inside
 * `window.onload` or other events, or startup events may be missed.
 *
 * @example
 * import type { WallpaperPropertyListenerOf } from 'wallpaper-engine';
 * import type { properties } from './properties';
 *
 * window.wallpaperPropertyListener = {
 *   applyUserProperties(values) {
 *     if (values.speed)
 *       console.log(values.speed.value);
 *   },
 * } satisfies WallpaperPropertyListenerOf<typeof properties>;
 */
export interface WallpaperPropertyListener {
  /**
   * Called once on wallpaper load (with all user properties) and again
   * whenever the user changes a property. Only changed properties are
   * included on subsequent calls — always guard with `if (properties.key)`.
   */
  applyUserProperties?: (properties: Partial<WallpaperUserProperties>) => void;
  /**
   * Called on load and whenever the user changes app-level settings
   * such as the FPS limit. See {@link WallpaperGeneralProperties}.
   */
  applyGeneralProperties?: (properties: WallpaperGeneralProperties) => void;
  /**
   * Called when Wallpaper Engine pauses or resumes the wallpaper.
   * Stop animation frames, timers, and other expensive work while paused.
   */
  setPaused?: (isPaused: boolean) => void;
  /**
   * Called for `directory` properties in `fetchall` mode when files are
   * added or modified in the selected directory. This may run before the
   * first property update. Keep path identities and use `toFileUrl` for display.
   */
  userDirectoryFilesAddedOrChanged?: (
    propertyName: string,
    changedFiles: string[],
  ) => void;
  /**
   * Called for `directory` properties in `fetchall` mode when files are
   * removed from the selected directory.
   */
  userDirectoryFilesRemoved?: (
    propertyName: string,
    removedFiles: string[],
  ) => void;
}

// ---------------------------------------------------------------------------
// wallpaperPluginListener
// ---------------------------------------------------------------------------

/**
 * Assign to `window.wallpaperPluginListener` to detect when RGB plugins load.
 * Check `name` to distinguish `"led"` (all RGB hardware via `wpPlugins.led`)
 * from `"cue"` (Corsair iCUE direct SDK, only needed for advanced features).
 *
 * @example
 * window.wallpaperPluginListener = {
 *   onPluginLoaded(name, version) {
 *     if (name === 'led') { // general RGB hardware ready
 *     }
 *     if (name === 'cue') { // Corsair iCUE SDK ready
 *     }
 *   },
 * };
 */
export interface WallpaperPluginListener {
  /**
   * Fired when a plugin finishes loading.
   * @param name    - `"led"` for general RGB hardware or `"cue"` for Corsair iCUE.
   * @param version - Plugin version string.
   */
  onPluginLoaded?: (name: string, version: string) => void;
}

// ---------------------------------------------------------------------------
// Media integration events
// ---------------------------------------------------------------------------

/**
 * Event fired by `wallpaperRegisterMediaStatusListener` when the user enables
 * or disables media integration in the Wallpaper Engine app settings.
 */
export interface WallpaperMediaStatusEvent {
  /** `true` when media integration is active; `false` when disabled. */
  enabled: boolean;
}

/**
 * Event fired by `wallpaperRegisterMediaPropertiesListener` when the
 * currently playing track's metadata changes (title, artist, album, etc.).
 */
export interface WallpaperMediaPropertiesEvent {
  /** Title of the currently playing media. */
  title: string;
  /** Artist of the currently playing media. */
  artist: string;
  /** Sub-title (e.g. episode name for podcasts), or an empty string. */
  subTitle: string;
  /** Album title, or an empty string. */
  albumTitle: string;
  /** Album artist (may differ from `artist`), or an empty string. */
  albumArtist: string;
  /** Comma-separated list of genres, or an empty string. */
  genres: string;
  /** Media type, or an empty string when the native type is unknown. */
  contentType: 'music' | 'video' | 'image' | '';
}

/**
 * Event fired by `wallpaperRegisterMediaThumbnailListener` when album art changes.
 * A PNG data URL with no bytes signals missing art. Clear stale artwork and colors.
 *
 * @example
 * window.wallpaperRegisterMediaThumbnailListener((e) => {
 *   if (!e.thumbnail || e.thumbnail.endsWith(',')) {
 *     cover.removeAttribute('src');
 *     document.body.style.background = '';
 *     titleEl.style.color = '';
 *     return;
 *   }
 *   cover.src = e.thumbnail;
 *   document.body.style.background = e.primaryColor;
 *   titleEl.style.color = e.textColor;
 * });
 */
export interface WallpaperMediaThumbnailEvent {
  /** PNG data URL, possibly just `data:image/png;base64,`. */
  thumbnail: string;
  /** Dominant color extracted from the thumbnail. */
  primaryColor: string;
  /** Secondary color from the thumbnail palette. */
  secondaryColor: string;
  /** Tertiary color from the thumbnail palette. */
  tertiaryColor: string;
  /**
   * Text color guaranteed to contrast sufficiently against `primaryColor`.
   * May be `secondaryColor` or `tertiaryColor` when the contrast is sufficient.
   */
  textColor: string;
  /** Either black or white — whichever contrasts more against `primaryColor`. */
  highContrastColor: string;
}

/**
 * Numeric playback state for {@link WallpaperMediaPlaybackEvent}.
 *
 * Wallpaper Engine defines the values at runtime. Compare this value against
 * the matching constant on `window.wallpaperMediaIntegration`.
 *
 * @example
 * ```ts
 * window.wallpaperRegisterMediaPlaybackListener((event) => {
 *   if (
 *     event.state ===
 *     window.wallpaperMediaIntegration.PLAYBACK_PLAYING
 *   ) {
 *     console.log("Playing");
 *   }
 * });
 * ```
 */
export type WallpaperMediaPlaybackState = number;

/**
 * Event fired by `wallpaperRegisterMediaPlaybackListener` when playback
 * starts, pauses, or stops.
 */
export interface WallpaperMediaPlaybackEvent {
  /**
   * Current playback state. Compare against the matching constant on
   * `window.wallpaperMediaIntegration`; the numeric values are defined by
   * Wallpaper Engine at runtime.
   */
  state: WallpaperMediaPlaybackState;
}

/**
 * Event fired by `wallpaperRegisterMediaTimelineListener` when track position
 * changes. **Not all media players support this** — ensure your wallpaper
 * works correctly even if this listener is never called.
 */
export interface WallpaperMediaTimelineEvent {
  /** Current playback position in seconds. */
  position: number;
  /** Total track duration in seconds. */
  duration: number;
}

// ---------------------------------------------------------------------------
// Corsair iCUE SDK types (window.cue)
// ---------------------------------------------------------------------------

/** Returned by `window.cue.getProtocolDetails` */
export interface CueProtocolDetails {
  sdkVersion: string;
  serverVersion: string;
  sdkProtocolVersion: number;
  serverProtocolVersion: number;
  breakingChanges: boolean;
}

/** Returned by `window.cue.getDeviceInfo` — mirrors `CorsairDeviceInfo` in the C++ SDK */
export interface CueDeviceInfo {
  /** `CorsairDeviceType` enum value */
  type: number;
  /** Human-readable device model name */
  model: string;
  /** `CorsairPhysicalLayout` enum value */
  physicalLayout: number;
  /** `CorsairLogicalLayout` enum value */
  logicalLayout: number;
  /** Number of available LEDs on this device */
  ledCount: number;
  /** `CorsairDeviceCaps` bitmask */
  capsMask: number;
}

/** An entry in the array returned by `window.cue.getLedPositionsByDeviceIndex` */
export interface CueLedPosition {
  /** `CorsairLedId` as integer */
  ledId: number;
  /** `CorsairLedId` as string */
  ledIdName: string;
  /** Position in mm from the top of the device */
  top: number;
  /** Position in mm from the left of the device */
  left: number;
  width: number;
  height: number;
}

/** LED color entry used in `setLedsColorsAsync` / `setAllLedsColorsAsync` */
export interface CueLedColor {
  /** `CorsairLedId` as integer */
  ledId: number;
  r: number;
  g: number;
  b: number;
}

/**
 * Direct Corsair iCUE SDK access exposed as `window.cue`.
 * Only available after the `"cue"` plugin has loaded via `wallpaperPluginListener`.
 */
export interface WallpaperCuePlugin {
  /** Returns current iCUE SDK status and version info */
  getProtocolDetails: (
    callback: (protocolDetails: CueProtocolDetails) => void,
  ) => void;
  /** Returns the number of recognised iCUE-compatible devices */
  getDeviceCount: (callback: (deviceCount: number) => void) => void;
  /** Returns hardware details for a specific device by index */
  getDeviceInfo: (
    deviceIndex: number,
    callback: (deviceInfo: CueDeviceInfo) => void,
  ) => void;
  /** Returns all LED positions for a specific device */
  getLedPositionsByDeviceIndex: (
    deviceIndex: number,
    callback: (arrayOfLEDs: CueLedPosition[]) => void,
  ) => void;
  /** Update specific LEDs by supplying an array of `CueLedColor` objects */
  setLedsColorsAsync: (arrayOfLEDColors: CueLedColor[]) => void;
  /** Set all LEDs on one or more devices to a single color */
  setAllLedsColorsAsync: (
    deviceIndexOrArray: number | number[],
    LEDColor: CueLedColor,
  ) => void;
  /**
   * Update device LEDs from an RGB bitmap string (same format as
   * `wpPlugins.led.setAllDevicesByImageData`, but targets specific devices).
   * Both dimensions must be at least 2 pixels.
   */
  setLedColorsByImageData: (
    deviceIndexOrArray: number | number[],
    encodedImageData: string,
    width: number,
    height: number,
  ) => void;
}

// ---------------------------------------------------------------------------
// RGB / LED plugin
// ---------------------------------------------------------------------------

export interface WallpaperLedPlugin {
  /**
   * Push concatenated RGB bytes (as a string) to all connected LED devices.
   * Use a small canvas (e.g. 100×20) and convert it with `getImageData` for
   * best performance.
   * Both dimensions must be at least 2 pixels.
   */
  setAllDevicesByImageData: (
    encodedImageData: string,
    width: number,
    height: number,
  ) => void;
}
