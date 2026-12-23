import { EXPLAIN_KINDS, explain, explainKindOf, explainList, explanationText } from '@plitzi/sdk-authoring';

import { envelope } from './envelope';
import { RefusedCall } from '../helpers/refusal';

import type { ResourceEnvelope } from '../types';
import type { ExplainKind, Explanation } from '@plitzi/sdk-authoring';

/** `plitzi://explain/{name}`: what a name means when authoring, or every name of a kind (`plitzi://explain/steps`). */
export const EXPLAIN_URI_TEMPLATE = 'plitzi://explain/{name}';

const PREFIX = 'plitzi://explain/';

/**
 * The read behind the resource: a kind's plural lists it; any other name is explained, each meaning it has, as data
 * and as the text the CLI prints. A name that is nothing says what there is to ask about instead.
 */
export type ExplainRead =
  | { list: ExplainKind; names: { name: string; summary: string }[] }
  | { name: string; explanations: Explanation[]; text: string };

const explainRead = (uri: string): ExplainRead | undefined => {
  const name = decodeURIComponent(uri.slice(PREFIX.length));
  const kind = explainKindOf(name);
  if (kind) {
    return { list: kind, names: explainList(kind) };
  }

  const explanations = explain(name);

  return explanations.length === 0
    ? undefined
    : { name, explanations, text: explanations.map(explanationText).join('\n\n') };
};

/** Whether a URI asks what a name means, and what to say when it is the name of nothing. */
export const isExplainUri = (uri: string): boolean => uri.startsWith(PREFIX);

export const nothingToExplain = (uri: string): string =>
  `"${decodeURIComponent(uri.slice(PREFIX.length))}" is no element, step, trigger, code, transformer or helper.`;

export const EXPLAIN_LISTS = `List what there is: ${Object.values(EXPLAIN_KINDS)
  .map(plural => `${PREFIX}${plural}`)
  .join(', ')}. A server action's task (\`kv.set\`) is in plitzi://actions/{env}/tasks/{name}.`;

/** The same read through the router, hence `plitzi_read`: the primer sends an agent here for what a name takes. */
export const readExplainResource = (uri: string): ResourceEnvelope<ExplainRead> | undefined => {
  const read = isExplainUri(uri) ? explainRead(uri) : undefined;

  return read && envelope(read);
};

export const explainResource = (uri: string): ExplainRead => {
  const read = explainRead(uri);
  if (!read) {
    throw new RefusedCall(`${nothingToExplain(uri)} ${EXPLAIN_LISTS}`);
  }

  return read;
};
