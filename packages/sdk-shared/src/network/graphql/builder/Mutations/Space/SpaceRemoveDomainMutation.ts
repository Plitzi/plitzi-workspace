export type TSpaceRemoveDomainMutation = { domain: string };

/** A domain removed from the space: it stops serving it at once. The space's own address stays. */
const SpaceRemoveDomainMutation = /* GraphQL */ `
  mutation SpaceRemoveDomainMutation($domain: String!) {
    SpaceRemoveDomain(domain: $domain)
  }
`;

export default SpaceRemoveDomainMutation;
