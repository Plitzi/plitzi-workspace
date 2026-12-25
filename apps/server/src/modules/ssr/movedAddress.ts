import { redirectFor } from '@plitzi/sdk-shared/navigation';

import { withoutRenderParams } from './applySSRResult';

import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Schema, SSRRenderResult } from '@plitzi/sdk-shared';

/**
 * How long a browser may keep a redirect for good (301). With nothing said it keeps it for as long as it likes, and one
 * made by mistake outlived its removal in every browser that had followed it.
 */
const FOR_GOOD_SECONDS = 3600;

/**
 * What an address that is a 404 answers instead, by the space's redirects (`settings.redirects`); nothing where none
 * leads from it. The query goes along as it was asked — what the render was cached without included — except what names
 * the render: a token of the space is not another site's to read, and `applySSRResult` keeps it on one of this site.
 */
export const movedAddress = (
  req: SSRRequest,
  schema: Schema | undefined,
  { underTenant, base }: { underTenant: boolean; base: string }
): SSRRenderResult | undefined => {
  const answer = schema && redirectFor(schema, req.path, { search: withoutRenderParams(req.search), underTenant });

  return (
    answer && {
      redirect: answer.external ? answer.location : `${base}${answer.location}`,
      status: answer.status,
      ...(answer.status === 301 ? { headers: { 'Cache-Control': `private, max-age=${String(FOR_GOOD_SECONDS)}` } } : {})
    }
  );
};
