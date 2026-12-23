import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useSpaceAccess } from './useSpaceEntitlements';

const network = vi.hoisted(() => ({ webId: 0 }));
const platformFetch = vi.hoisted(() => vi.fn());

vi.mock('@pmodules/Network/helpers/platformVersion', () => ({ platformFetch }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({ server: { apiServer: 'https://api.plitzi.test' }, userKey: 'key', webId: network.webId })
}));

const answering = (body: unknown, ok = true) =>
  platformFetch.mockResolvedValue({ ok, json: () => Promise.resolve(body) });

describe('what a role allows', () => {
  beforeEach(() => {
    network.webId += 1;
  });

  // Offered at once and asked for only when known: a content editor was answered 403 each time the builder opened.
  it('is offered until the server says otherwise, and read only once it said so', async () => {
    answering({
      access: { role: 'spaceContentEditor', label: 'Can edit content', permissions: ['spaceView', 'spaceContent'] }
    });
    const { result } = renderHook(() => useSpaceAccess());

    expect(result.current.may('spaceCode')).toBe(true);
    expect(result.current.reads('spaceCode')).toBe(false);
    await waitFor(() => expect(result.current.reads('spaceContent')).toBe(true));
    expect(result.current.may('spaceCode')).toBe(false);
    expect(result.current.reads('spaceCode')).toBe(false);
  });

  // The Server panel asked for the functions as it mounted, and a content editor was shown the refusal.
  it('is known from the first render to what mounts once it came', async () => {
    answering({ access: { role: 'spaceContentEditor', label: 'Can edit content', permissions: ['spaceView'] } });
    const { result } = renderHook(() => useSpaceAccess());
    await waitFor(() => expect(result.current.may('spaceCode')).toBe(false));

    const seen: boolean[] = [];
    renderHook(() => seen.push(useSpaceAccess().may('spaceCode')));

    expect(seen).not.toContain(true);
  });

  it('is everything on a server that answers no roles', async () => {
    answering(undefined, false);
    const { result } = renderHook(() => useSpaceAccess());

    await waitFor(() => expect(result.current.reads('spaceCode')).toBe(true));
  });
});
