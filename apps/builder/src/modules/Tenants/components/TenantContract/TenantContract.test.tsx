import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridge, EventBridgeContext } from '@plitzi/sdk-event-bridge';

import TenantContract from './TenantContract';

import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

const eventBridge = new EventBridge();
const emit = vi.spyOn(eventBridge, 'emit').mockResolvedValue([]);

const CONTRACT: TenantsContract = {
  brand: { primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true } },
  roles: { owner: ['tenantManage', 'tenantBrand'] }
};

const draw = (contract: TenantsContract | undefined) =>
  render(
    <EventBridgeContext value={{ eventBridge }}>
      <TenantContract contract={contract} />
    </EventBridgeContext>
  );

beforeEach(() => {
  emit.mockClear();
});

describe('TenantContract — what each business may brand', () => {
  it('starts a space serving businesses with a contract the platform takes', () => {
    draw(undefined);
    fireEvent.click(screen.getByText('Serve businesses from this space'));

    expect(emit).toHaveBeenCalledWith(
      'main',
      'schemaUpdateSettings',
      expect.objectContaining({ roles: { owner: ['tenantManage', 'tenantBrand'] } }),
      'tenants'
    );
  });

  it('saves a field added, and says — saving nothing — what the platform would refuse', () => {
    const { container } = draw(CONTRACT);
    const key = container.querySelector<HTMLInputElement>('input[name="newField"]');
    if (!key) {
      throw new Error('No new field input');
    }

    fireEvent.change(key, { target: { value: 'phone' } });
    fireEvent.change(container.querySelector('select[name="newFieldType"]') ?? key, { target: { value: 'phone' } });
    fireEvent.click(screen.getByText('Add field'));
    const saved = emit.mock.lastCall;
    expect(saved?.[1]).toBe('schemaUpdateSettings');
    expect(saved?.[3]).toBe('tenants');
    expect((saved?.[2] as TenantsContract | undefined)?.brand.phone).toEqual({ type: 'phone', label: 'phone' }); // What it emitted is the contract it saved.

    emit.mockClear();
    const token = container.querySelector<HTMLInputElement>('input[name="primary-token"]');
    if (!token) {
      throw new Error('No token input');
    }

    fireEvent.change(token, { target: { value: 'Not A Token' } });
    expect(emit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('token');
  });
});
