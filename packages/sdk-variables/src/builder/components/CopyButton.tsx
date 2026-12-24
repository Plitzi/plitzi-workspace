import Button from '@plitzi/plitzi-ui/Button';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback } from 'react';

import { copyText, NOT_COPIED_REASON } from '@plitzi/sdk-shared/helpers';

export type CopyButtonProps = { token: string };

/** Copies what a variable is written as where it is used. */
const CopyButton = ({ token }: CopyButtonProps) => {
  const { addToast } = useToast();

  const handleClick = useCallback(() => {
    void copyText(token).then(copied =>
      addToast(copied ? 'Variable copied into the clipboard' : NOT_COPIED_REASON, {
        appeareance: copied ? 'success' : 'error',
        autoDismiss: true,
        placement: 'top-right'
      })
    );
  }, [addToast, token]);

  return (
    <Button
      intent="custom"
      size="custom"
      border="none"
      className="text-ui-fg-subtle hover:text-ui-fg hover:bg-ui-hover size-6 shrink-0 rounded-md text-xs"
      onClick={handleClick}
      title="Copy"
      aria-label={`Copy ${token}`}
    >
      <Button.Icon icon="fa-solid fa-copy" />
    </Button>
  );
};

export default CopyButton;
