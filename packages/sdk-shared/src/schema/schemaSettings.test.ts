import { describe, expect, it } from 'vitest';

import { isSchemaSetting, settingProblems } from './schemaSettings';

describe('isSchemaSetting', () => {
  // The builder wrote a setting only where the space already had a value for it: a new one — a site's name — was lost.
  it('says a setting the space has no value for yet, and nothing else', () => {
    expect(isSchemaSetting('siteName')).toBe(true);
    expect(isSchemaSetting('head')).toBe(false);
    expect(isSchemaSetting('toString')).toBe(false);
  });
});

describe('settingProblems', () => {
  const codes = (settings: unknown) => settingProblems(settings).map(({ code, setting }) => [code, setting]);

  it('finds nothing in settings written as each is read', () => {
    expect(
      codes({
        siteName: 'Lumen',
        customCss: '',
        keepState: true,
        keptState: ['cart'],
        sessionRevalidateSeconds: 60,
        themeColor: { light: '#fff', dark: '#000' },
        visitorRoles: { member: ['read'] },
        computed: { total: '{{ 1 + 1 }}' },
        favicon: undefined
      })
    ).toEqual([]);
    expect(codes(undefined)).toEqual([]);
  });

  // A text saved as the settings themselves was kept a letter to a key, and every page of the space read them.
  it('says settings that are no object of them', () => {
    expect(codes('{{state.x}}')).toEqual([['setting-value', undefined]]);
    expect(codes(['siteName'])).toEqual([['setting-value', undefined]]);
  });

  it('says a setting nothing reads, and one written as another thing', () => {
    expect(
      codes({
        head: '<link>',
        siteName: 8,
        keepState: 'yes',
        keptState: 'cart',
        themeColor: { sepia: '#fff' },
        computed: { total: 2 },
        tenants: []
      })
    ).toEqual([
      ['setting-unknown', 'head'],
      ['setting-value', 'siteName'],
      ['setting-value', 'keepState'],
      ['setting-value', 'keptState'],
      ['setting-value', 'themeColor'],
      ['setting-value', 'computed'],
      ['setting-value', 'tenants']
    ]);
  });
});
