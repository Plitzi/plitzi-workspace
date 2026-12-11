import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { useAsksApproval } from './ApprovalActions';

import type { Environment, SpacePublishCheck } from '@plitzi/sdk-shared';

const checkOf = (response: { SpacePublishCheck: SpacePublishCheck } | undefined) => response?.SpacePublishCheck;

/**
 * What publishing a version on a domain would do, asked of the platform before the person presses Publish: a deploy and
 * why, on a domain holding a copy of the site — and its approvals, where the environment's policy asks them
 * (`asksApproval`). Latest is never asked: under a policy, it is refused before any question.
 */
const usePublishCheck = ({
  holdsACopy,
  environment,
  follows,
  revision,
  domain
}: {
  holdsACopy: boolean;
  environment: Environment;
  follows: boolean;
  revision: number | undefined;
  domain: string | undefined;
}) => {
  const asksApproval = useAsksApproval(environment);
  const { data: check, isLoading: checking } = useGraphQL(
    (holdsACopy || (asksApproval && !follows)) && environment !== 'main' && revision ? 'SpacePublishCheck' : null,
    checkOf,
    { domain, environment, revision },
    { revalidateOnMount: true }
  );

  return { check, checking, asksApproval };
};

export default usePublishCheck;
