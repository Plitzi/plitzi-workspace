import { isEssentialServerElement } from '@plitzi/sdk-shared/schema';

import type { Suggestion } from './types';
import type { Element, Schema } from '@plitzi/sdk-shared';

/** What a provider publishes of an answer that did not arrive: reading any of them is saying it. */
const FAILURE = /\b(?:hasError|errorMessage|status)\b/;

/** What an element reads from its sources, as it is written: its attributes, bindings and flows. */
const writtenIn = ({ attributes, definition }: Element): string =>
  JSON.stringify([attributes, definition.bindings, definition.interactions]);

const startsOnFailure = ({ definition }: Element): boolean =>
  Object.values(definition.interactions ?? {}).some(step => step.type === 'trigger' && step.action === 'onApiError');

/**
 * A page that says "not found" or "nothing yet" of a server provider and never that its data did not arrive. The two
 * read alike to a visitor, and to whoever built the page: a connection down, a key that expired, a setting that keeps
 * the data from being asked for, all shown as an article nobody wrote.
 *
 * Asked only of a provider whose emptiness the page does say (`notFound`, or a read of its `isEmpty`): one that says
 * neither draws nothing, which is told where it is missing.
 */
export const suggestFailureUnsaid = (schema: Pick<Schema, 'flat'>): Suggestion[] => {
  const elements = Object.values(schema.flat);
  const providers = elements.filter(
    element =>
      element.definition.type === 'apiContainer' &&
      element.definition.runtime === 'server' &&
      !isEssentialServerElement(element) &&
      !startsOnFailure(element)
  );
  // Reading every element is the cost of the answer: paid only by a space that has a provider to ask it of.
  if (providers.length === 0) {
    return [];
  }

  const readers = elements.map(writtenIn).filter(written => written.includes('apiContainer_'));

  return providers.flatMap(({ id, attributes }) => {
    const reads = readers.filter(written => new RegExp(`apiContainer_${id}(?![\\w-])`).test(written));
    const saysEmpty =
      (typeof attributes.notFound === 'string' && attributes.notFound !== '') ||
      reads.some(written => /\bisEmpty\b/.test(written));
    if (!saysEmpty || reads.some(written => FAILURE.test(written))) {
      return [];
    }

    return [
      {
        code: 'failure-unsaid' as const,
        elementIds: [id],
        saves: 0,
        message: `The page says when "${id}" has nothing to show, and never when its data did not arrive: a connection down or a wrong setting reads as something that does not exist. Show words of its own while \`apiContainer_${id}.hasError\` is true — \`errorMessage\` says why — and keep the empty ones for when it is not; or give it \`essential: true\`, and the space's unavailable page is drawn instead.`
      }
    ];
  });
};
