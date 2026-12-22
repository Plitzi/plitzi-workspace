import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import ServerStorage from './ServerStorage';

import type { SpaceStorage, SpaceStorageItem, SpaceStorageItems } from '@plitzi/sdk-shared';
import type { ReactElement } from 'react';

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
  place: null,
  ...extra
});

const CONTENT: SpaceStorageItems = {
  items: [
    item('version:production:3', { label: 'production v3', at: 3, heldBy: 'Live on shop.example', place: 'domains' }),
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

const renderWith = (storage: SpaceStorage | null, content: SpaceStorageItems = CONTENT, openPanel = vi.fn()) => {
  vi.mocked(useGraphQL).mockImplementation(((key: string) => ({
    data: key === 'SpaceStorage' ? storage : content,
    error: undefined,
    isLoading: false,
    mutate: reread
    // The hook answers what its key names; the two this view reads.
  })) as unknown as typeof useGraphQL);

  return render(
    <SidebarPanelContext value={{ openPanel }}>
      <ServerStorage />
    </SidebarPanelContext>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  access.manages = true;
});

describe('ServerStorage', () => {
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
    expect(screen.getByText('1 item selected, 0 Bytes freed')).toBeDefined();
    fireEvent.click(screen.getByRole('checkbox', { name: /production v1/ }));
    expect(screen.getByText('2 items selected, 5 MB freed')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Remove selected' }));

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

    fireEvent.click(screen.getByRole('button', { name: 'Select what is not used (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove selected' }));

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

    expect(screen.getByText(/Everything here is in use/)).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Empty storage' })).toHaveProperty('disabled', true);
  });

  it('empties all that may go at once, the draft’s code included, saying what stops working', async () => {
    showDialog.mockResolvedValue('storage');
    clean.mockResolvedValue({ success: true, result: { removed: ['draft:main:Data'], freed: MB, kept: [] } });
    renderWith(STORAGE, {
      items: [
        item('draft:main:Data', { group: 'draft', environment: null, label: 'Data' }),
        item('version:production:3', { heldBy: 'Live on shop.example', place: 'domains' })
      ],
      files: [{ kind: 'data', bytes: MB, items: ['draft:main:Data'] }]
    });
    expect(screen.getByRole('button', { name: 'Nothing unused' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Empty storage' }));

    await waitFor(() => {
      expect(clean).toHaveBeenCalledWith('SpaceCleanStorage', { items: ['draft:main:Data'] });
    });
    const [, body] = showDialog.mock.calls[0] as [unknown, ReactElement];
    render(body);
    expect(screen.getByText(/Your draft loses its data/)).toBeTruthy();
  });

  it('removes one thing from its own row, and leads to what holds another', async () => {
    showDialog.mockResolvedValue('storage');
    clean.mockResolvedValue({ success: true, result: { removed: ['plugin:old'], freed: MB, kept: [] } });
    const openPanel = vi.fn();
    renderWith(STORAGE, CONTENT, openPanel);

    fireEvent.click(screen.getByTitle('Remove Server functions of board'));
    await waitFor(() => {
      expect(clean).toHaveBeenCalledWith('SpaceCleanStorage', { items: ['plugin:old'] });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Open Domains' }));
    expect(openPanel).toHaveBeenCalledWith('settings', { section: 'domains' });
  });

  it('shows whoever does not manage the space what there is, with nothing to remove', () => {
    access.manages = false;
    renderWith(STORAGE);

    expect(screen.queryByRole('button', { name: /Remove|Empty|Open/ })).toBeNull();
    expect(screen.getByText('production v1')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('says so on a server that keeps no server code', () => {
    renderWith(null);

    expect(screen.getByText('No storage here')).toBeDefined();
  });
});
