import { UNAVAILABLE_RESPONSE_HEADER, unavailablePageFor, unavailablePageOf } from '@plitzi/sdk-shared/navigation';
import { isEssentialServerElement } from '@plitzi/sdk-shared/schema';

import type { Schema, SSRRenderResult, SSRRscData } from '@plitzi/sdk-shared';
import type { UnavailableFacts } from '@plitzi/sdk-shared/navigation';

/** How long a visitor is told to wait before asking again for a page the space could not serve, in seconds. */
export const UNAVAILABLE_RETRY_AFTER_S = 30;

/**
 * The space's unavailable page drawn in the place of the page asked, because a provider it cannot go without
 * (`essential`) failed — or answered nothing within what a section is given — where the unavailable page says so
 * (`providerFailed`, `providerSlow`): which page, and what it reads of why (`unavailable.reason`, `providers`). Nothing
 * where no essential provider failed, the space has no such page, or it is drawn in neither.
 */
export const providersUnavailable = (
  schema: Pick<Schema, 'flat' | 'pages'> | undefined,
  failed: SSRRscData['failed']
): { pageId: string; facts: UnavailableFacts } | undefined => {
  if (!schema || !failed?.length) {
    return undefined;
  }

  const covered = failed.filter(
    each =>
      isEssentialServerElement(schema.flat[each.id]) &&
      unavailablePageFor(schema, each.slow ? 'providerSlow' : 'providerFailed') !== undefined
  );
  const pageId = covered.length > 0 ? unavailablePageOf(schema) : undefined;
  if (pageId === undefined) {
    return undefined;
  }

  return {
    pageId,
    facts: {
      reason: covered.some(each => !each.slow) ? 'providerFailed' : 'providerSlow',
      providers: covered.map(each => each.id)
    }
  };
};

/**
 * The unavailable page goes out with a 503 kept by nobody — it ends when the service it waits for is back — and never
 * indexed: no page of the space, and a crawler comes back for the address after `Retry-After`. Said as the server's own
 * stand-in, which the offline worker leaves as it is (`offline.ts`). A redirect the render decided first stands.
 */
export const withUnavailable = (result: SSRRenderResult, unavailable: UnavailableFacts | undefined): void => {
  if (!unavailable || result.redirect !== undefined) {
    return;
  }

  result.status = 503;
  result.headers = {
    ...result.headers,
    'Retry-After': String(UNAVAILABLE_RETRY_AFTER_S),
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    [UNAVAILABLE_RESPONSE_HEADER]: unavailable.reason
  };
};
