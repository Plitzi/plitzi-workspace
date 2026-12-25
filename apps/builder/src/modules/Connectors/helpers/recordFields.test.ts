import { describe, expect, it } from 'vitest';

import { asksCollection, fieldsToChoose, joinSeen, readableEndpoints } from './recordFields';

import type { ConnectorManifestDraft, ConnectorSampleField } from '@plitzi/sdk-shared';

const manifest: ConnectorManifestDraft = {
  baseUrl: 'https://cms.example.com',
  endpoints: {
    read: {
      list: { path: '/{{resource}}' },
      news: { path: '/news' },
      detail: { path: '/{{resource}}/{{routeParams.id}}' },
      search: { path: '/search', query: { q: '{{ queryParams.q }}' } }
    }
  }
};

const seen: ConnectorSampleField[] = [
  { name: 'title', type: 'text', sample: 'Opening night' },
  { name: 'authorEmail', type: 'email', sample: 'ana@example.com' }
];

describe('the fields of a record, chosen in the form', () => {
  it('are read through the endpoints that need nothing of a visit', () => {
    expect(readableEndpoints(manifest)).toEqual(['list', 'news']);
  });

  it('are read of a collection only where the endpoint takes one', () => {
    expect(asksCollection(manifest, 'list')).toBe(true);
    expect(asksCollection(manifest, 'news')).toBe(false);
    expect(asksCollection(manifest, 'gone')).toBe(false);
  });

  it('are the chosen ones, with a value of theirs when one was seen, then the rest seen', () => {
    expect(fieldsToChoose({ price: 'number', title: 'richText' }, seen)).toEqual([
      { name: 'price', type: 'number', sample: '' },
      { name: 'title', type: 'richText', sample: 'Opening night' },
      seen[1]
    ]);
    expect(fieldsToChoose(undefined, seen)).toEqual(seen);
  });

  it('keep what was seen of another collection', () => {
    const read: ConnectorSampleField[] = [{ name: 'title', type: 'text', sample: 'Ana' }];

    expect(joinSeen(seen, read)).toEqual([seen[1], read[0]]);
  });
});
