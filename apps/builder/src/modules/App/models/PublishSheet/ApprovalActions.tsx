import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback } from 'react';

import { REVIEWS_PANEL_ID, ReviewsContext } from '@pmodules/Reviews';
import { versionTitle } from '@pmodules/Reviews/helpers';

import AppContext from '../../AppContext';
import SidebarPanelContext from '../../SidebarPanelContext';

import type { PublishedEnvironment } from '../../helpers/environments';
import type { Environment, SpaceServedVersion } from '@plitzi/sdk-shared';

/** Whether an environment's policy asks approvals of a publish, enforced by the space's plans. */
export const useAsksApproval = (environment: Environment): boolean => {
  const { policies, gate } = use(ReviewsContext);

  return (
    gate?.included === true &&
    policies.some(policy => policy.environment === environment && (policy.approvals > 0 || policy.client))
  );
};

export type ApprovalActionsProps = {
  environment: PublishedEnvironment;
  revision: number;
  domain: string;
  /** What the domain shows now: none before its first publish. */
  served?: SpaceServedVersion;
  onClose: () => void;
};

/**
 * What to do with a version its environment's policy holds back: set it beside what the domain shows, and ask for its
 * review — the Reviews panel opens on it, the sheet closes.
 */
const ApprovalActions = ({ environment, revision, domain, served, onClose }: ApprovalActionsProps) => {
  const { canRequest, askFor } = use(ReviewsContext);
  const { compareVersion } = use(AppContext);
  const { openPanel } = use(SidebarPanelContext);

  const handleAsk = useCallback(() => {
    askFor({ environment, revision });
    openPanel(REVIEWS_PANEL_ID);
    onClose();
  }, [askFor, environment, onClose, openPanel, revision]);

  const handleCompare = useCallback(() => {
    if (served) {
      // Set side by side where the canvas is, in the preview: the sheet steps aside for it.
      compareVersion({
        version: { environment, revision, title: versionTitle({ environment, revision }) },
        against: { ...served, title: `What ${domain} shows` }
      });
      onClose();
    }
  }, [compareVersion, domain, environment, onClose, revision, served]);

  return (
    <span className="flex justify-end gap-1">
      {served && (
        <Button size="xs" intent="secondary" onClick={handleCompare}>
          Compare with what is live
        </Button>
      )}
      {canRequest && (
        <Button size="xs" onClick={handleAsk}>
          Ask for its review
        </Button>
      )}
    </span>
  );
};

export default ApprovalActions;
