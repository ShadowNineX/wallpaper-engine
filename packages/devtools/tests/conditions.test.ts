import { describe, expect, it, vi } from 'vitest';
import { isConditionVisible } from '../src/conditions';

describe('property display conditions', () => {
  it('evaluates documented boolean and combo comparisons with precedence', () => {
    const values = {
      showclock: { value: true },
      backgroundsource: { value: 'image' },
      quality: { value: 3 },
    };

    expect(isConditionVisible('showclock.value == true', values)).toBe(true);
    expect(isConditionVisible('backgroundsource.value == \'image\'', values)).toBe(true);
    expect(isConditionVisible('backgroundsource.value === \'video\' || quality.value >= 3 && !false', values)).toBe(true);
    expect(isConditionVisible('backgroundsource.value !== \'image\'', values)).toBe(false);
  });

  it('supports parenthesized numeric comparisons and strict equality', () => {
    const values = { speed: { value: 2 }, text: { value: '2' } };

    expect(isConditionVisible('(speed.value > 1 && speed.value <= 2)', values)).toBe(true);
    expect(isConditionVisible('speed.value === text.value', values)).toBe(false);
    expect(isConditionVisible('speed.value == text.value', values)).toBe(true);
  });

  it.each([
    ['offset.value >= -0.5', false],
    ['offset.value === -1e+1', true],
    ['name.value.length > 10', false],
    ['name.value.startsWith("https://")', false],
    ['name.value.endsWith(".gif")', false],
    ['name.value.includes("web")', false],
    ['name.value.indexOf(".") === -1', false],
    ['name.value.split(".").length === 1', false],
    ['name.value.split(".").length === 2', true],
    ['name.value.startsWith("at", 1)', true],
    ['name.value.indexOf("a", 2) === -1', true],
    ['name.value.split(".", 1).length === 2', false],
    ['(missing.value || name.value) === "cat.png"', true],
    ['(name.value && offset.value) === true', false],
    ['name.value < "dog"', true],
    ['count.value > 3', true],
    ['!missing.value && offset.value < 0 ? false : true', false],
    ['true ? false : missing.value.length', false],
    ['false ? true : false ? true : false', false],
    ['(false ? "yes" : "no").startsWith("y")', false],
  ] as const)('evaluates %s', (condition, expected) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const values = { name: { value: 'cat.png' }, offset: { value: -10 }, count: { value: '10' } };
    expect(isConditionVisible(condition, values)).toBe(expected);
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    'name.value.toLowerCase()',
    'name.value.constructor("x")',
    'window.alert("x")',
    'name.value.includes("x", 0, 1)',
    'name.value ? true',
    'name.value.length()',
    'count.value.split(".")',
    'name.value == "$"',
  ])('keeps unsupported syntax visible and warns once for %s', (condition) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const values = { name: { value: 'cat.png' }, count: { value: 10 } };
    expect(isConditionVisible(condition, values)).toBe(true);
    expect(isConditionVisible(condition, values)).toBe(true);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('warns for malformed expressions but treats missing keys as absent values', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const values = { enabled: { value: true } };

    expect(isConditionVisible('enabled.value &&', values)).toBe(true);
    expect(isConditionVisible('enabled.value &&', values)).toBe(true);
    expect(isConditionVisible('missing.value == true', values)).toBe(false);
    expect(isConditionVisible('!missing.value', values)).toBe(true);
    expect(isConditionVisible('missing.value == null', values)).toBe(true);
    expect(isConditionVisible('missing.value === null', values)).toBe(false);

    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenNthCalledWith(
      1,
      '[WE Dev] Unable to evaluate property display condition; leaving it visible.',
      expect.objectContaining({ condition: 'enabled.value &&' }),
    );
  });

  it('treats inherited reserved names as missing while evaluating configured own names', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const missing = { enabled: { value: true } };
    const configured = Object.fromEntries([
      ['__proto__', { value: true }],
      ['constructor', { value: true }],
      ['toString', { value: true }],
    ]);

    for (const key of ['__proto__', 'constructor', 'toString']) {
      expect(isConditionVisible(`${key}.value === true`, missing)).toBe(false);
      expect(isConditionVisible(`${key}.value === true`, configured)).toBe(true);
    }

    expect(warn).not.toHaveBeenCalled();
  });
});
