import { refuseLooseAdapters } from '@plitzi/sdk-kernel/deployment';
import { createHttpServer, makeHandler } from '@plitzi/sdk-kernel/http';
import { configureServerLog, defaultLogLevel } from '@plitzi/sdk-kernel/log';

import { buildMCPPipeline } from './pipeline';

import type { McpOptions } from './options';
import type { BaseContext, BuildContext, HttpServer } from '@plitzi/sdk-kernel/http';
import type { SSRServerConfig } from '@plitzi/sdk-server';

/** The server this package makes: the lean MCP pipeline over the bare context — no render template, caches
 *  or plugin manager. `config` is the HTTP server's (port, TLS, health, logger, adapters); `options` is what MCP
 *  itself serves, and lives here rather than in that config because the server does not need to know. Pair it with
 *  `adapters.authoring` (`grant`, `schema`, `style` and the rest an agent reads and writes) — the space's page adapters
 *  are not required, and a dedicated MCP server has nothing to answer them with. An adapter given where it used to be
 *  (`getGrant`, `getSchema`…) is refused at start, naming where it goes now.
 *
 *  It owns its whole sub-domain, answering JSON-RPC on every path rather than under /mcp. To serve MCP alongside
 *  pages on one port instead, hand `mcpExtensions(options)` to createServer from `@plitzi/sdk-server`. */
export const createServer = (config: SSRServerConfig, options: McpOptions = {}): HttpServer => {
  refuseLooseAdapters(config.adapters, 'createServer');
  // What this server says — that it listens, a request it refused — held to its own threshold and handed to its own
  // sink, as a page server's and a worker's are. Left to the process's default, a production MCP said errors alone,
  // on the console, whatever `logLevel` and `logger` it was given: it started without a line.
  configureServerLog({
    level: config.logLevel ?? defaultLogLevel(config.devMode),
    ...(config.logger ? { logger: config.logger } : {}),
    ...(config.slowRunMs === undefined ? {} : { slowRunMs: config.slowRunMs })
  });

  const stages = buildMCPPipeline(options);
  const makeHandlerForPort = (port: number) => {
    const buildContext: BuildContext<BaseContext> = (raw, rawRes, req, res) => ({
      raw,
      rawRes,
      req,
      res,
      config,
      port
    });

    return makeHandler('MCP', buildContext, stages, { compression: config.compression });
  };

  return createHttpServer(config, makeHandlerForPort, { label: 'MCP' });
};
