import { describe, expect, it, vi } from 'vitest';

import { renderGrantCorsStage, renderGrantPreflightStage } from './renderGrantCors';

import type { BaseContext } from '../types';

/** A request as a stage reads it, and the answer it writes: only what these two touch. */
const context = (method: string, headers: Record<string, string>, grantOrigins?: string[]) => {
  const written: Record<string, string> = {};
  const res = {
    setStatus: vi.fn(),
    setHeader: (name: string, value: string) => {
      written[name.toLowerCase()] = value;
    },
    end: vi.fn()
  };
  const ctx = {
    req: { method, headers, ctx: grantOrigins ? { spaceDeployment: { spaceId: 1, grantOrigins } } : {} },
    res
  } as unknown as BaseContext; // Only what the stages read.

  return { ctx, written, res };
};

describe('a page of another origin calling with its space’s key', () => {
  it('is let ask on any path when it asks to send a credential, and only then', async () => {
    const asking = context('OPTIONS', {
      origin: 'https://acme.com',
      'access-control-request-headers': 'Authorization, Content-Type'
    });

    expect(await renderGrantPreflightStage(asking.ctx)).toBe(true);
    expect(asking.res.setStatus).toHaveBeenCalledWith(204);
    expect(asking.written).toMatchObject({
      'access-control-allow-origin': 'https://acme.com',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'Authorization, Content-Type'
    });

    // A preflight that sends no credential is somebody else's question: an action's own origins answer it.
    expect(await renderGrantPreflightStage(context('OPTIONS', { origin: 'https://acme.com' }).ctx)).toBe(false);
    expect(
      await renderGrantPreflightStage(
        context('GET', { origin: 'https://acme.com', 'access-control-request-headers': 'authorization' }).ctx
      )
    ).toBe(false);
  });

  // `renderGrant` checked the page's origin against the key's: a space it chose answers that page, and no other does.
  it('is answered to its origin where its key chose the space, and nowhere else', async () => {
    const chosen = context('GET', { origin: 'https://acme.com' }, ['https://acme.com']);
    const host = context('GET', { origin: 'https://elsewhere.example' });

    expect(await renderGrantCorsStage(chosen.ctx)).toBe(false);
    expect(chosen.written['access-control-allow-origin']).toBe('https://acme.com');

    expect(await renderGrantCorsStage(host.ctx)).toBe(false);
    expect(host.written).toEqual({});
  });
});
