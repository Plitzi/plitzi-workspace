import type { SpaceDomainDns } from '../../../../../types';

/** The domain as the server kept it: its name, the environment it serves and the records its DNS must hold. */
export type TSpaceAddDomainMutation = {
  domain: { id: number; domain: string; environment: string; isVerified: boolean; dns: SpaceDomainDns };
  message: string | null;
};

/** A domain added to the space, serving an environment from Plitzi's page servers until its target says otherwise. */
const SpaceAddDomainMutation = /* GraphQL */ `
  mutation SpaceAddDomainMutation($domain: String!, $environment: String) {
    SpaceAddDomain(domain: $domain, environment: $environment)
  }
`;

export default SpaceAddDomainMutation;
