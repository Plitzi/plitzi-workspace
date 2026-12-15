import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useEffect } from 'react';

import { branchNameOf, isBranchDocumentsKey } from '@plitzi/sdk-shared/branches';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { closedNotice, draftUrlAfter } from '../../helpers';

import type { BranchClosed } from '../../helpers';

/** The builder back on the draft, saying why: a branch is never worked on once it is merged or removed. */
const leave = (closed: BranchClosed) => window.location.assign(draftUrlAfter(window.location.href, closed));

/**
 * Keeps the builder off a branch that is gone: working on one, it hears when someone merges or removes it
 * (`SPACE_BRANCH_CLOSED`) and goes back to the draft — as the load does, opened on one gone already — and on the draft
 * it says why it came back. Draws nothing.
 */
const BranchWatch = () => {
  const { environment, subscriptionManager } = useBuilderNetwork();
  const { addToast } = useToast();
  const branch = isBranchDocumentsKey(environment) ? branchNameOf(environment) : undefined;

  useEffect(
    () =>
      branch
        ? subscriptionManager.subscribe('SPACE_BRANCH_CLOSED', ({ name, how, by }) => {
            if (name === branch) {
              leave({ name, how, by });
            }
          })
        : undefined,
    [branch, subscriptionManager]
  );

  useEffect(() => {
    const said = closedNotice(window.location.href);
    if (!said) {
      return;
    }

    window.history.replaceState(window.history.state, '', said.href);
    addToast(said.text, { appeareance: 'info', autoDismiss: true, placement: 'top-right' });
  }, [addToast]);

  return null;
};

export default BranchWatch;
