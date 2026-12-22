import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, use } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { attributesAsType } from '@plitzi/sdk-shared/navigation';
import { confirmFooter } from '@plitzi/sdk-style/builder';

import { nameOf, SOLE_PAGES } from './solePages';

import type { SolePageType } from './solePages';
import type { Element } from '@plitzi/sdk-shared';

/**
 * Makes a page one the space has one of at most (`maintenance-page-twice`, `unavailable-page-twice`), once the person
 * said yes to what it does: the page that was it goes back to being a page like any other — first, so for a moment
 * there is none rather than two.
 */
export const useSetSolePage = (
  id: string,
  page: Element | undefined,
  schema: { flat: Record<string, Element>; pages: string[] }
) => {
  const { eventBridge } = use(EventBridgeContext);
  const { showDialog } = useModal();
  const { addToast } = useToast();

  return useCallback(
    async (type: SolePageType) => {
      if (!page) {
        return;
      }

      const sole = SOLE_PAGES[type];
      const previous = sole.current(schema, id);
      const previousPage = previous === undefined ? undefined : schema.flat[previous];
      const name = nameOf(page, id);
      const response = await showDialog(
        <Modal.Header>
          <h4>{`Use as ${sole.name}`}</h4>
        </Modal.Header>,
        <Modal.Body>
          <div className="flex flex-col gap-2 px-4 py-2 text-sm">
            {sole.says.map(words => (
              <p key={words}>{words.replace('{name}', name)}</p>
            ))}
            {previousPage && (
              <p>
                &ldquo;{nameOf(previousPage, previous ?? '')}&rdquo;, the {sole.name} until now, becomes an ordinary
                page again.
              </p>
            )}
          </div>
        </Modal.Body>,
        confirmFooter(`Use as ${sole.name}`, id, 'primary'),
        { size: 'sm' }
      );

      if (!response) {
        return;
      }

      if (previousPage && previous !== undefined) {
        void eventBridge.emit('main', 'schemaUpdateElement', {
          ...previousPage,
          attributes: attributesAsType(schema, previous, 'page')
        });
      }

      void eventBridge.emit('main', 'schemaUpdateElement', {
        ...page,
        attributes: attributesAsType(schema, id, type)
      });
      addToast(
        previousPage
          ? `"${name}" is the ${sole.name}; "${nameOf(previousPage, previous ?? '')}" is now an ordinary page`
          : `"${name}" is the ${sole.name}`,
        { appeareance: 'success', autoDismiss: true, placement: 'top-right' }
      );
    },
    [page, schema, id, showDialog, eventBridge, addToast]
  );
};
