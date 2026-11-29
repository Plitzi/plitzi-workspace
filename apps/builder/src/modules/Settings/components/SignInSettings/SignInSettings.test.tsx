import { act, fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridge, EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import SignInSettings from './SignInSettings';

import type { Schema } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Space/components/PlanNotice', () => ({ default: () => null }));
vi.mock('@pmodules/Tenants/components/StoreChoice', () => ({ default: () => null }));
vi.mock('@pmodules/Tenants/components/DataKeyExport', () => ({ default: () => null }));

const eventBridge = new EventBridge();
const emit = vi.spyOn(eventBridge, 'emit').mockResolvedValue([]);
const mutateNetwork = vi.fn();
const mutateTenancy = vi.fn();

const tenancy = (enabled: boolean) => ({
  enabled: false,
  store: 'platform',
  accounts: { enabled, mailCredential: null, store: 'platform', credential: null }
});

const renderWith = (settings: Partial<Schema['settings']>, accountsEnabled = false) => {
  const store: Record<string, unknown> = {
    'schema.settings': { customCss: '', ...settings },
    'schema.flat': {},
    'schema.pages': [],
    'schema.settings.withheldPage': undefined
  };
  vi.mocked(useBuilderStore).mockImplementation(((paths: string[]) => [
    paths.map(path => store[path])
  ]) as unknown as typeof useBuilderStore);
  vi.mocked(useGraphQL).mockImplementation(((query: string) =>
    query === 'SpaceTenancy'
      ? { data: tenancy(accountsEnabled), mutate: mutateTenancy }
      : { data: [], mutate: vi.fn() }) as unknown as typeof useGraphQL);
  vi.mocked(useBuilderNetwork).mockReturnValue({ mutate: mutateNetwork } as unknown as ReturnType<
    typeof useBuilderNetwork
  >);

  return render(
    <EventBridgeContext value={{ eventBridge }}>
      <SignInSettings />
    </EventBridgeContext>
  );
};

const radio = (container: HTMLElement, value: string) => {
  const input = container.querySelector<HTMLInputElement>(`input[name="signInMode"][value="${value}"]`);
  if (!input) {
    throw new Error(`No ${value} mode`);
  }

  return input;
};

beforeEach(() => {
  emit.mockClear();
  mutateNetwork.mockReset();
  mutateTenancy.mockReset();
});

// Sign-in was four places — a provider select, thirteen raw fields, Accounts and Visitors — and saved field by field.
describe('SignInSettings', () => {
  it('shows the mode the space has, and writes nothing until Save', () => {
    const { container, getByText } = renderWith({ userProvider: 'server' }, true);

    expect(radio(container, 'site').checked).toBe(true);
    fireEvent.click(radio(container, 'api'));
    expect(emit).not.toHaveBeenCalled();
    expect(getByText('Your API’s sign-in address is needed.')).toBeTruthy();
  });

  it('writes your own API as one: the provider, the old addresses cleared, the new ones, and the accounts off', async () => {
    mutateNetwork.mockResolvedValue({ success: true, result: tenancy(false) });
    const { container, getByText } = renderWith({ userProvider: 'server' }, true);

    fireEvent.click(radio(container, 'api'));
    fireEvent.change(container.querySelector('[name="loginUrl"]') as HTMLInputElement, {
      target: { value: '{{baseUrl}}/auth/login' }
    });
    await act(async () => {
      fireEvent.click(getByText('Save sign-in'));
      await Promise.resolve();
    });

    expect(mutateNetwork).toHaveBeenCalledWith('SpaceSetAccounts', expect.objectContaining({ enabled: false }));
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', undefined, 'mfaUrl');
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', 'basic', 'userProvider');
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', '{{baseUrl}}/auth/login', 'loginUrl');
    expect(getByText(/Saved: Your own API/u)).toBeTruthy();
  });

  it('writes your site’s accounts as the site’s own /auth, and turns them on', async () => {
    mutateNetwork.mockResolvedValue({ success: true, result: tenancy(true) });
    const { container, getByText } = renderWith({});

    expect(radio(container, 'none').checked).toBe(true);
    fireEvent.click(radio(container, 'site'));
    await act(async () => {
      fireEvent.click(getByText('Save sign-in'));
      await Promise.resolve();
    });

    expect(mutateNetwork).toHaveBeenCalledWith('SpaceSetAccounts', expect.objectContaining({ enabled: true }));
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', 'basic', 'userProvider');
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', '/auth/login', 'loginUrl');
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', '/auth/session', 'userUrl');
  });

  it('starts your own API empty, never with the site’s own /auth', () => {
    const { container, getByText } = renderWith({ userProvider: 'basic', loginUrl: '/auth/login' }, true);

    expect(radio(container, 'site').checked).toBe(true);
    fireEvent.click(radio(container, 'api'));
    expect((container.querySelector('[name="loginUrl"]') as HTMLInputElement).value).toBe('');
    expect(getByText('Your API’s sign-in address is needed.')).toBeTruthy();
  });

  it('keeps the schema as it was when the accounts are refused, and says why', async () => {
    mutateNetwork.mockResolvedValue({ success: false, error: 'Not in your plan' });
    const { container, getByText } = renderWith({ userProvider: 'server' }, false);

    fireEvent.click(radio(container, 'site'));
    await act(async () => {
      fireEvent.click(getByText('Save sign-in'));
      await Promise.resolve();
    });

    expect(emit).not.toHaveBeenCalled();
    expect(getByText('Not in your plan')).toBeTruthy();
  });
});
