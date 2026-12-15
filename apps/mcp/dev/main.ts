import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { consoleLogger } from '@plitzi/sdk-kernel/log';

import { createServer } from '../src/server';

import type { SSRAdapters } from '@plitzi/sdk-kernel/types';
import type { Schema, Style } from '@plitzi/sdk-shared';
import type { WorkingPlace } from '@plitzi/sdk-shared/branches';

// The lib build replaces `VERSION` with the package version (see vite.config.ts `define`); running the sources
// through tsx there is no such replacement, and the MCP server reports it in its handshake.
(globalThis as typeof globalThis & { VERSION?: string }).VERSION ??= 'dev';

const PORT = parseInt(process.env.MCP_PORT ?? '3003', 10);
const HOST = process.env.MCP_HOST ?? '0.0.0.0';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// `MCP_SAMPLE_DIR` serves another copy — the agent benchmark hands each run one of its own, so no run writes the repo's.
const sampleDir = process.env.MCP_SAMPLE_DIR ?? path.resolve(__dirname, 'sample');
const spacePath = () => path.join(sampleDir, 'space.json');
const stylePath = () => path.join(sampleDir, 'style.json');

const readSchema = (): Schema => (JSON.parse(readFileSync(spacePath(), 'utf-8')) as { schema: Schema }).schema;
const readStyle = (): Style => JSON.parse(readFileSync(stylePath(), 'utf-8')) as Style;

// The MCP reads and writes schema and style as separate documents (see SSRAdapters). These file-backed adapters
// always resolve spaceId=1, and writes land back in the sample space — git-restore it to reset a session.
const getGrant = () => Promise.resolve({ spaceId: 1, scope: 'agent' as const, canWrite: true });
const getSchema = (): Promise<Schema> => Promise.resolve(readSchema());
const getStyle = (): Promise<Style> => Promise.resolve(readStyle());
const saveSchema = (_spaceId: number, _place: WorkingPlace, schema: Schema): Promise<void> => {
  writeFileSync(spacePath(), JSON.stringify({ schema }, null, 2));

  return Promise.resolve();
};
const saveStyle = (_spaceId: number, _place: WorkingPlace, style: Style): Promise<void> => {
  writeFileSync(stylePath(), JSON.stringify(style, null, 2));

  return Promise.resolve();
};

// What an agent reads and writes of the space's draft: the MCP reads nothing of the space as a page server would.
const adapters: SSRAdapters = {
  authoring: {
    grant: getGrant,
    schema: { get: getSchema, save: saveSchema },
    style: { get: getStyle, save: saveStyle }
  }
};

const server = createServer({
  port: PORT,
  host: HOST,
  httpVersion: 1,
  devMode: process.env.NODE_ENV !== 'production',
  // Running the package directly is a development activity, so the log is on by default: every tool call and
  // resource read shows up in the terminal. Set LOG_REQUESTS=0 for a quiet run.
  logger: process.env.LOG_REQUESTS === '0' ? undefined : consoleLogger,
  adapters
});

await server.listen(PORT, HOST);
