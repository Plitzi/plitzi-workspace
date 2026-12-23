import { describe, expect, it } from 'vitest';

import { apiContainer, authorSpace, lintSpace, list, listItem, text } from '../../index';
import { IDENTITY } from '../tests/space';

const shop = ({ items, name, singleRecord = false }: { items: string; name: string; singleRecord?: boolean }) => {
  const { schema, style } = authorSpace({
    name: 'Shop',
    settings: IDENTITY,
    permanentUrl: 'shop',
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '',
        body: [
          apiContainer({
            id: 'products',
            runtime: 'server',
            connector: 'shop',
            singleRecord,
            children: singleRecord
              ? [text({ id: 'name', from: name })]
              : [
                  list({
                    id: 'rows',
                    source: 'controlled',
                    bind: { items },
                    children: [listItem({ id: 'row', children: [text({ id: 'name', from: name })] })]
                  })
                ]
          })
        ]
      }
    ]
  });

  return lintSpace({ schema, style }).warnings.filter(({ code }) => code === 'connector-answer-path');
};

describe('lintSpace / what a connector answers', () => {
  // A page wired to a service by the service's own names was served empty, with nothing said to the agent that wrote it.
  it('connector-answer-path — the service’s own shape, read off its provider and off a row', () => {
    expect(shop({ items: 'products.data', name: 'rows.item.values.title' })).toEqual([
      expect.objectContaining({
        elementId: 'rows',
        message: expect.stringContaining('`apiContainer_products.records`') as string
      })
    ]);
    expect(shop({ items: 'products.records', name: 'rows.item.title' })).toEqual([
      expect.objectContaining({
        elementId: 'name',
        message: expect.stringContaining('`list_rows.item.values.title`') as string
      })
    ]);
    expect(shop({ items: '', name: 'products.record.title', singleRecord: true })).toEqual([
      expect.objectContaining({
        message: expect.stringContaining('`apiContainer_products.record.values.title`') as string
      })
    ]);
  });

  it('says nothing of the records, their fields and the provider’s state', () => {
    expect(shop({ items: 'products.records', name: 'rows.item.values.title' })).toEqual([]);
    expect(shop({ items: 'products.records', name: 'products.pageInfo.total' })).toEqual([]);
    expect(shop({ items: '', name: 'products.record.values.title', singleRecord: true })).toEqual([]);
  });
});
