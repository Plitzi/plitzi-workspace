import { redirectProblems } from '@plitzi/sdk-shared/navigation';

import type { LintContext } from './context';

/**
 * The space's redirects (`settings.redirects`), held to what they say: one that cannot work is refused; one that leads
 * nowhere, comes round or is never reached — which deleting or adding a page does to a good one — is said.
 */
export const lintMovedAddresses = (ctx: LintContext): void => {
  for (const { code, index, message } of redirectProblems(ctx.schema)) {
    if (code === 'redirect-invalid') {
      ctx.error(code, message);
    } else {
      ctx.warn(code, message, undefined, { redirect: index });
    }
  }
};
