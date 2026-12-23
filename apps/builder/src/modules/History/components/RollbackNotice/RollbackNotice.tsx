import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useEffect } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

/** Says who rolled the draft back: the canvas changes whole under whoever else is on it. Draws nothing. */
const RollbackNotice = () => {
  const { subscriptionManager } = useBuilderNetwork();
  const { addToast } = useToast();

  useEffect(
    () =>
      subscriptionManager.subscribe('SPACE_ROLLED_BACK', ({ by, undone }) =>
        addToast(
          `${by} rolled the draft back${undone > 0 ? ` over ${String(undone)} ${undone === 1 ? 'change' : 'changes'}` : ' to a snapshot'}. Yours are in the Activity, to go back to.`,
          { appeareance: 'info', autoDismiss: true, placement: 'top-right' }
        )
      ),
    [addToast, subscriptionManager]
  );

  return null;
};

export default RollbackNotice;
