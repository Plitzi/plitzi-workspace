import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import AppContext from '@pmodules/App/AppContext';

import VersionCompareCanvas from './VersionCompareCanvas';

import type { AppContextValue, VersionComparing } from '@pmodules/App/AppContext';

const query = vi.fn();

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({ query, server: { spacesDomain: 'plitzi.app' } })
}));
vi.mock('@pmodules/Network/hooks/useActivityAdded', () => ({ default: () => undefined }));
vi.mock('./useComparedPath', () => ({ default: () => '/menu' }));
vi.mock('@plitzi/sdk-shared/store', () => ({
  useBuilderStore: () => [{ permanentUrl: 'https://shop.plitzi.app' }]
}));

const answered = (elements: string[]) => ({
  result: {
    SpaceVersionCompare: {
      elements: elements.map(id => ({ id, op: 'update', label: id, rootId: 'home', rootName: 'Home' })),
      lines: [],
      styles: false,
      fromUrl: 'https://shop--r3-production.plitzi.app/',
      toUrl: 'https://shop--r4-production.plitzi.app/'
    }
  }
});

const draw = (comparing: VersionComparing) =>
  render(
    <AppContext
      value={
        {
          compareVersion: vi.fn(),
          compareView: { mode: 'side', device: 'desktop', together: true, marked: true },
          setCompareView: vi.fn(),
          compareReloads: 0,
          setCompareChanges: vi.fn()
        } as unknown as AppContextValue
      }
    >
      <VersionCompareCanvas comparing={comparing} />
    </AppContext>
  );

const VERSION_4 = { environment: 'production', revision: 4, title: 'Version 4' };

beforeAll(() => {
  // jsdom has none: the comparison measures its room with one.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
});

afterEach(() => {
  cleanup();
  query.mockReset();
});

describe('a snapshot compared where the canvas is', () => {
  // A review's snapshot was compared in a view of its own, over the builder: now in the preview, as a branch is.
  it('sets a snapshot against the draft: the draft at its address, the version at its own', async () => {
    query.mockResolvedValue(answered(['hero']));
    draw({ version: VERSION_4 });

    expect(query).toHaveBeenCalledWith(
      'SpaceVersionCompare',
      { fromEnvironment: 'main', toEnvironment: 'production', toRevision: 4 },
      'network-only',
      true
    );
    const version = (await screen.findAllByTitle('Version 4')).find(each => each.tagName === 'IFRAME');
    expect(version?.getAttribute('src')).toContain('shop--r4-production.plitzi.app/menu');
    expect(screen.getByTitle('The draft').getAttribute('src')).toContain('shop.plitzi.app');
  });

  it('sets a snapshot against another — the one before — each drawn at its own address, the base named', async () => {
    query.mockResolvedValue(answered([]));
    draw({ version: VERSION_4, against: { environment: 'production', revision: 3, title: 'Version 3' } });

    expect(query).toHaveBeenCalledWith(
      'SpaceVersionCompare',
      { fromEnvironment: 'production', fromRevision: 3, toEnvironment: 'production', toRevision: 4 },
      'network-only',
      true
    );
    const base = await screen.findByTitle('Version 3');
    expect(base.getAttribute('src')).toContain('shop--r3-production.plitzi.app/menu');
    expect(screen.queryByTitle('The draft')).toBeNull();
    expect(screen.getByRole('main', { name: 'Version 4 compared with Version 3' })).toBeTruthy();
  });

  it('says a version it could not read, with the way back', async () => {
    query.mockResolvedValue({ result: { SpaceVersionCompare: null } });
    draw({ version: VERSION_4 });

    await waitFor(() =>
      expect(screen.getByText('Version 4 could not be loaded. It may no longer exist.')).toBeTruthy()
    );
    expect(screen.getByRole('button', { name: 'Back to the page' })).toBeTruthy();
  });
});
