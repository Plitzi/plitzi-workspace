import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, use } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';

import { REUSE } from '../helpers/reuse';
import SnippetForm from '../Models/SnippetForm';

import type { SnippetSaved } from './useUploadSnippet';
import type { SnippetFormValues } from '../Models/SnippetForm';
import type { Element } from '@plitzi/sdk-shared';

/**
 * Saves something as a snippet: asks for its name and the bucket it goes in, hands them to `save`, and says how that
 * went — saved only once the upload answered, so a failed one is never announced as done. Returns whether it was saved.
 */
export const useSaveSnippet = () => {
  const { showModal } = useModal();
  const { addToast } = useToast();

  return useCallback(
    async (save: (values: SnippetFormValues) => Promise<SnippetSaved>): Promise<boolean> => {
      const values = await showModal<SnippetFormValues>(
        <Modal.Header>
          <h4>Save as snippet</h4>
        </Modal.Header>,
        ({ onSubmit, onClose }) => (
          <Modal.Body>
            <p className="text-ui-fg-muted mb-3 text-sm first-letter:uppercase">{REUSE.snippet.hint}.</p>
            <SnippetForm onSubmit={onSubmit} onClose={onClose} />
          </Modal.Body>
        )
      );
      if (!values) {
        return false;
      }

      const outcome = await save(values);
      if (!outcome.saved) {
        addToast(
          <div>
            Snippet <b>{values.name}</b> could not be saved: {outcome.reason}
          </div>,
          { appeareance: 'error', autoDismiss: true, placement: 'top-right' }
        );

        return false;
      }

      addToast(
        <div>
          Snippet <b>{values.name}</b> saved
        </div>,
        { appeareance: 'success', autoDismiss: true, placement: 'top-right' }
      );

      return true;
    },
    [showModal, addToast]
  );
};

/** Saves an element on the canvas as a snippet, as `useSaveSnippet` does. */
const useSaveAsSnippet = () => {
  const saveSnippet = useSaveSnippet();
  const { elementAsSnippet } = use(BuilderContext);

  return useCallback(
    (element: Element): Promise<boolean> =>
      saveSnippet(({ name, description, cdnIdentifier, bucketIdentifier }) =>
        elementAsSnippet({ cdnIdentifier, bucketIdentifier }, { name, description: description ?? '' }, element)
      ),
    [elementAsSnippet, saveSnippet]
  );
};

export default useSaveAsSnippet;
