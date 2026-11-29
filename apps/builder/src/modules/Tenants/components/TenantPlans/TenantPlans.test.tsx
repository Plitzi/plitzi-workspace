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
});
