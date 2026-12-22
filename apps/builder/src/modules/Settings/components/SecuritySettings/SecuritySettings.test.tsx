import { fireEvent, render, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridge, EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { ViewNavContext } from '@pmodules/App/components/ViewNav';
import useSpaceTargets from '@pmodules/App/hooks/useSpaceTargets';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import SecuritySettings from './SecuritySettings';

import type { Schema, SpaceDomainSecurity, SpaceSecurity, SpaceTarget, SpaceTargets } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('@pmodules/App/hooks/useSpaceTargets', () => ({ default: vi.fn() }));

const eventBridge = new EventBridge();
const emit = vi.spyOn(eventBridge, 'emit').mockResolvedValue([]);
const open = vi.fn();
const openPanel = vi.fn();

let ids = 0;
const address = (domain: string, extra: Partial<SpaceTarget>): SpaceTarget =>
  ({ id: (ids += 1), domain, ownAddress: false, plitziOwned: false, security: null, ...extra }) as SpaceTarget;

const secured = (domain: string, security: SpaceDomainSecurity): SpaceTarget => address(domain, { security });

const OWN = address('shop.plitzi.app', { ownAddress: true, plitziOwned: true });
const SHOP = secured('shop.example', {
  hsts: 'subdomains',
  cspMode: 'enforce',
  frameAncestors: ['https://partner.example'],
  contentSecurity: { 'img-src': ['https://cdn.example.com'] },
  headers: { 'X-Robots-Tag': 'noindex' }
});
const CAFE = secured('cafe.example', {
  hsts: 'host',
  cspMode: null,
  frameAncestors: [],
  contentSecurity: {},
  headers: {}
});

const renderWith = (
  targets: SpaceTarget[],
  security: Partial<SpaceSecurity> = {},
  settings: Partial<Schema['settings']> = {}
) => {
  vi.mocked(useBuilderStore).mockReturnValue([[{ customCss: '', ...settings }]] as unknown as ReturnType<
    typeof useBuilderStore
  >);
  vi.mocked(useGraphQL).mockReturnValue({
    data: { plitziCspMode: 'enforce', serverCspMode: 'report-only', reports: [], ...security },
    mutate: vi.fn()
  } as unknown as ReturnType<typeof useGraphQL>);
  vi.mocked(useSpaceTargets).mockReturnValue({
    targets: { targets } as SpaceTargets,
    loading: false,
    refresh: () => Promise.resolve()
  });

  return render(
    <SidebarPanelContext value={{ openPanel }}>
      <ViewNavContext value={{ openId: 'security', open, onOpenAgain: () => () => undefined }}>
        <EventBridgeContext value={{ eventBridge }}>
          <SecuritySettings />
        </EventBridgeContext>
      </ViewNavContext>
    </SidebarPanelContext>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('SecuritySettings', () => {
  // A Content-Security-Policy depends on what an address's pages load: each is said apart, and set on its own page.
  it('says what each address keeps to: Plitzi’s, its own or Plitzi’s default', () => {
    const { getByRole } = renderWith([OWN, SHOP, CAFE], { plitziCspMode: 'enforce', serverCspMode: 'report-only' });

    const list = within(getByRole('list', { name: 'Each address' }));
    expect(list.getAllByRole('listitem').map(item => item.textContent)).toEqual([
      'shop.plitzi.appYour Plitzi address · its security is managed by PlitziEnforced',
      'shop.exampleA CSP mode of its own · always https, including its sub-domains · framed by 1 other site too · a Content-Security-Policy of its own · 1 header of its ownEnforced',
      'cafe.examplePlitzi’s default CSP mode · always https · framed only by your own domainsReports only'
    ]);
  });

  it('opens an address on its page in Domains', () => {
    const { getByRole } = renderWith([OWN, SHOP]);

    fireEvent.click(getByRole('button', { name: 'Set shop.example’s security' }));
    expect(openPanel).toHaveBeenCalledWith('settings', { section: 'domains', domain: 'shop.example' });

    fireEvent.click(getByRole('button', { name: 'Set shop.plitzi.app’s security' }));
    expect(openPanel).toHaveBeenCalledWith('settings', { section: 'domains', domain: 'shop.plitzi.app' });
  });

  it('says a domain of your own sets its own, and where one is added', () => {
    const { getByRole, getByText } = renderWith([OWN]);

    expect(getByText(/No domains of your own yet/)).toBeTruthy();
    fireEvent.click(getByRole('button', { name: 'Add a domain' }));
    expect(openPanel).toHaveBeenCalledWith('settings', { section: 'domains', domain: '' });
  });

  it('keeps security.txt and the dev tools in the draft, as the rest of Settings', () => {
    const { getByLabelText } = renderWith([OWN], {}, { securityTxt: 'Contact: mailto:a@example.com' });

    fireEvent.change(getByLabelText('Where to report a flaw (security.txt)'), { target: { value: '' } });
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', undefined, 'securityTxt');
    fireEvent.click(getByLabelText('Dev tools on the published site'));
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', true, 'debugMode');
  });
});
