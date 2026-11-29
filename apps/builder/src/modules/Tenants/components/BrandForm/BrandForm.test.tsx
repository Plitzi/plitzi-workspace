import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import BrandForm from './BrandForm';

import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

const CONTRACT: TenantsContract = {
  brand: {
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true },
    phone: { type: 'phone', label: 'Phone', pii: true }
  }
};

describe("BrandForm — a business's brand, held to the contract", () => {
  it('sends only what changed — a value cleared as back to its default', async () => {
    const onSave = vi.fn(() => Promise.resolve(undefined));
    const { container } = render(
      <BrandForm contract={CONTRACT} values={{ primary: '#0f766e', phone: '+34 600 000 000' }} onSave={onSave} />
    );
    fireEvent.change(container.querySelector('input[name="brand-primary"]') ?? document.body, {
      target: { value: '#1d4ed8' }
    });
    fireEvent.change(container.querySelector('input[name="brand-phone"]') ?? document.body, { target: { value: '' } });
    fireEvent.click(screen.getByText('Save brand'));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ primary: '#1d4ed8', phone: null }));
  });

  it('sends nothing while a value is wrong, and says every problem', () => {
    const onSave = vi.fn(() => Promise.resolve(undefined));
    const { container } = render(<BrandForm contract={CONTRACT} values={{}} onSave={onSave} />);
    fireEvent.change(container.querySelector('input[name="brand-primary"]') ?? document.body, {
      target: { value: '#7a7a7a' }
    });
    fireEvent.change(container.querySelector('input[name="brand-phone"]') ?? document.body, {
      target: { value: 'call me' }
    });
    fireEvent.click(screen.getByText('Save brand'));

    expect(onSave).not.toHaveBeenCalled();
    const said = screen.getByRole('alert').textContent;
    expect(said).toContain('Main colour');
    expect(said).toContain('Phone');
  });

  it('offers a choice’s options by their labels, and holds back a field the plan does not include', async () => {
    const sold: TenantsContract = {
      brand: {
        corners: {
          type: 'choice',
          label: 'Corners',
          default: 'round',
          options: [
            { value: 'square', label: 'Square' },
            { value: 'round', label: 'Rounded' }
          ]
        },
        payLink: { type: 'url', label: 'Payment link', feature: 'payments' }
      },
      plans: {
        free: { label: 'Free', features: [], default: true },
        standard: { label: 'Standard', features: ['payments'] }
      }
    };
    const onSave = vi.fn(() => Promise.resolve(undefined));
    const { container, rerender } = render(<BrandForm contract={sold} values={{}} onSave={onSave} />);

    const locked = container.querySelector<HTMLInputElement>('input[name="brand-payLink"]');
    expect(locked?.disabled).toBe(true);
    expect(locked?.placeholder).toBe('Comes with the Standard plan');
    expect(screen.getByText('The default — Rounded')).toBeTruthy();
    fireEvent.change(container.querySelector('select[name="brand-corners"]') ?? document.body, {
      target: { value: 'square' }
    });
    fireEvent.click(screen.getByText('Save brand'));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ corners: 'square' }));

    rerender(<BrandForm contract={sold} values={{}} features={['payments']} onSave={onSave} />);
    expect(container.querySelector<HTMLInputElement>('input[name="brand-payLink"]')?.disabled).toBe(false);
  });
});
