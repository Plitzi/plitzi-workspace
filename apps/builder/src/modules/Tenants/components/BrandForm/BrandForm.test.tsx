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
});
