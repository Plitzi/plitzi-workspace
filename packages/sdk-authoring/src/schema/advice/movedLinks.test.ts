import { describe, expect, it } from 'vitest';

import { suggestSpace } from '../../index';
import { step, withChange } from '../lint/tests/lintFixture';

import type { Documents } from '../lint/tests/lintFixture';

const said = (change: (documents: Documents) => void) =>
  suggestSpace(withChange(change)).filter(({ code }) => code === 'link-to-moved-address');

const REDIRECTS = [{ from: '/us/:who', to: '/about' }];

describe('links to an address that moved', () => {
  it('are said in one, by the address each is written to', () => {
    const suggestions = said(({ schema }) => {
      schema.settings.redirects = REDIRECTS;
      schema.flat['to-about'].attributes.href = '/us/ana?ref=home#team';
      schema.flat.go.definition.interactions = {
        n1: step('n1', 'trigger', 'onClick', { afterNode: 'n2' }),
        n2: step('n2', 'globalCallback', 'navigate', { beforeNode: 'n1', params: { urlType: 'page', url: '/us/leo' } })
      };
    });

    expect(suggestions).toHaveLength(1);
    expect(suggestions[0].elementIds.sort()).toEqual(['go', 'to-about']);
    expect(suggestions[0].subjects?.sort()).toEqual(['/us/ana', '/us/leo']);
    expect(suggestions[0].message).toContain('/us/ana → /about ("to-about")');
  });

  it('are none where a page answers, nothing does, or a binding writes the address', () => {
    const none = (href: string, bound = false) =>
      said(({ schema }) => {
        schema.settings.redirects = [...REDIRECTS, { from: '/about', to: 'https://example.com' }];
        const link = schema.flat['to-about'];
        link.attributes.href = href;
        if (bound) {
          link.definition.bindings = { attributes: [{ id: 'b1', to: 'href', source: 'state.slug' }] };
        }
      });

    expect(none('/about')).toEqual([]);
    expect(none('/abuot')).toEqual([]);
    expect(none('/us/ana', true)).toEqual([]);
  });

  it('count the addresses past the first five', () => {
    const [{ message }] = said(({ schema }) => {
      schema.settings.redirects = REDIRECTS;
      for (let at = 0; at < 7; at += 1) {
        const id = `link-${String(at)}`;
        schema.flat[id] = structuredClone(schema.flat['to-about']);
        schema.flat[id].id = id;
        schema.flat[id].attributes.href = `/us/${id}`;
      }
    });

    expect(message).toContain('and 2 addresses more');
  });
});
