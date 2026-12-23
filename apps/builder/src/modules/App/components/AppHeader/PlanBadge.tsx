import Button from '@plitzi/plitzi-ui/Button';
import { memo, useCallback } from 'react';

import useSpaceEntitlements, { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

/**
 * The space's plan, in the header beside what it spends — and, while the plan leaves something out, the way to one
 * that does not, for whoever manages the space: a client who edits its words has no plan to buy. Nothing on a server that answers no plan (self-hosted).
 */
const PlanBadge = () => {
  const { entitlements } = useSpaceEntitlements();
  const manages = useSpaceAccess().may('spaceManage');
  const next = entitlements
    ? Object.values(entitlements.capabilities).find(capability => !capability.included && capability.upgradeUrl)
    : undefined;
  const upgradeUrl = manages ? next?.upgradeUrl : undefined;

  const handleUpgrade = useCallback(() => {
    if (upgradeUrl) {
      window.open(upgradeUrl, '_blank', 'noopener,noreferrer');
    }
  }, [upgradeUrl]);

  if (!entitlements) {
    return null;
  }

  return (
    <div id="header-plan" className="text-ui-fg-subtle flex items-center gap-1.5 self-center text-xs">
      <span
        // As tall as the button beside it (16px of line, 8 of padding, 2 of border): a 22px pill sat under a 26px button.
        className="border-ui-line-strong text-ui-fg-muted rounded-full border px-2 py-1 leading-4 whitespace-nowrap max-[1279px]:hidden"
        title="This space's plan"
      >
        {entitlements.tierLabel}
        <span className="hidden min-[1920px]:inline"> plan</span>
      </span>
      {next && upgradeUrl && (
        <Button
          size="xs"
          intent="secondary"
          className="max-[1119px]:hidden"
          onClick={handleUpgrade}
          title={`${next.label} needs the ${next.requires ?? ''} plan`}
        >
          Upgrade
        </Button>
      )}
    </div>
  );
};

export default memo(PlanBadge);
