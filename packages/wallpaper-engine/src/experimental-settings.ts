import type { WallpaperExperimentalSettings } from './types/experimental';

// Synthetic examples double as a complete list of allowed keys and primitive types.
// These are never sent by default or read from a local Wallpaper Engine profile.
export const experimentalExamples = {
  adjustdwmcolormode: 'disabled',
  anticrash: true,
  apprules: [{ executable: 'example.exe', condition: 'fullscreen', action: 'pause' }],
  audioinputdevice: 'Example device',
  audioinputthreshold: 0.1,
  audioinputvolume: 100,
  autostart: false,
  autostartscheduler: false,
  autostartx64: false,
  browsetransition: { transition: 'random', transitiontime: 1500, transitionpool: ['0', '1'] },
  cefcommandline: '',
  hasshownwelcomedialog: false,
  highprecisiontimer: false,
  iconopacity: 100,
  location: { videoaudiooutput: false },
  loglevel: 'none',
  mediablocklist: [{ appid: 'example.player' }],
  mediaintegration: false,
  monitordetection: 'managed',
  monitormap: { display1: { absx: 0, absy: 0, location: 0, relx: 0, rely: 0, timestamp: 0 } },
  msaa: 'x4',
  overrideimagewarning: false,
  overridelockscreen: false,
  overridewallpaper: false,
  pausevram: false,
  playbackaudio: 'run',
  playbackfocus: 'run',
  playbackfullscreen: 'run',
  playbackmaximized: 'run',
  playbackonbattery: 'run',
  playbacksleep: 'run',
  plugindelay: 0,
  plugins: { example: { enabled: true } },
  postprocessing: 'disabled',
  preset: 'high',
  processpriority: 'normal',
  reflection: false,
  reloadaudio: false,
  resolution: 'full',
  safemode: false,
  shadows: 'disabled',
  slideshowkiller: false,
  uicmd: '',
  uieffects: true,
  uihardwareacceleration: false,
  uiquality: 'high',
  uiskin: 'dark',
  uiskinseasonal: false,
  unpauseaero: false,
  vdesktopenabled: false,
  videoaudiooutput: true,
  videoframework: 'mfEngine',
  videohardwareacceleration: false,
  videoloopmode: 'default',
  videomfstutterhack: false,
  videoreadmode: 'fromdisk',
  volumetrics: 'disabled',
  webmframework: 'cef',
  windowupdaterate: 30,
} satisfies Required<WallpaperExperimentalSettings>;

type Fields = Record<string, unknown>;

function record(value: unknown, path: string): asserts value is Fields {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    throw new TypeError(`${path} must be a JSON object.`);
  if (['__proto__', 'constructor', 'prototype'].some(key => Object.hasOwn(value, key)))
    throw new TypeError(`${path} contains a reserved key.`);
}

function scalar(value: unknown, example: string | number | boolean, path: string): void {
  if (typeof value !== typeof example || (typeof example === 'number' && !Number.isFinite(value)))
    throw new TypeError(`${path} must be a ${typeof example === 'number' ? 'finite number' : typeof example}.`);
}

function list(value: unknown, path: string, check: (item: unknown, path: string) => void): void {
  if (!Array.isArray(value))
    throw new TypeError(`${path} must be an array.`);
  for (const [index, item] of value.entries())
    check(item, `${path}[${index}]`);
}

function only(value: Fields, allowed: string[], path: string): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key))
      throw new TypeError(`Unknown setting ${path}.${key}.`);
  }
}

function checkSetting(key: keyof WallpaperExperimentalSettings, value: unknown): void {
  if (value === null && ['anticrash', 'apprules', 'mediablocklist', 'uieffects', 'webmframework'].includes(key))
    return;
  switch (key) {
    case 'apprules':
      return list(value, key, (rule, path) => {
        record(rule, path);
        only(rule, ['executable', 'condition', 'action', 'file'], path);
        for (const field of ['executable', 'condition', 'action'])
          scalar(rule[field], '', `${path}.${field}`);
        if ('file' in rule)
          scalar(rule.file, '', `${path}.file`);
      });
    case 'mediablocklist':
      return list(value, key, (entry, path) => {
        record(entry, path);
        only(entry, ['appid'], path);
        scalar(entry.appid, '', `${path}.appid`);
      });
    case 'location':
      record(value, key);
      only(value, ['videoaudiooutput'], key);
      if ('videoaudiooutput' in value)
        scalar(value.videoaudiooutput, false, 'location.videoaudiooutput');
      return;
    case 'browsetransition':
      record(value, key);
      only(value, ['transition', 'transitiontime', 'transitionpool'], key);
      if ('transition' in value && typeof value.transition !== 'boolean' && typeof value.transition !== 'string')
        throw new TypeError('browsetransition.transition must be a string or boolean.');
      if ('transitiontime' in value)
        scalar(value.transitiontime, 0, 'browsetransition.transitiontime');
      if ('transitionpool' in value)
        list(value.transitionpool, 'browsetransition.transitionpool', (item, path) => scalar(item, '', path));
      return;
    case 'monitormap': {
      record(value, key);
      const fields = Object.keys(experimentalExamples.monitormap.display1);
      for (const [id, monitor] of Object.entries(value)) {
        const path = `monitormap.${id}`;
        record(monitor, path);
        only(monitor, fields, path);
        for (const field of fields)
          scalar(monitor[field], 0, `${path}.${field}`);
      }
      return;
    }
    case 'plugins':
      record(value, key);
      for (const [id, plugin] of Object.entries(value)) {
        record(plugin, `plugins.${id}`);
        for (const [field, option] of Object.entries(plugin)) {
          if (field === 'enabled')
            scalar(option, true, `plugins.${id}.enabled`);
          else if (typeof option !== 'string' && typeof option !== 'boolean' && !Number.isFinite(option))
            throw new TypeError(`plugins.${id}.${field} must be a string, boolean or finite number.`);
        }
      }
      return;
    default:
      scalar(value, experimentalExamples[key], key);
  }
}

// Shared by Vite, the Runtime editor and the receiving end of the MessageChannel.
export function checkExperimentalSettings(value: unknown): asserts value is WallpaperExperimentalSettings {
  record(value, 'Experimental settings');
  for (const [key, setting] of Object.entries(value)) {
    if (!Object.hasOwn(experimentalExamples, key))
      throw new TypeError(`Unknown experimental setting "${key}".`);
    checkSetting(key as keyof WallpaperExperimentalSettings, setting);
  }
}

export function parseExperimentalSettings(json: string): WallpaperExperimentalSettings {
  let value: unknown;
  try {
    value = JSON.parse(json);
  }
  catch {
    throw new TypeError('Enter a JSON object with double-quoted keys and no trailing commas.');
  }
  checkExperimentalSettings(value);
  return value;
}
