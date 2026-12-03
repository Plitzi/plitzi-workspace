import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';

import { offlineDataOf, oneEmptyPage } from './tests/offlineData';
import { createJsonAdapters } from '../../adapters/jsonAdapters';
import { pageServerWith } from '../../core/tests/pageServer';

import type { SSRServer } from '../../types';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Schema, SSRUser } from '@plitzi/sdk-shared';

/**
 * A page that says who may see it, over real HTTP: a visitor who may not is answered with its refusal and never its
 * content — not in the page, not in the space the browser fetches beside it, not by that space's name passed on.
 */

const PORT = await unusedPort();
const base = `http://127.0.0.1:${String(PORT)}`;
const PORT_INSTEAD = await unusedPort();
const SECRET = 'The release checklist, step by step';
const VAULT = 'The pools of every replica, live';

const schema: Schema = {
  ...oneEmptyPage,
  pages: ['home', 'staff', 'vault'],
  flat: {
    ...oneEmptyPage.flat,
    vault: {
      id: 'vault',
      attributes: {
        slug: 'back-office-vault',
        folder: '',
        default: false,
        access: { permissions: ['adminManage'] },
        unauthorizedBehaviour: 'notFound'
      },
      definition: { type: 'page', label: 'vault', rootId: 'vault', items: ['vault-text'], styleSelectors: { base: '' } }
    },
    'vault-text': {
      id: 'vault-text',
      attributes: { content: VAULT },
      definition: {
        type: 'text',
        label: 'vault-text',
        rootId: 'vault',
        parentId: 'vault',
        items: [],
        styleSelectors: { base: '' }
      }
    },
    staff: {
      id: 'staff',
      attributes: { slug: 'staff', folder: '', default: false, access: { permissions: ['adminManage'] } },
      definition: { type: 'page', label: 'staff', rootId: 'staff', items: ['secret'], styleSelectors: { base: '' } }
    },
    secret: {
      id: 'secret',
      attributes: { content: SECRET },
      definition: {
        type: 'text',
        label: 'secret',
        rootId: 'staff',
        parentId: 'staff',
        items: [],
        styleSelectors: { base: '' }
      }
    }
  }
};

/** Who is asking, as the test says: a header naming their permissions, or nobody. */
const userOf = (req: SSRRequest): SSRUser | undefined => {
  const header = req.headers['x-test-permissions'];
  if (typeof header !== 'string') {
    return undefined;
  }

  return {
    token: `t-${header}`,
    id: 1,
    username: 'reader',
    email: 'reader@example.com',
    verified: true,
    roles: [],
    permissions: header.split(',').filter(Boolean)
  };
};

let server: SSRServer;

const documentPath = (html: string): string => /const __plitziSpaceUrl = "([^"]+)"/.exec(html)?.[1] ?? '';

const as = (permissions?: string): RequestInit =>
  permissions === undefined ? {} : { headers: { 'x-test-permissions': permissions } };

beforeAll(async () => {
  server = pageServerWith({
    port: PORT,
    devMode: true,
    adapters: {
      ...createJsonAdapters({ offlineData: offlineDataOf(schema) }),
      identity: { getUser: req => Promise.resolve(userOf(req)) }
    }
  });
  await server.listen(PORT, '127.0.0.1');

  await vi.waitFor(async () => {
    expect((await fetch(`${base}/`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
});

describe('a page for some permissions', () => {
  it('is drawn whole, and sent in the space, for a visitor who holds them', async () => {
    const response = await fetch(`${base}/staff`, as('adminManage'));
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain(SECRET);
    expect(await (await fetch(`${base}${documentPath(html)}`, as('adminManage'))).text()).toContain(SECRET);
  });

  it('answers 403 to a visitor signed in without them, and sends its content nowhere', async () => {
    const response = await fetch(`${base}/staff`, as('spaceView'));
    const html = await response.text();

    expect(response.status).toBe(403);
    expect(html).not.toContain(SECRET);
    expect(html).toContain('data-withheld="forbidden"');
    expect(await (await fetch(`${base}${documentPath(html)}`, as('spaceView'))).text()).not.toContain(SECRET);
  });

  it('answers 401 to a visitor signed out', async () => {
    const response = await fetch(`${base}/staff`);

    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain(SECRET);
  });

  it('withholds it from every page of the space, not only its own', async () => {
    const html = await (await fetch(`${base}/`)).text();

    expect(await (await fetch(`${base}${documentPath(html)}`)).text()).not.toContain(SECRET);
  });

  // A space is named by its content: the name of one built for somebody with access, passed on, is not a way in.
  it('does not hand the space built for somebody with access to somebody without it, by its name', async () => {
    const html = await (await fetch(`${base}/staff`, as('adminManage'))).text();
    const path = documentPath(html);

    expect(await (await fetch(`${base}${path}`)).text()).not.toContain(SECRET);
    expect(await (await fetch(`${base}${path}`, as('spaceView'))).text()).not.toContain(SECRET);
  });
});

// A back-office says nothing to whoever probes its paths: a 401 or a 403 is an answer that something is there.
describe('a page hidden from whoever it is not for', () => {
  it('answers what a path the space does not have answers, signed out or in, and sends nothing of it', async () => {
    const nothing = await fetch(`${base}/no-page-here`, as('spaceView'));
    await nothing.text();

    for (const who of [undefined, 'spaceView']) {
      const response = await fetch(`${base}/back-office-vault`, as(who));
      const html = await response.text();

      expect(response.status).toBe(nothing.status);
      expect(response.status).toBe(404);
      expect(html).not.toContain(VAULT);
      // The path asked is echoed as any path is; what would tell is the page itself — its id, in the page or the space.
      expect(html).not.toContain('"vault"');
      expect(await (await fetch(`${base}${documentPath(html)}`, as(who))).text()).not.toContain('back-office-vault');
    }
  });

  it('is drawn whole for a visitor it is for', async () => {
    const response = await fetch(`${base}/back-office-vault`, as('adminManage'));

    expect(response.status).toBe(200);
    expect(await response.text()).toContain(VAULT);
  });
});

// A space spoke of a page withheld in the platform's few words, and could say nothing of its own: where to ask, how
// to join. The page it names is drawn instead, inside the same layout, with the same status.
describe('a page withheld, where the space names one to draw instead', () => {
  const OWN_WORDS = 'Members only: ask the front desk for a pass';
  const instead = `http://127.0.0.1:${String(PORT_INSTEAD)}`;
  let withPage: SSRServer;

  beforeAll(async () => {
    withPage = pageServerWith({
      port: PORT_INSTEAD,
      devMode: true,
      adapters: {
        ...createJsonAdapters({
          offlineData: offlineDataOf({
            ...schema,
            settings: { ...schema.settings, withheldPage: 'noAccess' },
            pages: [...schema.pages, 'noAccess'],
            flat: {
              ...schema.flat,
              noAccess: {
                id: 'noAccess',
                attributes: { slug: 'no-access', folder: '', default: false },
                definition: {
                  type: 'page',
                  label: 'noAccess',
                  rootId: 'noAccess',
                  items: ['ownWords'],
                  styleSelectors: { base: '' }
                }
              },
              ownWords: {
                id: 'ownWords',
                attributes: { content: OWN_WORDS },
                definition: {
                  type: 'text',
                  label: 'ownWords',
                  rootId: 'noAccess',
                  parentId: 'noAccess',
                  items: [],
                  styleSelectors: { base: '' }
                }
              }
            }
          })
        }),
        identity: { getUser: req => Promise.resolve(userOf(req)) }
      }
    });
    await withPage.listen(PORT_INSTEAD, '127.0.0.1');

    await vi.waitFor(async () => {
      expect((await fetch(`${instead}/`)).status).toBe(200);
    });
  });

  afterAll(async () => {
    await withPage.close();
  });

  it('draws it with the refusal’s status, and nothing of the page withheld', async () => {
    const forbidden = await fetch(`${instead}/staff`, as('spaceView'));
    const html = await forbidden.text();

    expect(forbidden.status).toBe(403);
    expect(html).toContain(OWN_WORDS);
    expect(html).not.toContain('data-withheld');
    expect(html).not.toContain(SECRET);
    expect((await fetch(`${instead}/staff`)).status).toBe(401);
  });
});
