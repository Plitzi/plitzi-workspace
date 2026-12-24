import { maintenanceMessage, maintenanceRetryAfter } from '@plitzi/sdk-kernel/maintenance';

import { nodeResponse } from './mcp';
import { readMcpBody, refuseToolCalls, toolCallsIn } from '../modules/mcp/handler';

import type { MaintenanceAnswer } from '@plitzi/sdk-kernel/maintenance';

/**
 * A tool call under the deployment's maintenance, answered as its result. Left as a 503 a client shows "Service
 * Unavailable": the agent cannot tell whether its change was kept, nor when to come back.
 */
export const answerUnderMaintenance: MaintenanceAnswer = async ({ req, raw, rawRes }, state) => {
  if (req.method !== 'POST') {
    return false;
  }

  let body: unknown;
  try {
    body = await readMcpBody(raw);
  } catch {
    return false;
  }

  if (toolCallsIn(body) === 0) {
    return false;
  }

  const seconds = maintenanceRetryAfter(state);
  const res = nodeResponse({ rawRes });
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Retry-After', String(seconds));
  refuseToolCalls(
    res,
    body,
    `Plitzi is under maintenance: ${maintenanceMessage(state)} This call did nothing — nothing was read or saved. ` +
      `Send it again, unchanged, in about ${String(Math.max(1, Math.ceil(seconds / 60)))} min.`
  );

  return true;
};
