import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import StorageSettings from './StorageSettings';

import type { SpaceStorage, SpaceStorageItem, SpaceStorageItems } from '@plitzi/sdk-shared';

const { clean, showDialog, addToast, reread, access } = vi.hoisted(() => ({
  clean: vi.fn(),
  showDialog: vi.fn(),
  addToast: vi.fn(),
  reread: vi.fn(),
  access: { manages: true }
}));

vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate: clean }) }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({
  useSpaceAccess: () => ({ may: () => access.manages })
}));
vi.mock('@plitzi/plitzi-ui/Modal', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/plitzi-ui/Modal')>()),
  useModal: () => ({ showDialog })
}));
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));

const MB = 1024 * 1024;

const STORAGE: SpaceStorage = {
  used: 10 * MB,
  included: 25 * MB,
  plan: 'Site',
  parts: [{ kind: 'runtime', bytes: 10 * MB }],
  more: { requires: 'App', included: 100 * MB, upgradeUrl: 'https://plitzi.test/pricing' },
  closesAt: null,
  closed: false
};

const item = (id: string, extra: Partial<SpaceStorageItem> = {}): SpaceStorageItem => ({
  id,
  group: 'version',
  environment: 'production',
  label: id,
  detail: '',
  at: 1,
  heldBy: null,
  ...extra
});

const CONTENT: SpaceStorageItems = {
  items: [
    item('version:production:3', { label: 'production v3', at: 3, heldBy: 'Live on shop.example' }),
    item('version:production:2', { label: 'production v2', at: 2 }),
    item('version:production:1', { label: 'production v1', at: 1 }),
    item('plugin:old', { group: 'plugin', environment: null, label: 'Server functions of board' })
  ],
  files: [
    { kind: 'runtime', bytes: 4 * MB, items: ['version:production:3', 'version:production:2'] },
    { kind: 'runtime', bytes: 5 * MB, items: ['version:production:1'] },
    { kind: 'functions-bundle', bytes: MB, items: ['plugin:old'] }
  ]
};

const renderWith = (storage: SpaceStorage | null, content: SpaceStorageItems = CONTENT) => {
  vi.mocked(useGraphQL).mockImplementation(((key: string) => ({
    data: key === 'SpaceStorage' ? storage : content,
    error: undefined,
    isLoading: false,
    mutate: reread
    // The hook answers what its key names; the two this view reads.
  })) as unknown as typeof useGraphQL);

  return render(<StorageSettings />);
};

beforeEach(() => {
  vi.clearAllMocks();
  access.manages = true;
});

describe('StorageSettings', () => {
  it('says how much of the plan is used and on what', () => {
    renderWith(STORAGE);

    expect(screen.getByRole('meter', { name: 'Storage used' }).getAttribute('aria-valuenow')).toBe('40');
    expect(screen.getByText('of 25 MB')).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('warns from 80%, and says what full means and where to go', () => {
    renderWith({ ...STORAGE, used: 21 * MB });
    expect(screen.getByText('84% of the storage is used.')).toBeDefined();
    expect(screen.getByText('See the plans').getAttribute('href')).toBe('https://plitzi.test/pricing');
  });

  it('says a storage full as what broke', () => {
    renderWith({ ...STORAGE, used: 26 * MB });

    expect(screen.getByRole('alert').textContent).toContain('App includes 100 MB');
  });

  it('says out of reach, and that nothing was deleted, once the plan ended long ago', () => {
    renderWith({ ...STORAGE, included: 0, closesAt: 1, closed: true });

    expect(screen.getByRole('alert').textContent).toContain('Nothing was deleted');
  });

  it('counts what a choice frees — shared code is not — and removes it once confirmed', async () => {
    showDialog.mockResolvedValue('storage');
    clean.mockResolvedValue({
      success: true,
      result: { removed: ['version:production:2', 'version:production:1'], freed: 5 * MB, kept: [] }
    });
    renderWith(STORAGE);

    fireEvent.click(screen.getByRole('checkbox', { name: /production v2/ }));
    expect(screen.getByText('1 item chosen, 0 Bytes freed')).toBeDefined();
    fireEvent.click(screen.getByRole('checkbox', { name: /production v1/ }));
    expect(screen.getByText('2 items chosen, 5 MB freed')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => {
      expect(clean).toHaveBeenCalledWith('SpaceCleanStorage', {
        items: ['version:production:2', 'version:production:1']
      });
    });
    await waitFor(() => {
      expect(reread).toHaveBeenCalledTimes(2);
    });
  });

  it('removes nothing when it is not confirmed', async () => {
    showDialog.mockResolvedValue(undefined);
    renderWith(STORAGE);

    fireEvent.click(screen.getByRole('button', { name: 'Choose what is not used (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => {
      expect(showDialog).toHaveBeenCalled();
    });
    expect(clean).not.toHaveBeenCalled();
  });

  it('says why what is live may not go, and keeps it out of any choice', () => {
    renderWith(STORAGE);

    const versions = within(screen.getByRole('list', { name: 'Versions' }));
    expect(versions.getByText('Live on shop.example')).toBeDefined();
    expect(versions.getByText('production v3')).toBeTruthy();
    expect(versions.queryByRole('checkbox', { name: /production v3/ })).toBeNull();
  });

  it('asks for no choice where the space uses all it keeps', () => {
    renderWith(STORAGE, { ...CONTENT, items: CONTENT.items.map(each => ({ ...each, heldBy: 'Part of the draft' })) });

    expect(screen.getByText('Nothing to remove: the space uses all of it.')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  it('shows whoever does not manage the space what there is, with nothing to remove', () => {
    access.manages = false;
    renderWith(STORAGE);

    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
    expect(screen.getByText('production v1')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('says so on a server that keeps no server code', () => {
    renderWith(null);

    expect(screen.getByText('No storage here')).toBeDefined();
  });
});
