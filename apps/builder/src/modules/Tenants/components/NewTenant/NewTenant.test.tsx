import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { firstRoleOf } from './helpers';
import NewTenant from './NewTenant';

import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

const mutateNetwork = vi.hoisted(() => vi.fn());

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate: mutateNetwork }) }));

const field = (container: HTMLElement, name: string): HTMLInputElement => {
  const found = container.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (!found) {
    throw new Error(`No field ${name}`);
  }

  return found;
};

const draw = (roles?: TenantsContract['roles']) => {
  const onAdded = vi.fn();
  const { container } = render(<NewTenant contract={{ brand: {}, roles }} environment="main" onAdded={onAdded} />);

  return { container, onAdded };
};

beforeEach(() => {
  mutateNetwork.mockReset();
  mutateNetwork.mockResolvedValue({ success: true, result: {} });
});

describe('NewTenant', () => {
  it('writes the address from the name until another is typed', () => {
    const { container } = draw();
    fireEvent.change(field(container, 'tenantName'), { target: { value: 'Café Luna' } });
    expect(field(container, 'tenantSlug').value).toBe('cafe-luna');

    fireEvent.change(field(container, 'tenantSlug'), { target: { value: 'luna' } });
    fireEvent.change(field(container, 'tenantName'), { target: { value: 'Café Luna Centro' } });
    expect(field(container, 'tenantSlug').value).toBe('luna');
  });

  // Invited as `owner` whatever the space's roles were, the tenant could not be added in a space that names its own.
  it('invites its owner as a role the space declares', async () => {
    const { container, onAdded } = draw({ personal: ['bookingEdit'], dueno: ['tenantManage'] });
    fireEvent.change(field(container, 'tenantName'), { target: { value: 'Luna' } });
    fireEvent.change(field(container, 'tenantOwner'), { target: { value: ' ana@luna.example ' } });
    fireEvent.click(screen.getByText('Add tenant'));

    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(mutateNetwork).toHaveBeenCalledWith('SpaceCreateTenant', {
      environment: 'main',
      slug: 'luna',
      name: 'Luna',
      ownerEmail: 'ana@luna.example',
      ownerRole: 'dueno'
    });
  });

  it('asks for no owner where the space declares no role to give one', () => {
    expect(draw().container.querySelector('[name="tenantOwner"]')).toBeNull();
  });

  it('says why one could not be added, and stays open', async () => {
    mutateNetwork.mockResolvedValue({ success: false, error: 'The address "luna" is taken' });
    const { container, onAdded } = draw();
    fireEvent.change(field(container, 'tenantName'), { target: { value: 'Luna' } });
    fireEvent.click(screen.getByText('Add tenant'));

    await screen.findByText(/could not be created|is taken/);
    expect(onAdded).not.toHaveBeenCalled();
  });
});

describe('firstRoleOf', () => {
  it('is `owner` where there is one, then who manages the tenant, then the first', () => {
    expect(firstRoleOf({ staff: ['tenantManage'], owner: ['x'] })).toBe('owner');
    expect(firstRoleOf({ staff: ['x'], boss: ['tenantManage'] })).toBe('boss');
    expect(firstRoleOf({ staff: ['x'] })).toBe('staff');
    expect(firstRoleOf()).toBe('');
  });
});
