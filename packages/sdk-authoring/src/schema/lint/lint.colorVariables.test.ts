import { describe, expect, it } from 'vitest';

import { fixSpace, lintSpace } from '../..';

import type { Schema, Style } from '@plitzi/sdk-shared';

const schema = { flat: {}, pages: [], components: {}, variables: [], settings: { customCss: '' } } as unknown as Schema; // an empty space: only the style is read
const styleWith = (color: Record<string, unknown>): Style =>
  ({
    platform: { desktop: {}, tablet: {}, mobile: {} },
    variables: { color, spacing: {}, shadow: {}, custom: {} },
    fonts: [],
    cache: ''
  }) as unknown as Style; // a colour written bare, as a document may still hold one

/** A colour is an object of its schemes: one written bare is reported, and fixed as its default. */
describe('a colour variable written bare', () => {
  it('is reported, naming the object to write', () => {
    const { warnings } = lintSpace({ schema, style: styleWith({ leaf: '#3e6a39', sky: { default: '#87ceeb' } }) });

    expect(warnings.filter(each => each.code === 'color-variable-not-object')).toEqual([
      expect.objectContaining({ message: expect.stringContaining("leaf: { default: '#3e6a39'") as string })
    ]);
  });

  it('is fixed as its default, the style handed in untouched — and only by a whole-space fix', () => {
    const style = styleWith({ leaf: '#3e6a39', sky: { default: '#87ceeb' } });
    const fixed = fixSpace({ schema, style });

    expect(fixed.style.variables.color).toEqual({ leaf: { default: '#3e6a39' }, sky: { default: '#87ceeb' } });
    expect(fixed.applied).toEqual([expect.objectContaining({ code: 'color-variable-not-object', elementId: null })]);
    expect(style.variables.color?.leaf).toBe('#3e6a39');
  });
});
