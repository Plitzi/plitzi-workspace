import { mcpExtensions } from '@plitzi/sdk-mcp';
import { createServer } from '@plitzi/sdk-server';

import { sampleSpace } from '../spaces';
import { plugins, rscData } from './sample';
import { PORTS } from '../launchConfig';

import type { SSRPageAdapters } from '@plitzi/sdk-kernel/types';
import type { OfflineDataRaw, Schema, Style } from '@plitzi/sdk-shared';
import type { WorkingPlace } from '@plitzi/sdk-shared/branches';

/** The suite's own server.
 *
 *  The examples are written for a person: each one shows a single wiring decision and stops, which is exactly what
 *  makes them the wrong thing to test against — a spec that needs RSC and preview at once would have to change an
 *  example to get it, and changing an example breaks what it exists to demonstrate.
 *
 *  This one has no such duty. It turns everything on at once — pages, RSC, draft preview, the MCP endpoint — so a
 *  spec can cross between them, and it is free to grow whatever a future test needs.
 *
 *  Its space lives in memory: writes through MCP are visible to the run and never touch the fixture on disk. Specs
 *  that need a pristine space should prefer `/__preview`, which renders a draft without saving anything. */

export const PORT = Number(process.env.PORT ?? PORTS.server);
export const PREVIEW_SECRET = 'e2e-preview-secret';

let space: OfflineDataRaw = sampleSpace();

const adapters: SSRPageAdapters = {
  space: {
    document: () => Promise.resolve(space),
    resolve: () => Promise.resolve({ spaceId: 1, environment: 'main', revision: 0, pluginNames: Object.keys(plugins) }),
    rscData
  },
  authoring: {
    // Every caller gets write access to space 1 — correct for a test fixture on loopback and nowhere else.
    grant: () => Promise.resolve({ spaceId: 1, scope: 'agent', canWrite: true }),
    schema: {
      get: () => Promise.resolve(space.schema),
      save: (_spaceId: number, _place: WorkingPlace, schema: Schema) => {
        space = { ...space, schema };

        return Promise.resolve();
      }
    },
    style: {
      get: () => Promise.resolve(space.style),
      save: (_spaceId: number, _place: WorkingPlace, style: Style) => {
        space = { ...space, style };

        return Promise.resolve();
      }
    }
  }
};

const server = createServer(
  {
    port: PORT,
    devMode: true,
    adapters,
    plugins: { sources: plugins },
    preview: { enabled: true, secret: PREVIEW_SECRET },
    health: { payload: { role: 'e2e', ok: true } }
  },
  mcpExtensions()
);

await server.listen(PORT, '127.0.0.1');
console.log(`[e2e] pages, RSC, preview and MCP on http://127.0.0.1:${PORT}/`);
