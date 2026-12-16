import { describe, expect, it } from 'vitest';

import { colorVariablesAsObjects } from './colorVariables';

describe('colorVariablesAsObjects', () => {
  it('keeps every colour as an object of its schemes, naming those that were bare', () => {
    const { variables, bare } = colorVariablesAsObjects({
      color: { leaf: '#3e6a39', sky: { default: '#87ceeb', dark: '#0b3d52' } },
      spacing: { gap: '8px' }
    });

    expect(variables).toEqual({
      color: { leaf: { default: '#3e6a39' }, sky: { default: '#87ceeb', dark: '#0b3d52' } },
      spacing: { gap: '8px' }
    });
    expect(bare).toEqual(['leaf']);
  });

  it('answers the same variables when nothing is bare, and with no colours at all', () => {
    const kept = { color: { sky: { default: '#87ceeb' } } };

    expect(colorVariablesAsObjects(kept).variables).toBe(kept);
    const spacingOnly: { color?: Record<string, unknown>; spacing: Record<string, string> } = {
      spacing: { gap: '8px' }
    };
    expect(colorVariablesAsObjects(spacingOnly)).toEqual({ variables: spacingOnly, bare: [] });
  });
});
