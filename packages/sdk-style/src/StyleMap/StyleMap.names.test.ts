import { afterEach, describe, expect, it } from 'vitest';

import { StyleVariableCategory } from '@plitzi/sdk-shared';

import StyleMap from './StyleMap';

import type { Style } from '@plitzi/sdk-shared';

const styleOf = (): Pick<Style, 'platform'> & { variables: Style['variables'] } => ({
  platform: {
    desktop: { card: { name: 'card', type: 'class', attributes: { base: { default: {} } }, cache: '' } },
    tablet: {},
    mobile: {}
  },
  variables: { color: { ink: { default: '#000' } } }
});

const inherited = Object.getOwnPropertyNames(Object.prototype).sort();

afterEach(() => {
  expect(Object.getOwnPropertyNames(Object.prototype).sort()).toEqual(inherited);
});

// The names are what a request sent. One of them, written through, reached what every object of the server inherits: from
// then on every request of every space failed until the process was started again.
describe('a name that is every object’s', () => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-assignment -- what a request sent, held to no type
  const named = (category: string) => category as StyleVariableCategory;
  const { COLOR } = StyleVariableCategory;

  it('names no selector', () => {
    const map = new StyleMap(styleOf());

    for (const selector of ['__proto__', 'constructor', 'toString']) {
      expect(map.addSelectorVariable('desktop', selector, COLOR, 'ink', 'red')).toBe(false);
      expect(map.updateSelectorVariable('desktop', selector, COLOR, 'ink', 'red')).toBe(false);
      expect(map.removeSelector('desktop', selector)).toBe(false);
      expect(map.removeSelector(undefined, selector)).toBe(false);
    }
  });

  it('names no category and no variable', () => {
    const map = new StyleMap(styleOf());

    for (const category of ['__proto__', 'constructor']) {
      expect(map.addVariable(named(category), 'polluted', 'red')).toBe(false);
      expect(map.updateVariable(named(category), 'toString', 'red')).toBe(false);
      expect(map.removeVariable(named(category), 'toString')).toBe(false);
      expect(map.updateSelectorVariable('desktop', 'card', named(category), 'polluted', 'red')).toBe(false);
      expect(map.removeSelectorVariable('desktop', 'card', named(category), 'toString')).toBe(false);
    }

    expect(map.addVariable(COLOR, '__proto__', { default: 'red' })).toBe(false);
    expect(map.removeVariable(COLOR, 'toString')).toBe(false);
  });

  it('refuses a value that is no variable’s, and still writes, changes and removes a real one', () => {
    const map = new StyleMap(styleOf());

    expect(map.addSelectorVariable('desktop', 'card', COLOR, 'ink', 8 as unknown as string)).toBe(false);
    expect(map.updateVariable(COLOR, 'ink', { default: undefined })).toBe(false);

    expect(map.updateVariable(COLOR, 'ink', { default: '#111' })).toBe(true);
    expect(map.addSelectorVariable('desktop', 'card', COLOR, 'ink', { default: '#222' })).toBe(true);
    expect(map.platform.desktop.card.cache).toContain('#222');
    expect(map.removeSelectorVariable('desktop', 'card', COLOR, 'ink')).toBe(true);
    expect(map.removeVariable(COLOR, 'ink')).toBe(true);
  });
});
