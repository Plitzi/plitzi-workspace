import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import BasicAuthProvider from './BasicAuthProvider';

const mockFetch = vi.fn<typeof fetch>();

const inSeconds = (offset: number) => Math.floor(Date.now() / 1000) + offset;

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const session = (expiresAt: number) => ({
  details: { id: 1, username: 'ada', permissions: ['tenantManage'] },
  access_token: 'token',
  expire_at: expiresAt
});

beforeAll(() => {
  vi.stubGlobal('fetch', mockFetch);
});

beforeEach(() => {
  mockFetch.mockReset();
  localStorage.clear();
});

/** One product serving many businesses, each under its path on one host (`/lola`): who the visitor is there is that
 *  business's — the roles they hold in it — and the next one's under the same host is another answer. */
describe('BasicAuthProvider on a page drawn for a business named by its path', () => {
  const ownApi = { loginUrl: '/auth/login', userUrl: '/auth/session', logoutUrl: '/auth/logout' };
  const drawnUnder = (base: string) => {
    const meta = document.createElement('meta');
    meta.name = 'plitzi-tenant-base';
    meta.content = base;
    document.head.append(meta);

    return () => {
      meta.remove();
    };
  };

  it('signs in under the business’s path, so it is told what it holds there', async () => {
    const leave = drawnUnder('/lola');
    try {
      const provider = new BasicAuthProvider({ ...ownApi });
      mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

      await provider.login({ username: 'ada', password: 'pw' });

      // Asked at `/auth/login`, the server answered for no business: an owner signed in holding nothing in theirs.
      expect(mockFetch.mock.calls[0]?.[0]).toBe('/lola/auth/login');
    } finally {
      leave();
    }
  });

  it('keeps the session it learnt for that business only', async () => {
    const leave = drawnUnder('/lola');
    try {
      const provider = new BasicAuthProvider({ ...ownApi });
      mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));
      await provider.login({ username: 'ada', password: 'pw' });

      expect(localStorage.getItem('plitzi_auth_session/lola')).not.toBeNull();
      // Read under another business of the host, it handed this one's permissions to the other's pages.
      expect(localStorage.getItem('plitzi_auth_session')).toBeNull();
    } finally {
      leave();
    }
  });

  it('asks a host’s own address as it is on a page drawn for no business', async () => {
    const provider = new BasicAuthProvider({ ...ownApi });
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.login({ username: 'ada', password: 'pw' });

    expect(mockFetch.mock.calls[0]?.[0]).toBe('/auth/login');
  });
});
