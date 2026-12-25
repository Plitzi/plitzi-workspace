import { describe, expect, it } from 'vitest';

import { CATALOG_TEMPLATE_IDENTITY, catalogTemplateFiles } from './index';
import { space } from '../../templates/catalog/src/space/index';
import { authorSpace } from '../index';
import { validateSpace } from '../schema';

/** The catalog template is a project's first files: it has to author clean, and be the site it says it is. */
describe('templates/catalog', () => {
  const { schema, style, warnings, suggestions } = authorSpace(space);

  // Nor anything to suggest: the first `npm run author` of a new project is what it learns the space's idiom from.
  it('authors a valid space with nothing to warn about, and nothing to suggest but its own share picture', () => {
    expect(validateSpace({ schema, style }).valid).toBe(true);
    expect(warnings).toEqual([]);
    // A shop copied from the template has no picture of its own for a shared link: the one thing it is offered.
    expect(suggestions.map(suggestion => suggestion.code)).toEqual(['share-image-missing']);
  });

  // And the two a shop that reads its products on the server is offered: under maintenance, and when it cannot be served.
  it('is a home, a catalog, a page per product, one for an unknown address and the two that stand in for any', () => {
    expect(schema.pages).toEqual(['home', 'catalog', 'product', 'not-found', 'maintenance', 'unavailable']);
    expect(Object.keys(schema.components)).toEqual(['product-card']);
  });

  it('hands a project its files, the space under the project′s name', () => {
    const files = catalogTemplateFiles({ name: 'Paper Shop' });

    expect(space).toMatchObject(CATALOG_TEMPLATE_IDENTITY);
    expect(Object.keys(files)).toContain('src/data/products.json');
    expect(files['src/space/index.ts']).toContain("name: 'Paper Shop',");
    expect(files['src/space/index.ts']).toContain("siteName: 'Paper Shop'");
    expect(files['src/space/index.ts']).toContain("permanentUrl: 'paper-shop',");
    expect(files['src/space/data.ts']).toContain("from '@plitzi/sdk-authoring'");
    expect(Object.values(files).filter(source => source.includes('eslint-disable'))).toEqual([]);
  });

  // Listed by hand where they are handed out: one left out is a project that imports a file it has not, and never starts.
  it('hands a project every file of the template', () => {
    const template = Object.keys(import.meta.glob('../../templates/catalog/src/**/*.*')).map(file =>
      file.replace('../../templates/catalog/', '')
    );

    expect(Object.keys(catalogTemplateFiles()).sort()).toEqual(template.sort());
  });

  it('reads its data on the server, from the project’s own `src/data/` — which nothing serves', () => {
    expect(schema.flat['home-products'].definition.runtime).toBe('server');
    expect(catalogTemplateFiles()['src/space/data.ts']).toContain("from '../data/products.json'");
  });

  it('has a project with no server fetch it from `public/`, in the browser', () => {
    const files = catalogTemplateFiles({ mode: 'client' });

    expect(Object.keys(files)).toContain('public/data/products.json');
    expect(Object.keys(files)).not.toContain('src/data/products.json');
    expect(files['src/space/data.ts']).toContain("from '../../public/data/products.json'");
    expect(files['src/space/data.ts']).toContain("export const PRODUCTS = { query: '/data/products.json' } as const;");
    expect(files['src/space/data.ts']).not.toContain('src/data');
    expect(files['src/space/index.ts']).toContain('`public/data/products.json`, served by this project');
  });
});
