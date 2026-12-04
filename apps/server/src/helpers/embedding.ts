import { frameAncestorsOf } from '@plitzi/sdk-kernel/http';

import type { SSRSecurityConfig, SSRSpaceDeployment } from '@plitzi/sdk-kernel/types';
import type { Server } from '@plitzi/sdk-shared';

/**
 * Whether this render is for an iframe — a page embedded in another site, a salon's booking in the salon's website —
 * and which sites may be told what happens in it: the ones its `frame-ancestors` names, `'self'` as the page's own
 * origin, `*` where any site may frame it. Asked by the browser itself (`Sec-Fetch-Dest: iframe`), never by the page;
 * a page a tab asked for, or one no site may frame, is none.
 */
export const embeddingOf = (
  req: { headers: Record<string, string | string[] | undefined> },
  security: SSRSecurityConfig | undefined,
  deployment: SSRSpaceDeployment | undefined,
  origin: string
): Server['embed'] => {
  if (req.headers['sec-fetch-dest'] !== 'iframe') {
    return undefined;
  }

  const policy = frameAncestorsOf(security, deployment);
  // No `frame-ancestors` at all: the server says nothing of framing, and any site may.
  const sources = policy === undefined ? ['*'] : policy.replace(/^frame-ancestors\s+/, '').split(/\s+/);
  const origins = [
    ...new Set(sources.flatMap(source => (source === "'self'" ? [origin] : source.startsWith("'") ? [] : [source])))
  ];

  return origins.length > 0 ? { origins } : undefined;
};
