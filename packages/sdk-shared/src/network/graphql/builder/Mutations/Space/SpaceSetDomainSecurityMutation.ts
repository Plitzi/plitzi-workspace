import type { SpaceDomainSecurity } from '../../../../../types';

export type TSpaceSetDomainSecurityMutation = { domain: string; security: SpaceDomainSecurity; changed: string[] };

/**
 * What one domain of the space's own holds its pages to: HSTS, its script policy, the sites that may frame it, the
 * sources each kind of content may come from and headers of its own — each left out stays as it is.
 */
const SpaceSetDomainSecurityMutation = /* GraphQL */ `
  mutation SpaceSetDomainSecurityMutation(
    $domain: String!
    $hsts: String
    $scriptPolicy: String
    $frameAncestors: [String!]
    $contentSecurity: Json
    $headers: Json
  ) {
    SpaceSetDomainSecurity(
      domain: $domain
      hsts: $hsts
      scriptPolicy: $scriptPolicy
      frameAncestors: $frameAncestors
      contentSecurity: $contentSecurity
      headers: $headers
    )
  }
`;

export default SpaceSetDomainSecurityMutation;
