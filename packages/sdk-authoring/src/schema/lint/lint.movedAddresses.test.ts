import { describe, expect, it } from 'vitest';

import { lintSpace } from './index';
import { withChange } from './tests/lintFixture';

import type { SpaceRedirect } from '@plitzi/sdk-shared';

const withRedirects = (...redirects: SpaceRedirect[]) =>
  lintSpace(
    withChange(({ schema }) => {
      schema.settings.redirects = redirects;
    })
  );

const codesOf = (issues: { code: string }[]) => issues.map(({ code }) => code);

describe('lintSpace — the redirects', () => {
  it('has nothing to say of one that works', () => {
    const { errors, warnings } = withRedirects({ from: '/us', to: '/about' });

    expect(codesOf([...errors, ...warnings]).filter(code => code.startsWith('redirect-'))).toEqual([]);
  });

  it('is what a link to the old address is followed by, and no page is missing', () => {
    const linked = (href: string) =>
      codesOf(
        lintSpace(
          withChange(({ schema }) => {
            schema.flat['to-about'].attributes.href = href;
            schema.settings.redirects = [{ from: '/us', to: '/about' }];
          })
        ).warnings
      );

    expect(linked('/us?ref=home#team')).not.toContain('page-path-unknown');
    expect(linked('/uss')).toContain('page-path-unknown');
  });

  it('redirect-invalid', () => {
    expect(codesOf(withRedirects({ from: 'us', to: '/about' }).errors)).toEqual(['redirect-invalid']);
  });

  it('redirect-target-missing', () => {
    const { errors, warnings } = withRedirects({ from: '/us', to: 'deleted' });

    expect(errors).toEqual([]);
    expect(warnings).toMatchObject([{ code: 'redirect-target-missing', details: { redirect: 0 } }]);
  });

  it('redirect-circle', () => {
    expect(codesOf(withRedirects({ from: '/a', to: '/b' }, { from: '/b', to: '/a' }).warnings)).toEqual([
      'redirect-circle',
      'redirect-circle'
    ]);
  });

  it('redirect-shadowed', () => {
    expect(codesOf(withRedirects({ from: '/about', to: 'https://example.com' }).warnings)).toEqual([
      'redirect-shadowed'
    ]);
  });
});
