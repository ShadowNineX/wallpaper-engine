import type { WallpaperExperimentalGeneralProperties, WallpaperExperimentalSettings, WallpaperGeneralProperties, WallpaperPropertyListener } from '../src/index';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { checkExperimentalSettings, experimentalExamples, parseExperimentalSettings } from '../src/experimental-settings';

describe('experimental general settings', () => {
  it('opts into typed fields without widening the standard callback', () => {
    expectTypeOf<keyof WallpaperGeneralProperties>().toEqualTypeOf<'fps' | 'language'>();
    expectTypeOf<keyof WallpaperExperimentalSettings>().toEqualTypeOf<keyof typeof experimentalExamples>();
    const listener = {
      applyGeneralProperties(settings: WallpaperExperimentalGeneralProperties) {
        expectTypeOf(settings.apprules?.[0]?.file).toEqualTypeOf<string | undefined>();
        expectTypeOf(settings.monitormap?.display1?.location).toEqualTypeOf<number | undefined>();
        expectTypeOf(settings.plugins?.example?.enabled).toEqualTypeOf<boolean | undefined>();
        expectTypeOf(settings.location?.videoaudiooutput).toEqualTypeOf<boolean | undefined>();
        expectTypeOf(settings.anticrash).toEqualTypeOf<boolean | null | undefined>();
      },
    } satisfies WallpaperPropertyListener;
    listener.applyGeneralProperties({ fps: 90, msaa: 'future-mode', plugins: { example: { enabled: false } } });
    listener.applyGeneralProperties({});
  });

  // Exact values returned by the two isolated 2.8.52 screensaver previews.
  it.each([
    { anticrash: false, uieffects: true, webmframework: 'cef' },
    { anticrash: true, uieffects: false, webmframework: 'native' },
  ])('preserves the five populated fields with WebM framework $webmframework', (options) => {
    const settings = {
      ...options,
      apprules: [{ executable: 'we-verify-7af129.exe', condition: 'running', action: 'pause' }],
      mediablocklist: [{ appid: 'WE.Example.Ignore.7af129' }],
    } satisfies WallpaperExperimentalSettings;
    expect(parseExperimentalSettings(JSON.stringify(settings))).toStrictEqual(settings);
  });

  it('round-trips all 59 synthetic fields and the observed nullable and empty states', () => {
    expect(Object.keys(experimentalExamples)).toHaveLength(59);
    for (const settings of [
      experimentalExamples,
      { anticrash: null, apprules: null, location: {}, mediablocklist: null, uieffects: null, webmframework: null },
      { browsetransition: { transition: true }, apprules: [], plugins: {}, monitormap: {} },
      { apprules: [{ executable: 'example.exe', condition: 'focused', action: 'loadplaylist', file: 'Test' }] },
      { plugins: { 'sim/test': { enabled: false, level: 2, mode: 'cycle', visible: true } } },
      { webmframework: 'future-mode', browsetransition: { transition: 'none', transitiontime: 0 } },
    ]) {
      expect(parseExperimentalSettings(JSON.stringify(settings))).toEqual(settings);
    }
  });

  it.each([
    [null, 'Experimental settings'],
    [[], 'Experimental settings'],
    [new Date(0), 'Experimental settings'],
    [{ fps: 60 }, 'fps'],
    [{ language: 'de-de' }, 'language'],
    [{ paused: false }, 'paused'],
    [{ unknown: true }, 'unknown'],
    [{ autostart: 'true' }, 'autostart'],
    [{ iconopacity: Number.POSITIVE_INFINITY }, 'iconopacity'],
    [{ msaa: null }, 'msaa'],
    [{ anticrash: {} }, 'anticrash'],
    [{ apprules: {} }, 'apprules'],
    [{ apprules: [{ executable: 'example.exe' }] }, 'apprules[0].condition'],
    [{ apprules: [{ executable: 'x', condition: 'running', action: 'pause', file: 1 }] }, 'apprules[0].file'],
    [{ location: 'display1' }, 'location'],
    [{ location: { videoaudiooutput: 1 } }, 'location.videoaudiooutput'],
    [{ mediablocklist: [{ appid: false }] }, 'mediablocklist[0].appid'],
    [{ browsetransition: { transition: 5 } }, 'browsetransition.transition'],
    [{ browsetransition: { transitiontime: Number.NaN } }, 'browsetransition.transitiontime'],
    [{ browsetransition: { transitionpool: [1] } }, 'browsetransition.transitionpool[0]'],
    [{ browsetransition: { duration: 1 } }, 'browsetransition.duration'],
    [{ monitormap: [{ location: 0, device: 'sample' }] }, 'monitormap'],
    [{ monitormap: { test: { location: 0 } } }, 'monitormap.test.absx'],
    [{ plugins: { test: { enabled: 0 } } }, 'plugins.test.enabled'],
    [{ plugins: { test: { option: {} } } }, 'plugins.test.option'],
    [{ uieffects: 'false' }, 'uieffects'],
    [{ webmframework: true }, 'webmframework'],
  ] as const)('rejects invalid input %j with a field-specific error', (input, field) => {
    expect(() => checkExperimentalSettings(input)).toThrow(field);
  });

  it('rejects malformed JSON and reserved dynamic keys', () => {
    expect(() => parseExperimentalSettings('{')).toThrow('JSON object');
    expect(() => parseExperimentalSettings('{"plugins":{"__proto__":{}}}')).toThrow('reserved key');
  });
});
