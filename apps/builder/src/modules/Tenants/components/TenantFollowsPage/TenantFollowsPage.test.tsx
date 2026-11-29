import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import TenantFollowsPage from './TenantFollowsPage';

import type { Element, UrlTest } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ webId: 7 }) }));

const setUrlTest = vi.fn();
const LOLA = { id: 't1', slug: 'lola', name: 'Lola Nails', status: 'active', brand: {} };

const page = (id: string, tenant?: string): Element => ({
  id,
  attributes: { slug: id, ...(tenant ? { tenant } : {}) },
  definition: { rootId: id, label: id, type: 'page', items: [], styleSelectors: { base: '' } }
});

const FLAT = { product: page('product', 'none'), salon: page('salon', 'required'), signIn: page('signIn') };

const opened = (currentPageId: string, urlTest?: UrlTest) => {
  const values: Record<string, unknown> = {
    urlTest,
    'schema.settings.tenants': { brand: {} },
    'schema.flat': FLAT,
    'schema.pageFolders': [],
    'navigation.currentPageId': currentPageId
  };
  vi.mocked(useBuilderStore).mockImplementation(((paths: unknown) =>
    paths === 'urlTest'
      ? [urlTest, setUrlTest]
      : [(paths as string[]).map(path => values[path])]) as unknown as typeof useBuilderStore);
  vi.mocked(useGraphQL).mockReturnValue({ data: [LOLA], isLoading: false } as unknown as ReturnType<typeof useGraphQL>);
  render(<TenantFollowsPage />);
};

const tried = (): UrlTest | undefined =>
  (setUrlTest.mock.lastCall?.[0] as ((current: UrlTest | undefined) => UrlTest) | undefined)?.(undefined);

const AS_LOLA: UrlTest = {
  routeParams: {},
  queryParams: {},
  hostname: '',
  tenant: { id: 't1', slug: 'lola', name: 'Lola Nails', brand: {} }
};

beforeEach(() => {
  setUrlTest.mockReset();
  localStorage.clear();
});

describe('TenantFollowsPage — the canvas drawn for the site of the page open', () => {
  it('draws a business’s page as one of the draft’s businesses', () => {
    opened('salon');
    expect(tried()?.tenant?.slug).toBe('lola');
  });

  it('draws a page of the space’s own as none, at its own address', () => {
    opened('product', AS_LOLA);
    expect(tried()?.tenant).toBeUndefined();
  });

  it('leaves what was tried on a page both share', () => {
    opened('signIn', AS_LOLA);
    expect(setUrlTest).not.toHaveBeenCalled();
  });
});
