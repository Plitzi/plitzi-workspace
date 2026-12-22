import { use, useCallback } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';

import { showOnCanvas } from '../helpers/showOnCanvas';

/**
 * Duplicates an element: a copy right after it, with names of its own and the same styles, selected. Not the root of
 * what is open, nor a part its type keeps in its place — a dropdown's panel — of which there is one.
 */
const useDuplicate = () => {
  const {
    baseContext: { baseElementId },
    builderElementPermissions,
    builderHandler
  } = use(BuilderContext);
  const [getFlat, getSelected] = useBuilderStoreGetter(['schema.flat', 'elementSelected']);

  const canDuplicate = useCallback(
    (id: string | undefined): id is string => {
      const flat = getFlat();
      if (!id || id === baseElementId || !Object.hasOwn(flat, id) || !flat[id].definition.parentId) {
        return false;
      }

      return builderElementPermissions(flat[id]).canMove !== false;
    },
    [baseElementId, builderElementPermissions, getFlat]
  );

  const duplicate = useCallback(
    (id: string | undefined): boolean => {
      if (!canDuplicate(id)) {
        return false;
      }

      builderHandler('schemaCloneElement', id);
      const copy = getSelected();
      if (copy && copy !== id) {
        showOnCanvas(baseElementId, copy);
      }

      return true;
    },
    [baseElementId, builderHandler, canDuplicate, getSelected]
  );

  return { canDuplicate, duplicate };
};

export default useDuplicate;
