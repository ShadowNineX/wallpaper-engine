import type { WallpaperExperimentalSettings } from '../../wallpaper-engine/src/types/experimental';
import type {
  WallpaperLocalization,
  WallpaperPropertyDefinition,
} from '../../wallpaper-engine/src/types/project';
import { DefaultWEProps } from '../../wallpaper-engine/src/default-properties';

export interface DevtoolsConfig {
  title?: string;
  language?: string;
  screensaver?: boolean;
  experimentalGeneralProperties?: WallpaperExperimentalSettings;
  supportsAudioProcessing?: boolean;
  properties: Record<string, WallpaperPropertyDefinition>;
  localization: WallpaperLocalization;
}

declare global {
  interface Window {
    __WE_DEVTOOLS_CONFIG__?: DevtoolsConfig;
    __WE_DEVTOOLS_ROLE__?: 'runtime' | 'frontend';
    __WE_DEVTOOLS_FRONTEND_URL__?: string;
  }
}

export const cfg: DevtoolsConfig = globalThis.window.__WE_DEVTOOLS_CONFIG__ ?? {
  properties: {},
  localization: {},
};

export const hostLanguage = cfg.language?.trim().toLowerCase() || 'en-us';
export const isScreensaver = cfg.screensaver === true;

const { audioprocessing, ...defaultProperties } = DefaultWEProps;

function normalizeRuntimeProperties(properties: DevtoolsConfig['properties']): DevtoolsConfig['properties'] {
  return Object.fromEntries(
    Object.entries(properties).map(([key, definition], index) => [
      key,
      Object.hasOwn(DefaultWEProps, key)
        ? definition
        : { ...definition, order: 100 + (definition.order ?? index) },
    ]),
  );
}

export const propDefs: Record<string, WallpaperPropertyDefinition> = {
  ...defaultProperties,
  ...(cfg.supportsAudioProcessing !== false ? { audioprocessing } : {}),
  ...normalizeRuntimeProperties(cfg.properties),
};

const defaultLabels: Record<string, string> = {
  ui_browse_properties_audio_recording: 'Audio recording',
  ui_browse_properties_scheme_color: 'Scheme color',
  ui_browse_properties_alignment_flip_horizontally: 'Flip',
  ui_browse_properties_show_color_options: 'Show color options',
  ui_browse_properties_brightness: 'Brightness',
  ui_browse_properties_contrast: 'Contrast',
  ui_browse_properties_saturation: 'Saturation',
  ui_browse_properties_hue_shift: 'Hue shift',
};

/** Translate a `ui_*` key via configured locales, built-in labels, or the key itself. */
export function tr(text: string): string {
  if (!text.startsWith('ui_'))
    return text;
  const translation = cfg.localization[hostLanguage]?.[text];
  if (translation)
    return translation;
  for (const locale of Object.values(cfg.localization)) {
    const v = locale[text];
    if (v)
      return v;
  }
  return defaultLabels[text] ?? text;
}
