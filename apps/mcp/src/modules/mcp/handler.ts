import { NodeStreamableHTTPServerTransport, toNodeHandler, toWebRequest } from '@modelcontextprotocol/node';
import { createMcpHandler, isLegacyRequest, PROTOCOL_VERSION_META_KEY } from '@modelcontextprotocol/server';

import { isRecord } from '@plitzi/sdk-shared/helpers';

import { createMcpServer } from './server';

import type { ResourceProxy } from './proxy';
import type { PreviewClient, ScreenshotClient } from './types';
import type { McpServer } from '@modelcontextprotocol/server';
import type { SSRAdapters, SSRRequest, ServerLogger } from '@plitzi/sdk-kernel/types';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** Per-request wiring the MCP service does not resolve itself: the renderer clients and the log sink. Everything
 *  here is optional — the service degrades feature by feature. */
export type McpRequestOptions = {
  preview?: PreviewClient;
  screenshot?: ScreenshotClient;
  logger?: ServerLogger;
  /** Deployment switch for the plitzi_render view (see `McpOptions.renderStreaming`). Defaults to true. */
  renderStreaming?: boolean;
  /** Where a rendered widget loads everything external from (see `McpOptions.proxy`). Absent → the URLs an agent
   *  authored travel to the host exactly as written. */
  proxy?: ResourceProxy;
};

export const readMcpBody = (req: IncomingMessage): Promise<unknown> =>
  new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as unknown) : undefined);
      } catch {
        reject(new Error('MCP: invalid JSON body'));
      }
    });
    req.on('error', reject);
  });

// What the request did, for the server's access log: the JSON-RPC method carries the meaning ('initialize',
// 'tools/call') where the URL cannot — every call lands on the same path. Undefined when the body names none
// (a probe, a rejection, a malformed payload), which the path already describes. A skill's file is named with it: the
// extension answers those reads itself, so no resource event says which skills agents load. Only an address made like
// one of ours — the client writes it, and this goes into a log line.
const SKILL_FILE = /^skill:\/\/[a-z0-9-]{1,64}(?:\/[a-z0-9-]{1,64}){0,3}\.md$/iu;

const operationOf = (body: unknown): string | undefined => {
  if (Array.isArray(body)) {
    return `batch(${body.length})`;
  }

  if (!isRecord(body) || typeof body.method !== 'string') {
    return undefined;
  }

  const uri = isRecord(body.params) ? body.params.uri : undefined;

  return typeof uri === 'string' && SKILL_FILE.test(uri) ? `${body.method} ${uri}` : body.method;
};

type JsonRpcMessage = { method?: unknown; id?: unknown; params?: unknown };

const messagesOf = (body: unknown): JsonRpcMessage[] =>
  (Array.isArray(body) ? body : [body]).filter(
    (message): message is JsonRpcMessage => typeof message === 'object' && message !== null
  );

/**
 * Whether the request reads skills: listing them, one, or its files. Every request builds a server of its own, and most
 * are a tool call — which has no use for the space's skills, nor should wait for them.
 */
const asksForSkills = (body: unknown): boolean =>
  messagesOf(body).some(({ method, params }) => {
    if (method === 'skills/list' || method === 'skills/get' || method === 'resources/list') {
      return true;
    }

    const uri = isRecord(params) ? params.uri : undefined;

    return typeof method === 'string' && method.startsWith('resources/') && String(uri).startsWith('skill:');
  });

export const toolCallsIn = (body: unknown): number =>
  messagesOf(body).filter(message => message.method === 'tools/call').length;

// A client of 2026-07-28 says its revision in each message, and reads there whether a result is whole.
const isModern = ({ params }: JsonRpcMessage): boolean =>
  isRecord(params) && isRecord(params._meta) && PROTOCOL_VERSION_META_KEY in params._meta;

/**
 * A refused request's answer: every call it made reads the refusal as its result (`isError`), which is what an agent
 * shows and acts on — a transport error would read as the server being down.
 */
export const refuseToolCalls = (res: ServerResponse, body: unknown, error: string): void => {
  const answers = messagesOf(body)
    .filter(message => message.id !== undefined)
    .map(message => ({
      jsonrpc: '2.0',
      id: message.id,
      ...(message.method === 'tools/call'
        ? {
            result: {
              ...(isModern(message) ? { resultType: 'complete' } : {}),
              content: [{ type: 'text', text: error }],
              isError: true
            }
          }
        : { error: { code: -32000, message: error } })
    }));

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(Array.isArray(body) ? answers : (answers[0] ?? null)));
};

/**
 * A client of the 2025 revisions, served as it always was: one server and one JSON answer for its request, no session.
 */
const serveLegacy = async (
  raw: IncomingMessage,
  res: ServerResponse,
  body: unknown,
  server: McpServer
): Promise<void> => {
  const transport = new NodeStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    await transport.handleRequest(raw, res, body);
  } finally {
    await transport.close();
  }
};

/**
 * A client of 2026-07-28, which is who the skills are for: it asks `server/discover` where the others `initialize`. No
 * subscription is taken — a server that lives one request has nothing to tell afterwards, and an open stream is a
 * connection held for nothing.
 */
const serveModern = async (
  raw: IncomingMessage,
  res: ServerResponse,
  body: unknown,
  server: () => Promise<McpServer>
): Promise<void> => {
  const handler = createMcpHandler(server, { legacy: 'reject', maxSubscriptions: 0 });
  try {
    await toNodeHandler(handler)(raw, res, body);
  } finally {
    await handler.close();
  }
};

// Drive one stateless request/response, whichever revision its client speaks. `createServer` makes the request's own
// server, and is called once it is known to need one: callers that already hold the space (e.g. the gateway, which
// resolves it from the request JWT) hand theirs. Returns the JSON-RPC method it served, for the caller's access log;
// the HTTP status is on the response.
export const serveMcp = async (
  raw: IncomingMessage,
  res: ServerResponse,
  createServer: (asked: { withSpaceSkills: boolean }) => Promise<McpServer>,
  admitToolCalls?: (calls: number) => Promise<{ error: string } | undefined>
): Promise<string | undefined> => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (raw.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();

    return undefined;
  }

  // OAuth discovery probes: answer with a clean 404 ("this resource is unprotected, connect directly") instead of
  // letting the request fall through to the transport, which 406s on a non-event-stream Accept and can stall a
  // client's auth negotiation (Claude Desktop connectors probe these before connecting).
  if (raw.url?.startsWith('/.well-known/')) {
    res.writeHead(404);
    res.end();

    return undefined;
  }

  // A browser asking for the site icon, not a protocol violation — this server has HTML pages (the OAuth consent
  // screen) and anyone may open its root. 204 is "there is no icon here": the browser stops asking, and the access
  // log does not fill up with errors that mean nothing.
  if (raw.url === '/favicon.ico') {
    res.writeHead(204);
    res.end();

    return undefined;
  }

  // The endpoint is stateless (JSON responses, no session), so it offers no server→client GET event stream. Reply
  // to any non-POST method with 405 rather than opening a stream that never resolves — an open GET otherwise HANGS
  // the client (Claude Desktop connectors, mcp-remote) until it times out. 405 is spec-compliant; clients handle it.
  if (raw.method !== 'POST') {
    res.writeHead(405, { 'Content-Type': 'application/json', Allow: 'POST, OPTIONS' });
    res.end(
      JSON.stringify({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Method not allowed; this MCP endpoint accepts JSON-RPC over POST only.' },
        id: null
      })
    );

    return undefined;
  }

  let body: unknown = (raw as { body?: unknown }).body;
  if (body === undefined) {
    try {
      body = await readMcpBody(raw);
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid JSON body' }));

      return undefined;
    }
  }

  const calls = toolCallsIn(body);
  const refusal = calls > 0 ? await admitToolCalls?.(calls) : undefined;
  if (refusal) {
    refuseToolCalls(res, body, refusal.error);

    return operationOf(body);
  }

  const server = () => createServer({ withSpaceSkills: asksForSkills(body) });
  // An empty body names no revision: the legacy transport says what is wrong with it.
  if (body === undefined || (await isLegacyRequest(await toWebRequest(raw, body), body))) {
    await serveLegacy(raw, res, body, await server());
  } else {
    await serveModern(raw, res, body, server);
  }

  return operationOf(body);
};

// The MCP service is stateless: the spaceId comes from the request's verified `Authorization` bearer (the
// consumer owns the JWT secret and the authorization model, so it decides in getGrant), resolved once per request
// while the server
// is built — it decides which server this is (see createMcpServer). A request without a resolvable space is not
// rejected: unauthenticated clients (MCP Inspector, capability probes) and guest connections still handshake and
// get the surface that works without one. Reads/writes then go straight through the schema/style adapters — no
// deployment lookup, no in-memory space blob.
export const handleMcp = async (
  raw: IncomingMessage,
  res: ServerResponse,
  req: SSRRequest,
  adapters: SSRAdapters,
  options: McpRequestOptions = {}
): Promise<string | undefined> =>
  serveMcp(
    raw,
    res,
    asked =>
      createMcpServer({
        adapters,
        getGrant: () => adapters.authoring?.grant?.(req) ?? Promise.resolve(undefined),
        ...options,
        ...asked
      }),
    adapters.authoring?.admit
      ? calls => adapters.authoring?.admit?.(req, calls) ?? Promise.resolve(undefined)
      : undefined
  );

export { createMcpServer };
