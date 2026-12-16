import type { SpaceDomainVerification } from '../../../../../types';

export type TSpaceVerifyDomainMutation = {
  domain: { domain: string; isVerified: boolean };
  verification: SpaceDomainVerification;
  /** While the records are missing but the domain is still trusted: when it stops being served. */
  grace: { missingSince: number; expiresAt: number } | null;
};

/** A domain's DNS records checked now: verified, not yet, or past its grace — said as the check found them. */
const SpaceVerifyDomainMutation = /* GraphQL */ `
  mutation SpaceVerifyDomainMutation($domain: String!) {
    SpaceVerifyDomain(domain: $domain)
  }
`;

export default SpaceVerifyDomainMutation;
