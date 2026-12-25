import { TEST_PAGE_PATH } from '@plitzi/sdk-kernel/identity';

import { handleTestPage } from '../../modules/ssr/testPage';

import type { SSRContext } from '../http/pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';

/** The page a draft's journeys are played in, for the browser a test runner opens it with. */
export const testPageStage: Stage<SSRContext> = async ctx => {
  if (ctx.req.path !== TEST_PAGE_PATH || ctx.req.method !== 'GET') {
    return false;
  }

  await handleTestPage(ctx.req, ctx.res, ctx.config);

  return true;
};
