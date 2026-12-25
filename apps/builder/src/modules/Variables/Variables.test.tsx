import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';

import Variables from './Variables';

import type { BuilderContextValue } from '@plitzi/sdk-shared/builder/contexts';
import type { ReactNode } from 'react';

const { addToast, confirm } = vi.hoisted(() => ({ addToast: vi.fn(), confirm: vi.fn() }));

vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@plitzi/sdk-style/builder', () => ({ useConfirm: () => confirm }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({ place: { environment: 'main' } })
}));
vi.mock('@pmodules/Branches', () => ({ NotOnBranch: ({ children }: { children: ReactNode }) => children }));
vi.mock('@pmodules/Tenants/components/TenantPicker', () => ({ default: () => null }));

const builderHandler = vi.fn();
// The panel reads one thing of it.
const builder = { builderHandler } as unknown as BuilderContextValue;

const price = { name: 'price', type: 'text', category: '', value: '12', subValues: [] };

const draw = (space: { variables?: unknown[]; style?: object; navigation?: object } = {}) =>
  render(
    <StoreProvider
      value={{
        schema: { variables: space.variables ?? [price], settings: {} },
        style: { variables: space.style ?? { color: { brand: '#111111' } } },
        navigation: { routeParams: {}, queryParams: {}, hostname: 'plitzi.com', ...space.navigation }
      }}
    >
      <BuilderContext value={builder}>
        <Variables />
      </BuilderContext>
    </StoreProvider>
  );

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

const nameBox = () => screen.getByLabelText<HTMLInputElement>('Name');

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  confirm.mockResolvedValue(true);
});

describe('Variables', () => {
  it('adds one, and closes its form', async () => {
    draw();
    press('New variable');
    fireEvent.change(nameBox(), { target: { value: 'discount' } });
    press('Add');

    await waitFor(() =>
      expect(builderHandler).toHaveBeenCalledWith('schemaAddVariable', expect.objectContaining({ name: 'discount' }))
    );
    await waitFor(() => expect(screen.queryByLabelText('Name')).toBeNull());
  });

  // Its name taken, it was not added and its form closed all the same: every value typed in it was gone.
  it('keeps the form, with what was typed, when the name is taken', async () => {
    draw();
    press('New variable');
    fireEvent.change(nameBox(), { target: { value: 'price' } });
    press('Add');

    await waitFor(() => expect(addToast).toHaveBeenCalled());
    expect(nameBox().value).toBe('price');
    expect(builderHandler).not.toHaveBeenCalled();
  });

  it('removes one only once it is confirmed', async () => {
    confirm.mockResolvedValueOnce(false);
    draw();
    press('Remove price');
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(builderHandler).not.toHaveBeenCalled();

    press('Remove price');
    await waitFor(() => expect(builderHandler).toHaveBeenCalledWith('schemaRemoveVariable', 'price'));
  });

  it('opens on the style’s where the space has none of its own, and says a search that finds none', () => {
    draw({ variables: [] });
    expect(screen.getByRole('button', { name: /color/ })).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Search variables'), { target: { value: 'nothing' } });
    expect(screen.getByText('No matching style variables')).toBeTruthy();
  });

  it('offers what each tenant sets only where the space serves tenants', () => {
    draw();

    expect(screen.queryByText('Tenant')).toBeNull();
  });
});

describe('Variables / the URL the page is tried on', () => {
  it('lists the page’s own route parameters, and takes a query one added by hand', () => {
    localStorage.setItem('builder-state', JSON.stringify({ variables: { tab: 'url' } }));
    draw({ navigation: { routeParams: { slug: '' } } });

    fireEvent.change(screen.getByLabelText('slug'), { target: { value: 'hello' } });
    expect(screen.getByLabelText<HTMLInputElement>('slug').value).toBe('hello');

    press('Add parameter');
    fireEvent.change(screen.getByPlaceholderText('name'), { target: { value: 'plan' } });
    fireEvent.change(screen.getByPlaceholderText('value'), { target: { value: 'pro' } });
    expect(screen.getByPlaceholderText<HTMLInputElement>('value').value).toBe('pro');

    press(/own URL/);
    expect(screen.getByLabelText<HTMLInputElement>('slug').value).toBe('');
    expect(screen.queryByPlaceholderText('value')).toBeNull();
  });
});
