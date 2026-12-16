import { act, fireEvent, render, within } from '@testing-library/react';
import { useCallback } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useOpenSettings from '@pmodules/App/hooks/useOpenSettings';
import useSpaceTargets from '@pmodules/App/hooks/useSpaceTargets';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import Domains from './Domains';

import type { SpaceTarget, SpaceTargets } from '@plitzi/sdk-shared';

vi.mock('@pmodules/App/hooks/useSpaceTargets', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({ default: () => ({ locked: () => undefined }) }));

const mutate = vi.fn();
const refresh = vi.fn(() => Promise.resolve());

const target = (domain: string, extra: Partial<SpaceTarget> = {}): SpaceTarget => ({
  id: domain.length,
  domain,
  verified: true,
  plitziOwned: false,
  ownAddress: false,
  dns: {
    platformOwned: false,
    required: [
      { type: 'TXT', name: `_plitzi-verify.${domain}`, value: 'plitzi-verify=abc', purpose: 'ownership' },
      { type: 'CNAME', name: domain, value: 'shop.plitzi.app', purpose: 'routing' }
    ],
    lastCheckFailed: false,
    graceExpiresAt: null
  },
  security: { hsts: 'host', scriptPolicy: null, frameAncestors: [] },
  mode: 'ssr',
  provider: 'ssr',
  providerLabel: 'Plitzi',
  atomic: true,
  environment: 'production',
  revision: null,
  serves: null,
  rollback: null,
  config: null,
  credential: null,
  bucket: null,
  protected: false,
  hook: false,
  lastDeploy: null,
  running: null,
  update: null,
  locked: null,
  required: null,
  ...extra
});

const OWN = target('shop.plitzi.app', {
  plitziOwned: true,
  ownAddress: true,
  environment: 'main',
  security: null,
  dns: { platformOwned: true, required: [], lastCheckFailed: false, graceExpiresAt: null }
});

const renderWith = (targets: SpaceTarget[]) => {
  vi.mocked(useSpaceTargets).mockReturnValue({
    targets: { targets, providers: [], targetFields: [] } as unknown as SpaceTargets,
    loading: false,
    refresh
  });
  // Only Security's words are read here: a list the form asks for (credentials, CDNs) is none, as with no key.
  vi.mocked(useGraphQL).mockImplementation(((query: string | null) => ({
    data:
      query === 'SpaceSecurity' ? { scriptPolicy: null, serverScriptPolicy: 'report-only', reports: [] } : undefined,
    mutate: vi.fn()
  })) as unknown as typeof useGraphQL);
  vi.mocked(useBuilderNetwork).mockReturnValue({ mutate } as unknown as ReturnType<typeof useBuilderNetwork>);

  return render(<Domains />);
};

/** What Publish's settings of a domain does: Settings opens at Domains, on that domain. */
const OpenShop = () => {
  const openSettings = useOpenSettings();

  const handleClick = useCallback(() => openSettings('domains', 'shop.example'), [openSettings]);

  return (
    <button type="button" onClick={handleClick}>
      Settings of shop.example
    </button>
  );
};

const click = async (element: HTMLElement) => {
  await act(async () => {
    fireEvent.click(element);
    await Promise.resolve();
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  document.cookie.split(';').forEach(cookie => {
    document.cookie = `${cookie.split('=')[0].trim()}=; path=/; max-age=0`;
  });
  localStorage.clear();
});

describe('Domains', () => {
  it('lists every domain with where it stands, and opens one on all of its settings', async () => {
    const { getByRole, getByText, queryByRole } = renderWith([
      OWN,
      target('shop.example'),
      target('new.example', { verified: false })
    ]);

    expect(getByText('Your Plitzi address')).toBeTruthy();
    expect(getByText('DNS records missing')).toBeTruthy();
    await click(getByRole('button', { name: /^shop\.example/ }));

    expect(getByRole('region', { name: 'DNS records' })).toBeTruthy();
    expect(getByRole('region', { name: 'Where it is served' })).toBeTruthy();
    expect(getByRole('region', { name: 'Automation' })).toBeTruthy();
    expect(getByRole('region', { name: 'Security' })).toBeTruthy();
    expect(getByRole('region', { name: 'Remove this domain' })).toBeTruthy();
    // A record's name as a DNS provider's form wants it, beside the whole name.
    expect(getByText('_plitzi-verify')).toBeTruthy();
    expect(getByText('@')).toBeTruthy();

    await click(getByRole('button', { name: 'All domains' }));
    expect(queryByRole('region', { name: 'DNS records' })).toBeNull();
  });

  it('shows the space’s own address for what it is: nothing to set, nothing to remove', async () => {
    const { getByRole, queryByRole } = renderWith([OWN]);

    await click(getByRole('button', { name: /^shop\.plitzi\.app/ }));

    expect(queryByRole('region', { name: 'DNS records' })).toBeNull();
    expect(queryByRole('region', { name: 'Security' })).toBeNull();
    expect(queryByRole('region', { name: 'Remove this domain' })).toBeNull();
  });

  it('adds a domain and opens it on its DNS records', async () => {
    mutate.mockResolvedValue({ success: true, result: { domain: { domain: 'shop.example' }, message: null } });
    const { getByRole, getByLabelText, rerender } = renderWith([OWN]);

    fireEvent.change(getByLabelText('Domain'), { target: { value: ' Shop.Example ' } });
    fireEvent.change(getByLabelText('Serves'), { target: { value: 'staging' } });
    await click(getByRole('button', { name: 'Add domain' }));

    expect(mutate).toHaveBeenCalledWith(
      'SpaceAddDomain',
      { domain: 'Shop.Example', environment: 'staging' },
      true,
      false
    );
    expect(refresh).toHaveBeenCalled();
    vi.mocked(useSpaceTargets).mockReturnValue({
      targets: { targets: [OWN, target('shop.example')], providers: [], targetFields: [] } as unknown as SpaceTargets,
      loading: false,
      refresh
    });
    rerender(<Domains />);
    expect(getByRole('region', { name: 'DNS records' })).toBeTruthy();
  });

  it('offers Save of where it is served only once something differs', async () => {
    const { getByRole } = renderWith([target('shop.example')]);

    await click(getByRole('button', { name: /^shop\.example/ }));
    const hosting = within(getByRole('region', { name: 'Where it is served' }));
    expect(hosting.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
    fireEvent.click(hosting.getByRole('radio', { name: /Your server/ }));
    expect(hosting.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', false);
  });

  it('checks the DNS now and says what is missing', async () => {
    mutate.mockResolvedValue({
      success: true,
      result: {
        domain: { domain: 'shop.example', isVerified: false },
        verification: {
          ownership: { ok: false, outcome: 'absent', expected: 'plitzi-verify=abc', found: [] },
          routing: { ok: false, outcome: 'absent', expected: 'shop.plitzi.app', found: [] }
        },
        grace: null
      }
    });
    const { getByRole, getByText } = renderWith([target('shop.example', { verified: false })]);

    await click(getByRole('button', { name: /^shop\.example/ }));
    await click(getByRole('button', { name: 'Check DNS now' }));

    expect(mutate).toHaveBeenCalledWith('SpaceVerifyDomain', { domain: 'shop.example' }, true, false);
    expect(getByText(/The TXT record is not there yet/)).toBeTruthy();
  });

  it('saves the domain’s https, policy and framing sites together, as the server kept them', async () => {
    mutate.mockResolvedValue({
      success: true,
      result: {
        domain: 'shop.example',
        security: { hsts: 'subdomains', scriptPolicy: 'report-only', frameAncestors: ['https://partner.example'] },
        changed: ['hsts', 'scriptPolicy', 'frameAncestors']
      }
    });
    const { getByRole } = renderWith([target('shop.example')]);

    await click(getByRole('button', { name: /^shop\.example/ }));
    const card = within(getByRole('region', { name: 'Security' }));
    expect(card.getByText('The site’s (Report only)')).toBeTruthy();
    fireEvent.change(card.getByLabelText('Keep browsers on https'), { target: { value: 'subdomains' } });
    fireEvent.change(card.getByLabelText('Script policy'), { target: { value: 'report-only' } });
    fireEvent.change(card.getByLabelText('Sites that may show it in a frame'), {
      target: { value: 'https://Partner.example/\n' }
    });
    await click(card.getByRole('button', { name: 'Save' }));

    expect(mutate).toHaveBeenCalledWith(
      'SpaceSetDomainSecurity',
      {
        domain: 'shop.example',
        hsts: 'subdomains',
        scriptPolicy: 'report-only',
        frameAncestors: ['https://Partner.example/']
      },
      true,
      false
    );
    expect(card.getByLabelText('Sites that may show it in a frame')).toHaveProperty('value', 'https://partner.example');
    expect(card.getByText('Saved. shop.example is held to it now.')).toBeTruthy();
  });

  it('removes a domain only once asked again by its name, then goes back to the list', async () => {
    mutate.mockResolvedValue({ success: true, result: { domain: 'shop.example' } });
    const { getByRole, queryByRole } = renderWith([OWN, target('shop.example')]);

    await click(getByRole('button', { name: /^shop\.example/ }));
    await click(getByRole('button', { name: 'Remove domain' }));
    expect(mutate).not.toHaveBeenCalled();
    await click(getByRole('button', { name: 'Remove shop.example' }));

    expect(mutate).toHaveBeenCalledWith('SpaceRemoveDomain', { domain: 'shop.example' }, true, false);
    expect(refresh).toHaveBeenCalled();
    expect(queryByRole('region', { name: 'Remove this domain' })).toBeNull();
  });

  // Opened from Publish, Domains shows that domain; opened again from its menu or a link, the list.
  it('opens the domain another part of the builder asked for, once', async () => {
    renderWith([OWN, target('shop.example')]).unmount();
    const opener = render(<OpenShop />);
    await click(opener.getByRole('button', { name: 'Settings of shop.example' }));

    const first = render(<Domains />);
    expect(first.getByRole('region', { name: 'DNS records' })).toBeTruthy();
    first.unmount();

    const again = render(<Domains />);
    expect(again.queryByRole('region', { name: 'DNS records' })).toBeNull();
    expect(again.getByRole('list', { name: 'Your domains' })).toBeTruthy();
  });
});
