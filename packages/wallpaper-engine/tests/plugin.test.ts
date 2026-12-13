import type {
  DefaultWEPropertyDefinitions,
  WallpaperDividerProperty as RootWallpaperDividerProperty,
  WallpaperProjectMetadata as RootWallpaperProjectMetadata,
  WallpaperPropertyDefinition,
  WallpaperPropertyListener,
  WallpaperPropertyListenerOf,
  WallpaperUserProperties,
} from '../src/index';
import type {
  PropertyDefinitionToValue,
  WallpaperDividerProperty,
  WallpaperProjectMetadata,
  WallpaperUserPropertiesOf,
} from '../src/plugin/index';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
  boolProperty,
  colorProperty,
  comboProperty,
  directoryProperty,
  dividerProperty,
  fileProperty,
  groupProperty,
  sliderProperty,
  textInputProperty,
  wallpaperEnginePlugin,

} from '../src/plugin/index';

const { mkdirMock, readFileMock, realpathMock, statMock, unwatchFileMock, watchFileMock, writeFileMock } = vi.hoisted(() => ({
  mkdirMock: vi.fn(),
  readFileMock: vi.fn(async () => 'globalThis.__DEVTOOLS_CLIENT_LOADED__ = true;'),
  realpathMock: vi.fn(async (filePath: string) => filePath),
  statMock: vi.fn(),
  unwatchFileMock: vi.fn(),
  watchFileMock: vi.fn(),
  writeFileMock: vi.fn(),
}));

vi.mock('node:fs', () => ({
  unwatchFile: unwatchFileMock,
  watchFile: watchFileMock,
}));
vi.mock('node:fs/promises', () => ({
  mkdir: mkdirMock,
  readFile: readFileMock,
  realpath: realpathMock,
  stat: statMock,
  writeFile: writeFileMock,
}));

// ---------------------------------------------------------------------------
// Property builders
// ---------------------------------------------------------------------------

describe('colorProperty', () => {
  it('sets type to \'color\' and passes options through', () => {
    const prop = colorProperty({ text: 'Background', value: '1 0 0' });
    expect(prop.type).toBe('color');
    expect(prop.text).toBe('Background');
    expect(prop.value).toBe('1 0 0');
  });

  it.each([
    ['red', '1 0 0'],
    ['#00ff00', '0 1 0'],
    ['rgb(0 0 255 / 25%)', '0 0 1'],
    ['hsl(60 100% 50%)', '1 1 0'],
    ['rebeccapurple', '0.4 0.2 0.6'],
  ])('normalizes "%s" to "%s"', (input, expected) => {
    expect(colorProperty({ text: 'Color', value: input }).value).toBe(expected);
  });

  it('rejects invalid color defaults', () => {
    expect(() =>
      colorProperty({ text: 'Color', value: 'not a color' }),
    ).toThrow();
  });

  it('accepts optional fields', () => {
    const prop = colorProperty({
      text: 'C',
      value: '0 0 0',
      order: 2,
      condition: 'flag.value == true',
    });
    expect(prop.order).toBe(2);
    expect(prop.condition).toBe('flag.value == true');
  });
});

describe('sliderProperty', () => {
  it('sets type to \'slider\' with range', () => {
    const prop = sliderProperty({ text: 'Speed', value: 1, min: 0, max: 10 });
    expect(prop.type).toBe('slider');
    expect(prop.value).toBe(1);
    expect(prop.min).toBe(0);
    expect(prop.max).toBe(10);
  });

  it('converts precision to Wallpaper Engine\'s step field', () => {
    const prop = sliderProperty({
      text: 'S',
      value: 0.5,
      min: 0,
      max: 1,
      fraction: true,
      precision: 3,
    });
    expect(prop.fraction).toBe(true);
    expect(prop.precision).toBe(3);
    expect(prop.step).toBe(0.001);
  });

  it('accepts an explicit step instead of precision', () => {
    const prop = sliderProperty({
      text: 'S',
      value: 0.5,
      min: 0,
      max: 1,
      fraction: true,
      step: 0.05,
    });
    expect(prop.step).toBe(0.05);
    expect(prop.precision).toBeUndefined();
  });

  it('prefers an explicit step over derived precision', () => {
    const prop = sliderProperty({
      text: 'S',
      value: 0.5,
      min: 0,
      max: 1,
      fraction: true,
      precision: 3,
      step: 0.05,
    });
    expect(prop.step).toBe(0.05);
  });

  it.each(['value', 'min', 'max', 'step', 'precision'] as const)(
    'rejects NaN and infinities for %s',
    (field) => {
      for (const invalidValue of [
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
      ]) {
        expect(() => sliderProperty({
          text: 'S',
          value: 0.5,
          min: 0,
          max: 1,
          [field]: invalidValue,
        })).toThrow(TypeError);
      }
    },
  );

  it.each([
    ['a negative precision', { precision: -1 }],
    ['a fractional precision', { precision: 1.5 }],
    ['a zero explicit step', { step: 0 }],
    ['a negative explicit step', { step: -0.1 }],
    ['a precision whose derived step underflows', { precision: 324 }],
  ])('rejects %s', (_description, invalid) => {
    expect(() => sliderProperty({
      text: 'S',
      value: 0.5,
      min: 0,
      max: 1,
      ...invalid,
    })).toThrow(RangeError);
  });
});

describe('property builder runtime discriminants', () => {
  it.each([
    { type: 'bool', builder: boolProperty, options: { text: 'Bool', value: true, type: 'slider' } },
    { type: 'combo', builder: comboProperty, options: { text: 'Combo', value: 'a', options: [], type: 'bool' } },
    { type: 'textinput', builder: textInputProperty, options: { text: 'Text', value: 'a', type: 'bool' } },
    { type: 'file', builder: fileProperty, options: { text: 'File', value: '', type: 'bool' } },
    { type: 'directory', builder: directoryProperty, options: { text: 'Directory', value: '', type: 'bool' } },
    { type: 'group', builder: groupProperty, options: { text: 'Group', type: 'bool' } },
    { type: 'divider', builder: dividerProperty, options: { text: 'Divider', type: 'bool' } },
  ] as const)('keeps the advertised $type type against JavaScript input', ({ builder, options, type }) => {
    expect(builder(options as never).type).toBe(type);
  });

  it('keeps the color type while normalizing JavaScript input', () => {
    expect(colorProperty({ text: 'Color', value: '#ff0000', type: 'bool' } as never))
      .toMatchObject({ type: 'color', value: '1 0 0' });
  });
});

describe('boolProperty', () => {
  it('sets type to \'bool\'', () => {
    const prop = boolProperty({ text: 'Show clock', value: true });
    expect(prop.type).toBe('bool');
    expect(prop.value).toBe(true);
  });
});

describe('comboProperty', () => {
  it('sets type to \'combo\' with options array', () => {
    const prop = comboProperty({
      text: 'Mode',
      value: 'a',
      options: [
        { label: 'Option A', value: 'a' },
        { label: 'Option B', value: 'b' },
      ],
    });
    expect(prop.type).toBe('combo');
    expect(prop.value).toBe('a');
    expect(prop.options).toHaveLength(2);
    expect(prop.options[0]?.value).toBe('a');
    expect(prop.options[1]?.label).toBe('Option B');
  });
});

describe('textInputProperty', () => {
  it('sets type to \'textinput\'', () => {
    const prop = textInputProperty({ text: 'Name', value: 'hello' });
    expect(prop.type).toBe('textinput');
    expect(prop.value).toBe('hello');
  });
});

describe('fileProperty', () => {
  it('sets type to \'file\'', () => {
    const prop = fileProperty({ text: 'Image', value: '' });
    expect(prop.type).toBe('file');
  });

  it('accepts fileType', () => {
    const prop = fileProperty({ text: 'Image', value: '', fileType: 'image' });
    expect(prop.fileType).toBe('image');
  });
});

describe('directoryProperty', () => {
  it('sets type to \'directory\' with mode', () => {
    const prop = directoryProperty({
      text: 'Folder',
      value: '',
      mode: 'fetchall',
    });
    expect(prop.type).toBe('directory');
    expect(prop.mode).toBe('fetchall');
  });

  it('accepts ondemand mode', () => {
    const prop = directoryProperty({
      text: 'Folder',
      value: '',
      mode: 'ondemand',
    });
    expect(prop.mode).toBe('ondemand');
  });
});

describe('groupProperty', () => {
  it('creates Wallpaper Engine\'s native group marker', () => {
    expect(groupProperty({ text: 'Appearance', order: 4 })).toEqual({
      text: 'Appearance',
      order: 4,
      type: 'group',
      value: '',
    });
  });

  it('is omitted from inferred applyUserProperties values', () => {
    const _definitions = {
      appearance: groupProperty({ text: 'Appearance' }),
      enabled: boolProperty({ text: 'Enabled', value: true }),
    };

    expectTypeOf<
      keyof WallpaperUserPropertiesOf<typeof _definitions>
    >().toEqualTypeOf<'enabled'>();

    type Update = Parameters<NonNullable<
      WallpaperPropertyListenerOf<typeof _definitions>['applyUserProperties']
    >>[0];

    expectTypeOf<keyof Update>().toEqualTypeOf<'enabled' | Exclude<keyof DefaultWEPropertyDefinitions, '_d0'>>();
  });
});

describe('dividerProperty', () => {
  it('creates a minimal divider without a label or value', () => {
    const divider = dividerProperty();
    expect(divider).toEqual({ type: 'divider' });
    expectTypeOf(divider).toEqualTypeOf<RootWallpaperDividerProperty>();
    expectTypeOf<WallpaperDividerProperty>().toEqualTypeOf<RootWallpaperDividerProperty>();
    expectTypeOf<PropertyDefinitionToValue<WallpaperDividerProperty>>().toBeNever();
    // @ts-expect-error A divider has no editable value.
    const _invalid: Parameters<typeof dividerProperty>[0] = { value: '' };
  });

  it('preserves optional divider metadata without mutating options', () => {
    const options = { text: 'ui_separator', icon: 'fa-minus', order: 3, index: 5, condition: 'enabled.value' };
    const divider = dividerProperty(options);
    expect(divider).toEqual({ ...options, type: 'divider' });
    expect(options).not.toHaveProperty('type');
    expect(divider).not.toHaveProperty('value');
  });

  it('omits divider keys from both property inference utilities', () => {
    const _definitions = { separator: dividerProperty(), enabled: boolProperty({ text: 'Enabled', value: true }) };
    expectTypeOf<keyof WallpaperUserPropertiesOf<typeof _definitions>>().toEqualTypeOf<'enabled'>();
    type Update = Parameters<NonNullable<WallpaperPropertyListenerOf<typeof _definitions>['applyUserProperties']>>[0];
    expectTypeOf<'separator'>().not.toExtend<keyof Update>();
  });
});

describe('wallpaper property listener', () => {
  it('types user-property updates as partial records', () => {
    type ApplyUserProperties = NonNullable<
      WallpaperPropertyListener['applyUserProperties']
    >;

    expectTypeOf<Parameters<ApplyUserProperties>[0]>()
      .toEqualTypeOf<Partial<WallpaperUserProperties>>();
  });
});

// ---------------------------------------------------------------------------
// Vite plugin — generateBundle output
// ---------------------------------------------------------------------------

interface GenerateBundlePlugin {
  generateBundle?: unknown;
}

type GenerateBundleHook = (
  this: { emitFile: (file: unknown) => void },
  outputOptions: unknown,
  bundle: TestOutputBundle,
) => void;

type TestOutputBundle = Record<
  string,
  | { type: 'chunk'; fileName: string; code: string }
  | { type: 'asset'; fileName: string; source: string | Uint8Array }
>;

function runGenerateBundle(
  plugin: GenerateBundlePlugin,
  bundle: TestOutputBundle = {},
) {
  const outputBundle: TestOutputBundle = {
    'index.html': {
      type: 'asset',
      fileName: 'index.html',
      source: '<main>Wallpaper</main>',
    },
    ...bundle,
  };
  const emitted: { fileName: string; source: string | Uint8Array }[] = [];

  (plugin.generateBundle as any).call(
    {
      emitFile: (file: { fileName: string; source: string | Uint8Array }) => {
        emitted.push(file);
      },
    },
    {},
    outputBundle,
  );
  const projectFile = emitted.find(file => file.fileName === 'project.json');
  if (!projectFile || typeof projectFile.source !== 'string')
    throw new Error('emitFile was not called');
  return {
    emitted,
    fileName: projectFile.fileName,
    source: projectFile.source,
    project: JSON.parse(projectFile.source),
  };
}

function deferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
} {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

describe('wallpaperEnginePlugin', () => {
  beforeEach(() => {
    mkdirMock.mockClear();
    readFileMock.mockClear();
    realpathMock.mockClear();
    realpathMock.mockImplementation(async (filePath: string) => filePath);
    statMock.mockClear();
    unwatchFileMock.mockClear();
    watchFileMock.mockClear();
    writeFileMock.mockClear();
  });

  it('emits a file named project.json', () => {
    const { fileName } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T' }),
    );
    expect(fileName).toBe('project.json');
  });

  it('sets required top-level fields', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'My Wallpaper' }),
    );
    expect(project.title).toBe('My Wallpaper');
    expect(project.type).toBe('web');
    expect(project.file).toBe('index.html');
  });

  it('respects a custom file option', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T', file: 'main.html' }),
      {
        'main.html': {
          type: 'asset',
          fileName: 'main.html',
          source: '<main>Wallpaper</main>',
        },
      },
    );
    expect(project.file).toBe('main.html');
  });

  it('emits a configured scheme color as an index-free special property', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T', schemeColor: '#5994ff' }),
    );

    expect(project.general).toEqual({
      properties: {
        schemecolor: {
          order: 0,
          text: 'ui_browse_properties_scheme_color',
          type: 'color',
          value: '0.34902 0.580392 1',
        },
      },
    });
  });

  it('re-exports the metadata type from both public entries', () => {
    expectTypeOf<RootWallpaperProjectMetadata>()
      .toEqualTypeOf<WallpaperProjectMetadata>();
  });

  it('serializes every author metadata field without interpreting values', () => {
    const metadata: WallpaperProjectMetadata = {
      description: '',
      preview: 'images/preview.png',
      tags: [],
      contentrating: 'opaque-content-rating',
      ratingsex: 'opaque-sex-rating',
      ratingviolence: 'opaque-violence-rating',
      visibility: 'opaque-visibility',
    };
    const { project, source } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T', metadata }),
    );

    expect(project).toEqual({
      ...metadata,
      file: 'index.html',
      title: 'T',
      type: 'web',
      general: { properties: {} },
    });
    expect(source).toBe(JSON.stringify(project));
  });

  it('syncs editor state before merging file, options, and generated core', async () => {
    readFileMock
      .mockResolvedValueOnce(JSON.stringify({
        file: 'old.html',
        title: 'Old',
        type: 'scene',
        general: {
          properties: {
            schemecolor: {
              order: 0,
              text: 'ui_browse_properties_scheme_color',
              type: 'color',
              value: '0 0 0',
            },
          },
        },
        description: 'previous',
        visibility: 'previous-visibility',
        workshopid: 'previous-id',
        version: 7,
        approved: false,
        futureNumber: 0,
      }))
      .mockResolvedValueOnce(JSON.stringify({
        file: 'file.html',
        title: 'File',
        type: 'video',
        general: { staleFile: true },
        description: 'file',
        workshopid: 'file-id',
        futureString: '',
      }));
    const plugin = wallpaperEnginePlugin({
      title: 'Generated',
      file: 'generated.html',
      metadataFile: 'metadata.json',
      metadata: {
        description: 'option',
        tags: [],
        visibility: undefined,
      },
      properties: {
        enabled: boolProperty({ text: 'Enabled', value: true }),
      },
      schemeColor: '#5994ff',
    });
    if (typeof plugin.configResolved !== 'function')
      throw new TypeError('configResolved hook is not callable');
    await plugin.configResolved.call({} as never, {
      command: 'build',
      root: '/wallpaper',
      publicDir: '',
      build: {
        outDir: 'dist',
        rollupOptions: {},
        write: true,
      },
    } as never);

    const { project } = runGenerateBundle(plugin, {
      'generated.html': {
        type: 'asset',
        fileName: 'generated.html',
        source: '<main>Wallpaper</main>',
      },
    });
    expect(project).toEqual({
      description: 'option',
      visibility: 'previous-visibility',
      workshopid: 'previous-id',
      version: 7,
      approved: false,
      futureNumber: 0,
      futureString: '',
      tags: [],
      file: 'generated.html',
      title: 'Generated',
      type: 'web',
      general: {
        properties: {
          enabled: {
            index: 0,
            order: 0,
            text: 'Enabled',
            type: 'bool',
            value: true,
          },
          schemecolor: {
            order: 0,
            text: 'ui_browse_properties_scheme_color',
            type: 'color',
            value: '0.34902 0.580392 1',
          },
        },
      },
    });
  });

  it('keeps the existing output when optional preservation sources are absent', async () => {
    readFileMock.mockRejectedValueOnce(
      Object.assign(new Error('missing'), { code: 'ENOENT' }),
    );
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (typeof plugin.configResolved !== 'function')
      throw new TypeError('configResolved hook is not callable');
    await plugin.configResolved.call({} as never, {
      command: 'build',
      root: '/wallpaper',
      publicDir: '',
      build: {
        outDir: 'dist',
        rollupOptions: {},
        write: true,
      },
    } as never);

    const { source } = runGenerateBundle(plugin);
    expect(source).toBe(
      '{"file":"index.html","title":"T","type":"web","general":{"properties":{}}}',
    );
  });

  it('emits public previews when Vite public copying is disabled', async () => {
    const preview = new Uint8Array([137, 80, 78, 71]);
    readFileMock.mockClear();
    statMock.mockClear();
    readFileMock
      .mockRejectedValueOnce(Object.assign(new Error('missing'), { code: 'ENOENT' }))
      .mockResolvedValueOnce(preview as never);
    statMock.mockResolvedValue({ isFile: () => true });
    const plugin = wallpaperEnginePlugin({
      title: 'T',
      metadata: { preview: 'images/preview.png' },
    });
    if (typeof plugin.configResolved !== 'function')
      throw new TypeError('configResolved hook is not callable');
    await plugin.configResolved.call({} as never, {
      command: 'build',
      root: '/wallpaper',
      publicDir: 'public',
      build: {
        copyPublicDir: false,
        outDir: 'dist',
        rollupOptions: {},
        write: true,
      },
    } as never);

    const { emitted } = runGenerateBundle(plugin);
    expect(emitted.find(file => file.fileName === 'images/preview.png'))
      .toMatchObject({ source: preview });
  });

  it('rejects metadata junctions into the output before changing either file', async () => {
    realpathMock.mockImplementation(async (filePath: string) => {
      if (filePath.replaceAll('\\', '/').endsWith('/metadata-link.json'))
        return join(dirname(filePath), 'dist', 'metadata.json');
      return filePath;
    });
    const plugin = wallpaperEnginePlugin({
      title: 'T',
      metadataFile: 'metadata-link.json',
    });
    if (typeof plugin.configResolved !== 'function')
      throw new TypeError('configResolved hook is not callable');

    await expect(plugin.configResolved.call({} as never, {
      command: 'build',
      root: '/wallpaper',
      publicDir: '',
      build: { outDir: 'dist', rollupOptions: {}, write: true },
    } as never)).rejects.toThrow(/must be outside Vite build\.outDir/);

    expect(readFileMock).not.toHaveBeenCalled();
    expect(writeFileMock).not.toHaveBeenCalled();
  });

  it('refreshes preserved editor metadata before a watch rebuild cleanup', async () => {
    readFileMock
      .mockResolvedValueOnce(JSON.stringify({ description: 'first' }))
      .mockResolvedValueOnce(JSON.stringify({ description: 'updated' }));
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (
      typeof plugin.configResolved !== 'function'
      || typeof plugin.watchChange !== 'function'
    ) {
      throw new TypeError('plugin lifecycle hooks are not callable');
    }
    await plugin.configResolved.call({} as never, {
      command: 'build',
      root: '/wallpaper',
      publicDir: '',
      build: { outDir: 'dist', rollupOptions: {}, watch: {}, write: true },
    } as never);

    await plugin.watchChange.call({} as never, '/wallpaper/src/main.ts', {
      event: 'update',
    } as never);

    expect(runGenerateBundle(plugin).project.description).toBe('updated');
  });

  it('serializes batched watch preservation captures', async () => {
    readFileMock.mockResolvedValueOnce(JSON.stringify({ description: 'initial' }));
    const firstRead = deferred<string>();
    const secondRead = deferred<string>();
    readFileMock
      .mockImplementationOnce(() => firstRead.promise)
      .mockImplementationOnce(() => secondRead.promise);
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (
      typeof plugin.configResolved !== 'function'
      || typeof plugin.watchChange !== 'function'
    ) {
      throw new TypeError('plugin lifecycle hooks are not callable');
    }
    await plugin.configResolved.call({} as never, {
      command: 'build',
      root: '/wallpaper',
      publicDir: '',
      build: { outDir: 'dist', rollupOptions: {}, watch: {}, write: true },
    } as never);

    const firstCapture = plugin.watchChange.call(
      {} as never,
      '/wallpaper/src/first.ts',
      { event: 'update' } as never,
    );
    const secondCapture = plugin.watchChange.call(
      {} as never,
      '/wallpaper/src/second.ts',
      { event: 'update' } as never,
    );
    await vi.waitFor(() => expect(readFileMock).toHaveBeenCalledTimes(2));

    firstRead.resolve(JSON.stringify({ description: 'stale' }));
    await vi.waitFor(() => expect(readFileMock).toHaveBeenCalledTimes(3));
    secondRead.resolve(JSON.stringify({ description: 'latest' }));
    await Promise.all([firstCapture, secondCapture]);

    expect(runGenerateBundle(plugin).project.description).toBe('latest');
  });

  it('rejects a failed watch capture without blocking the next capture', async () => {
    readFileMock
      .mockResolvedValueOnce(JSON.stringify({ description: 'initial' }))
      .mockRejectedValueOnce(new Error('unreadable'))
      .mockResolvedValueOnce(JSON.stringify({ description: 'recovered' }));
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (
      typeof plugin.configResolved !== 'function'
      || typeof plugin.watchChange !== 'function'
    ) {
      throw new TypeError('plugin lifecycle hooks are not callable');
    }
    await plugin.configResolved.call({} as never, {
      command: 'build',
      root: '/wallpaper',
      publicDir: '',
      build: { outDir: 'dist', rollupOptions: {}, watch: {}, write: true },
    } as never);

    await expect(plugin.watchChange.call(
      {} as never,
      '/wallpaper/src/failed.ts',
      { event: 'update' } as never,
    )).rejects.toThrow('unreadable');
    await plugin.watchChange.call(
      {} as never,
      '/wallpaper/src/recovered.ts',
      { event: 'update' } as never,
    );

    expect(runGenerateBundle(plugin).project.description).toBe('recovered');
  });

  it('minifies project.json by default for builds', () => {
    const { source } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T' }),
    );

    expect(source).toBe(
      '{"file":"index.html","title":"T","type":"web","general":{"properties":{}}}',
    );
  });

  it('pretty-prints project.json when minification is disabled', () => {
    const { source } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T', minify: false }),
    );

    expect(source).toContain('\n\t"file": "index.html"');
  });

  it('defaults to pretty output during development', () => {
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (typeof plugin.configResolved !== 'function') {
      throw new TypeError('configResolved hook is not callable');
    }
    plugin.configResolved.call({} as never, { command: 'serve' } as never);

    const { source } = runGenerateBundle(plugin);
    expect(source).toContain('\n\t"file": "index.html"');
  });

  it('nests supportsaudioprocessing under general when enabled', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T', supportsAudioProcessing: true }),
    );
    expect(project.general).toEqual({
      properties: {},
      supportsaudioprocessing: true,
    });
    expect(project.supportsaudioprocessing).toBeUndefined();
  });

  it.each([
    [
      'window property',
      'window.wallpaperRegisterAudioListener(() => undefined);',
    ],
    [
      'globalThis property',
      'globalThis.wallpaperRegisterAudioListener(() => undefined);',
    ],
    ['bare global', 'wallpaperRegisterAudioListener(() => undefined);'],
    [
      'computed window property',
      'window["wallpaperRegisterAudioListener"](() => undefined);',
    ],
  ])('detects a %s call in an emitted chunk', (_name, code) => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T' }),
      {
        'assets/index.js': {
          type: 'chunk',
          fileName: 'assets/index.js',
          code,
        },
      },
    );

    expect(project.general).toEqual({
      properties: {},
      supportsaudioprocessing: true,
    });
  });

  it('detects a listener call in an emitted script asset', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T' }),
      {
        'audio.js': {
          type: 'asset',
          fileName: 'audio.js',
          source: new TextEncoder().encode(
            'window.wallpaperRegisterAudioListener(() => undefined);',
          ),
        },
      },
    );

    expect(project.general).toEqual({
      properties: {},
      supportsaudioprocessing: true,
    });
  });

  it('allows automatic audio processing detection to be disabled', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({
        title: 'T',
        supportsAudioProcessing: false,
      }),
      {
        'assets/index.js': {
          type: 'chunk',
          fileName: 'assets/index.js',
          code: 'window.wallpaperRegisterAudioListener(() => undefined);',
        },
      },
    );

    expect(project.general).toEqual({ properties: {} });
  });

  it('omits supportsaudioprocessing when not set', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T' }),
    );
    expect(project.general?.supportsaudioprocessing).toBeUndefined();
    expect(project.supportsaudioprocessing).toBeUndefined();
  });

  it('emits an empty properties record when no properties are configured', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({ title: 'T' }),
    );
    expect(project.general).toEqual({ properties: {} });
  });

  it('emits derived and explicit slider steps in project.json', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({
        title: 'T',
        properties: {
          precise: sliderProperty({
            text: 'Precise',
            value: 0.5,
            min: 0,
            max: 1,
            fraction: true,
            precision: 3,
          }),
          stepped: sliderProperty({
            text: 'Stepped',
            value: 0.5,
            min: 0,
            max: 1,
            fraction: true,
            step: 0.05,
          }),
        },
      }),
    );
    expect(project.general.properties.precise.precision).toBe(3);
    expect(project.general.properties.precise.step).toBe(0.001);
    expect(project.general.properties.precise.steps).toBeUndefined();
    expect(project.general.properties.stepped.step).toBe(0.05);
  });

  it.each([
    ['slider value', { type: 'slider', text: 'Raw', value: Number.NaN, min: 0, max: 1 }, 'value'],
    ['slider max', { type: 'slider', text: 'Raw', value: 0, min: 0, max: Number.POSITIVE_INFINITY }, 'max'],
    ['slider precision', { type: 'slider', text: 'Raw', value: 0, min: 0, max: 1, precision: Number.NEGATIVE_INFINITY }, 'precision'],
    ['boolean order', { type: 'bool', text: 'Raw', value: true, order: Number.NaN }, 'order'],
  ])('rejects a non-finite raw %s before emitting project assets', (_description, rawProperty, field) => {
    const plugin = wallpaperEnginePlugin({
      title: 'T',
      properties: { raw: rawProperty } as Record<string, WallpaperPropertyDefinition>,
    });
    const emitted: unknown[] = [];

    const generateBundle = plugin.generateBundle as GenerateBundleHook;
    expect(() => generateBundle.call(
      { emitFile: (file: unknown) => emitted.push(file) },
      {},
      {
        'index.html': {
          type: 'asset',
          fileName: 'index.html',
          source: '<main>Wallpaper</main>',
        },
      },
    )).toThrow(new TypeError(`project.json field "${field}" must be a finite number.`));
    expect(emitted).toEqual([]);
  });

  it('emits raw finite zero values without changing them', () => {
    const { project } = runGenerateBundle(wallpaperEnginePlugin({
      title: 'T',
      properties: {
        raw: {
          type: 'slider',
          text: 'Raw',
          value: 0,
          min: 0,
          max: 0,
          precision: 0,
          order: 0,
        },
      },
    }));

    expect(project.general.properties.raw).toMatchObject({
      value: 0,
      min: 0,
      max: 0,
      precision: 0,
      order: 0,
    });
  });

  it('emits normalized Color.js values in project.json', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({
        title: 'T',
        properties: {
          hex: colorProperty({ text: 'Hex', value: '#ff8000' }),
          hsl: colorProperty({
            text: 'HSL',
            value: 'hsl(120 100% 50%)',
          }),
          wideGamut: colorProperty({
            text: 'P3',
            value: 'color(display-p3 0 1 0)',
          }),
        },
      }),
    );

    expect(project.general.properties.hex.value).toBe('1 0.501961 0');
    expect(project.general.properties.hsl.value).toBe('0 1 0');
    const wideGamut = project.general.properties.wideGamut.value
      .split(' ')
      .map(Number);
    expect(
      wideGamut.every(
        (channel: number) => channel >= 0 && channel <= 1,
      ),
    ).toBe(true);
  });

  it('emits native group markers in project.json', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({
        title: 'T',
        properties: {
          appearance: groupProperty({ text: 'Appearance' }),
          enabled: boolProperty({ text: 'Enabled', value: true }),
        },
      }),
    );
    expect(project.general.properties.appearance).toEqual({
      index: 0,
      order: 0,
      text: 'Appearance',
      type: 'group',
      value: '',
    });
    expect(project.general.properties.enabled.index).toBe(1);
    expect(project.general.properties.enabled.order).toBe(1);
  });

  it('emits divider definitions without inventing labels or runtime values', () => {
    const { project } = runGenerateBundle(wallpaperEnginePlugin({
      title: 'Dividers',
      properties: {
        plain: dividerProperty(),
        labeled: dividerProperty({ text: 'ui_separator', icon: 'fa-minus', order: 5, condition: 'enabled.value' }),
        enabled: boolProperty({ text: 'Enabled', value: true }),
      },
    }));
    expect(project.general.properties.plain).toEqual({ type: 'divider', index: 0, order: 0 });
    expect(project.general.properties.labeled).toEqual({
      type: 'divider',
      text: 'ui_separator',
      icon: 'fa-minus',
      order: 5,
      index: 1,
      condition: 'enabled.value',
    });
    expect(project.general.properties.enabled.index).toBe(2);
  });

  it('auto-assigns index and order to properties', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({
        title: 'T',
        properties: {
          first: colorProperty({ text: 'A', value: '0 0 0' }),
          second: sliderProperty({ text: 'B', value: 1, min: 0, max: 10 }),
        },
      }),
    );
    expect(project.general.properties.first.index).toBe(0);
    expect(project.general.properties.first.order).toBe(0);
    expect(project.general.properties.second.index).toBe(1);
    expect(project.general.properties.second.order).toBe(1);
  });

  it.each([
    { name: 'single class', icon: 'fa-palette' },
    { name: 'class list', icon: 'fa-palette fa-spin' },
    { name: 'empty string', icon: '' },
    { name: 'omitted field', icon: undefined },
  ])('preserves icon metadata through every builder and project emission for $name', ({ icon }) => {
    const common = { text: 'Property', ...(icon === undefined ? {} : { icon }) } satisfies Pick<WallpaperPropertyDefinition, 'text' | 'icon'>;
    const properties = {
      color: colorProperty({ ...common, value: '#ff0000' }),
      slider: sliderProperty({ ...common, value: 1, min: 0, max: 10, precision: 2 }),
      bool: boolProperty({ ...common, value: true }),
      combo: comboProperty({ ...common, value: 'a', options: [{ label: 'A', value: 'a' }] }),
      text: textInputProperty({ ...common, value: 'Hello' }),
      file: fileProperty({ ...common, value: '' }),
      directory: directoryProperty({ ...common, value: '', mode: 'ondemand' }),
      divider: dividerProperty(common),
      group: groupProperty(common),
    };
    expectTypeOf<WallpaperPropertyDefinition['icon']>().toEqualTypeOf<string | undefined>();
    // @ts-expect-error The native icon field is a CSS class string, not a numeric icon ID.
    const _invalidIcon: WallpaperPropertyDefinition['icon'] = 42;
    const { project } = runGenerateBundle(wallpaperEnginePlugin({ title: 'Icons', properties }));

    for (const [key, property] of Object.entries(properties)) {
      expect(property.icon).toBe(icon);
      if (icon === undefined) {
        expect(property).not.toHaveProperty('icon');
        expect(project.general.properties[key]).not.toHaveProperty('icon');
      }
      else {
        expect(project.general.properties[key]).toHaveProperty('icon', icon);
      }
    }
    expect(project.general.properties.color.value).toBe('1 0 0');
    expect(project.general.properties.slider.step).toBe(0.01);
    expect(project.general.properties.group.value).toBe('');
  });

  it('preserves explicit index / order on properties', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({
        title: 'T',
        properties: {
          a: colorProperty({ text: 'A', value: '0 0 0', index: 99, order: 42 }),
        },
      }),
    );
    // assignIndices spreads { index: i, order: i, ...prop }, so prop's values win
    expect(project.general.properties.a.index).toBe(99);
    expect(project.general.properties.a.order).toBe(42);
  });

  it('includes localization in the general block', () => {
    const { project } = runGenerateBundle(
      wallpaperEnginePlugin({
        title: 'T',
        localization: { 'en-us': { ui_foo: 'Foo' } },
      }),
    );
    expect(project.general.localization['en-us'].ui_foo).toBe('Foo');
  });

  it('outputs valid JSON', () => {
    const { source } = runGenerateBundle(
      wallpaperEnginePlugin({
        title: 'T',
        properties: { c: colorProperty({ text: 'C', value: '0 0 0' }) },
      }),
    );

    expect(() => JSON.parse(source)).not.toThrow();
  });

  it('rejects metadata that serializes the generated project as undefined', () => {
    const metadata = {
      toJSON: () => undefined,
    } as unknown as WallpaperProjectMetadata;

    expect(() => runGenerateBundle(wallpaperEnginePlugin({
      title: 'Unserializable metadata',
      metadata,
    }))).toThrow('project.json could not be serialized');
  });
});

describe('wallpaperEnginePlugin devtools hooks', () => {
  beforeEach(() => {
    readFileMock.mockClear();
    unwatchFileMock.mockClear();
    watchFileMock.mockClear();
  });

  it('only injects the devtools module while Vite is serving', async () => {
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (typeof plugin.configResolved !== 'function') {
      throw new TypeError('configResolved hook is not callable');
    }
    if (typeof plugin.transformIndexHtml !== 'function') {
      throw new TypeError('transformIndexHtml hook is not callable');
    }

    readFileMock.mockRejectedValueOnce(
      Object.assign(new Error('missing'), { code: 'ENOENT' }),
    );
    await plugin.configResolved.call({} as never, {
      command: 'build',
      root: '/wallpaper',
      publicDir: '',
      build: {
        outDir: 'dist',
        rollupOptions: {},
        write: true,
      },
    } as never);
    expect(
      plugin.transformIndexHtml.call({} as never, '', {} as never),
    ).toBeUndefined();

    plugin.configResolved.call({} as never, { command: 'serve' } as never);
    expect(
      plugin.transformIndexHtml.call({} as never, '', {} as never),
    ).toEqual([
      {
        tag: 'script',
        attrs: {
          type: 'module',
          src: '/@id/virtual:wallpaper-engine/devtools',
        },
        injectTo: 'head-prepend',
      },
    ]);
  });

  it('never injects devtools or creates a project link when explicitly disabled during serve', async () => {
    // importActual bypasses this suite's fs mock to inspect the real temp path.
    const { lstat, mkdir, mkdtemp, rm } = await vi.importActual<
      typeof import('node:fs/promises')
    >('node:fs/promises');
    const root = await mkdtemp(join(tmpdir(), 'wallpaper-engine-serve-'));
    const projectsDirectory = join(root, 'myprojects');
    const linkPath = join(projectsDirectory, 'wallpaper');
    await mkdir(projectsDirectory);

    try {
      const plugin = wallpaperEnginePlugin({
        title: 'T',
        devtools: false,
        projectLink: { name: 'wallpaper', projectsDirectory },
      });
      if (
        typeof plugin.configResolved !== 'function'
        || typeof plugin.transformIndexHtml !== 'function'
      ) {
        throw new TypeError('plugin hooks are not callable');
      }

      const result = plugin.configResolved.call(
        {} as never,
        { command: 'serve' } as never,
      );

      expect(result).toBeUndefined();
      expect(
        plugin.transformIndexHtml.call({} as never, '', {} as never),
      ).toBeUndefined();
      await expect(lstat(linkPath)).rejects.toMatchObject({ code: 'ENOENT' });
    }
    finally {
      await rm(root, { force: true, recursive: true });
    }
  });

  it('resolves its runtime and frontend virtual module ids only while serving', () => {
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (typeof plugin.resolveId !== 'function') {
      throw new TypeError('resolveId hook is not callable');
    }

    expect(
      plugin.resolveId.call(
        {} as never,
        'virtual:wallpaper-engine/devtools',
        undefined,
        {} as never,
      ),
    ).toBeNull();
    if (typeof plugin.configResolved !== 'function')
      throw new TypeError('configResolved hook is not callable');
    plugin.configResolved.call({} as never, { command: 'serve' } as never);

    expect(
      plugin.resolveId.call(
        {} as never,
        'virtual:wallpaper-engine/devtools',
        undefined,
        {} as never,
      ),
    ).toBe('\0virtual:wallpaper-engine/devtools');
    expect(
      plugin.resolveId.call(
        {} as never,
        'virtual:wallpaper-engine/devtools-frontend',
        undefined,
        {} as never,
      ),
    ).toBe('\0virtual:wallpaper-engine/devtools-frontend');
    expect(
      plugin.resolveId.call({} as never, 'other', undefined, {} as never),
    ).toBeNull();
  });

  it('keeps experimental general properties in development only', async () => {
    const experimentalGeneralProperties = { apprules: null, plugins: { example: { enabled: true, option: '</script>' } } };
    const plugin = wallpaperEnginePlugin({ title: 'Preview', devtools: { experimentalGeneralProperties } });
    expect(runGenerateBundle(plugin).project).toEqual(runGenerateBundle(wallpaperEnginePlugin({ title: 'Preview' })).project);
    if (typeof plugin.load !== 'function' || typeof plugin.configResolved !== 'function')
      throw new TypeError('Expected callable devtools hooks');
    plugin.configResolved.call({} as never, { command: 'serve' } as never);
    for (const id of ['\0virtual:wallpaper-engine/devtools', '\0virtual:wallpaper-engine/devtools-frontend']) {
      const code = await plugin.load.call({} as never, id, {} as never);
      if (typeof code !== 'string')
        throw new TypeError('Expected devtools JavaScript');
      expect(code).not.toContain('</script>');
      const window = { __WE_DEVTOOLS_CONFIG__: {} };
      runInNewContext(code, { window });
      expect(window.__WE_DEVTOOLS_CONFIG__).toMatchObject({ experimentalGeneralProperties });
    }
  });

  it('rejects untyped experimental settings before injecting the client', async () => {
    const plugin = wallpaperEnginePlugin({
      title: 'Invalid',
      // @ts-expect-error The standard FPS control is separate.
      devtools: { experimentalGeneralProperties: { fps: 1 } },
    });
    if (typeof plugin.load !== 'function' || typeof plugin.configResolved !== 'function')
      throw new TypeError('Expected callable devtools hooks');
    plugin.configResolved.call({} as never, { command: 'serve' } as never);
    await expect(plugin.load.call({} as never, '\0virtual:wallpaper-engine/devtools', {} as never)).rejects.toThrow('fps');
  });

  it.each([
    { name: 'automatic audio', supportsAudioProcessing: undefined, expected: true },
    { name: 'enabled audio', supportsAudioProcessing: true, expected: true },
    { name: 'disabled audio', supportsAudioProcessing: false, expected: false },
  ])('injects built-in settings into both devtools roles for $name', async ({ supportsAudioProcessing, expected }) => {
    const plugin = wallpaperEnginePlugin({
      title: 'Built-ins',
      schemeColor: '#ff0000',
      supportsAudioProcessing,
      devtools: { language: 'sv-se', screensaver: true },
    });
    if (typeof plugin.load !== 'function' || typeof plugin.configResolved !== 'function')
      throw new TypeError('Expected callable devtools hooks');
    plugin.configResolved.call({} as never, { command: 'serve' } as never);
    for (const id of ['\0virtual:wallpaper-engine/devtools', '\0virtual:wallpaper-engine/devtools-frontend']) {
      const code = await plugin.load.call({} as never, id, {} as never);
      if (typeof code !== 'string')
        throw new TypeError('Expected devtools JavaScript');
      const window = { __WE_DEVTOOLS_CONFIG__: { properties: {}, supportsAudioProcessing: false } };
      runInNewContext(code, { window });
      expect(window.__WE_DEVTOOLS_CONFIG__.supportsAudioProcessing).toBe(expected);
      expect(window.__WE_DEVTOOLS_CONFIG__).toMatchObject({ language: 'sv-se', screensaver: true });
      expect(window.__WE_DEVTOOLS_CONFIG__.properties).toEqual({
        schemecolor: {
          type: 'color',
          text: 'ui_browse_properties_scheme_color',
          value: '1 0 0',
          order: 0,
        },
      });
    }
  });

  it('loads injected config and caches the bundled devtools client', async () => {
    const plugin = wallpaperEnginePlugin({
      title: 'Configured',
      properties: {
        mode: comboProperty({
          text: 'Mode',
          value: 'a',
          options: [{ label: 'A', value: 'a' }],
        }),
      },
      localization: { 'en-us': { ui_mode: 'Mode' } },
    });
    if (typeof plugin.load !== 'function') {
      throw new TypeError('load hook is not callable');
    }
    if (typeof plugin.configResolved !== 'function') {
      throw new TypeError('configResolved hook is not callable');
    }
    plugin.configResolved.call({} as never, { command: 'serve' } as never);

    expect(
      await plugin.load.call({} as never, 'unrelated', {} as never),
    ).toBeNull();
    const [first, second, frontend] = await Promise.all([
      plugin.load.call(
        {} as never,
        '\0virtual:wallpaper-engine/devtools',
        {} as never,
      ),
      plugin.load.call(
        {} as never,
        '\0virtual:wallpaper-engine/devtools',
        {} as never,
      ),
      plugin.load.call(
        {} as never,
        '\0virtual:wallpaper-engine/devtools-frontend',
        {} as never,
      ),
    ]);

    expect(first).toContain('window.__WE_DEVTOOLS_ROLE__ = \'runtime\';');
    expect(first).toContain('window.__WE_DEVTOOLS_FRONTEND_URL__ = "/__wallpaper-engine-devtools__/";');
    expect(first).toContain('window.__WE_DEVTOOLS_CONFIG__ = JSON.parse(');
    expect(first).not.toContain('__WE_DEV_FILES_TOKEN__');
    expect(first).toContain('\\\"mode\\\":{');
    expect(first).toContain('globalThis.__DEVTOOLS_CLIENT_LOADED__ = true;');
    expect(second).toBe(first);
    expect(frontend).toContain('window.__WE_DEVTOOLS_ROLE__ = \'frontend\';');
    expect(frontend).toContain('window.__WE_DEVTOOLS_CONFIG__ = JSON.parse(');
    expect(readFileMock).toHaveBeenCalledOnce();
  });

  it('serves a base-aware frontend route for GET and HEAD only', async () => {
    const use = vi.fn();
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (
      typeof plugin.configResolved !== 'function'
      || typeof plugin.configureServer !== 'function'
    ) {
      throw new TypeError('plugin hooks are not callable');
    }
    plugin.configResolved.call({} as never, {
      base: '/wallpaper/',
      command: 'serve',
    } as never);
    plugin.configureServer.call({} as never, {
      httpServer: { once: vi.fn() },
      middlewares: { use },
      moduleGraph: { getModuleById: vi.fn(), invalidateModule: vi.fn() },
      ws: { send: vi.fn() },
    } as never);
    await vi.waitFor(() => expect(use).toHaveBeenCalledOnce());
    const middleware = use.mock.calls[0]?.[0] as (
      request: { method?: string; url?: string },
      response: { end: ReturnType<typeof vi.fn>; setHeader: ReturnType<typeof vi.fn>; statusCode: number },
      next: ReturnType<typeof vi.fn>,
    ) => void;
    const response = { end: vi.fn(), setHeader: vi.fn(), statusCode: 0 };
    const next = vi.fn();

    middleware({ method: 'GET', url: '/wallpaper/__wallpaper-engine-devtools__/?ignored=yes' }, response, next);
    expect(response.statusCode).toBe(200);
    expect(response.setHeader).toHaveBeenCalledWith('Content-Type', 'text/html; charset=utf-8');
    expect(response.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(response.end).toHaveBeenCalledWith(expect.stringContaining('<title>Wallpaper Engine Devtools</title>'));
    expect(response.end).toHaveBeenCalledWith(expect.stringContaining('src="/wallpaper/@id/virtual:wallpaper-engine/devtools-frontend"'));

    const headResponse = { end: vi.fn(), setHeader: vi.fn(), statusCode: 0 };
    middleware({ method: 'HEAD', url: '/wallpaper/__wallpaper-engine-devtools__/' }, headResponse, vi.fn());
    expect(headResponse.statusCode).toBe(200);
    expect(headResponse.end).toHaveBeenCalledWith(undefined);

    middleware({ method: 'GET', url: '/wallpaper/__wallpaper-engine-devtools__/extra' }, response, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('encodes devtools configuration before placing it in a module', async () => {
    const plugin = wallpaperEnginePlugin({ title: '</script><script>broken()</script>' });
    if (
      typeof plugin.configResolved !== 'function'
      || typeof plugin.load !== 'function'
    ) {
      throw new TypeError('plugin hooks are not callable');
    }
    plugin.configResolved.call({} as never, { command: 'serve' } as never);

    const module = await plugin.load.call(
      {} as never,
      '\0virtual:wallpaper-engine/devtools',
      {} as never,
    );

    expect(module).toContain('JSON.parse(');
    expect(module).not.toContain('</script>');
  });

  it('rejects non-finite raw devtools configuration values', async () => {
    const plugin = wallpaperEnginePlugin({
      title: 'T',
      properties: {
        raw: { type: 'bool', text: 'Raw', value: true, order: Number.NaN },
      } as Record<string, WallpaperPropertyDefinition>,
    });
    if (typeof plugin.configResolved !== 'function' || typeof plugin.load !== 'function')
      throw new TypeError('plugin hooks are not callable');
    plugin.configResolved.call({} as never, { command: 'serve' } as never);

    await expect(plugin.load.call(
      {} as never,
      '\0virtual:wallpaper-engine/devtools',
      {} as never,
    ))
      .rejects
      .toThrow('project.json field "order" must be a finite number.');
  });

  it('preserves a __proto__ property as devtools configuration data', async () => {
    const properties = Object.create(null) as Record<string, WallpaperPropertyDefinition>;
    Object.defineProperty(properties, '__proto__', {
      configurable: true,
      enumerable: true,
      value: { type: 'bool', text: 'Prototype', value: true },
    });
    const plugin = wallpaperEnginePlugin({
      title: 'T',
      properties,
    });
    if (typeof plugin.configResolved !== 'function' || typeof plugin.load !== 'function')
      throw new TypeError('plugin hooks are not callable');
    plugin.configResolved.call({} as never, { command: 'serve' } as never);
    const code = await plugin.load.call({} as never, '\0virtual:wallpaper-engine/devtools', {} as never);
    if (typeof code !== 'string')
      throw new TypeError('Expected devtools JavaScript');
    const window = {} as { __WE_DEVTOOLS_CONFIG__?: { properties: object } };
    runInNewContext(code, { window, globalThis: {} });

    expect(Object.hasOwn(window.__WE_DEVTOOLS_CONFIG__?.properties ?? {}, '__proto__')).toBe(true);
  });

  it('rejects a schemeColor that conflicts with an explicit schemecolor property', async () => {
    const plugin = wallpaperEnginePlugin({
      title: 'T',
      schemeColor: '#ff0000',
      properties: { schemecolor: boolProperty({ text: 'Conflict', value: true }) },
    });
    expect(() => runGenerateBundle(plugin)).toThrow(/schemeColor cannot be used/);
    if (typeof plugin.configResolved !== 'function' || typeof plugin.load !== 'function')
      throw new TypeError('plugin hooks are not callable');
    plugin.configResolved.call({} as never, { command: 'serve' } as never);
    await expect(plugin.load.call(
      {} as never,
      '\0virtual:wallpaper-engine/devtools',
      {} as never,
    ))
      .rejects
      .toThrow(/schemeColor cannot be used/);
  });

  it('watches the bundled client, invalidates its module, and reloads the page', async () => {
    let onClientChange: (() => void) | undefined;
    let onServerClose: (() => void) | undefined;
    watchFileMock.mockImplementation((_path, _options, callback) => {
      onClientChange = callback;
    });
    const invalidateModule = vi.fn();
    const send = vi.fn();
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (
      typeof plugin.configureServer !== 'function'
      || typeof plugin.configResolved !== 'function'
    ) {
      throw new TypeError('configureServer hook is not callable');
    }

    plugin.configResolved.call({} as never, { command: 'serve' } as never);

    plugin.configureServer.call({} as never, {
      moduleGraph: {
        getModuleById: vi.fn(() => ({ id: 'virtual' })),
        invalidateModule,
      },
      ws: { send },
      httpServer: {
        once: vi.fn((_event, callback) => {
          onServerClose = callback;
        }),
      },
      middlewares: { use: vi.fn() },
    } as never);
    await vi.waitFor(() => expect(watchFileMock).toHaveBeenCalledOnce());

    onClientChange?.();
    expect(invalidateModule).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledWith({ type: 'full-reload' });

    onServerClose?.();
    expect(unwatchFileMock).toHaveBeenCalledOnce();
    expect(unwatchFileMock).toHaveBeenCalledWith(
      expect.any(String),
      onClientChange,
    );
  });

  it('cleans middleware-mode client watchers from closeBundle', async () => {
    let onClientChange: (() => void) | undefined;
    watchFileMock.mockImplementation((_path, _options, callback) => {
      onClientChange = callback;
    });
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (
      typeof plugin.configureServer !== 'function'
      || typeof plugin.configResolved !== 'function'
      || typeof plugin.closeBundle !== 'function'
    ) {
      throw new TypeError('plugin lifecycle hooks are not callable');
    }

    plugin.configResolved.call({} as never, { command: 'serve' } as never);
    await plugin.configureServer.call({} as never, {
      moduleGraph: { getModuleById: vi.fn(), invalidateModule: vi.fn() },
      ws: { send: vi.fn() },
      middlewares: { use: vi.fn() },
      httpServer: null,
    } as never);

    plugin.closeBundle.call({} as never);
    expect(unwatchFileMock).toHaveBeenCalledWith(expect.any(String), onClientChange);
  });

  it('keeps another plugin instance watching the shared client after cleanup', async () => {
    const callbacks: Array<() => void> = [];
    watchFileMock.mockImplementation((_path, _options, callback) => {
      callbacks.push(callback);
    });
    const first = wallpaperEnginePlugin({ title: 'First' });
    const second = wallpaperEnginePlugin({ title: 'Second' });
    if (
      typeof first.configureServer !== 'function'
      || typeof first.configResolved !== 'function'
      || typeof first.closeBundle !== 'function'
      || typeof second.configureServer !== 'function'
      || typeof second.configResolved !== 'function'
    ) {
      throw new TypeError('plugin lifecycle hooks are not callable');
    }
    const firstInvalidate = vi.fn();
    const secondInvalidate = vi.fn();
    const firstSend = vi.fn();
    const secondSend = vi.fn();
    const createServer = (invalidateModule: ReturnType<typeof vi.fn>, send: ReturnType<typeof vi.fn>) => ({
      moduleGraph: { getModuleById: vi.fn(() => ({ id: 'virtual' })), invalidateModule },
      ws: { send },
      middlewares: { use: vi.fn() },
      httpServer: null,
    });

    first.configResolved.call({} as never, { command: 'serve' } as never);
    second.configResolved.call({} as never, { command: 'serve' } as never);
    await first.configureServer.call({} as never, createServer(firstInvalidate, firstSend) as never);
    await second.configureServer.call({} as never, createServer(secondInvalidate, secondSend) as never);
    expect(callbacks).toHaveLength(2);

    first.closeBundle.call({} as never);
    expect(unwatchFileMock).toHaveBeenCalledWith(expect.any(String), callbacks[0]);

    callbacks[1]?.();
    expect(secondInvalidate).toHaveBeenCalledTimes(2);
    expect(secondSend).toHaveBeenCalledWith({ type: 'full-reload' });
    expect(firstInvalidate).not.toHaveBeenCalled();
    expect(firstSend).not.toHaveBeenCalled();
  });

  it('cleans a normal-server client watcher only once across close lifecycle hooks', async () => {
    let onServerClose: (() => void) | undefined;
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (
      typeof plugin.configureServer !== 'function'
      || typeof plugin.configResolved !== 'function'
      || typeof plugin.closeBundle !== 'function'
    ) {
      throw new TypeError('plugin lifecycle hooks are not callable');
    }
    plugin.configResolved.call({} as never, { command: 'serve' } as never);
    await plugin.configureServer.call({} as never, {
      moduleGraph: { getModuleById: vi.fn(), invalidateModule: vi.fn() },
      ws: { send: vi.fn() },
      middlewares: { use: vi.fn() },
      httpServer: { once: vi.fn((_event, callback) => { onServerClose = callback; }) },
    } as never);

    onServerClose?.();
    onServerClose?.();
    plugin.closeBundle.call({} as never);
    expect(unwatchFileMock).toHaveBeenCalledOnce();
  });

  it('does not inspect build output when writeBundle runs without a build config', async () => {
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (typeof plugin.writeBundle !== 'function')
      throw new TypeError('writeBundle hook is not callable');

    await plugin.writeBundle.call({} as never, {} as never, {} as never);

    expect(statMock).not.toHaveBeenCalled();
  });

  it('propagates an unreadable written project entry from writeBundle', async () => {
    readFileMock.mockRejectedValueOnce(
      Object.assign(new Error('missing'), { code: 'ENOENT' }),
    );
    const plugin = wallpaperEnginePlugin({ title: 'T' });
    if (
      typeof plugin.configResolved !== 'function'
      || typeof plugin.writeBundle !== 'function'
    ) {
      throw new TypeError('build hooks are not callable');
    }
    await plugin.configResolved.call({} as never, {
      command: 'build',
      root: '/wallpaper',
      publicDir: '',
      build: { outDir: 'dist', rollupOptions: {}, write: true },
    } as never);
    runGenerateBundle(plugin);
    const denied = Object.assign(new Error('access denied'), { code: 'EACCES' });
    statMock.mockRejectedValueOnce(denied);

    await expect(plugin.writeBundle.call({} as never, {} as never, {} as never))
      .rejects
      .toBe(denied);
  });

  it('does not install a client watcher when devtools are disabled', () => {
    const plugin = wallpaperEnginePlugin({ title: 'T', devtools: false });
    if (typeof plugin.configureServer !== 'function') {
      throw new TypeError('configureServer hook is not callable');
    }

    plugin.configureServer.call({} as never, {} as never);

    expect(watchFileMock).not.toHaveBeenCalled();
  });

  it('does not expose either virtual entry when devtools are disabled', async () => {
    const plugin = wallpaperEnginePlugin({ title: 'T', devtools: false });
    if (
      typeof plugin.configResolved !== 'function'
      || typeof plugin.resolveId !== 'function'
      || typeof plugin.load !== 'function'
    ) {
      throw new TypeError('plugin hooks are not callable');
    }
    plugin.configResolved.call({} as never, { command: 'serve' } as never);

    expect(plugin.resolveId.call(
      {} as never,
      'virtual:wallpaper-engine/devtools-frontend',
      undefined,
      {} as never,
    )).toBeNull();
    await expect(plugin.load.call(
      {} as never,
      '\0virtual:wallpaper-engine/devtools-frontend',
      {} as never,
    )).resolves.toBeNull();
  });
});
