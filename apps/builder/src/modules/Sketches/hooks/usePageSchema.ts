import { use, useCallback, useMemo } from 'react';

import { ComponentContext } from '@plitzi/sdk-shared/elements';

import { pageSchemaOf } from '../helpers/pageSchema';

import type { ElementDefaults, PageSchema } from '../helpers/pageSchema';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

/** A page as the space's own elements, each kind starting from what its declaration says (its label, its defaults). */
const usePageSchema = (page: SketchPage, pictureUrls: Record<string, string>): PageSchema => {
  const { componentDefinitions } = use(ComponentContext);

  const defaultsOf = useCallback(
    (type: string): ElementDefaults | undefined => {
      const declared = Object.hasOwn(componentDefinitions.current, type)
        ? componentDefinitions.current[type]
        : undefined;

      return declared ? { label: declared.definition.label, attributes: declared.attributes } : undefined;
    },
    [componentDefinitions]
  );

  const pictureUrl = useCallback(
    (id: string) => (Object.hasOwn(pictureUrls, id) ? pictureUrls[id] : undefined),
    [pictureUrls]
  );

  return useMemo(() => pageSchemaOf(page, defaultsOf, pictureUrl), [page, defaultsOf, pictureUrl]);
};

export default usePageSchema;
