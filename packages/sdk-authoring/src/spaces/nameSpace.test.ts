import { describe, expect, it } from 'vitest';

import { blankSpace } from '.';
import { nameSpace } from './nameSpace';

import type { Schema } from '@plitzi/sdk-shared';

const named = (schema: Schema) => JSON.stringify(schema);

describe('nameSpace', () => {
  // A space made from the blank one was called "New space" by its tab, its shared links and search engines.
  it('names the blank space as the space it now is, wherever it named itself', () => {
    const schema = nameSpace(blankSpace().schema, 'Test MCP');

    expect(schema.settings.siteName).toBe('Test MCP');
    expect(schema.flat.home.attributes.seoStructuredData).toEqual([
      expect.objectContaining({ '@type': 'WebSite', name: 'Test MCP' })
    ]);
    expect(named(schema)).not.toContain('New space');
  });

  // A template's pages may describe other things by name — a product, the café's opening hours: those are its author's.
  it('leaves JSON-LD about something else, and what is not a page, as it was', () => {
    const blank = blankSpace().schema;
    const home = blank.flat.home;
    const schema = nameSpace(
      {
        ...blank,
        flat: {
          ...blank.flat,
          home: {
            ...home,
            attributes: {
              ...home.attributes,
              seoStructuredData: [
                { '@context': 'https://schema.org', '@type': 'WebSite', name: 'New space' },
                { '@context': 'https://schema.org', '@type': 'Product', name: 'Espresso' }
              ]
            }
          }
        }
      },
      'Café Lumen'
    );

    expect(schema.flat.home.attributes.seoStructuredData).toEqual([
      { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Café Lumen' },
      { '@context': 'https://schema.org', '@type': 'Product', name: 'Espresso' }
    ]);
  });

  it('names a space that said no name of its own, and leaves the document it was given untouched', () => {
    const blank = blankSpace().schema;
    const unnamed = { ...blank, settings: { ...blank.settings, siteName: undefined } };
    const before = named(unnamed);

    expect(nameSpace(unnamed, 'Bakery').settings.siteName).toBe('Bakery');
    expect(named(unnamed)).toBe(before);
  });

  it('refuses an empty name', () => {
    expect(() => nameSpace(blankSpace().schema, '  ')).toThrow(/empty name/);
  });
});
