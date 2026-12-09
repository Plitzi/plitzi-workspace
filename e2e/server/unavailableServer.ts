import { createServer as createHttpServer } from 'node:http';

import { createServer } from '@plitzi/sdk-server';

import { PORTS } from '../launchConfig';
import { unavailableSpace } from '../spaces';

/**
 * The café whose services are down, as a published site: every service its providers ask answers 500
 * (`PORTS.unavailableService`), so its checkout — which cannot go without payments — is drawn as its unavailable page.
 */
const SERVICE = `http://127.0.0.1:${String(PORTS.unavailableService)}`;

createHttpServer((_req, res) => {
  res.writeHead(500, { 'Content-Type': 'application/json' }).end('{}');
}).listen(PORTS.unavailableService, '127.0.0.1');

const space = unavailableSpace(SERVICE);

const server = createServer({
  port: PORTS.unavailable,
  adapters: {
    space: {
      document: () => Promise.resolve({ schema: space.schema, style: space.style }),
      resolve: () => Promise.resolve({ spaceId: 1, environment: 'production', revision: 1 })
    }
  },
  outbound: { privateOrigins: [SERVICE] },
  cache: { ttlMs: 0 }
});

await server.listen(PORTS.unavailable, '127.0.0.1');
console.log(`[e2e] the café whose services are down on http://127.0.0.1:${String(PORTS.unavailable)}/`);
