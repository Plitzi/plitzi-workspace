import { createServer } from 'node:http';

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

import { handleMcp } from '../handler';

import type { SSRAdapters, SSRRequest } from '@plitzi/sdk-kernel/types';
import type { InstructionsDraft } from '@plitzi/sdk-shared/instructions';
import type { IncomingMessage, Server } from 'node:http';

/** A live MCP endpoint on loopback — the same handler a deployment serves, transport and all. */
export interface McpEndpoint {
  url: string;
  client: Client;
  /** What each request did, as the server's access log names it. */
  operations: (string | undefined)[];
  /** Raw fetch, for the probes a connector fires outside the JSON-RPC session. */
  request: (init?: RequestInit & { path?: string }) => Promise<Response>;
  close: () => Promise<void>;
}

export interface AppPage {
  html: string;
  mimeType?: string;
  meta?: Record<string, unknown>;
}

// The render pipeline the space's adapter belongs to is not served here, so it throws instead of returning a fake.
const unreachable = (name: string) => (): never => {
  throw new Error(`${name} must never be called on the public MCP surface`);
};

const publicAdapters: SSRAdapters = {
  space: { document: unreachable('space.document'), resolve: unreachable('space.resolve') }
};

export interface McpEndpointOptions {
  /** Attach a space to the connection, the way an authorized connector's token does — the server then offers its
   *  editing surface. Omitted, the endpoint is the guest one: no space, so only what works without one. */
  spaceId?: number;
  /** The deployment switch a consumer sets as `McpOptions.renderStreaming`. Omitted, the server's own default
   *  stands. */
  renderStreaming?: boolean;
  /** Connect as a client of 2026-07-28 does (`server/discover`, the one skills need) instead of the 2025 handshake. */
  modern?: boolean;
  /** The deployment's say on each tool call (`authoring.admit`): the refusal every one of them reads. */
  refusal?: string;
  /** What the space tells its agents (`authoring.instructions`). */
  instructions?: InstructionsDraft;
}

const toSsrRequest = (raw: IncomingMessage): SSRRequest => {
  const url = new URL(raw.url ?? '/', `http://${raw.headers.host ?? 'localhost'}`);

  return {
    method: raw.method ?? 'GET',
    path: url.pathname,
    search: url.search,
    url: url.toString(),
    hostname: url.hostname,
    protocol: 'http',
    headers: raw.headers,
    query: Object.fromEntries(url.searchParams),
    ctx: {}
  };
};

const listen = (server: Server): Promise<number> =>
  new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve(typeof address === 'object' && address ? address.port : 0);
    });
  });

/** Start the endpoint and connect a real MCP client to it, as a remote connector does. */
export const startMcpEndpoint = async ({
  spaceId,
  renderStreaming,
  modern = false,
  refusal,
  instructions
}: McpEndpointOptions = {}): Promise<McpEndpoint> => {
  const adapters: SSRAdapters =
    spaceId === undefined
      ? publicAdapters
      : {
          ...publicAdapters,
          authoring: {
            grant: () => Promise.resolve({ spaceId, scope: 'agent' as const, canWrite: true }),
            ...(instructions ? { instructions: { get: () => Promise.resolve(instructions) } } : {}),
            ...(refusal === undefined ? {} : { admit: () => Promise.resolve({ error: refusal }) })
          }
        };
  const operations: (string | undefined)[] = [];
  const server = createServer((raw, res) => {
    void handleMcp(raw, res, toSsrRequest(raw), adapters, { renderStreaming }).then(operation =>
      operations.push(operation)
    );
  });
  const port = await listen(server);
  const url = `http://127.0.0.1:${port}/`;

  const client = new Client(
    { name: 'e2e-host', version: '1.0.0' },
    modern ? { versionNegotiation: { mode: { pin: '2026-07-28' } } } : {}
  );
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));

  return {
    url,
    client,
    operations,
    request: ({ path = '/', ...init } = {}) => fetch(new URL(path, url), init),
    close: async () => {
      await client.close();
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  };
};

/** Read a ui:// resource. A page that came back as a blob is a bug a host would meet as a blank frame. */
export const readAppPage = async (endpoint: McpEndpoint, uri: string): Promise<AppPage> => {
  const { contents } = await endpoint.client.readResource({ uri });
  const [page] = contents;
  if (!('text' in page)) {
    throw new Error(`${uri} did not come back as text`);
  }

  return { html: page.text, mimeType: page.mimeType, meta: page._meta };
};
