import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback } from 'react';

import Notice from '@pmodules/App/components/Notice';
import { ENVIRONMENT_META, PUBLISHED_ENVIRONMENTS } from '@pmodules/App/helpers/environments';

import ReviewsContext from '../../ReviewsContext';

import type { ReviewApprovals } from '@plitzi/sdk-shared/reviews';
import type { PublishedEnvironment } from '@pmodules/App/helpers/environments';
import type { ChangeEvent } from 'react';

type PolicyRowProps = { environment: PublishedEnvironment; enforced: boolean };

const APPROVALS: readonly ReviewApprovals[] = [0, 1, 2];

/** What publishing to one environment takes: the team's approvals, and the client's on top. */
const PolicyRow = ({ environment, enforced }: PolicyRowProps) => {
  const { policies, setPolicy } = use(ReviewsContext);
  const policy = policies.find(each => each.environment === environment) ?? {
    environment,
    approvals: 0,
    client: false
  };

  const handleApprovals = useCallback(
    (value: string) => {
      const approvals = APPROVALS.find(count => String(count) === value);
      if (approvals !== undefined) {
        void setPolicy(environment, approvals, policy.client);
      }
    },
    [environment, policy.client, setPolicy]
  );

  const handleClient = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => void setPolicy(environment, policy.approvals, e.target.checked),
    [environment, policy.approvals, setPolicy]
  );

  return (
    <div className="flex items-end gap-2">
      <Select
        size="xs"
        className="min-w-0 grow"
        label={ENVIRONMENT_META[environment].label}
        value={String(policy.approvals)}
        disabled={!enforced}
        onChange={handleApprovals}
      >
        <option value="0">Publish without approvals</option>
        <option value="1">1 approval of the team</option>
        <option value="2">2 approvals of the team</option>
      </Select>
      <Checkbox
        size="xs"
        id={`client-approval-${environment}`}
        label="And the client’s"
        checked={policy.client}
        disabled={!enforced}
        onChange={handleClient}
      />
    </div>
  );
};

/**
 * What publishing each environment takes, for who manages the space: none by default. Turned on, its domains keep the
 * version they serve until another is approved and published — said as it happens.
 */
const ReviewPolicies = () => {
  const { gate } = use(ReviewsContext);
  const enforced = gate?.included ?? false;

  return (
    <section className="border-ui-line flex flex-col gap-2 border-t p-3" aria-label="What publishing takes">
      <h4 className="text-xs font-semibold">What publishing takes</h4>
      {gate && !gate.included && (
        <Notice tone="info" {...(gate.upgradeUrl ? { link: { href: gate.upgradeUrl, label: 'See the plans' } } : {})}>
          Approvals before publishing come with {gate.requires ?? 'a higher plan'}.
        </Notice>
      )}
      {PUBLISHED_ENVIRONMENTS.map(environment => (
        <PolicyRow key={environment} environment={environment} enforced={enforced} />
      ))}
    </section>
  );
};

export default ReviewPolicies;
