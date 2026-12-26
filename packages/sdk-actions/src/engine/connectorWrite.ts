import { designServed, versionServed } from '@plitzi/sdk-kernel/deployment';
import { serverLog } from '@plitzi/sdk-kernel/log';
import { privateOriginsOf } from '@plitzi/sdk-kernel/outbound';

import { writeConnectorRecord } from '../connectors/engine';
import { publicRecord } from '../connectors/publicFields';

import type { ConnectorLookups } from '../connectors/resolver';
import type { EngineServerConfig } from '../types';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';

type ActionRequest = {
  elementId?: string;
  action?: string;
  recordId?: string;
  values?: Record<string, unknown>;
};

type ProviderAttributes = { connector?: string; resource?: string };

const parseBody = (body: string | undefined): ActionRequest | undefined => {
  if (!body) {
    return undefined;
  }

  try {
    const parsed: unknown = JSON.parse(body);

    return parsed !== null && typeof parsed === 'object' ? parsed : undefined;
  } catch {
    return undefined;
  }
};

const fail = (res: SSRResponseHelpers, status: number, error: string) => {
  res.setStatus(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.send(JSON.stringify({ error }));
};

/**
 * Handles POST /_action — the write counterpart of the RSC read endpoint.
 *
 * The browser names an **element**, never a connector or a URL. The element must exist in the published schema,
 * be server-driven and declare a connector, and the connector must declare the action. That chain is what stops
 * the endpoint from being a general-purpose proxy into the customer's backend: nothing reachable here is
 * reachable that the page itself does not already do.
 */
export const handleAction = async (
  req: SSRRequest,
  res: SSRResponseHelpers,
  config: EngineServerConfig,
  lookups: ConnectorLookups
): Promise<void> => {
  const spaceId = req.ctx.spaceDeployment?.spaceId;
  if (typeof spaceId !== 'number') {
    fail(res, 400, 'Invalid space deployment');

    return;
  }

  const body = parseBody(req.body);
  const action = body?.action;
  // The set of actions is the manifest's, not a fixed CRUD list — a connector is a REST client, and which
  // operations exist is decided by the API it talks to. `endpoints.write` is checked below.
  if (!body?.elementId || !action) {
    fail(res, 400, 'Expected { elementId, action, values }');

    return;
  }

  // The page's design — a branch's at its preview — holds the element: read where the page was drawn from.
  const { place, revision } = designServed(req.ctx.spaceDeployment);
  const offlineData = await config.adapters.space.document(spaceId, place, revision);
  const element = offlineData?.schema.flat[body.elementId];
  if (!element || element.definition.runtime !== 'server') {
    fail(res, 404, 'Unknown provider element');

    return;
  }

  const { connector: connectorId, resource } = element.attributes as ProviderAttributes;
  if (!connectorId) {
    fail(res, 400, 'Element has no connector');

    return;
  }

  // As of the revision this page was published at: the element, the connector it names and the endpoint it calls
  // shipped together.
  const manifest = await lookups.getConnector(spaceId, connectorId, versionServed(req.ctx.spaceDeployment));
  if (!manifest) {
    fail(res, 404, 'Unknown connector');

    return;
  }

  if (!manifest.endpoints.write?.[action]) {
    fail(res, 405, `Connector does not allow "${action}"`);

    return;
  }

  const credential =
    manifest.credential && lookups.getCredential
      ? await lookups.getCredential(spaceId, manifest.credential)
      : undefined;

  try {
    const record = await writeConnectorRecord({
      manifest,
      credential,
      action,
      resource,
      recordId: body.recordId,
      values: body.values,
      fetchImpl: lookups.fetchImpl,
      outbound: { privateOrigins: privateOriginsOf(config.outbound?.privateOrigins) }
    });

    res.setStatus(200);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    // Writes must never be cached: the response reflects a mutation the visitor just made.
    res.setHeader('Cache-Control', 'no-store');
    res.send(JSON.stringify({ record: record ? publicRecord(manifest, record) : null }));
  } catch (err) {
    serverLog.error('Action', 'connector write failed', err);
    // The provider's own message can carry its URL or internal details, so the browser gets a flat failure.
    fail(res, 502, 'Connector write failed');
  }
};
