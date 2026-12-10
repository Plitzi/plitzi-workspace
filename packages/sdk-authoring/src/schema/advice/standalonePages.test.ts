import { describe, expect, it } from 'vitest';

import { apiContainer, authorSpace, button, form, heading, paragraph } from '../../index';

import type { PageSpec, SpaceSpec } from '../../index';

/** The pages that stand in for the page asked this space is offered. */
const offered = (spec: SpaceSpec): string[] =>
  authorSpace(spec)
    .suggestions.filter(suggestion => ['maintenance-page', 'unavailable-page'].includes(suggestion.code))
    .map(suggestion => suggestion.code);

const home = (body: PageSpec['body'], more: Partial<PageSpec> = {}): PageSpec => ({
  id: 'home',
  name: 'Home',
  slug: '',
  isDefault: true,
  body,
  ...more
});

const space = (pages: PageSpec[]): SpaceSpec => ({ name: 'Café', permanentUrl: 'cafe', pages });

const menu = () =>
  apiContainer({ id: 'menu', runtime: 'server', query: 'https://api.example.com/menu', method: 'get', children: [] });

describe('maintenance-page and unavailable-page, suggestions', () => {
  // A page of words alone asks nothing of a server: neither page pays its way there.
  it('offers neither to a space whose pages ask its server for nothing', () => {
    expect(offered(space([home([heading('Café', { id: 'title' })])]))).toEqual([]);
  });

  it('offers both to a space whose pages are drawn with what a server provider answers', () => {
    expect(offered(space([home([menu()])]))).toEqual(['maintenance-page', 'unavailable-page']);
  });

  // A form asks the server, and is what a maintenance window refuses; it draws nothing a server answered.
  it('offers the maintenance page alone to a space whose pages send a form', () => {
    expect(
      offered(space([home([form({ id: 'contact', children: [button('Send', { id: 'send', subType: 'submit' })] })])]))
    ).toEqual(['maintenance-page']);
  });

  it('offers none the space has', () => {
    const closed: PageSpec = { id: 'closed', name: 'Closed', type: 'maintenance', body: [paragraph('Back soon')] };
    const down: PageSpec = { id: 'down', name: 'Down', type: 'unavailable', body: [paragraph('Back soon')] };

    expect(offered(space([home([menu()]), closed, down]))).toEqual([]);
  });

  // An essential provider with no unavailable page is warned (`essential-unshown`): said there, not twice.
  it('leaves the unavailable page to the warning where a provider is essential', () => {
    const essential = apiContainer({
      id: 'payments',
      runtime: 'server',
      essential: true,
      query: 'https://api.example.com/prices',
      method: 'get',
      children: []
    });
    const { warnings, suggestions } = authorSpace(space([home([essential])]));

    expect(warnings.map(warning => warning.code)).toContain('essential-unshown');
    expect(suggestions.map(suggestion => suggestion.code)).not.toContain('unavailable-page');
  });

  it('is declined on the home page', () => {
    expect(offered(space([home([menu()], { quiet: ['maintenance-page', 'unavailable-page'] })]))).toEqual([]);
  });
});
