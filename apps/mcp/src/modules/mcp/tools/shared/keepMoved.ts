import {
  getPageFullPath,
  keepAddresses,
  pageAddresses,
  redirectStatusOf,
  withoutRedirect
} from '@plitzi/sdk-shared/navigation';

import { settingsUri } from '../../helpers';

import type { Space } from '../../helpers';
import type { Env, MutationOutcome } from '../../types';
import type { Operation } from '../operations';
import type { RedirectStatus } from '@plitzi/sdk-shared';

/**
 * What the batch asks for the old address of each page it moves: the page's own word, else its nearest folder's. None
 * where the batch says itself where that address leads.
 */
const askedBy = (was: Readonly<Record<string, string>>, draft: Space, ops: readonly Operation[]) => {
  const written = ops.flatMap(op => (op.type === 'upsertRedirect' ? [{ from: op.from, to: op.to }] : []));
  const pages = new Map<string, RedirectStatus | false>();
  const folders = new Map<string, RedirectStatus | false>();
  for (const op of ops) {
    if (op.type === 'upsertPage' && op.redirect !== undefined) {
      pages.set(op.ref, op.redirect);
    } else if (op.type === 'upsertFolder' && op.redirect !== undefined) {
      folders.set(op.ref, op.redirect);
    }
  }

  return (pageId: string): RedirectStatus | false => {
    if (withoutRedirect({ ...draft.schema, settings: { redirects: written } }, was[pageId]).removed.length > 0) {
      return false;
    }

    const own = pages.get(pageId);
    if (own !== undefined) {
      return own;
    }

    const seen = new Set<string>();
    let id: unknown = draft.schema.flat[pageId].attributes.folder;
    while (typeof id === 'string' && id !== '' && !seen.has(id)) {
      seen.add(id);
      const folder = draft.schema.pageFolders.find(candidate => candidate.id === id);
      const said = [id, folder?.name, folder?.slug].flatMap(name => (name ? [folders.get(name)] : []));
      const asked = said.find(one => one !== undefined);
      if (asked !== undefined) {
        return asked;
      }

      id = folder?.parentId;
    }

    return redirectStatusOf({});
  };
};

/**
 * The old address of every page a batch moved — its slug, its folder, its folder's slug, the home — kept leading to it:
 * a link somebody saved, or a search engine lists, still opens the page. Read once the batch is whole, so two pages
 * that trade addresses leave none. Answers what it did, in the words the agent is told. On a branch, whose addresses
 * nobody was given, the redirects are the draft's to take as the branch is merged.
 */
export const keepMovedPages = (
  before: Space,
  draft: Space,
  env: Env,
  ops: readonly Operation[],
  outcome: MutationOutcome
): string[] => {
  if (!outcome.changedSchema) {
    return [];
  }

  const was = pageAddresses(before.schema);
  const { redirects, added, dropped, lost } = keepAddresses(was, draft.schema, askedBy(was, draft, ops));
  const addressOf = (pageId: string) => getPageFullPath(draft.schema.flat, draft.schema.pageFolders, pageId, true);
  if (env.branch !== undefined) {
    return added.length === 0
      ? []
      : [
          `As the branch ${env.branch} is merged, the draft redirects ${added.map(({ from, to }) => `${from} → ${addressOf(to)}`).join(', ')} (302): a branch keeps none of its own. Not wanted, or 301: change it on the draft after the merge`
        ];
  }

  if (added.length > 0 || dropped.length > 0) {
    draft.schema.settings = { ...draft.schema.settings, redirects };
    outcome.staleResources = [...new Set([...outcome.staleResources, settingsUri(env)])];
  }

  return [
    ...added.map(
      redirect =>
        `Redirect added: ${redirect.from} → ${addressOf(redirect.to)} (${String(redirectStatusOf(redirect))}), so links to the old address still open "${redirect.to}". Not wanted: deleteRedirect { from: "${redirect.from}" }, or redirect: false as the page is moved`
    ),
    ...dropped.map(({ from }) => `Redirect removed: ${from} is a page's address again`),
    ...lost.map(
      ({ from, pageId, why }) =>
        `No redirect from ${from}, where "${pageId}" was: ${why}. Links to it now get a 404 — upsertRedirect { from: "${from}", to } sends them somewhere`
    )
  ];
};
