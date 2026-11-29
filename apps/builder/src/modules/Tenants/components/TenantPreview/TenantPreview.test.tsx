import { render, screen } from '@testing-library/react';
import { use } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NetworkContext } from '@plitzi/sdk-shared/network/react';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import TenantPreview, { TenantPreviewStyle } from './TenantPreview';

import type { UrlTest } from '@plitzi/sdk-shared';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));

const CONTRACT: TenantsContract = {
  brand: {
    name: { type: 'text', label: 'Name', default: 'Your salon' },
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary' }
  }
};

const LOLA: NonNullable<UrlTest['tenant']> = {
  id: 't1',
  slug: 'lola',
  name: 'Lola Nails',
  brand: { primary: '#be185d' }
};

const trying = (tenant: UrlTest['tenant'], contract: TenantsContract | null = CONTRACT) => {
  const urlTest: UrlTest = { routeParams: {}, queryParams: {}, hostname: '', ...(tenant ? { tenant } : {}) };
  const values: Record<string, unknown> = { urlTest, 'schema.settings.tenants': contract ?? undefined };
  vi.mocked(useBuilderStore).mockImplementation(((paths: string[]) => [
    paths.map(path => values[path])
  ]) as unknown as typeof useBuilderStore);
};

/** What the canvas reads as the server's tenant. */
const Read = () => {
  const { server } = use(NetworkContext);

  return <p>{server.tenant ? JSON.stringify(server.tenant) : 'no tenant'}</p>;
};

const drawn = () =>
  render(
    <NetworkContext value={{ server: { environment: 'main' } } as never}>
      <TenantPreview>
        <Read />
        <TenantPreviewStyle />
      </TenantPreview>
    </NetworkContext>
  );

beforeEach(() => {
  vi.mocked(useBuilderStore).mockReset();
});

describe('TenantPreview — the canvas tried as one business', () => {
  it('reads it as the server’s tenant, its brand filled with the contract’s defaults, and wears its tokens', () => {
    trying(LOLA);
    const { container } = drawn();

    expect(JSON.parse(screen.getByText(/Lola Nails/).textContent)).toEqual({
      id: 't1',
      slug: 'lola',
      name: 'Lola Nails',
      brand: { name: 'Your salon', primary: '#be185d' },
      features: []
    });
    expect(container.querySelector('style[data-plitzi-tenant]')?.textContent).toContain('--primary: #be185d');
  });

  it('is none — nor any style — when no business is tried, or the space serves none', () => {
    trying(undefined);
    const { container, unmount } = drawn();
    expect(screen.getByText('no tenant')).toBeTruthy();
    expect(container.querySelector('style[data-plitzi-tenant]')).toBeNull();
    unmount();

    trying(LOLA, null);
    drawn();
    expect(screen.getByText('no tenant')).toBeTruthy();
  });
});
