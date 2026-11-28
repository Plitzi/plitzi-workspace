import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { fetchPart } from './spaceParts';

const mockFetch = vi.fn<typeof fetch>();

const part = { root: 'page-2', flat: {} };

beforeAll(() => {
  vi.stubGlobal('fetch', mockFetch);
});

afterEach(() => {
  mockFetch.mockReset();
  document.head.querySelector('meta[name="plitzi-tenant-base"]')?.remove();
});

describe('fetchPart', () => {
  it('asks the host’s own address on a page drawn for no business', async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify(part)));

    await fetchPart('root-part');

    expect(mockFetch.mock.calls[0]?.[0]).toBe('/_plitzi/space/part/root-part.json');
  });

  it('asks under the business’s path on a page drawn for one', async () => {
    const meta = document.createElement('meta');
    meta.name = 'plitzi-tenant-base';
    meta.content = '/lola';
    document.head.append(meta);
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify(part)));

    await fetchPart('owner-part');

    // From the host's root, the part was split for no business: its owner was withheld their dashboard.
    expect(mockFetch.mock.calls[0]?.[0]).toBe('/lola/_plitzi/space/part/owner-part.json');
  });
});
