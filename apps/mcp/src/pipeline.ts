import { configStaticStage, healthStage } from '@plitzi/sdk-kernel/http';
import { createMaintenanceStage } from '@plitzi/sdk-kernel/maintenance';
import { statsStage } from '@plitzi/sdk-kernel/stats';
import { createOAuthGuardStage, createOAuthStage } from '@plitzi/sdk-server/oauth';

import { answerUnderMaintenance } from './stages/maintenance';
import { createMcpOnlyStage, createMcpStage } from './stages/mcp';
import { previewStage } from './stages/preview';
import { createWidgetProxyStage } from './stages/proxy';

import type { McpOptions } from './options';
import type { BaseContext, Stage } from '@plitzi/sdk-kernel/http';
import type { PipelineExtensions } from '@plitzi/sdk-server';

// The lean MCP-only pipeline: an optional health endpoint (k8s probes) and its stats (`/_stats`, with `stats`), then any static mounts the consumer
// configured, then MCP for every other request — the server owns its whole sub-domain, so MCP is served at the
// root, not under /mcp. configStaticStage falls through (returns false) when no mount matches, so non-asset
// requests still reach MCP. The OAuth stage claims the discovery and grant endpoints before that catch-all, and
// the guard challenges the JSON-RPC calls that reach it without a bearer; both are inert unless the deployment
// passed `oauth`. Static mounts and the widget resource endpoint stay ahead of the guard — a host fetches those
// for the render App with no credential to send.
export const buildMCPPipeline = (options: McpOptions = {}): Stage<BaseContext>[] => [
  healthStage,
  statsStage,
  // Under maintenance an agent's call is answered in words it reads, anything else 503 — the operator's token passing.
  createMaintenanceStage({ json: true, answer: answerUnderMaintenance }),
  configStaticStage,
  createWidgetProxyStage(options),
  createOAuthStage(options.oauth),
  createOAuthGuardStage(options.oauth),
  createMcpOnlyStage(options)
];

/** What this package contributes to somebody else's PAGE server: the MCP endpoint alongside SSR on one port.
 *  Every stage here gates itself — MCP is self-authenticating, the widget proxy must stay reachable without a
 *  credential, and draft-preview is off unless `config.preview.enabled` and guarded by a shared secret — so they
 *  all belong in the `preAuth` slot, ahead of the auth middleware chain.
 *
 *  A page server that never calls this loads none of it: that is the whole point of handing it over as stages
 *  instead of a config flag. The options travel with them for the same reason — the page server's own config
 *  says nothing about MCP, so a deployment that serves pages only never reads a word of this. */
export const mcpExtensions = (options: McpOptions = {}): PipelineExtensions => ({
  preAuth: [createWidgetProxyStage(options), createMcpStage(options), previewStage]
});
