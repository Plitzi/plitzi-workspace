import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import TenantList from './TenantList';

const mutateNetwork = vi.hoisted(() => vi.fn());
const reread = vi.hoisted(() => vi.fn());

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate: mutateNetwork }) }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('../TenantRow', () => ({ default: ({ environment }: { environment: string }) => <p>row in {environment}</p> }));

/** The variables the list last asked its tenants with. */
const asked = () => vi.mocked(useGraphQL).mock.lastCall?.[2];

const select = (container: HTMLElement, name: string): HTMLSelectElement => {
  const found = container.querySelector<HTMLSelectElement>(`select[name="${name}"]`);
  if (!found) {
    throw new Error(`No select ${name}`);
  }

  return found;
};

const answer = (tenants: { id: string }[]) =>
  ({ data: { tenants, next: null }, isLoading: false, mutate: reread }) as unknown as ReturnType<typeof useGraphQL>;

const serveOne = () => vi.mocked(useGraphQL).mockReturnValue(answer([{ id: 't1' }]));

beforeEach(() => {
  vi.mocked(useGraphQL).mockReset();
  vi.mocked(useGraphQL).mockReturnValue(answer([]));
  mutateNetwork.mockReset();
  mutateNetwork.mockResolvedValue({ success: true, result: {} });
});

describe('TenantList — one environment’s tenants at a time', () => {
  it('reads the draft’s first, and another environment’s or those waiting when asked', () => {
    serveOne();
    const { container } = render(<TenantList contract={{ brand: {} }} />);

    expect(asked()).toEqual({ environment: 'main', limit: 50 });
    fireEvent.change(select(container, 'tenantsEnvironment'), { target: { value: 'production' } });
    fireEvent.click(screen.getByRole('button', { name: 'Waiting for you' }));
    expect(asked()).toEqual({ environment: 'production', limit: 50, status: 'pending' });
  });

  it('adds a tenant in the environment shown, never in another', async () => {
    const { container } = render(<TenantList contract={{ brand: {} }} />);
    fireEvent.change(select(container, 'tenantsEnvironment'), { target: { value: 'staging' } });
    fireEvent.click(screen.getByText('Add a tenant'));
    fireEvent.change(container.querySelector('input[name="tenantName"]') ?? document.body, {
      target: { value: 'Acme' }
    });
    fireEvent.change(container.querySelector('input[name="tenantSlug"]') ?? document.body, {
      target: { value: 'acme' }
    });
    fireEvent.click(screen.getByText('Add tenant'));

    await waitFor(() => expect(reread).toHaveBeenCalled());
    expect(mutateNetwork).toHaveBeenCalledWith('SpaceCreateTenant', {
      environment: 'staging',
      slug: 'acme',
      name: 'Acme',
      ownerEmail: null,
      ownerRole: null
    });
  });

  it('says when an environment has none yet, with nothing to narrow', () => {
    render(<TenantList contract={{ brand: {} }} />);

    expect(screen.getByText(/No tenants in this environment yet/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Waiting for you' })).toBeNull();
  });

  it('says when none is in the status asked, the others a click away', () => {
    serveOne();
    render(<TenantList contract={{ brand: {} }} />);
    vi.mocked(useGraphQL).mockReturnValue(answer([]));
    fireEvent.click(screen.getByRole('button', { name: 'Waiting for you' }));

    expect(screen.getByText('None here.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'All' })).toBeTruthy();
  });
});
