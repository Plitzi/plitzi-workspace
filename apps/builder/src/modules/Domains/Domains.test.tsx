import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { act, fireEvent, render, within } from '@testing-library/react';
import { useCallback } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OPEN_DOMAIN_KEY } from '@pmodules/App/hooks/useOpenSettings';
import useSpaceTargets from '@pmodules/App/hooks/useSpaceTargets';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import Domains from './Domains';

import type { SpaceCspReport, SpaceSecurity, SpaceTarget, SpaceTargets } from '@plitzi/sdk-shared';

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
  security: { hsts: 'host', cspMode: null, frameAncestors: [], contentSecurity: {}, headers: {} },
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

const REPORT = (page: string): SpaceCspReport => ({
  environment: 'production',
  page,
  blocked: 'inline',
  directive: 'script-src-elem',
  source: '',
  sample: '',
  disposition: 'report',
  firstSeenAt: 1,
  lastSeenAt: 2,
  times: 3
});

const renderWith = (
  targets: SpaceTarget[],
  security: Partial<SpaceSecurity> = {},
  catalog: Partial<SpaceTargets> = {},
  lists: Record<string, unknown> = {}
) => {
  vi.mocked(useSpaceTargets).mockReturnValue({
    targets: { targets, providers: [], targetFields: [], ...catalog } as unknown as SpaceTargets,
    loading: false,
    refresh
  });
  // Security's words, and the lists the hosting form asks for (credentials, CDNs): none unless a test has some.
  vi.mocked(useGraphQL).mockImplementation(((query: string | null) => ({
    data:
      query === 'SpaceSecurity'
        ? { plitziCspMode: 'enforce', serverCspMode: 'report-only', reports: [], ...security }
        : lists[query ?? ''],
    mutate: vi.fn()
  })) as unknown as typeof useGraphQL);
  vi.mocked(useBuilderNetwork).mockReturnValue({ mutate } as unknown as ReturnType<typeof useBuilderNetwork>);

  return render(<Domains />);
};

/** What the sidebar's opener keeps when Publish's settings of a domain ask for it: Domains opens on that domain. */
const OpenShop = () => {
  const [, setAsked] = useStorage<string>(OPEN_DOMAIN_KEY, '');

  const handleClick = useCallback(() => setAsked('shop.example'), [setAsked]);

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
    expect(getByRole('region', { name: 'Content-Security-Policy' })).toBeTruthy();
    expect(getByRole('region', { name: 'HTTPS and framing' })).toBeTruthy();
    expect(getByRole('region', { name: 'Remove this domain' })).toBeTruthy();
    // A record's name as a DNS provider's form wants it, beside the whole name.
    expect(getByText('_plitzi-verify')).toBeTruthy();
    expect(getByText('@')).toBeTruthy();

    await click(getByRole('button', { name: 'All domains' }));
    expect(queryByRole('region', { name: 'DNS records' })).toBeNull();
  });

  // The Plitzi address keeps to the space's policy: set on its page, with the reports of its own pages alone.
  // Plitzi's addresses are Plitzi's to secure: their page says what Plitzi holds them to, and sets none of it.
  it('shows the Plitzi address’s security as Plitzi’s, with nothing to set or remove', async () => {
    const { getByRole, queryByRole, getByText } = renderWith([OWN], { plitziCspMode: 'enforce' });

    await click(getByRole('button', { name: /^shop\.plitzi\.app/ }));
    expect(queryByRole('region', { name: 'DNS records' })).toBeNull();
    expect(queryByRole('region', { name: 'HTTPS and framing' })).toBeNull();
    expect(queryByRole('region', { name: 'Content-Security-Policy' })).toBeNull();
    expect(queryByRole('region', { name: 'Remove this domain' })).toBeNull();
    expect(getByText('Plitzi’s: enforce')).toBeTruthy();
    expect(queryByRole('button', { name: 'Save' })).toBeNull();
  });

  // Each domain's reports are its own pages': another address's never decide whether to enforce it.
  it('warns before enforcing a domain’s policy with what its own pages reported', async () => {
    const { getByRole } = renderWith([target('shop.example')], {
      reports: [REPORT('https://shop.example/menu'), REPORT('https://shop.plitzi.app/')]
    });

    await click(getByRole('button', { name: /^shop\.example/ }));
    const policy = within(getByRole('region', { name: 'Content-Security-Policy' }));
    expect(policy.getAllByText('Would be blocked')).toHaveLength(1);
    fireEvent.click(policy.getByRole('radio', { name: /Enforce/ }));
    expect(policy.getByText(/1 thing reported on shop\.example this week would be blocked/)).toBeTruthy();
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
    expect(getByText(/The TXT record was not found yet/)).toBeTruthy();
  });

  it('sets a domain’s own CSP mode, or Plitzi’s default, with its directives and apart from its https', async () => {
    mutate.mockResolvedValue({
      success: true,
      result: {
        domain: 'shop.example',
        security: { hsts: 'host', cspMode: 'report-only', frameAncestors: [], contentSecurity: {}, headers: {} },
        changed: ['cspMode']
      }
    });
    const { getByRole } = renderWith([target('shop.example')], { serverCspMode: 'enforce' });

    await click(getByRole('button', { name: /^shop\.example/ }));
    const policy = within(getByRole('region', { name: 'Content-Security-Policy' }));
    expect(policy.getByText(/Enforce for now/)).toBeTruthy();
    fireEvent.click(policy.getByRole('radio', { name: /Report only/ }));
    await click(policy.getByRole('button', { name: 'Save' }));

    expect(mutate).toHaveBeenCalledWith(
      'SpaceSetDomainSecurity',
      { domain: 'shop.example', cspMode: 'report-only', contentSecurity: {} },
      true,
      false
    );
    expect(policy.getByText('Saved. It now applies to shop.example.')).toBeTruthy();
  });

  it('saves the domain’s https and framing sites together, as the server kept them', async () => {
    mutate.mockResolvedValue({
      success: true,
      result: {
        domain: 'shop.example',
        security: { hsts: 'subdomains', cspMode: null, frameAncestors: ['https://partner.example'] },
        changed: ['hsts', 'frameAncestors']
      }
    });
    const { getByRole } = renderWith([target('shop.example')]);

    await click(getByRole('button', { name: /^shop\.example/ }));
    const card = within(getByRole('region', { name: 'HTTPS and framing' }));
    fireEvent.change(card.getByLabelText('Always use https'), { target: { value: 'subdomains' } });
    fireEvent.change(card.getByLabelText('Sites that can show it in a frame'), {
      target: { value: 'https://Partner.example/\n' }
    });
    await click(card.getByRole('button', { name: 'Save' }));

    expect(mutate).toHaveBeenCalledWith(
      'SpaceSetDomainSecurity',
      { domain: 'shop.example', hsts: 'subdomains', frameAncestors: ['https://Partner.example/'] },
      true,
      false
    );
    expect(card.getByLabelText('Sites that can show it in a frame')).toHaveProperty('value', 'https://partner.example');
    expect(card.getByText('Saved. It now applies to shop.example.')).toBeTruthy();
  });

  it('saves its Content-Security-Policy kind by kind, scripts too, as the server kept them', async () => {
    mutate.mockResolvedValue({
      success: true,
      result: {
        domain: 'shop.example',
        security: {
          hsts: 'host',
          cspMode: null,
          frameAncestors: [],
          contentSecurity: { 'img-src': ['https://cdn.example.com', 'data:'], upgradeInsecureRequests: true },
          headers: {}
        },
        changed: ['contentSecurity']
      }
    });
    const { getByRole } = renderWith([target('shop.example')]);

    await click(getByRole('button', { name: /^shop\.example/ }));
    const sources = within(getByRole('region', { name: 'Content-Security-Policy' }));
    expect(sources.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
    expect(sources.getByLabelText('Scripts, beside the site’s own')).toHaveProperty(
      'placeholder',
      'Plitzi’s: the site’s own and what they load'
    );
    fireEvent.change(sources.getByLabelText('Scripts, beside the site’s own'), {
      target: { value: 'https://www.googletagmanager.com' }
    });
    fireEvent.change(sources.getByLabelText('Images'), { target: { value: 'https://cdn.example.com,  data:' } });
    fireEvent.click(sources.getByLabelText('Upgrade http requests to https'));
    await click(sources.getByRole('button', { name: 'Save' }));

    expect(mutate).toHaveBeenCalledWith(
      'SpaceSetDomainSecurity',
      {
        domain: 'shop.example',
        cspMode: null,
        contentSecurity: {
          'script-src': ['https://www.googletagmanager.com'],
          'img-src': ['https://cdn.example.com', 'data:'],
          upgradeInsecureRequests: true
        }
      },
      true,
      false
    );
    expect(sources.getByLabelText('Images')).toHaveProperty('value', 'https://cdn.example.com data:');
  });

  it('adds headers of its own, and says the server’s refusal as it was given', async () => {
    mutate.mockResolvedValue({
      success: false,
      error: new Error('Set-Cookie is not set here: it is set by the server for the sessions it keeps')
    });
    const { getByRole } = renderWith([target('shop.example')]);

    await click(getByRole('button', { name: /^shop\.example/ }));
    const headers = within(getByRole('region', { name: 'Response headers' }));
    expect(headers.getByText('No headers of its own. It sends Plitzi’s.')).toBeTruthy();
    fireEvent.click(headers.getByRole('button', { name: 'Add header' }));
    fireEvent.change(headers.getByLabelText('Header name'), { target: { value: 'Set-Cookie' } });
    fireEvent.change(headers.getByLabelText('Value of Set-Cookie'), { target: { value: 'a=b' } });
    await click(headers.getByRole('button', { name: 'Save' }));

    expect(mutate).toHaveBeenCalledWith(
      'SpaceSetDomainSecurity',
      { domain: 'shop.example', headers: { 'Set-Cookie': 'a=b' } },
      true,
      false
    );
    expect(headers.getByText(/Set-Cookie is not set here/)).toBeTruthy();
    fireEvent.click(headers.getByRole('button', { name: 'Remove Set-Cookie' }));
    expect(headers.getByText('No headers of its own. It sends Plitzi’s.')).toBeTruthy();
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

  // The record that is missing decides: a CNAME nobody could ask for is not one that is not there.
  it('says the DNS could not be asked, never that a record is missing, and why a check failed', async () => {
    const check = (ownership: object, routing: object) => ({
      success: true,
      result: { domain: {}, verification: { ownership, routing }, grace: null }
    });
    const found = { ok: true, outcome: 'found', expected: '', found: [] };
    const { getByRole, getByText } = renderWith([target('shop.example', { verified: false })]);
    await click(getByRole('button', { name: /^shop\.example/ }));

    mutate.mockResolvedValue(check(found, { ...found, ok: false, outcome: 'unknown' }));
    await click(getByRole('button', { name: 'Check DNS now' }));
    expect(getByText(/could not be checked right now/)).toBeTruthy();

    mutate.mockResolvedValue(check(found, { ...found, ok: false, outcome: 'absent' }));
    await click(getByRole('button', { name: 'Check DNS now' }));
    expect(getByText(/does not point to Plitzi yet/)).toBeTruthy();

    mutate.mockResolvedValue({ success: false, error: new Error('Too many checks. Wait a minute.') });
    await click(getByRole('button', { name: 'Check DNS now' }));
    expect(getByRole('alert').textContent).toContain('Too many checks');
  });

  it('protects a domain, and shows its deploy hook’s address until it is copied', async () => {
    const { getByRole, getByLabelText, getByText } = renderWith([target('shop.example', { mode: 'static' })]);
    await click(getByRole('button', { name: /^shop\.example/ }));
    mutate.mockResolvedValue({ success: true, result: { hook: { url: 'https://plitzi.test/hook/secret' } } });
    await click(getByRole('button', { name: 'Create one' }));
    expect(mutate).toHaveBeenLastCalledWith('SpaceTargetAutomation', { domain: 'shop.example', hook: 'create' }, true);

    // Shown the once: protecting the domain right after took it from who had not copied it.
    mutate.mockResolvedValue({ success: true, result: { protected: true } });
    await click(getByLabelText('Protected'));
    expect(mutate).toHaveBeenLastCalledWith('SpaceTargetAutomation', { domain: 'shop.example', protected: true }, true);
    expect(getByText('https://plitzi.test/hook/secret')).toBeTruthy();

    mutate.mockResolvedValue({ success: false, error: new Error('Only who manages the space may.') });
    await click(getByLabelText('Protected'));
    expect(getByRole('alert').textContent).toContain('Only who manages');
  });

  it('serves it from a provider with its own settings, and keeps what the save answered', async () => {
    const provider = {
      id: 'pages',
      label: 'Pages',
      description: 'A host of files',
      modes: ['static'],
      atomic: false,
      signIn: { kind: 'credential', credential: 'pages' },
      fields: [{ key: 'project', label: 'Project', required: true, example: 'cafe' }]
    };
    const { getByRole, rerender } = renderWith(
      [target('shop.example')],
      {},
      { providers: [provider] as unknown as SpaceTargets['providers'] },
      { SpaceCredentials: [{ identifier: 'cred-1', name: 'Main account' }] }
    );
    await click(getByRole('button', { name: /^shop\.example/ }));
    const hosting = within(getByRole('region', { name: 'Where it is served' }));
    fireEvent.click(hosting.getByRole('radio', { name: /HTML on your own host/ }));
    expect(hosting.getByText(/may get a mix of old and new files/)).toBeTruthy();
    fireEvent.change(hosting.getByLabelText('Project'), { target: { value: 'cafe' } });
    mutate.mockResolvedValue({ success: true, result: { message: 'Saved. Publish to deploy it.' } });
    await click(hosting.getByRole('button', { name: 'Save' }));

    expect(mutate).toHaveBeenCalledWith(
      'SpaceSetTarget',
      { domain: 'shop.example', mode: 'static', provider: 'pages', config: { project: 'cafe' }, credential: 'cred-1' },
      true
    );
    // The domain read again in its new mode: what was said of the save stays.
    vi.mocked(useSpaceTargets).mockReturnValue({
      targets: {
        targets: [
          target('shop.example', {
            mode: 'static',
            provider: 'pages' as SpaceTarget['provider'],
            config: { project: 'cafe' },
            credential: { identifier: 'cred-1', name: 'Main account' }
          })
        ],
        providers: [provider],
        targetFields: []
      } as unknown as SpaceTargets,
      loading: false,
      refresh
    });
    rerender(<Domains />);
    expect(hosting.getByText('Saved. Publish to deploy it.')).toBeTruthy();
    expect(hosting.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
  });

  it('never drops a header unsaid: one with no name, or one written twice', async () => {
    const { getByRole } = renderWith([target('shop.example')]);
    await click(getByRole('button', { name: /^shop\.example/ }));
    const headers = within(getByRole('region', { name: 'Response headers' }));
    fireEvent.click(headers.getByRole('button', { name: 'Add header' }));
    fireEvent.change(headers.getByLabelText('Header value'), { target: { value: 'noindex' } });
    await click(headers.getByRole('button', { name: 'Save' }));
    expect(headers.getByRole('alert').textContent).toContain('no header name');

    fireEvent.change(headers.getByLabelText('Header name'), { target: { value: 'X-Robots-Tag' } });
    fireEvent.click(headers.getByRole('button', { name: 'Add header' }));
    fireEvent.change(headers.getAllByLabelText('Header name')[1], { target: { value: 'x-robots-tag' } });
    await click(headers.getByRole('button', { name: 'Save' }));
    expect(headers.getByRole('alert').textContent).toContain('“x-robots-tag” is there twice');
    expect(mutate).not.toHaveBeenCalled();
  });
});
