import { describe, expect, it, vi } from 'vitest';

import { sampleConnector } from './sample';

import type { ConnectorManifest } from './types';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(() => Promise.resolve([{ address: '203.0.113.10', family: 4 }]))
}));

const manifest: ConnectorManifest = {
  id: 'cms',
  baseUrl: 'https://cms.example.com',
  auth: { in: 'header', name: 'Authorization', value: 'Bearer {{credential.token}}' },
  endpoints: { read: { list: { path: '/api/{{resource}}', query: { limit: '{{limit}}' }, itemsPath: 'data' } } },
  // What is chosen already never narrows what there is to choose from.
  fields: { title: 'text' }
};

const answering = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>(() => Promise.resolve(Response.json(body, { status })));

const sample = (fetchImpl: typeof fetch, endpoint?: string) =>
  sampleConnector({ manifest, endpoint, resource: 'posts', credential: { token: 's3cret' }, fetchImpl });

describe('sampleConnector', () => {
  it('tells every field a few records hold, with what each looks like and a value of it', async () => {
    const fetchImpl = answering({
      data: [
        { id: 1, title: 'Opening night', cover: null, body: '<p>Hi</p>', price: 12, live: true },
        {
          id: 2,
          title: 'Second',
          cover: { url: 'https://cms.example.com/a.jpg' },
          mail: 'ana@example.com',
          day: '2026-12-25',
          page: 'https://example.com/a',
          shots: [{ url: '/a.png' }],
          images: ['https://cms.example.com/a.jpg'],
          tags: ['new'],
          notes: 'x'.repeat(200)
        }
      ]
    });
    const { fields, problem } = await sample(fetchImpl);

    expect(problem).toBeUndefined();
    expect(Object.fromEntries(fields.map(({ name, type }) => [name, type]))).toEqual({
      id: 'number',
      title: 'text',
      cover: 'image',
      body: 'richText',
      price: 'number',
      live: 'switch',
      mail: 'email',
      day: 'date',
      page: 'link',
      shots: 'multiImage',
      images: 'multiImage',
      tags: 'text',
      notes: 'text'
    });
    expect(fields.find(({ name }) => name === 'title')?.sample).toBe('Opening night');
    expect(fields.find(({ name }) => name === 'notes')?.sample).toHaveLength(81);

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://cms.example.com/api/posts?limit=10');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer s3cret');
  });

  it.each([
    [401, 'The API answered 401 for /api/posts. Check the credential and how it is sent.'],
    [404, 'The API answered 404 for /api/posts. Check the collection and the path of the endpoint.'],
    [500, 'The API answered 500 for /api/posts. Try again in a moment.']
  ])('says what to look at when the API answers %i', async (status, problem) => {
    expect(await sample(answering({}, status))).toEqual({ fields: [], problem });
  });

  it('says why nothing was read, whatever the reason, and never throws', async () => {
    expect((await sample(answering({ data: [] }))).problem).toMatch(/^It answered no record/);
    expect((await sample(answering({ data: [{}] }))).problem).toMatch(/^Its records hold no field/);
    expect((await sample(answering({ data: [] }), 'news')).problem).toBe(
      'This connector has no read endpoint named "news".'
    );
    expect((await sample(vi.fn<typeof fetch>(() => Promise.resolve(new Response('<html>'))))).problem).toMatch(
      /^The API did not answer with JSON/
    );
    expect((await sample(vi.fn<typeof fetch>(() => Promise.reject(new TypeError('fetch failed'))))).problem).toBe(
      'The API could not be read: fetch failed.'
    );
  });
});
