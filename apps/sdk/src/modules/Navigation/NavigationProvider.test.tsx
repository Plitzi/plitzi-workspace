import { act, render } from '@testing-library/react';
import { createRef, useEffect } from 'react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';

import NavigationProvider from './NavigationProvider';

import type { SdkState } from '@plitzi/sdk-shared';
import type { RefObject } from 'react';
import type { NavigateFunction } from 'react-router-dom';

const page = (id: string, slug: string) => ({ id, definition: { type: 'page' }, attributes: { name: id, slug } });

/** A space's pages, as the router reads them: a sign-in, and its "not found" page. */
const spaceStore = (settings: Record<string, unknown>) =>
  createStore<Partial<SdkState>>({
    pageDefinitions: { 'sign-in': page('sign-in', 'sign-in'), missing: page('missing', '*') },
    schema: { pageFolders: [], variables: {}, flags: {}, settings }
  } as unknown as Partial<SdkState>); // The parts of the state the navigation reads.

/** Hands the test the router's `navigate`: what a link or a redirect after signing in calls. */
const Mover = ({ to }: { to: RefObject<NavigateFunction | null> }) => {
  const navigate = useNavigate();
  useEffect(() => {
    to.current = navigate;
  }, [to, navigate]);

  return null;
};

const visit = (settings: Record<string, unknown>, at = '/sign-in') => {
  const to = createRef<NavigateFunction>();
  render(
    <MemoryRouter initialEntries={[at]}>
      <StoreProvider store={spaceStore(settings)}>
        <NavigationProvider>
          <Mover to={to} />
        </NavigationProvider>
      </StoreProvider>
    </MemoryRouter>
  );

  return (path: string) => act(() => void to.current?.(path));
};

/** The browser's address, as far as the navigation reads it: where it is, and `assign` to load another. */
const browserAt = (assign: () => void) =>
  vi.stubGlobal('location', { href: 'http://localhost/sign-in', pathname: '/sign-in', search: '', hash: '', assign });

/**
 * A salon's owner signed in on the space's own page and was sent to her dashboard, `/eva/manage`: the router drew
 * "not found" — a tenant's pages are not the space's router's — for a page the server serves.
 */
describe('an address this router has no page for', () => {
  const assign = vi.fn();
  afterEach(() => {
    assign.mockReset();
    vi.unstubAllGlobals();
    window.sessionStorage.clear();
  });

  it('is asked of the server, once, in a space that serves tenants', () => {
    browserAt(assign);
    const go = visit({ tenants: { brand: {} } });

    go('/eva/manage');
    go('/sign-in');
    go('/eva/manage');

    expect(assign.mock.calls).toEqual([['/eva/manage']]);
  });

  it('is drawn as "not found" here in a space that serves none', () => {
    browserAt(assign);
    visit({})('/nowhere');

    expect(assign).not.toHaveBeenCalled();
  });

  it('is the server’s own answer where the server sent it: never asked again', () => {
    browserAt(assign);
    visit({ tenants: { brand: {} } }, '/gone');

    expect(assign).not.toHaveBeenCalled();
  });
});
