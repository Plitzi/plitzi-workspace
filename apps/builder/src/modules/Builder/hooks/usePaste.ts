import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { useBuilderStore, useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { processPaste } from '../BuilderHelper';

/** Pastes what the clipboard holds where the element selected says — from the canvas and from Layers alike. */
const usePaste = () => {
  const { addToast } = useToast();
  const { mutate } = useBuilderNetwork();
  const { componentDefinitions } = use(ComponentContext);
  const {
    baseContext: { baseElementId },
    builderHandler,
    builderDropElement
  } = use(BuilderContext);
  const [getSchema, getStyle] = useBuilderStoreGetter(['schema', 'style']);
  const [[elementSelected, setSelected]] = useBuilderStore(['elementSelected', 'setSelected']);

  return useCallback(
    async (clipboardData: DataTransfer | null) => {
      if (!elementSelected || !clipboardData) {
        return;
      }

      const pasted = await processPaste(clipboardData, {
        mutate,
        builderDropElement,
        builderHandler,
        setSelected,
        getSchema,
        getStyle,
        elementSelected,
        componentDefinitions: componentDefinitions.current,
        baseElementId
      });

      if (!pasted) {
        addToast('It cannot go there. Select another element and paste again.', {
          appeareance: 'error',
          autoDismiss: true,
          placement: 'top-right'
        });
      }
    },
    [
      addToast,
      baseElementId,
      builderDropElement,
      builderHandler,
      componentDefinitions,
      elementSelected,
      getSchema,
      getStyle,
      mutate,
      setSelected
    ]
  );
};

export default usePaste;
