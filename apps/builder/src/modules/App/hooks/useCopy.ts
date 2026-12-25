import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback } from 'react';

import { copyText, NOT_COPIED_REASON } from '@plitzi/sdk-shared/helpers';

/**
 * Copies a text from where no button has room to say how it went (`CopyButton` does): said in a toast, whether it
 * reached the clipboard or the browser refused it.
 */
const useCopy = () => {
  const { addToast } = useToast();

  return useCallback(
    async (text: string, copiedWords: string): Promise<boolean> => {
      const copied = await copyText(text);
      addToast(copied ? copiedWords : NOT_COPIED_REASON, {
        appeareance: copied ? 'success' : 'error',
        autoDismiss: true,
        placement: 'top-right'
      });

      return copied;
    },
    [addToast]
  );
};

export default useCopy;
