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
export const readIssuesResource = (
  space: Space,
  env: Env,
  uri: string
): ResourceEnvelope<unknown> | null | undefined =>
  uri === issuesUri(env)
    ? envelope(spaceIssues({ schema: space.schema, style: space.style }, { pluginTypes: pluginTypesOf(space) }))
    : undefined;
