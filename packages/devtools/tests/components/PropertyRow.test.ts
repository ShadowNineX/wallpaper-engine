import type { WallpaperPropertyDefinition } from '../../../wallpaper-engine/src/types/project';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  pickDevDirectoryMock,
  pickDevFileMock,
  releaseDevDirectoryMock,
  releaseDevFileMock,
} = vi.hoisted(() => ({
  pickDevDirectoryMock: vi.fn(),
  pickDevFileMock: vi.fn(),
  releaseDevDirectoryMock: vi.fn(),
  releaseDevFileMock: vi.fn(),
}));

vi.mock('../../src/dev-files', () => ({
  devFilePickerAvailable: true,
  pickDevDirectory: pickDevDirectoryMock,
  pickDevFile: pickDevFileMock,
  releaseDevDirectory: releaseDevDirectoryMock,
  releaseDevFile: releaseDevFileMock,
}));

const definitions = {
  accent: { type: 'color', text: 'Accent', value: '0 0 0' },
  speed: {
    type: 'slider',
    text: 'Speed',
    value: 2,
    min: 0,
    max: 10,
    fraction: true,
    precision: 2,
    step: 0.25,
  },
  enabled: { type: 'bool', text: 'Enabled', value: true },
  mode: {
    type: 'combo',
    text: 'Mode',
    value: 'bars',
    options: [
      { label: 'Bars', value: 'bars' },
      { label: 'Silk wave', value: 'wave' },
    ],
  },
  greeting: { type: 'textinput', text: 'Greeting', value: 'Hello' },
  artwork: { type: 'file', text: 'Artwork', value: '' },
  random: {
    type: 'directory',
    text: 'Random pool',
    value: '',
    mode: 'ondemand',
    fileType: 'image',
  },
  gallery: {
    type: 'directory',
    text: 'Gallery',
    value: '',
    mode: 'fetchall',
  },
} satisfies Record<string, WallpaperPropertyDefinition>;

beforeEach(() => {
  pickDevDirectoryMock.mockReset();
  pickDevFileMock.mockReset();
  releaseDevDirectoryMock.mockReset();
  releaseDevFileMock.mockReset();
  vi.resetModules();
  setActivePinia(createPinia());
  window.__WE_DEVTOOLS_CONFIG__ = {
    properties: definitions,
    localization: {},
  };
});

afterEach(() => {
  delete window.__WE_DEVTOOLS_CONFIG__;
});

// PropertyRow captures config and its Pinia module at evaluation time.
async function loadPropertyRow() {
  const [{ default: PropertyRow }, storeModule] = await Promise.all([
    import('../../src/components/PropertyRow.vue'),
    import('../../src/store'),
  ]);
  return { PropertyRow, ...storeModule };
}

describe('propertyRow', () => {
  it('explains which video formats an empty directory needs and clears the warning on refresh', async () => {
    const { PropertyRow } = await loadPropertyRow();
    const wrapper = mount(PropertyRow, {
      props: { propKey: 'gallery', def: { ...definitions.gallery, fileType: 'video' } },
    });
    const selection = { id: 'clips', path: 'Clips', files: [] };
    pickDevDirectoryMock.mockResolvedValueOnce(selection).mockResolvedValueOnce({
      ...selection,
      files: [{ id: '1', name: 'clip.webm', relativePath: 'clip.webm', path: 'Clips/clip.webm', url: 'blob:clip', size: 15, mtimeMs: 1 }],
    });
    const browse = wrapper.get('[data-browse-path]');
    const status = wrapper.get('[role="status"]');
    expect(status.text()).toContain('.webm');
    expect(status.text()).not.toContain('.png');
    await browse.trigger('click');
    await flushPromises();
    expect(status.text()).toContain('No matching files');
    await browse.trigger('click');
    await flushPromises();
    expect(pickDevDirectoryMock).toHaveBeenLastCalledWith('video', 'clips');
    expect(status.text()).toContain('1 file available');
    await wrapper.get('[data-clear-path]').trigger('click');
    expect(status.text()).toContain('Choose a folder');
    wrapper.unmount();
  });

  it('renders an unlabeled divider without an editable control', async () => {
    const { PropertyRow } = await loadPropertyRow();
    const wrapper = mount(PropertyRow, { props: { propKey: 'separator', def: { type: 'divider' } } });
    expect(wrapper.get('[role="separator"]').attributes('aria-label')).toBeUndefined();
    expect(wrapper.text()).toBe('');
    expect(wrapper.find('article, input, button, label, [role="slider"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('translates an optional divider label and names its separator', async () => {
    window.__WE_DEVTOOLS_CONFIG__!.localization = { 'en-us': { ui_separator: 'More options' } };
    const { PropertyRow } = await loadPropertyRow();
    const wrapper = mount(PropertyRow, {
      props: { propKey: 'separator', def: { type: 'divider', text: 'ui_separator' } },
    });
    expect(wrapper.text()).toBe('More options');
    expect(wrapper.get('[role="separator"]').attributes('aria-label')).toBe('More options');
    expect(wrapper.find('input, button').exists()).toBe(false);
    wrapper.unmount();
  });

  it('renders every Wallpaper Engine property with an appropriate control', async () => {
    const { PropertyRow } = await loadPropertyRow();

    for (const [propKey, def] of Object.entries(definitions)) {
      const wrapper = mount(PropertyRow, { props: { propKey, def } });
      expect(wrapper.text()).toContain(def.text);
      expect(wrapper.find(`#${propKey}`).exists()).toBe(true);
      wrapper.unmount();
    }
  });

  it('prevents text selection throughout boolean property rows', async () => {
    const { PropertyRow } = await loadPropertyRow();
    const wrapper = mount(PropertyRow, {
      props: { propKey: 'enabled', def: definitions.enabled },
    });

    expect(wrapper.get('article').classes()).toContain('select-none');
  });

  it('delivers text properties on every input without waiting for blur', async () => {
    const { PropertyRow, listenerFns } = await loadPropertyRow();
    const applyUserProperties = vi.fn();
    listenerFns.property = { applyUserProperties };
    const wrapper = mount(PropertyRow, {
      props: { propKey: 'greeting', def: definitions.greeting },
    });
    const input = wrapper.get<HTMLInputElement>('input#greeting');

    input.element.value = 'A';
    await input.trigger('input');
    expect(applyUserProperties).toHaveBeenNthCalledWith(1, {
      greeting: { value: 'A' },
    });

    input.element.value = 'Aether';
    await input.trigger('input');
    expect(applyUserProperties).toHaveBeenNthCalledWith(2, {
      greeting: { value: 'Aether' },
    });
  });

  it('moves sliders by their explicit configured step', async () => {
    const { PropertyRow, listenerFns } = await loadPropertyRow();
    const applyUserProperties = vi.fn();
    listenerFns.property = { applyUserProperties };
    const wrapper = mount(PropertyRow, {
      props: { propKey: 'speed', def: definitions.speed },
    });

    await wrapper
      .get('[role="slider"]')
      .trigger('keydown', { key: 'ArrowRight', code: 'ArrowRight' });

    expect(applyUserProperties).toHaveBeenCalledWith({
      speed: { value: 2.25 },
    });
  });

  it.each([
    { name: 'an integer slider', options: {} },
    { name: 'a fractional slider without precision', options: { fraction: true } },
    { name: 'a fractional slider with precision', options: { fraction: true, precision: 2 } },
    { name: 'a raw zero-step slider', options: { fraction: true, precision: 2, step: 0 } },
  ])('uses the native missing-step fallback for $name', async ({ options }) => {
    const { PropertyRow, listenerFns } = await loadPropertyRow();
    const applyUserProperties = vi.fn();
    listenerFns.property = { applyUserProperties };
    const def = {
      type: 'slider',
      text: 'Speed',
      value: 2,
      min: 0,
      max: 10,
      ...options,
    } satisfies WallpaperPropertyDefinition;
    const wrapper = mount(PropertyRow, { props: { propKey: 'speed', def } });
    try {
      await wrapper.get('[role="slider"]').trigger('keydown', { key: 'ArrowRight', code: 'ArrowRight' });

      expect(wrapper.get('[role="slider"]').attributes('aria-valuenow')).toBe('3');
      expect(applyUserProperties).toHaveBeenCalledExactlyOnceWith({ speed: { value: 3 } });
    }
    finally {
      wrapper.unmount();
    }
  });

  it.each([
    { name: 'omitted precision', precision: undefined, min: 0, value: 2, expected: 2.1 },
    { name: 'zero precision', precision: 0, min: 0, value: 2, expected: 2.1 },
    { name: 'two decimal places', precision: 2, min: 0, value: 2, expected: 2.13 },
    { name: 'three decimal places', precision: 3, min: 0, value: 2, expected: 2.125 },
    { name: 'a nonzero minimum', precision: 2, min: 2.1, value: 2.1, expected: 2.23 },
    { name: 'an initially unrounded value', precision: 2, min: 0, value: 2.125, expected: 2.25 },
  ])('matches native slider rounding with $name', async ({ precision, min, value, expected }) => {
    const def = {
      type: 'slider',
      text: 'Speed',
      value,
      min,
      max: 10,
      fraction: true,
      precision,
      step: 0.125,
    } satisfies WallpaperPropertyDefinition;
    window.__WE_DEVTOOLS_CONFIG__ = {
      properties: { ...definitions, speed: def },
      localization: {},
    };
    const { PropertyRow, listenerFns } = await loadPropertyRow();
    const applyUserProperties = vi.fn();
    listenerFns.property = { applyUserProperties };
    const wrapper = mount(PropertyRow, { props: { propKey: 'speed', def } });
    try {
      await flushPromises();
      expect(wrapper.get('[role="slider"]').attributes('aria-valuenow')).toBe(String(value));
      expect(applyUserProperties).not.toHaveBeenCalled();

      await wrapper.get('[role="slider"]').trigger('keydown', { key: 'ArrowRight', code: 'ArrowRight' });

      expect(wrapper.get('[role="slider"]').attributes('aria-valuenow')).toBe(String(expected));
      expect(applyUserProperties).toHaveBeenCalledExactlyOnceWith({ speed: { value: expected } });
    }
    finally {
      wrapper.unmount();
    }
  });

  it('shows the selected label and sends only the changed combo value', async () => {
    const [{ PropertyRow, listenerFns }, { default: USelect }] = await Promise.all([
      loadPropertyRow(),
      import('@nuxt/ui/components/Select.vue'),
    ]);
    const applyUserProperties = vi.fn();
    listenerFns.property = { applyUserProperties };
    const wrapper = mount(PropertyRow, {
      props: { propKey: 'mode', def: definitions.mode },
    });

    const select = wrapper.findComponent(USelect);
    expect(select.get('button#mode').text()).toContain('Bars');
    select.vm.$emit('update:modelValue', 'wave');
    await flushPromises();

    expect(applyUserProperties).toHaveBeenCalledWith({
      mode: { value: 'wave' },
    });
    expect(select.get('button#mode').text()).toContain('Silk wave');
    expect(wrapper.get('button#mode').attributes('role')).toBe('combobox');
  });

  it('delivers color, text, and browsed file values as partial property updates', async () => {
    const { PropertyRow, listenerFns } = await loadPropertyRow();
    const applyUserProperties = vi.fn();
    listenerFns.property = { applyUserProperties };

    const color = mount(PropertyRow, {
      props: { propKey: 'accent', def: definitions.accent },
    });
    await color.get('input#accent').setValue('#5b86ed');

    const text = mount(PropertyRow, {
      props: { propKey: 'greeting', def: definitions.greeting },
    });
    await text.get('input#greeting').setValue('Aether live');

    pickDevFileMock.mockResolvedValue({
      id: 'file-1',
      path: 'cover.png',
      relativePath: 'cover.png',
      url: 'blob:http://localhost/file-1',
      size: 1024,
      mtimeMs: 10,
    });
    const file = mount(PropertyRow, {
      props: { propKey: 'artwork', def: definitions.artwork },
    });
    await file.get('[data-browse-path]').trigger('click');
    await flushPromises();

    expect(applyUserProperties).toHaveBeenNthCalledWith(1, {
      accent: { value: expect.stringMatching(/^0\.35\d 0\.52\d 0\.92\d$/) },
    });
    expect(applyUserProperties).toHaveBeenNthCalledWith(2, {
      greeting: { value: 'Aether live' },
    });
    expect(applyUserProperties).toHaveBeenNthCalledWith(3, {
      artwork: {
        value: 'blob:http://localhost/file-1',
      },
    });
    expect(file.get<HTMLInputElement>('input#artwork').element.value).toBe(
      'cover.png',
    );
  });

  it('routes on-demand folders through applyUserProperties and the random pool', async () => {
    const { PropertyRow, listenerFns, useDevtoolsStore }
      = await loadPropertyRow();
    const applyUserProperties = vi.fn();
    const changed = vi.fn();
    listenerFns.property = {
      applyUserProperties,
      userDirectoryFilesAddedOrChanged: changed,
    };
    pickDevDirectoryMock.mockResolvedValue({
      id: 'directory-1',
      path: 'Random',
      files: [
        {
          id: 'file-1',
          name: 'pick.png',
          path: 'Random/pick.png',
          relativePath: 'pick.png',
          url: 'blob:http://localhost/pick',
          size: 10,
          mtimeMs: 1,
        },
      ],
    });
    const wrapper = mount(PropertyRow, {
      props: { propKey: 'random', def: definitions.random },
    });

    await wrapper.get('[data-browse-path]').trigger('click');
    await flushPromises();

    expect(pickDevDirectoryMock).toHaveBeenCalledWith('image', undefined);
    expect(wrapper.get('[role="status"]').text()).toContain('1 file available');
    expect(applyUserProperties).toHaveBeenCalledWith({
      random: { value: 'Random' },
    });
    expect(changed).not.toHaveBeenCalled();
    expect(useDevtoolsStore().directoryFiles.random).toEqual([
      'blob:http://localhost/pick',
    ]);
  });

  it('diffs and clears fetch-all folders through directory callbacks', async () => {
    const { PropertyRow, listenerFns } = await loadPropertyRow();
    const applyUserProperties = vi.fn();
    const changed = vi.fn();
    const removed = vi.fn();
    listenerFns.property = {
      applyUserProperties,
      userDirectoryFilesAddedOrChanged: changed,
      userDirectoryFilesRemoved: removed,
    };
    pickDevDirectoryMock
      .mockResolvedValueOnce({
        id: 'directory-1',
        path: 'Gallery',
        files: [
          {
            id: 'file-1',
            name: 'cover.png',
            path: 'Gallery/cover.png',
            relativePath: 'cover.png',
            url: 'blob:http://localhost/file-1',
            size: 1024,
            mtimeMs: 10,
          },
        ],
      })
      .mockResolvedValueOnce({
        id: 'directory-1',
        path: 'Gallery',
        files: [
          {
            id: 'file-1',
            name: 'cover.png',
            path: 'Gallery/cover.png',
            relativePath: 'cover.png',
            url: 'blob:http://localhost/file-2',
            size: 2048,
            mtimeMs: 20,
          },
        ],
      });
    const wrapper = mount(PropertyRow, {
      props: { propKey: 'gallery', def: definitions.gallery },
    });

    await wrapper.get('[data-browse-path]').trigger('click');
    await flushPromises();
    await wrapper.get('[data-browse-path]').trigger('click');
    await flushPromises();

    expect(pickDevDirectoryMock).toHaveBeenNthCalledWith(
      2,
      undefined,
      'directory-1',
    );
    expect(applyUserProperties).toHaveBeenLastCalledWith({ gallery: { value: 'Gallery' } });
    expect(changed).toHaveBeenNthCalledWith(1, 'gallery', [
      'blob:http://localhost/file-1',
    ]);
    expect(changed).toHaveBeenNthCalledWith(2, 'gallery', [
      'blob:http://localhost/file-2',
    ]);
    expect(removed).toHaveBeenNthCalledWith(1, 'gallery', [
      'blob:http://localhost/file-1',
    ]);
    expect(wrapper.get<HTMLInputElement>('input#gallery').element.value).toBe(
      'Gallery',
    );

    await wrapper.get('[data-clear-path]').trigger('click');

    expect(applyUserProperties).toHaveBeenLastCalledWith({ gallery: { value: '' } });
    expect(removed).toHaveBeenNthCalledWith(2, 'gallery', [
      'blob:http://localhost/file-2',
    ]);
    expect(releaseDevDirectoryMock).toHaveBeenCalledWith('directory-1');
  });
});
