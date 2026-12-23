import { spaceIssues } from '@plitzi/sdk-authoring';

import { issuesUri, pluginTypesOf } from '../helpers';
import { envelope } from './envelope';

import type { Space } from '../helpers';
import type { Env, ResourceEnvelope } from '../types';

/**
 * What the space would render wrong, and its shorter ways — the builder's Space check, whole, read by the same linter
 * (`spaceIssues`): what an agent joining a space reads before it starts, since a batch's answer says only what that
 * batch brought. A token only a plugin's stylesheet reads may be listed unused: the stylesheets are not read here.
 */
type Said = { code: string; fix: string | null; plain?: unknown };

/** What a code means and how it is put right, said with its first issue alone: it is the same words for the rest. */
const saidOnce = <T extends Said>(issues: readonly T[]): (T | Omit<T, 'fix' | 'plain'>)[] => {
  const said = new Set<string>();

  return issues.map(issue => {
    if (!said.has(issue.code)) {
      said.add(issue.code);

      return issue;
    }

    const { fix: _fix, plain: _plain, ...rest } = issue;

    return rest;
  });
};

const issuesOf = (space: Space) => {
  const { errors, warnings, suggestions } = spaceIssues(
    { schema: space.schema, style: space.style },
    { pluginTypes: pluginTypesOf(space) }
  );

  return { errors: saidOnce(errors), warnings: saidOnce(warnings), suggestions: saidOnce(suggestions) };
};

export const readIssuesResource = (
  space: Space,
  env: Env,
  uri: string
): ResourceEnvelope<unknown> | null | undefined => (uri === issuesUri(env) ? envelope(issuesOf(space)) : undefined);
