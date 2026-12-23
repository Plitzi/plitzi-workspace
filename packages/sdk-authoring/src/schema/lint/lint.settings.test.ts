import { describe, expect, it } from 'vitest';

import { lintSpace } from './index';
import { withChange } from './tests/lintFixture';

const withSettings = (settings: Record<string, unknown>) =>
  lintSpace(
    withChange(({ schema }) => {
      Object.assign(schema.settings, settings);
    })
  );

describe('lintSpace — the settings', () => {
  it('setting-value', () => {
    const { errors } = withSettings({ siteName: 8, keptState: 'cart' });

    expect(errors.filter(({ code }) => code === 'setting-value')).toHaveLength(2);
  });

  it('setting-unknown', () => {
    const { errors, warnings } = withSettings({ head: '<link>' });

    expect(errors).toEqual([]);
    expect(warnings).toMatchObject([{ code: 'setting-unknown', details: { setting: 'head' } }]);
  });
});
