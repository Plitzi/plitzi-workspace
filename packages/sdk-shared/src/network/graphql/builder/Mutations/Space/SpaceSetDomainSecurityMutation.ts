import type { SpaceDomainSecurity } from '../../../../../types';

export type TSpaceSetDomainSecurityMutation = { domain: string; security: SpaceDomainSecurity; changed: string[] };

/**
 * What one domain of the space's own holds its pages to: HSTS, its Content-Security-Policy's mode and directives, the
 * sites that may frame it and headers of its own — each left out stays as it is.
 */
const SpaceSetDomainSecurityMutation = /* GraphQL */ `
  mutation SpaceSetDomainSecurityMutation(
    $domain: String!
    $hsts: String
    $cspMode: String
    $frameAncestors: [String!]
    $contentSecurity: Json
    $headers: Json
  ) {
    SpaceSetDomainSecurity(
      domain: $domain
      hsts: $hsts
      cspMode: $cspMode
      frameAncestors: $frameAncestors
      contentSecurity: $contentSecurity
      headers: $headers
    )
  }
`;

export default SpaceSetDomainSecurityMutation;
