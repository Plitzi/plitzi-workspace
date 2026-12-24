import { isEnvironmentOfASpace, placeKey } from '@plitzi/sdk-shared/branches';

import { EXPLAIN_LISTS, isExplainUri, nothingToExplain } from './explain';
import { afterPrefix, aliasedRoots, guideTopicUri, itemTemplates, pageUri, placeSegment, primerUri } from '../helpers';
import { guideTopics } from '../helpers/guide';

import type { Env } from '../types';

// Style resources live at their own top-level roots (plitzi://definitions, plitzi://style-variables,
// plitzi://schema-variables) but agents reach for them by analogy under plitzi://schema/{env}/… . Accept that
// alias shape and fold it back to the canonical root, so both forms resolve.
export const canonicalUri = (env: Env, uri: string): string => {
  const rest = afterPrefix(uri, `plitzi://schema/${placeSegment(env)}/`);
  if (rest === undefined) {
    return uri;
  }

  // A layout or a component is read as a page is: the address its own list suggests is that one.
  const tree = afterPrefix(rest, 'layouts/') ?? afterPrefix(rest, 'components/');
  if (tree !== undefined) {
    return pageUri(env, tree);
  }

  for (const root of aliasedRoots) {
    if (rest === root) {
      return `plitzi://${root}/${placeSegment(env)}`;
    }

    if (rest.startsWith(`${root}/`)) {
      return `plitzi://${root}/${placeSegment(env)}/${rest.slice(root.length + 1)}`;
    }
  }

  return uri;
};

/** Teachable message for a URI that read as null. Distinguishes a well-formed URI whose ref does not resolve (the
 *  resource may be stale/deleted) from a URI whose shape matches no template at all (malformed — echo the valid
 *  templates so the agent stops hand-building URIs). */
export const resourceErrorMessage = (env: Env, uri: string): string => {
  // A URI is read where the call works: one of elsewhere (a branch's, read on the draft) says where it is of — its
  // environment and, apart, its branch, as `placeSegment` writes them.
  const named = /^plitzi:\/\/[a-z-]+\/([a-z]+)(?:\/branches\/([a-z0-9-]+))?(?:\/|$)/.exec(uri);
  const environment = named?.at(1);
  const branch = named?.at(2);
  // Only a segment that is an environment of a space says a place: `plitzi://render/guide` says none.
  const there = isEnvironmentOfASpace(environment)
    ? { environment, ...(branch === undefined ? {} : { branch }) }
    : undefined;
  if (there !== undefined && placeKey(there) !== placeKey(env)) {
    const said = (place: { environment: string; branch?: string }) =>
      place.branch === undefined
        ? place.environment === 'main'
          ? 'the draft'
          : place.environment
        : `the branch ${place.branch}`;

    return JSON.stringify({
      error: 'bad-value',
      message: `'${uri}' is of ${said(there)}, and this call reads ${said(env)}.`,
      hint:
        there.branch === undefined
          ? 'Read it with plitzi_read, `branch` left out: the draft’s.'
          : `Read it with plitzi_read { branch: "${there.branch}", uris: [...] } — every call on a branch names it.`
    });
  }

  if (isExplainUri(uri)) {
    return JSON.stringify({ error: 'missing', message: nothingToExplain(uri), hint: EXPLAIN_LISTS });
  }

  const topic = afterPrefix(uri, guideTopicUri(''));
  if (topic !== undefined) {
    return JSON.stringify({
      error: 'missing',
      message: `No topic '${topic}' in the guide.`,
      hint: `Its topics: ${Object.keys(guideTopics).join(', ')}.`
    });
  }

  const canonical = canonicalUri(env, uri);
  const knownShape = itemTemplates(env).some(tpl => canonical.startsWith(tpl.slice(0, tpl.lastIndexOf('/') + 1)));
  if (knownShape) {
    return JSON.stringify({
      error: 'missing',
      message: `No resource at '${uri}'. Its shape is valid but the ref does not resolve.`,
      hint: 'It may have been deleted or your URI is stale. Re-list the parent resource (its pages, definitions or files) to refresh.'
    });
  }

  return JSON.stringify({
    error: 'bad-value',
    message: `'${uri}' matches no resource template.`,
    hint: 'Do not hand-build element URIs — take the ready-made uri from plitzi_search or a write response.',
    validTemplates: [primerUri(env), ...itemTemplates(env)]
  });
};
