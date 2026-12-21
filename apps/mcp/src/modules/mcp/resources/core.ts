import { envelope } from './envelope';
import { buildTypeRegistry, cssProperties, cssShorthands } from '../catalogs';
import { afterPrefix, cssPropertiesUri, guideTopicUri, guideUri, typeUri, typesUri } from '../helpers';
import { guideContents, guideTopics, isGuideTopic } from '../helpers/guide';

import type { Space } from '../helpers';
import type { ResourceEnvelope } from '../types';

/** Space-independent singletons: the usage guide and its topics, the observed type registry (whole, or one type) and
 *  the CSS property catalog. Returns undefined when the URI is not one of these, so the router falls through to the
 *  next resolver. */
export const readCoreResource = (space: Space, uri: string): ResourceEnvelope<unknown> | undefined => {
  if (uri === guideUri) {
    return envelope(guideContents);
  }

  const topic = afterPrefix(uri, guideTopicUri(''));
  if (topic !== undefined && isGuideTopic(topic)) {
    return envelope(guideTopics[topic]);
  }

  if (uri === typesUri) {
    return envelope(buildTypeRegistry(space.schema, space.catalog));
  }

  const type = afterPrefix(uri, typeUri(''));
  if (type !== undefined) {
    const { types } = buildTypeRegistry(space.schema, space.catalog);

    return Object.hasOwn(types, type) ? envelope(types[type]) : undefined;
  }

  if (uri === cssPropertiesUri) {
    return envelope({ properties: cssProperties, shorthands: cssShorthands });
  }

  return undefined;
};
