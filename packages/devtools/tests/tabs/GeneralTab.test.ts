import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let messages: string[] = [];
let releaseNotifications: (() => void) | undefined;

beforeEach(async () => {
  vi.resetModules();
  setActivePinia(createPinia());
  messages = [];
  const { setNotificationHandler } = await import('../../src/notifications');
  releaseNotifications = setNotificationHandler(message => messages.push(message));
  window.__WE_DEVTOOLS_CONFIG__ = { properties: {}, localization: {} };
});

afterEach(() => {
  releaseNotifications?.();
  releaseNotifications = undefined;
  delete window.__WE_DEVTOOLS_CONFIG__;
});

describe('generalTab', () => {
  it('lets the wheel scroll over a focused FPS field and commits edits only on Send', async () => {
    const [{ default: GeneralTab }, { listenerFns }] = await Promise.all([
      import('../../src/tabs/GeneralTab.vue'),
      import('../../src/store'),
    ]);
    const applyGeneralProperties = vi.fn();
    listenerFns.property = { applyGeneralProperties };
    const wrapper = mount(GeneralTab, { attachTo: document.body });
    const input = wrapper.get<HTMLInputElement>('input#general-fps');
    input.element.focus();
    const wheel = new WheelEvent('wheel', { deltaY: 100, cancelable: true, bubbles: true });
    expect(input.element.dispatchEvent(wheel)).toBe(true);
    await input.trigger('keydown', { key: 'ArrowUp' });
    expect(input.element.value).toBe('61');
    expect(wrapper.text()).toContain('Unsent edit');
    await wrapper.get('button[aria-expanded="false"]').trigger('click');
    const button = (label: string) => wrapper.findAll('button').find(b => b.text() === label)!;
    await button('Send settings').trigger('click');
    expect(applyGeneralProperties).toHaveBeenLastCalledWith({ fps: 60, language: 'en-us' });
    await button('Send').trigger('click');
    expect(applyGeneralProperties).toHaveBeenLastCalledWith({ fps: 61, language: 'en-us' });
    wrapper.unmount();
  });

  it('offers the full example list and preserves existing values on insertion', async () => {
    const { default: GeneralTab } = await import('../../src/tabs/GeneralTab.vue');
    const wrapper = mount(GeneralTab);
    const disclosure = wrapper.get('button[aria-expanded="false"]');
    await disclosure.trigger('click');
    const select = wrapper.getComponent({ name: 'SelectMenu' });
    const editor = wrapper.get('textarea');
    expect(select.props()).toMatchObject({ items: expect.any(Array) });
    expect((select.props() as { items: string[] }).items).toHaveLength(59);
    await editor.setValue('{"apprules":null}');
    expect((select.props() as { items: string[] }).items).not.toContain('apprules');
    select.vm.$emit('update:modelValue', 'apprules');
    select.vm.$emit('update:modelValue', 'monitormap');
    await flushPromises();
    expect(JSON.parse(editor.element.value)).toEqual({
      apprules: null,
      monitormap: { display1: { absx: 0, absy: 0, location: 0, relx: 0, rely: 0, timestamp: 0 } },
    });
    expect(disclosure.text()).toContain('0 active');
    wrapper.unmount();
  });

  it('keeps unsent edits local, validates nested fields, and clears extras on send', async () => {
    window.__WE_DEVTOOLS_CONFIG__!.experimentalGeneralProperties = { apprules: null };
    const [{ default: GeneralTab }, { listenerFns }] = await Promise.all([
      import('../../src/tabs/GeneralTab.vue'),
      import('../../src/store'),
    ]);
    const applyGeneralProperties = vi.fn();
    listenerFns.property = { applyGeneralProperties };
    const wrapper = mount(GeneralTab);
    const disclosure = wrapper.get('button[aria-expanded="false"]');
    await disclosure.trigger('click');
    const editor = wrapper.get('textarea');
    const button = (label: string) => wrapper.findAll('button').find(b => b.text().trim() === label)!;
    expect(JSON.parse(editor.element.value)).toEqual({ apprules: null });
    expect(disclosure.text()).toContain('1 active');
    await editor.setValue('{"location":{"videoaudiooutput":1}}');
    expect(wrapper.get('[role="alert"]').text()).toContain('location.videoaudiooutput');
    expect(button('Send settings').attributes('disabled')).toBeDefined();
    await editor.setValue('{"location":{"videoaudiooutput":true}}');
    expect(applyGeneralProperties).not.toHaveBeenCalled();
    await button('Send settings').trigger('click');
    expect(applyGeneralProperties).toHaveBeenLastCalledWith({ fps: 60, language: 'en-us', location: { videoaudiooutput: true } });
    await button('Clear draft').trigger('click');
    expect(applyGeneralProperties).toHaveBeenCalledOnce();
    await button('Send settings').trigger('click');
    expect(applyGeneralProperties).toHaveBeenLastCalledWith({ fps: 60, language: 'en-us' });
    expect(disclosure.text()).toContain('0 active');
    wrapper.unmount();
  });

  it('contains throwing runtime callbacks and never reports successful delivery', async () => {
    const [{ default: GeneralTab }, { listenerFns }] = await Promise.all([
      import('../../src/tabs/GeneralTab.vue'),
      import('../../src/store'),
    ]);
    const fail = () => {
      throw new Error('wallpaper failed');
    };
    listenerFns.property = { applyGeneralProperties: fail, setPaused: fail };
    listenerFns.plugin = { onPluginLoaded: fail };
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const wrapper = mount(GeneralTab);

    for (const label of ['Send', 'Paused', 'Load LED plugin']) {
      await wrapper.findAll('button').find(button => button.text().trim() === label)?.trigger('click');
    }

    expect(log).toHaveBeenCalledTimes(3);
    expect(messages).toEqual([
      'Wallpaper callback failed. Check the browser console for details.',
      'Wallpaper callback failed. Check the browser console for details.',
      'Wallpaper callback failed. Check the browser console for details.',
    ]);
    wrapper.unmount();
  });

  it('sends FPS, pause, resume, and plugin events after user interaction', async () => {
    const [{ default: GeneralTab }, { listenerFns }] = await Promise.all([
      import('../../src/tabs/GeneralTab.vue'),
      import('../../src/store'),
    ]);
    const applyGeneralProperties = vi.fn();
    const setPaused = vi.fn();
    const onPluginLoaded = vi.fn();
    listenerFns.property = { applyGeneralProperties, setPaused };
    listenerFns.plugin = { onPluginLoaded };
    const wrapper = mount(GeneralTab);
    const buttons = wrapper.findAll('button');

    await buttons.find(button => button.text().trim() === 'Send')?.trigger('click');
    await buttons.find(button => button.text().includes('Paused'))?.trigger('click');
    await buttons.find(button => button.text().includes('Running'))?.trigger('click');
    await buttons
      .find(button => button.text().includes('Load LED plugin'))
      ?.trigger('click');
    await buttons
      .find(button => button.text().includes('Load iCUE plugin'))
      ?.trigger('click');

    expect(applyGeneralProperties).toHaveBeenCalledWith({ fps: 60, language: 'en-us' });
    expect(setPaused.mock.calls).toEqual([[true], [false]]);
    expect(onPluginLoaded.mock.calls).toEqual([
      ['led', '0.0.0-dev'],
      ['cue', '0.0.0-dev'],
    ]);
  });

  it('shows actionable feedback when runtime listeners are missing', async () => {
    const { default: GeneralTab } = await import('../../src/tabs/GeneralTab.vue');
    const wrapper = mount(GeneralTab);
    const buttons = wrapper.findAll('button');

    await buttons.find(button => button.text().trim() === 'Send')?.trigger('click');
    await buttons.find(button => button.text().includes('Paused'))?.trigger('click');
    await buttons
      .find(button => button.text().includes('Load LED plugin'))
      ?.trigger('click');

    expect(messages).toContain(
      'No applyGeneralProperties listener registered.',
    );
    expect(messages).toContain('No setPaused listener registered.');
    expect(messages).toContain('No onPluginLoaded listener registered.');
  });
});
