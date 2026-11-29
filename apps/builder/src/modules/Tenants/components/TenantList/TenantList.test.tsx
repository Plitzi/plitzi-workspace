import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import TenantList from './TenantList';

const mutateNetwork = vi.hoisted(() => vi.fn());
const reread = vi.hoisted(() => vi.fn());

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate: mutateNetwork }) }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('../TenantRow', () => ({ default: ({ environment }: { environment: string }) => <p>row in {environment}</p> }));

/** The variables the list last asked its businesses with. */
const asked = () => vi.mocked(useGraphQL).mock.lastCall?.[2];

const select = (container: HTMLElement, name: string): HTMLSelectElement => {
  const found = container.querySelector<HTMLSelectElement>(`select[name="${name}"]`);
  if (!found) {
    throw new Error(`No select ${name}`);
  }

  return found;
};

beforeEach(() => {
  vi.mocked(useGraphQL).mockReset();
  vi.mocked(useGraphQL).mockReturnValue({
    data: { tenants: [], next: null },
    isLoading: false,
    mutate: reread
  } as unknown as ReturnType<typeof useGraphQL>);
  mutateNetwork.mockReset();
  mutateNetwork.mockResolvedValue({ success: true, result: {} });
});

describe('TenantList — one environment’s businesses at a time', () => {
  it('reads the draft’s first, and another environment’s or those waiting when asked', () => {
    const { container } = render(<TenantList contract={{ brand: {} }} />);

    expect(asked()).toEqual({ environment: 'main', limit: 50 });
    fireEvent.change(select(container, 'tenantsEnvironment'), { target: { value: 'production' } });
    fireEvent.change(select(container, 'tenantsStatus'), { target: { value: 'pending' } });
    expect(asked()).toEqual({ environment: 'production', limit: 50, status: 'pending' });
  });

  it('adds a business in the environment shown, never in another', async () => {
    const { container } = render(<TenantList contract={{ brand: {} }} />);
    fireEvent.change(select(container, 'tenantsEnvironment'), { target: { value: 'staging' } });
    fireEvent.change(container.querySelector('input[name="tenantName"]') ?? document.body, {
      target: { value: 'Acme' }
    });
    fireEvent.change(container.querySelector('input[name="tenantSlug"]') ?? document.body, {
      target: { value: 'acme' }
    });
    fireEvent.click(screen.getByText('Add business'));

    await waitFor(() => expect(reread).toHaveBeenCalled());
    expect(mutateNetwork).toHaveBeenCalledWith('SpaceCreateTenant', {
      environment: 'staging',
      slug: 'acme',
      name: 'Acme',
      ownerEmail: null
    });
  });

  it('says when an environment has none yet, and when none is in the status asked', () => {
    const { container } = render(<TenantList contract={{ brand: {} }} />);

    expect(screen.getByText(/No business in this environment yet/)).toBeTruthy();
    fireEvent.change(select(container, 'tenantsStatus'), { target: { value: 'pending' } });
    expect(screen.getByText('None here.')).toBeTruthy();
  });
});
