import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { billingOf, standingOf } from './helpers';
import TenantRow from './TenantRow';

import type { SpaceTenant } from '@plitzi/sdk-shared';
import type { TenantStatus } from '@plitzi/sdk-shared/tenants';

const mutate = vi.hoisted(() => vi.fn());

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate }) }));
vi.mock('@plitzi/plitzi-ui/Modal', () => ({ default: {}, useModal: () => ({ showDialog: vi.fn() }) }));

const tenantIn = (status: TenantStatus): SpaceTenant => ({
  id: '0193a1b2-0000-7000-8000-000000000001',
  slug: 'bloom',
  name: 'Bloom Studio',
  status,
  brand: {},
  plan: null,
  seats: null,
  billing: null,
  suspension: null,
  features: [],
  addresses: ['https://turnero.example/bloom'],
  domains: []
});

const drawn = (status: TenantStatus) => {
  const onChanged = vi.fn(() => Promise.resolve());
  render(
    <TenantRow
      tenant={tenantIn(status)}
      contract={{ brand: {}, roles: { owner: ['tenantManage'] } }}
      environment="staging"
      onChanged={onChanged}
    />
  );

  return onChanged;
};

beforeEach(() => {
  mutate.mockReset();
  mutate.mockResolvedValue({ success: true, result: {} });
});

describe('TenantRow — where a tenant stands, and what may be done with it', () => {
  it('takes one that waits, in its own environment, and says what its visitors now see', async () => {
    const onChanged = drawn('pending');

    expect(screen.getAllByText('Waiting for you').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'More for Bloom Studio' }));
    expect(screen.queryByText('Suspend')).toBeNull();
    fireEvent.click(screen.getByText('Take it'));

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(mutate).toHaveBeenCalledWith('SpaceUpdateTenant', {
      environment: 'staging',
      id: '0193a1b2-0000-7000-8000-000000000001',
      status: 'active'
    });
    expect(screen.getByText(/Bloom Studio is served/)).toBeTruthy();
  });

  it('turns one that waits down, and serves one turned down or suspended again', async () => {
    drawn('pending');
    fireEvent.click(screen.getByText('Turn down'));
    await waitFor(() =>
      expect(mutate).toHaveBeenCalledWith('SpaceUpdateTenant', expect.objectContaining({ status: 'rejected' }))
    );

    for (const status of ['rejected', 'suspended'] as const) {
      // Unmounted as React mounted it: emptying the body under it left a menu drawn on the window behind.
      cleanup();
      drawn(status);
      expect(screen.queryByText('Take it')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'More for Bloom Studio' }));
      expect(screen.getByText('Serve again')).toBeTruthy();
    }
  });

  it('suspends one served, and says why when the platform refuses', async () => {
    mutate.mockResolvedValueOnce({ success: false, error: 'You may not manage this space' });
    drawn('active');

    expect(screen.queryByText('Waiting for you')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More for Bloom Studio' }));
    fireEvent.click(screen.getByText('Suspend'));
    await waitFor(() => expect(screen.getByText('You may not manage this space')).toBeTruthy());
  });

  it('shows the plan a tenant is on and moves it to another, where the space sells plans', async () => {
    const onChanged = vi.fn(() => Promise.resolve());
    const { container } = render(
      <TenantRow
        tenant={{ ...tenantIn('active'), plan: null }}
        contract={{
          brand: {},
          plans: {
            free: { label: 'Free', features: [], default: true },
            standard: { label: 'Standard', features: ['payments'] }
          }
        }}
        environment="staging"
        onChanged={onChanged}
      />
    );
    const plan = container.querySelector<HTMLSelectElement>('select[name="plan-0193a1b2-0000-7000-8000-000000000001"]');
    expect(plan?.value).toBe('free');

    fireEvent.change(plan ?? document.body, { target: { value: 'standard' } });
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(mutate).toHaveBeenCalledWith('SpaceUpdateTenant', {
      environment: 'staging',
      id: '0193a1b2-0000-7000-8000-000000000001',
      plan: 'standard'
    });
    expect(screen.getByText(/Bloom Studio is on the Standard plan/)).toBeTruthy();
  });

  it('shows no plan where the space sells none', () => {
    drawn('active');
    expect(document.querySelector('select[name^="plan-"]')).toBeNull();
  });
});

describe('a subscription paid by hand', () => {
  const manual = { provider: 'manual' as const, plan: 'standard', status: 'active' as const, renewsAt: 1798675200 };

  it('says until when it is paid, the seats bought, and that it is overdue past its day', () => {
    expect(billingOf({ ...manual, seats: 2 })).toEqual({
      label: `Paid by hand until ${new Date(1798675200 * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · +2 seats`,
      tone: 'success'
    });
    expect(billingOf({ ...manual, status: 'past_due' }).tone).toBe('danger');
    expect(billingOf({ ...manual, status: 'past_due' }).label).toContain('Paid by hand: overdue since');
  });
});

describe('a suspended tenant’s badge', () => {
  it('says why: unpaid, hidden by its reports, or stopped by the space’s people', () => {
    expect(standingOf({ status: 'suspended', suspension: { reason: 'unpaid', note: null, at: 1 } })).toEqual({
      label: 'Suspended · unpaid',
      tone: 'caution'
    });
    expect(standingOf({ status: 'suspended', suspension: { reason: 'reports', note: null, at: 1 } }).label).toBe(
      'Hidden · reported'
    );
    expect(standingOf({ status: 'suspended', suspension: { reason: 'manual', note: 'Fraud', at: 1 } }).label).toBe(
      'Suspended'
    );
    expect(standingOf({ status: 'active', suspension: null }).label).toBe('Served');
  });
});
