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
      credential
      spaceHost
      accounts {
        enabled
        store
        credential
        mailCredential
      }
    }
  }
`;

export default SpaceTenancyQuery;
