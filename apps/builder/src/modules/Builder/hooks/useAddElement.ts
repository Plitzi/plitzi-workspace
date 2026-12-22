import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { elementToAdd } from '@pmodules/Elements/ElementHelper';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import { addPlacesOf, containerOf } from '../helpers/addPlaces';
import { showOnCanvas } from '../helpers/showOnCanvas';

import type { ElementToAdd } from '@pmodules/Elements/ElementHelper';

/**
 * Adds an element without dragging it: where `addPlacesOf` says, each place asked as a drop on it is — the same
 * permissions — and the first that takes it has it. It is selected and brought into view; refused, it says why.
 */
const useAddElement = () => {
  const { addToast } = useToast();
  const { access, may } = useSpaceAccess();
  const { componentDefinitions } = use(ComponentContext);
  const {
    baseContext: { baseElementId },
    builderDropElement
  } = use(BuilderContext);
  const [getFlat, getSelected] = useBuilderStoreGetter(['schema.flat', 'elementSelected']);

  return useCallback(
    (what: ElementToAdd): boolean => {
      const definitions = componentDefinitions.current;
      const nameOf = (type: string): string =>
        Object.hasOwn(definitions, type) ? definitions[type].definition.label : type;
      const refuse = (why: string): false => {
        addToast(why, { appeareance: 'warning', autoDismiss: true, placement: 'top-right' });

        return false;
      };
      if (!may('spaceUpdate')) {
        return refuse(`${access?.label ?? 'Your role'} on this space cannot change its design.`);
      }

      const added = elementToAdd(definitions, what);
      if (!added) {
        return false;
      }

      // The drop names it: only the document it lands in knows what is taken.
      const element = { ...added, id: '' };

      const name = what.label ?? nameOf(what.type);
      const places = addPlacesOf(what.type, {
        selected: getSelected(),
        rootId: baseElementId,
        flat: getFlat(),
        definitions
      });
      const container = containerOf(what.type, definitions);
      if (places.length === 0 && container !== undefined) {
        return refuse(`${name} only works inside ${nameOf(container)}. Select one first, then add it.`);
      }

      const placed = places.some(({ toId, position }) =>
        builderDropElement(`add##${what.type}`, { element }, position, toId, baseElementId)
      );
      if (!placed) {
        return refuse(`${name} cannot go here. Select another element and try again.`);
      }

      // The drop selects it.
      const placedId = getSelected();
      if (placedId) {
        showOnCanvas(baseElementId, placedId);
      }

      return true;
    },
    [access?.label, addToast, baseElementId, builderDropElement, componentDefinitions, getFlat, getSelected, may]
  );
};

export default useAddElement;
