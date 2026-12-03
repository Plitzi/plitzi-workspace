import { createPlatform } from '@plitzi/sdk-server/platform';

import { MAIL_SINK } from '../helpers/mail';
import { PORTS } from '../launchConfig';
import {
  actionSpace,
  FEED_ACTION,
  HELD_SEAT_ACTION,
  MAIL_ACTION,
  MAIL_CREDENTIAL,
  MAIL_FROM,
  SEATS_ACTION,
  SLOW_ACTION,
  UNCONFIGURED_MAIL_ACTION,
  UNREACHABLE_ACTION
} from '../spaces';

import type { ActionEntry } from '@plitzi/sdk-shared';

/**
 * The suite's server for one wiring in particular: **actions and nothing else.**
 *
 * Its own process rather than a flag on `server/main.ts`, because what it is about is what it does NOT have. That
 * one writes its own `space.rscData` and needs to — its RSC specs are about the three runtimes and their slices —
 * and an adapter the deployment supplies is precisely the case where the server stops assembling one. Here there
 * is no adapter, no connector and no plugin: a page, an action, and the expectation that a `runtime: 'server'`
 * element still resolves.
 *
 * A space wired this way is ordinary — the read a manifest cannot express is what actions are for — and for a
 * while it rendered empty sections with nothing missing from its configuration.
 */

export const PORT = Number(process.env.PORT ?? PORTS.actionServer);

const space = actionSpace();

const actions = [
  FEED_ACTION,
  SLOW_ACTION,
  UNREACHABLE_ACTION,
  MAIL_ACTION,
  UNCONFIGURED_MAIL_ACTION,
  HELD_SEAT_ACTION,
  SEATS_ACTION
] as ActionEntry[];

/** The space's one credential: its SMTP server, which is the suite's mail sink (`server/mailSink.ts`). */
const credentials: Record<string, Record<string, string>> = {
  [MAIL_CREDENTIAL]: {
    host: '127.0.0.1',
    port: String(MAIL_SINK.smtpPort),
    security: 'none',
    username: '',
    password: '',
    fromEmail: MAIL_FROM.address,
    fromName: MAIL_FROM.name
  }
};

/** What a run reads of the space: its actions, and its one credential — the mail sink's SMTP server. */
const runs = {
  action: (_spaceId: number, actionId: string): Promise<ActionEntry | undefined> =>
    Promise.resolve(actions.find(entry => entry.id === actionId)),
  credential: (_spaceId: number, identifier: string) =>
    Promise.resolve(identifier in credentials ? { kind: 'smtp', values: credentials[identifier] } : undefined)
};

const server = createPlatform({
  port: PORT,
  devMode: true,
  adapters: {
    space: {
      document: () => Promise.resolve(space),
      resolve: () => Promise.resolve({ spaceId: 1, environment: 'main', revision: 0 }),
      ...runs
    }
  },
  /**
   * Caches off: several specs render the same URL and read what came back per request, and a five-minute HTML
   * cache would answer the second one with the first one's page.
   */
  cache: { ttlMs: 0 },
  /**
   * The page's own ceiling for one section, set low on purpose: `SLOW_ACTION` is allowed two seconds of its own
   * and must still be cut off here, because a section is worth waiting for only as long as the visitor is.
   */
  rsc: { cacheTtlMs: 0, elementTimeoutMs: 800 },
  // Nothing raised here on purpose: the suite loads this page from every worker at once, and the defaults are
  // expected to carry that. They did not until renders stopped drawing on the per-space CALL budget.
  // `allowPrivateHosts` because the space's SMTP server is the sink on 127.0.0.1; a hosted server leaves it off.
  action: { email: { allowPrivateHosts: true } }
});

await server.listen(PORT, '127.0.0.1');
console.log(`[e2e] pages fed by actions on http://127.0.0.1:${PORT}/`);
