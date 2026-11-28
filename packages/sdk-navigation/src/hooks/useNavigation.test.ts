import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import useNavigation from './useNavigation';

import type { Server } from '@plitzi/sdk-shared';

const SERVER: Server = {
  apiServer: 'https://api.example.com',
  ssrServer: 'https://ssr.example.com',
  serverUrl: 'https://server.example.com',
  websocketServer: 'wss://server.example.com',
  subscriptionServer: 'wss://server.example.com/subscriptions'
};

const at = (basePath?: string) =>
  renderHook(() =>
    useNavigation({ server: { ...SERVER, basePath }, routerLocation: { pathname: '/manage', search: '?tab=team' } })
  ).result.current.location;

describe('useNavigation', () => {
  it('names the page by the router’s path on a space served at its root', () => {
    const location = at();

    expect(location.pathname).toBe('/manage');
    expect(location.href).toBe(`${window.location.origin}/manage?tab=team`);
  });

  it('keeps the base a router is mounted under in the page’s address, never in its path', () => {
    // A business served under its path (`/acme`): its sign-in was sent back to `/manage`, another business's page.
    const location = at('/acme/');

    expect(location.pathname).toBe('/manage');
    expect(location.href).toBe(`${window.location.origin}/acme/manage?tab=team`);
  });
});
