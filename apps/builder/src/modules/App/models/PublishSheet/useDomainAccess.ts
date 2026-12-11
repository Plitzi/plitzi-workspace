import { useCallback } from 'react';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import type { SpaceCredential } from '@plitzi/sdk-shared';

/**
 * The access each domain is behind — the domain's own setting, read with the domains — and the passwords one may be
 * put behind: what the sheet's access picker offers.
 */
const useDomainAccess = (): {
  passwords: readonly SpaceCredential[];
  accessOf: (domain: string | undefined) => string;
  refreshDeployments: () => Promise<unknown>;
} => {
  const { data: deployments = [], mutate: refreshDeployments } = useGraphQL(
    'SpaceDeployments',
    data => data?.SpaceDeployments.edges,
    undefined,
    { revalidateOnMount: true }
  );
  const { data: passwords = [] } = useGraphQL('SpaceCredentials', data => data?.SpaceCredentials.edges, {
    filter: { provider: { eq: 'ssr' } }
  });

  const accessOf = useCallback(
    (domain: string | undefined) => deployments.find(d => d.domain === domain)?.credential?.identifier ?? '',
    [deployments]
  );

  return { passwords, accessOf, refreshDeployments };
};

export default useDomainAccess;
