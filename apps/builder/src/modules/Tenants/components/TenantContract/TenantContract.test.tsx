import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridge, EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import TenantContract from './TenantContract';

import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));

const eventBridge = new EventBridge();
const emit = vi.spyOn(eventBridge, 'emit').mockResolvedValue([]);

const CONTRACT: TenantsContract = {
  brand: { primary: { type: 'color', label: 'Main colour', default: '#7c3aed' } },
  roles: { owner: ['tenantManage', 'tenantBrand'] }
};

const draw = (contract: TenantsContract | undefined) =>
  render(
    <EventBridgeContext value={{ eventBridge }}>
      <TenantContract contract={contract} />
    </EventBridgeContext>
  );

const savedContract = (): TenantsContract | undefined => emit.mock.lastCall?.[2] as TenantsContract | undefined;

beforeEach(() => {
  emit.mockClear();
  vi.mocked(useBuilderStore).mockReturnValue([[{}]] as unknown as ReturnType<typeof useBuilderStore>);
});

describe('TenantContract — how the space serves businesses', () => {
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

  it('lets a business sign up to wait for review, as the contract says it', () => {
    const { container } = draw(CONTRACT);
    const signup = container.querySelector('select[name="tenantSignup"]');
    if (!signup) {
      throw new Error('No sign-up choice');
    }

    fireEvent.change(signup, { target: { value: 'review' } });
    expect(savedContract()?.signup).toBe('review');

    fireEvent.change(signup, { target: { value: 'open' } });
    expect(savedContract()?.signup).toBe(true);
  });

  it('says what the platform makes of its own permissions, and points the brand at Variables', () => {
    draw(CONTRACT);

    expect(screen.getByText(/Brings people and domains into the business/, { selector: 'span' })).toBeTruthy();
    expect(screen.getByText(/is edited in Variables, under Business/)).toBeTruthy();
  });
});
