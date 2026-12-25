import { fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { ViewNavContext } from '@pmodules/App/components/ViewNav';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import SettingsOverview from './SettingsOverview';

import type { Schema } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ webId: 7 }) }));

const open = vi.fn();

const renderWith = (settings: Partial<Schema['settings']>) => {
  const store: Record<string, unknown> = {
    'schema.settings': { customCss: '', ...settings },
    'schema.flat': {},
    'schema.pages': [],
    'schema.pageFolders': []
  };
  vi.mocked(useBuilderStore).mockImplementation(((paths: string[]) => [
    paths.map(path => store[path])
  ]) as unknown as typeof useBuilderStore);
  vi.mocked(useGraphQL).mockImplementation(((query: string) => ({
    data:
      query === 'SpaceTenancy'
        ? { enabled: false, accounts: { enabled: false } }
        : query === 'SpaceSecurity'
          ? { plitziCspMode: 'enforce', serverCspMode: 'report-only', reports: [] }
          : query === 'SpaceTargets'
            ? {
                targets: [
                  {
                    id: 1,
                    domain: 'cafe.plitzi.app',
                    ownAddress: true,
                    plitziOwned: true,
                    verified: true,
                    security: null
                  },
                  {
                    id: 2,
                    domain: 'cafe.example',
                    ownAddress: false,
                    plitziOwned: false,
                    verified: true,
                    security: { hsts: 'host', cspMode: 'report-only', frameAncestors: [] }
                  }
                ]
              }
            : [{ id: '1', email: 'ada@example.com', role: 'staff' }]
  })) as unknown as typeof useGraphQL);

  return render(
    <ViewNavContext value={{ openId: 'overview', open, onOpenAgain: () => () => undefined }}>
      <SettingsOverview />
    </ViewNavContext>
  );
};

beforeEach(() => {
  open.mockClear();
  localStorage.clear();
});

// Settings opened on its first tab: nothing said what was missing before publishing, nor what was left on.
describe('SettingsOverview', () => {
  it('lists what a visitor sees first while any of it is missing, and opens where it is set', () => {
    const { getByText, getAllByText } = renderWith({ siteName: 'Turnero' });

    expect(getByText('Before you publish')).toBeTruthy();
    expect(getByText('3 things left to set')).toBeTruthy();
    fireEvent.click(getAllByText('Open Site')[0]);
    expect(open).toHaveBeenCalledWith('site');
  });

  it('says nothing to do once all of it is set, and warns of dev tools left on for visitors', () => {
    const { queryByText, getByText } = renderWith({
      siteName: 'Turnero',
      language: 'en',
      favicon: 'https://cdn.example.com/icon.svg',
      shareImage: '/og.png',
      debugMode: true
    });

    expect(queryByText('Before you publish')).toBeNull();
    expect(getByText('All set')).toBeTruthy();
    expect(getByText('Dev tools are on for visitors.')).toBeTruthy();
    // Dev tools are Security's: the warning opens it, and its card says it before the CSP.
    expect(getByText('Dev tools on for visitors')).toBeTruthy();
    fireEvent.click(getByText('Open Security'));
    expect(open).toHaveBeenCalledWith('security');
  });

  // Each address keeps to its own: the Plitzi address the space's, a domain its own or that one.
  it('counts the addresses that enforce their CSP on the Security card', () => {
    const { getByText } = renderWith({});

    expect(getByText('CSP enforced on 1 of 2 addresses')).toBeTruthy();
    expect(getByText('1 domain connected')).toBeTruthy();
  });

  it('says how many old addresses lead on, and those that go nowhere', () => {
    const { getByText } = renderWith({
      redirects: [
        { from: '/old', to: 'gone' },
        { from: '/shop', to: 'https://example.com' }
      ]
    });

    expect(getByText('1 needs a look')).toBeTruthy();
    fireEvent.click(getByText('Redirects'));
    expect(open).toHaveBeenCalledWith('redirects');
  });

  it('opens a part from its card', () => {
    const { getByText } = renderWith({ channels: { orders: { access: { mode: 'public' } } } });

    expect(getByText('1 channel')).toBeTruthy();
    fireEvent.click(getByText('Realtime'));
    expect(open).toHaveBeenCalledWith('realtime');
  });
});
