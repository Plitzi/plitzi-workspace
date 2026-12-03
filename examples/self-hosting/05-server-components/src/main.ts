import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { offlineDataPath } from '@plitzi/example-space';
import { consoleLogger } from '@plitzi/sdk-kernel/log';
import { createJsonAdapters, createServer } from '@plitzi/sdk-server';

import type { SSRRscContext } from '@plitzi/sdk-kernel/types';
import type { SSRRscData, SSRUser } from '@plitzi/sdk-shared';

const PORT = Number(process.env.PORT ?? 4004);
// Loopback unless told otherwise: a container publishes a port only from an address it listens on.
const HOST = process.env.HOST ?? '127.0.0.1';
const here = path.dirname(fileURLToPath(import.meta.url));

/** RSC data is keyed by the ELEMENT ID — which is the name the space gave the element, so there is nothing to look
 *  up: `rsc-server` here is the same `rsc-server` written in the declaration. */
const ids = { server: 'rsc-server', shared: 'rsc-shared' };

/** Server data, keyed by the schema element id that consumes it. The sample space carries three RSC elements —
 *  `rsc-server`, `rsc-client` and `rsc-shared` — and each reads its own slice through the SDK's `useRscData`.
 *
 *  This is where a real deployment queries its database, calls an internal service or reads a session: it runs
 *  on the server only, so credentials and query cost never reach the browser. */
const serverDataFor = (user: SSRUser | undefined): Record<string, unknown> => ({
  [ids.server]: {
    message: 'Rendered on the server',
    renderedAt: new Date().toISOString(),
    nodeVersion: process.version,
    authenticated: !!user
  },
  [ids.shared]: {
    serverTimestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime())
  }
});

/** Called once per page render, and again for each partial refresh the client asks for. `ids` is set on those
 *  partial calls — honour it and you do only the work that was requested instead of rebuilding every slice.
 *
 *  Everything arrives in one object, `loadOfflineData` included: that one is the space this render is already
 *  loading, so an adapter that needs the schema awaits it rather than fetching a second copy. */
// eslint-disable-next-line @typescript-eslint/require-await
const rscData = async ({ user, ids }: SSRRscContext): Promise<SSRRscData> => {
  const all = serverDataFor(user);
  const serverData = ids?.length ? Object.fromEntries(ids.filter(id => id in all).map(id => [id, all[id]])) : all;

  return { serverData };
};

/** The other half of an RSC element, and the one that is easy to forget: `space.rscData` supplies the DATA, and a
 *  component still has to render it. `serverInfo`, `clientInfo` and `sharedInfo` are element types this space uses
 *  and the SDK does not ship — so this deployment provides them, and names them in its deployment record.
 *
 *  Miss either half and the elements resolve to nothing: the page renders, the section they live in is empty, and
 *  no error is raised anywhere. */
const plugins = {
  serverInfo: { js: path.resolve(here, 'plugins/ServerInfo.tsx'), action: 'compile' as const },
  clientInfo: { js: path.resolve(here, 'plugins/ClientInfo.tsx'), action: 'compile' as const },
  sharedInfo: { js: path.resolve(here, 'plugins/SharedInfo.tsx'), action: 'compile' as const }
};

const json = createJsonAdapters({
  offlineData: offlineDataPath,
  deployment: { spaceId: 1, environment: 'main', revision: 0, pluginNames: Object.keys(plugins) }
});

const server = createServer({
  port: PORT,
  devMode: process.env.NODE_ENV !== 'production',
  // RSC turns itself on because the space gives `rscData` — there is no separate flag to remember.
  adapters: { ...json, space: { ...json.space, rscData } },
  plugins: { sources: plugins },
  logger: consoleLogger
});

const base = `http://127.0.0.1:${PORT}`;

await server.listen(PORT, HOST);
console.log(`[example] pages + RSC on http://127.0.0.1:${PORT}/`);
console.log(`[example] all slices:  curl '${base}/_rsc?location=%2F'`);
console.log(`[example] one slice:   curl '${base}/_rsc?location=%2F&ids=${ids.server}'`);
