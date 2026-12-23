import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';

import RolesEditor from './RolesEditor';

import type { Element } from '@plitzi/sdk-shared';
import type { VisitorRoles } from '@plitzi/sdk-shared/auth';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));

const page = (id: string, name: string, permissions: string[]): Element =>
  ({ id, definition: { type: 'page' }, attributes: { name, access: { permissions } } }) as unknown as Element;

const FLAT: Record<string, Element> = {
  manage: page('manage', 'Manage', ['bookingManage']),
  drafts: page('drafts', 'Drafts', ['postEdit'])
};

const draw = (roles: VisitorRoles, extra: Partial<Parameters<typeof RolesEditor>[0]> = {}) => {
  const onSave = vi.fn();
  const view = render(<RolesEditor roles={roles} onSave={onSave} {...extra} />);

  return { ...view, onSave };
};

beforeEach(() => {
  vi.mocked(useBuilderStore).mockReturnValue([[FLAT]] as unknown as ReturnType<typeof useBuilderStore>);
});

describe('RolesEditor — a card per role, a line per permission', () => {
  it('says what each permission opens: the platform’s words, else the pages that ask for it', () => {
    draw({ staff: ['bookingManage', 'tenantBrand'] }, { known: { tenantBrand: "Changes the tenant's brand" } });

    expect(screen.getByText('Opens the page Manage', { selector: 'span' })).toBeTruthy();
    expect(screen.getByText("Changes the tenant's brand", { selector: 'span' })).toBeTruthy();
  });

  it('gives a role one more permission by name, and takes one away', () => {
    const { container, onSave } = draw({ staff: ['bookingManage', 'postEdit'] });
    const more = container.querySelector('input[name="staff-permission"]');
    if (!more) {
      throw new Error('No permission field');
    }

    fireEvent.change(more, { target: { value: 'postPublish' } });
    fireEvent.keyDown(more, { key: 'Enter' });
    expect(onSave).toHaveBeenLastCalledWith({ staff: ['bookingManage', 'postEdit', 'postPublish'] });

    fireEvent.click(screen.getByLabelText('Remove postEdit from staff'));
    expect(onSave).toHaveBeenLastCalledWith({ staff: ['bookingManage'] });
  });

  it('never leaves a role with nothing: its last permission is kept, the role removed instead', () => {
    const { onSave } = draw({ staff: ['bookingManage'] });

    expect(screen.getByLabelText<HTMLButtonElement>('Remove bookingManage from staff').disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('Remove the role staff'));
    expect(onSave).toHaveBeenLastCalledWith({});
  });

  it('adds a role with its first permission, and says what is missing instead of saving', () => {
    const { container, onSave } = draw({});
    fireEvent.change(container.querySelector('input[name="newRole"]') ?? document.body, {
      target: { value: 'author' }
    });
    fireEvent.click(screen.getByText('Add role'));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('first permission');

    fireEvent.change(container.querySelector('input[name="newPermission"]') ?? document.body, {
      target: { value: 'postEdit' }
    });
    fireEvent.click(screen.getByText('Add role'));
    expect(onSave).toHaveBeenLastCalledWith({ author: ['postEdit'] });
  });

  // `Socio VIP` was refused with the name of a setting nobody in the builder has seen.
  it('writes a name from a person’s words, and says how before it is added', () => {
    const { container, onSave } = draw({});
    fireEvent.change(container.querySelector('input[name="newRole"]') ?? document.body, {
      target: { value: 'Socio VIP' }
    });
    fireEvent.change(container.querySelector('input[name="newPermission"]') ?? document.body, {
      target: { value: 'ver ofertas' }
    });
    expect(screen.getByText('Socio-VIP')).toBeTruthy();

    fireEvent.click(screen.getByText('Add role'));
    expect(onSave).toHaveBeenLastCalledWith({ 'Socio-VIP': ['ver-ofertas'] });
  });

  it('says which permissions pages ask for that no role gives — here or in the space’s other roles', () => {
    const { rerender, onSave } = draw({ staff: ['bookingManage'] });
    expect(screen.getByRole('status').textContent).toContain('postEdit');

    rerender(<RolesEditor roles={{ staff: ['bookingManage'] }} onSave={onSave} givenElsewhere={['postEdit']} />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
