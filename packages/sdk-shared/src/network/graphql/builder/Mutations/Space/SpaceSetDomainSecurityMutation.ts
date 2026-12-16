import type { SpaceDomainSecurity } from '../../../../../types';

export type TSpaceSetDomainSecurityMutation = { domain: string; security: SpaceDomainSecurity; changed: string[] };

/** What one domain of the space's own holds its pages to: HSTS, its script policy, the sites that may frame it. */
const SpaceSetDomainSecurityMutation = /* GraphQL */ `
  mutation SpaceSetDomainSecurityMutation(
    $domain: String!
    $hsts: String
    $scriptPolicy: String
    $frameAncestors: [String!]
  ) {
    SpaceSetDomainSecurity(domain: $domain, hsts: $hsts, scriptPolicy: $scriptPolicy, frameAncestors: $frameAncestors)
  }
`;

export default SpaceSetDomainSecurityMutation;
