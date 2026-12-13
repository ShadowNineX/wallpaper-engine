import type { WallpaperGeneralProperties } from './listeners';

// Suggest known menu values without pretending that the native strings form a closed enum.
type Choice<T extends string> = T | (string & Record<never, never>);

/**
 * Extra settings seen in Wallpaper Engine 2.8.52. All keys can be absent.
 * Use synthetic values in devtools. Real settings can identify devices and applications.
 *
 * @experimental
 * @example
 * const settings: WallpaperExperimentalSettings = {
 *   msaa: 'x4', apprules: null, location: { videoaudiooutput: false },
 * };
 */
export interface WallpaperExperimentalSettings {
  adjustdwmcolormode?: Choice<'disabled' | 'accent' | 'everything'>;
  /** Boolean crash recovery flag when configured. */
  anticrash?: boolean | null;
  /** Application-specific playback rules. File can also name a playlist or profile. */
  apprules?: Array<{
    executable: string;
    condition: Choice<'running' | 'focused' | 'maximized' | 'fullscreen' | 'playingaudio'>;
    action: Choice<'run' | 'pause' | 'pauseall' | 'stop' | 'stopall' | 'mute' | 'loadwallpaper' | 'loadplaylist' | 'loadprofile'>;
    file?: string;
  }> | null;
  audioinputdevice?: string;
  audioinputthreshold?: number;
  audioinputvolume?: number;
  autostart?: boolean;
  autostartscheduler?: boolean;
  autostartx64?: boolean;
  /** Transition duration is in milliseconds. Older settings can store a boolean transition. */
  browsetransition?: {
    transition?: Choice<'none' | 'random' | `${number}`> | boolean;
    transitiontime?: number;
    transitionpool?: string[];
  };
  cefcommandline?: string;
  hasshownwelcomedialog?: boolean;
  highprecisiontimer?: boolean;
  iconopacity?: number;
  /** Current monitor overrides. The named preview delivered an empty object. */
  location?: { videoaudiooutput?: boolean };
  loglevel?: Choice<'none' | 'error' | 'verbose'>;
  /** Media sessions excluded by application ID. */
  mediablocklist?: Array<{ appid: string }> | null;
  mediaintegration?: boolean;
  monitordetection?: Choice<'managed' | 'devicepath' | 'layout' | 'shellapi' | 'gdi' | 'deprecated'>;
  /** Monitor identifiers are machine-specific. Guard individual lookups. */
  monitormap?: Record<string, {
    absx: number;
    absy: number;
    location: number;
    relx: number;
    rely: number;
    timestamp: number;
  }>;
  msaa?: Choice<'none' | 'x2' | 'x4' | 'x8'>;
  overrideimagewarning?: boolean;
  overridelockscreen?: boolean;
  overridewallpaper?: boolean;
  pausevram?: boolean;
  playbackaudio?: Choice<'run' | 'pause' | 'mute'>;
  playbackfocus?: Choice<'run' | 'pause' | 'mute' | 'pauseall'>;
  playbackfullscreen?: Choice<'run' | 'pause' | 'mute' | 'pauseall' | 'stop'>;
  playbackmaximized?: Choice<'run' | 'pause' | 'mute' | 'pauseall' | 'stop'>;
  playbackonbattery?: Choice<'run' | 'pause' | 'stop'>;
  playbacksleep?: Choice<'run' | 'pause' | 'stop'>;
  plugindelay?: number;
  /** Plugin names and option keys depend on installed plugins. */
  plugins?: Record<string, {
    enabled?: boolean;
    [option: string]: boolean | number | string | undefined;
  }>;
  postprocessing?: Choice<'disabled' | 'enabled' | 'ultra'>;
  preset?: Choice<'low' | 'medium' | 'high' | 'ultra'>;
  processpriority?: Choice<'normal' | 'belownormal'>;
  reflection?: boolean;
  reloadaudio?: boolean;
  resolution?: Choice<'full' | 'half' | 'auto'>;
  safemode?: boolean;
  shadows?: Choice<'disabled' | 'low' | 'medium' | 'high' | 'ultra'>;
  slideshowkiller?: boolean;
  uicmd?: string;
  /** Legacy boolean used to initialize uiquality. */
  uieffects?: boolean | null;
  uihardwareacceleration?: boolean;
  uiquality?: Choice<'high' | 'medium' | 'low'>;
  uiskin?: string;
  uiskinseasonal?: boolean;
  unpauseaero?: boolean;
  vdesktopenabled?: boolean;
  videoaudiooutput?: boolean;
  videoframework?: Choice<'mfEngine' | 'mf' | 'dshow.lav.vmr9'>;
  videohardwareacceleration?: boolean;
  videoloopmode?: Choice<'default' | 'syncclock' | 'synctopo'>;
  videomfstutterhack?: boolean;
  videoreadmode?: Choice<'fromdisk' | 'frommemory'>;
  volumetrics?: Choice<'disabled' | 'low' | 'medium' | 'high' | 'ultra'>;
  webmframework?: Choice<'cef' | 'native'> | null;
  windowupdaterate?: number;
}

/**
 * Opt-in callback type combining the stable fields with version-specific observations.
 * Check each value before use and avoid logging the callback payload.
 *
 * @experimental
 * @example
 * window.wallpaperPropertyListener = {
 *   applyGeneralProperties(settings: WallpaperExperimentalGeneralProperties) {
 *     const duration = settings.browsetransition?.transitiontime ?? 0;
 *   },
 * };
 */
export interface WallpaperExperimentalGeneralProperties extends WallpaperGeneralProperties, WallpaperExperimentalSettings {}
