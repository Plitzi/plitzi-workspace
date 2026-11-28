import type { SpaceTenancy } from '../../../../../types';

export type TSpaceTenancyQuery = { SpaceTenancy: SpaceTenancy };

const SpaceTenancyQuery = /* GraphQL */ `
  query SpaceTenancyQuery {
    SpaceTenancy {
      enabled
      addressing
      required
      servesEnvironment
      servesRevision
      store
      spaceHost
      accounts {
        enabled
        store
        mailCredential
      }
    }
  }
`;

export default SpaceTenancyQuery;
