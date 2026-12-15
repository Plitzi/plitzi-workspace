import { use, useCallback } from 'react';

import Notice from '@pmodules/App/components/Notice';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';

import { branchUrl } from '../../helpers';
import useWorkingBranch from '../../useWorkingBranch';

import type { ReactNode } from 'react';

export type NotOnBranchProps = {
  /** What is the draft's, said: `The server code`, `The space's settings`. */
  what: string;
  children: ReactNode;
};

/**
 * What a branch does not carry — the code, the data, the flags, the space's settings, publishing — locked while the
 * builder works on one: said in its place with the way back to the draft, never edited where the person would think it
 * stays in the branch.
 */
const NotOnBranch = ({ what, children }: NotOnBranchProps) => {
  const branch = useWorkingBranch();

  const { go } = use(WorkingPlaceContext);

  const handleDraft = useCallback(() => go(branchUrl(window.location.href, undefined)), [go]);

  if (!branch) {
    return children;
  }

  return (
    <div className="p-3">
      <Notice tone="info">
        {what} {what.endsWith('s') ? 'are' : 'is'} the draft&apos;s: the branch {branch} carries the design alone —
        structure, styles, pages and components.{' '}
        <button type="button" className="cursor-pointer font-medium underline" onClick={handleDraft}>
          Back to the draft
        </button>
      </Notice>
    </div>
  );
};

export default NotOnBranch;
