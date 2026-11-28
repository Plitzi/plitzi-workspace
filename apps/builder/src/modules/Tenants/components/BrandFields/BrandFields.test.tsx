import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridge, EventBridgeContext } from '@plitzi/sdk-event-bridge';

import BrandFields from './BrandFields';

import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

const eventBridge = new EventBridge();
const emit = vi.spyOn(eventBridge, 'emit').mockResolvedValue([]);

const CONTRACT: TenantsContract = {
  brand: {
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true },
    name: { type: 'text', label: 'Business name' }
  },
  roles: { owner: ['tenantManage', 'tenantBrand'] }
};

const draw = (props: Partial<Parameters<typeof BrandFields>[0]> = {}) =>
  render(
    <EventBridgeContext value={{ eventBridge }}>
      <BrandFields contract={CONTRACT} {...props} />
    </EventBridgeContext>
  );

const inputOf = (container: HTMLElement, name: string): HTMLInputElement => {
  const input = container.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (!input) {
    throw new Error(`No input ${name}`);
  }

  return input;
};

beforeEach(() => {
  emit.mockClear();
});

describe('BrandFields — what each business may brand, in Variables', () => {
  it('adds a field from the panel’s own "New variable", and closes the form', () => {
    const onAddingEnd = vi.fn();
    const { container } = draw({ adding: true, onAddingEnd });
    fireEvent.change(inputOf(container, 'newField'), { target: { value: 'phone' } });
    fireEvent.change(inputOf(container, 'newFieldType'), { target: { value: 'phone' } });
    fireEvent.click(screen.getByText('Add field'));

    const saved = emit.mock.lastCall;
    expect(saved?.[1]).toBe('schemaUpdateSettings');
    expect(saved?.[3]).toBe('tenants');
    expect((saved?.[2] as TenantsContract | undefined)?.brand.phone).toEqual({ type: 'phone', label: 'phone' });
    expect(onAddingEnd).toHaveBeenCalled();
  });

  it('says — saving nothing — what the platform would refuse', () => {
    const { container } = draw();
    fireEvent.change(inputOf(container, 'primary-token'), { target: { value: 'Not A Token' } });

    expect(emit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('token');
  });

  it('shows only the fields the search names, by name or label', () => {
    const { container } = draw({ filter: 'business' });

    expect(container.querySelector('[name="name-label"]')).not.toBeNull();
    expect(container.querySelector('[name="primary-label"]')).toBeNull();
  });
});
