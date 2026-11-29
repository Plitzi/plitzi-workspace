import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import TenantBilling from './TenantBilling';

import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

const BASE: TenantsContract = {
  brand: { name: { type: 'text', label: 'Name' } },
  plans: { free: { label: 'Free', features: [], default: true }, pro: { label: 'Pro', features: [] } }
};
const CREDENTIALS = [
  { identifier: 'stripe-live', name: 'Stripe (live)', provider: 'stripe' },
  { identifier: 'paypal-app', name: 'PayPal app', provider: 'paypal' },
  { identifier: 'mail', name: 'Mail', provider: 'smtp' }
];

describe('TenantBilling — through what businesses pay for a plan', () => {
  it('takes a provider with its first account there, and offers only that provider’s accounts', () => {
    const save = vi.fn(() => true);
    const { container, rerender } = render(<TenantBilling contract={BASE} save={save} credentials={CREDENTIALS} />);

    fireEvent.change(container.querySelector('select[name="billing-provider"]') ?? document.body, {
      target: { value: 'paypal' }
    });
    expect(save).toHaveBeenLastCalledWith({ ...BASE, billing: { provider: 'paypal', credential: 'paypal-app' } });

    rerender(
      <TenantBilling
        contract={{ ...BASE, billing: { provider: 'paypal', credential: 'paypal-app' } }}
        save={save}
        credentials={CREDENTIALS}
      />
    );
    const offered = [
      ...(container.querySelector('select[name="billing-credential"]')?.querySelectorAll('option') ?? [])
    ];
    expect(offered.map(option => option.value)).toEqual(['', 'paypal-app']);
    // No plan has a price yet: it says what to do next.
    expect(screen.getByText(/Give a plan a price below/u)).toBeTruthy();
  });

  it('says when the space keeps no account of the provider, and takes billing away', () => {
    const save = vi.fn(() => true);
    const contract: TenantsContract = { ...BASE, billing: { provider: 'paddle', credential: '' } };
    const { container } = render(<TenantBilling contract={contract} save={save} credentials={CREDENTIALS} />);

    expect(screen.getByText(/The space has no Paddle credential/u)).toBeTruthy();
    fireEvent.change(container.querySelector('select[name="billing-provider"]') ?? document.body, {
      target: { value: '' }
    });
    expect(save).toHaveBeenLastCalledWith(BASE);
  });
});
