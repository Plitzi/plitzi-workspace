import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import TenantPlans from './TenantPlans';

import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

const BASE: TenantsContract = { brand: { name: { type: 'text', label: 'Name' } } };

describe('TenantPlans — what the space sells its businesses, and what they keep sealed', () => {
  it('starts selling with a default plan, and adds another', () => {
    const save = vi.fn(() => true);
    const { rerender } = render(<TenantPlans contract={BASE} save={save} />);
    fireEvent.click(screen.getByText('Sell plans'));
    expect(save).toHaveBeenLastCalledWith({ ...BASE, plans: { free: { label: 'Free', features: [], default: true } } });

    const selling: TenantsContract = { ...BASE, plans: { free: { label: 'Free', features: [], default: true } } };
    rerender(<TenantPlans contract={selling} save={save} />);
    fireEvent.click(screen.getByText('Add a plan'));
    expect(save).toHaveBeenLastCalledWith({
      ...BASE,
      plans: { free: { label: 'Free', features: [], default: true }, plan: { label: 'New plan', features: [] } }
    });
  });

  it('keeps one plan the default, and its features as a list', () => {
    const save = vi.fn(() => true);
    const contract: TenantsContract = {
      ...BASE,
      plans: { free: { label: 'Free', features: [], default: true }, standard: { label: 'Standard', features: [] } }
    };
    const { container } = render(<TenantPlans contract={contract} save={save} />);

    fireEvent.click(container.querySelector('input[name="plan-standard-default"]') ?? document.body);
    expect(save).toHaveBeenLastCalledWith({
      ...BASE,
      plans: { free: { label: 'Free', features: [] }, standard: { label: 'Standard', features: [], default: true } }
    });
    fireEvent.change(container.querySelector('input[name="plan-standard-features"]') ?? document.body, {
      target: { value: 'payments, customDomain' }
    });
    expect(save).toHaveBeenLastCalledWith({
      ...BASE,
      plans: {
        free: { label: 'Free', features: [], default: true },
        standard: { label: 'Standard', features: ['payments', 'customDomain'] }
      }
    });
  });

  it('adds a secret and removes one, taking the list off when it is empty', () => {
    const save = vi.fn(() => true);
    const { rerender } = render(<TenantPlans contract={BASE} save={save} />);
    fireEvent.click(screen.getByText('Add a secret'));
    expect(save).toHaveBeenLastCalledWith({ ...BASE, secrets: { apiKey: { label: 'API key' } } });

    rerender(<TenantPlans contract={{ ...BASE, secrets: { apiKey: { label: 'API key' } } }} save={save} />);
    fireEvent.click(screen.getByLabelText('Remove the secret apiKey'));
    expect(save).toHaveBeenLastCalledWith(BASE);
  });

  it('prices a plan once the space bills plans, and an emptied price makes it the space’s people’s to give again', () => {
    const save = vi.fn(() => true);
    const plans = { free: { label: 'Free', features: [], default: true }, pro: { label: 'Pro', features: [] } };
    const unbilled: TenantsContract = { ...BASE, plans };
    const { container, rerender } = render(<TenantPlans contract={unbilled} save={save} />);
    const price = (): HTMLInputElement | null => container.querySelector('input[name="plan-pro-price"]');

    // The default plan costs nothing: it has no price to set.
    expect(container.querySelector('input[name="plan-free-price"]')).toBeNull();
    expect(price()?.disabled).toBe(true);

    const billed: TenantsContract = { ...unbilled, billing: { provider: 'stripe', credential: 'stripe-live' } };
    rerender(<TenantPlans contract={billed} save={save} />);
    fireEvent.change(price() ?? document.body, { target: { value: '24,5' } });
    expect(save).toHaveBeenLastCalledWith({
      ...billed,
      plans: {
        ...plans,
        pro: { label: 'Pro', features: [], price: { currency: 'EUR', interval: 'month', amount: 24.5 } }
      }
    });

    const priced: TenantsContract = {
      ...billed,
      plans: {
        ...plans,
        pro: { label: 'Pro', features: [], price: { currency: 'EUR', interval: 'month', amount: 24.5 } }
      }
    };
    rerender(<TenantPlans contract={priced} save={save} />);
    fireEvent.change(container.querySelector('select[name="plan-pro-interval"]') ?? document.body, {
      target: { value: 'year' }
    });
    expect(save).toHaveBeenLastCalledWith({
      ...priced,
      plans: {
        ...plans,
        pro: { label: 'Pro', features: [], price: { currency: 'EUR', interval: 'year', amount: 24.5 } }
      }
    });

    fireEvent.change(price() ?? document.body, { target: { value: '' } });
    expect(save).toHaveBeenLastCalledWith({ ...priced, plans });
  });
});
