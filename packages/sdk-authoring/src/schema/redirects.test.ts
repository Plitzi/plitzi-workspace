import { describe, expect, it } from 'vitest';

import { authorSpace, specFromSpace, text } from '../index';
import { IDENTITY } from './tests/space';

import type { SpaceSpec } from './types';

const space = (redirects: SpaceSpec['redirects'], settings: SpaceSpec['settings'] = {}) =>
  authorSpace({
    name: 'Moved',
    permanentUrl: 'moved',
    settings: { ...IDENTITY, ...settings },
    redirects,
    pages: [
      { id: 'home', name: 'Home', slug: '', body: [text({ id: 'hello', content: 'Hi' })] },
      { id: 'plans', name: 'Plans', slug: 'our-plans', body: [text({ id: 'plans-text', content: 'Plans' })] },
      { id: 'post', name: 'Post', slug: 'articles/{{slug}}', body: [text({ id: 'post-text', content: 'Post' })] }
    ]
  });

describe('authorSpace — redirects', () => {
  it('keeps the page by its id, however it was named', () => {
    const { schema, warnings } = space([
      { from: '/a', to: 'plans' },
      { from: '/b', to: 'our-plans' },
      { from: '/c', to: '/our-plans#yearly', status: 301 },
      { from: '/blog/{{slug}}', to: '/articles/{{slug}}' },
      { from: '/d', to: 'https://example.com/plans' }
    ]);

    expect(schema.settings.redirects).toEqual([
      { from: '/a', to: 'plans' },
      { from: '/b', to: 'plans' },
      { from: '/c', to: 'plans#yearly', status: 301 },
      { from: '/blog/{{slug}}', to: 'post' },
      { from: '/d', to: 'https://example.com/plans' }
    ]);
    expect(warnings).toEqual([]);
  });

  it('refuses one that goes to no page, saying the one meant', () => {
    expect(() => space([{ from: '/a', to: 'plan' }])).toThrow(/"plan", which is no page of this space.*"plans"/);
  });

  it('refuses what is no redirect, and the list written in the settings', () => {
    // Written without the types: a project in JavaScript, or JSON.
    expect(() => space([{ from: '/a', to: 'plans', status: 307 }] as unknown as SpaceSpec['redirects'])).toThrow(
      /left out, 302/
    );
    expect(() => space({ '/a': 'plans' } as unknown as SpaceSpec['redirects'])).toThrow(/is a list/);
    expect(() => space(undefined, { redirects: [] } as unknown as SpaceSpec['settings'])).toThrow(/top of the space/);
  });

  it('is written back at the top of the space', () => {
    const redirects = [{ from: '/a', to: 'plans', status: 301 as const }];
    const { spec } = specFromSpace(space(redirects));

    expect(spec.redirects).toEqual(redirects);
    expect(spec.settings).not.toHaveProperty('redirects');
  });
});
