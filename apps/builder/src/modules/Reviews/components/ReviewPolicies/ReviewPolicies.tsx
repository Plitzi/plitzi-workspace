import { use, useCallback } from 'react';

import Notice from '@pmodules/App/components/Notice';
import { PUBLISHED_ENVIRONMENTS } from '@pmodules/App/helpers/environments';

import PolicyCard from './components/PolicyCard';
import { policyOf } from '../../helpers';
import ReviewsContext from '../../ReviewsContext';

import type { ReviewApprovals } from '@plitzi/sdk-shared/reviews';
import type { PublishedEnvironment } from '@pmodules/App/helpers/environments';

/**
 * What publishing each environment takes, as the way a version goes live — development, staging, production — each
 * said in a sentence; who manages the space changes one at a time. None by default. Turned on, its domains keep the
 * version they serve until another is approved and published — said as it happens.
 */
const ReviewPolicies = () => {
  const { gate, policies, canManage, setPolicy } = use(ReviewsContext);
  const enforced = gate?.included ?? false;

  const handleChange = useCallback(
    (environment: PublishedEnvironment, approvals: ReviewApprovals, client: boolean) =>
      void setPolicy(environment, approvals, client),
    [setPolicy]
  );

  return (
    <section className="flex flex-col gap-3 p-3" aria-label="Publishing rules">
      <p className="text-ui-fg-muted text-xs">
        What a version needs before it goes live on each environment. Until the next one is approved and published,
        domains keep their current version.
      </p>
      {gate && !gate.included && (
        <Notice tone="info" {...(gate.upgradeUrl ? { link: { href: gate.upgradeUrl, label: 'See the plans' } } : {})}>
          Approvals before publishing are included in {gate.requires ?? 'a higher plan'}.
        </Notice>
      )}
      <ol className="flex flex-col" aria-label="Environments, in the order a version goes live">
        {PUBLISHED_ENVIRONMENTS.map((environment, index) => (
          <PolicyCard
            key={environment}
            environment={environment}
            policy={policyOf(policies, environment)}
            editable={canManage && enforced}
            last={index === PUBLISHED_ENVIRONMENTS.length - 1}
            onChange={handleChange}
          />
        ))}
      </ol>
      {!canManage && (
        <p className="text-ui-fg-subtle text-[11px]">Only people who manage the space can change these.</p>
      )}
    </section>
  );
};

export default ReviewPolicies;
