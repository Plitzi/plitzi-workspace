import { getPaths, matchRoutePath } from '@plitzi/sdk-shared/navigation';

import type { LintContext } from './context';

/**
 * Pages that send a visitor they are not for round in a circle — two for members naming each other, or one naming
 * itself: the router stops there and draws the refusal, so whoever was to be sent to sign in is told no and nothing
 * else.
 */
export const lintRedirects = (ctx: LintContext): void => {
  const { flat, pages, pageFolders, settings } = ctx.schema;
  const elements = Object.fromEntries(pages.flatMap(id => (ctx.element(id) ? [[id, flat[id]]] : [])));
  const said = new Set<string>();
  for (const underTenant of settings.tenants === undefined ? [undefined] : [true, false]) {
    for (const signedIn of [false, true]) {
      const paths = getPaths(elements, pageFolders, signedIn, true, underTenant);
      for (const { pageId, isRaw, path, hasAccess, unauthorizedBehaviour, unauthorizedPageRedirect } of paths) {
        if (!isRaw || hasAccess || unauthorizedBehaviour !== 'redirect' || !unauthorizedPageRedirect) {
          continue;
        }

        if (!said.has(pageId) && matchRoutePath(paths, path, signedIn).action.type === 'accessDenied') {
          said.add(pageId);
          ctx.error(
            'redirect-loop',
            `${ctx.describe(pageId)} sends a visitor who is signed ${signedIn ? 'in' : 'out'} to "${unauthorizedPageRedirect}", which sends them back here: they are shown a refusal instead. Send them to a page they may see — the sign-in, for one signed out — or to a full URL.`,
            pageId
          );
        }
      }
    }
  }
};
