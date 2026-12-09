import type { BaseContext, Stage } from '../types';

/**
 * A page of another origin that renders the space itself with its `render` key, calling this server: the space, its
 * server elements, its actions, its channels — each call naming the space with the key (`Authorization: Bearer`,
 * `renderGrant`), whatever space this host serves. A page server's and a worker's alike: either may answer them.
 */

const METHODS = 'GET, POST, DELETE';

/**
 * The browser's question before such a call: answered for any origin and any path, as long as it asks to send a
 * credential — the answer only lets it ASK; the call that follows is checked against the key's own origins
 * (`renderGrant`) and answered for none other (`renderGrantCorsStage`). Before the cross-site write guard, which a
 * preflight carries nothing for.
 */
export const renderGrantPreflightStage: Stage<BaseContext> = ({ req, res }) => {
  const origin = req.headers.origin;
  const asked = req.headers['access-control-request-headers'];
  if (
    req.method !== 'OPTIONS' ||
    typeof origin !== 'string' ||
    typeof asked !== 'string' ||
    !asked
      .toLowerCase()
      .split(',')
      .some(header => header.trim() === 'authorization')
  ) {
    return false;
  }

  res.setStatus(204);
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', METHODS);
  res.setHeader('Access-Control-Allow-Headers', asked);
  res.setHeader('Access-Control-Max-Age', '600');
  res.setHeader('Vary', 'Origin');
  res.end();

  return true;
};

/**
 * Lets the page read what it was answered: only where its key chose the space (`grantOrigins`, which `renderGrant`
 * checked the page's origin against), never for a page this host serves, which needs none of it.
 */
export const renderGrantCorsStage: Stage<BaseContext> = ({ req, res }) => {
  const origin = req.headers.origin;
  if (typeof origin === 'string' && req.ctx.spaceDeployment?.grantOrigins) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }

  return false;
};
