import { answerGraphQL } from './graphql';

import type { Page } from '@playwright/test';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';

export * from './graphql';

/** Answers the builder's backend calls in the browser, for the runs that have no backend to call.
 *
 *  Registered AFTER the offline-network stub so it wins: Playwright matches routes in reverse registration
 *  order, and the general "nothing leaves this machine" rule would otherwise abort these before they are seen. */
/** The graphql-ws handshake, answered so the client is acknowledged instead of left waiting. */
const messageType = (payload: string): string => {
  try {
    return (JSON.parse(payload) as { type?: string }).type ?? '';
  } catch {
    return '';
  }
};

/** WebSockets do not go through `page.route` — different protocol, different API — so the mock never covered the
 *  two the builder opens on boot: graphql-ws for subscriptions, and one for collaborator presence.
 *
 *  That was invisible on a laptop, where `server.plitzi.local` resolves and a real server answers, and red on
 *  every CI runner, where the name does not resolve and the browser reports each failed connection as a console
 *  error. Answered here, no connection is attempted at all.
 *
 *  Nothing is pretended to work beyond the handshake: a subscription is acknowledged and then silent, which is
 *  the truth — there is no server to publish anything. */
const mockSockets = async (page: Page): Promise<void> => {
  await page.routeWebSocket(
    url => /server\./.test(url.host),
    socket => {
      // No `connectToServer()`: there is nothing to connect to, and reaching for it is the failure being fixed.
      socket.onMessage(message => {
        const payload = typeof message === 'string' ? message : message.toString();

        if (messageType(payload) === 'connection_init') {
          socket.send(JSON.stringify({ type: 'connection_ack' }));
        }

        if (messageType(payload) === 'ping') {
          socket.send(JSON.stringify({ type: 'pong' }));
        }
      });
    }
  );
};

/** What the api role answers a builder over REST: a deployment that sells no plans, and a space with no sketch of its
 *  own (a spec that has one plays it whole, `mockSketches`).
 *
 *  `/spaces/:id/entitlements` says what the space's plan includes and what the person's role there may do. A
 *  deployment with no plans answers nothing of either, and the builder then locks nothing — so `{}` is the truth of
 *  this run, not a stand-in for a server. Asked with the session's credentials and a header of its own, the browser
 *  preflights it, and both legs are answered for the page's own origin. */
const ANSWERS: readonly { path: RegExp; body: unknown }[] = [
  { path: /^\/spaces\/[^/]+\/entitlements$/, body: {} },
  // Saving one more version removes none of those kept.
  { path: /^\/spaces\/[^/]+\/snapshots\/next-prune$/, body: { keep: 20, removes: [] } },
  {
    path: /^\/spaces\/[^/]+\/sketches$/,
    body: {
      sketches: [],
      usage: { sketches: 0, pictureBytes: 0, allowance: { sketches: null, pictureBytes: null } }
    }
  }
];

const mockApi = async (page: Page): Promise<void> => {
  for (const { path, body } of ANSWERS) {
    await page.route(
      url => /^api\./.test(url.host) && path.test(url.pathname),
      async route => {
        const origin = (await route.request().headerValue('origin')) ?? '*';
        const headers = {
          'access-control-allow-origin': origin,
          'access-control-allow-credentials': 'true',
          'access-control-allow-headers': 'plitzi-access-token, plitzi-instance-id, content-type',
          'access-control-allow-methods': 'GET, OPTIONS'
        };

        await route.fulfill(
          route.request().method() === 'OPTIONS'
            ? { status: 204, headers }
            : { status: 200, contentType: 'application/json', headers, body: JSON.stringify(body) }
        );
      }
    );
  }
};

export const mockBackend = async (page: Page, space: OfflineDataRaw): Promise<void> => {
  await mockSockets(page);
  await mockApi(page);

  await page.route(
    url => url.pathname === '/' && /server\./.test(url.host),
    async route => {
      if (route.request().method() !== 'POST') {
        await route.fallback();

        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(answerGraphQL(route.request().postData(), space))
      });
    }
  );
};
export * from './sketches';
