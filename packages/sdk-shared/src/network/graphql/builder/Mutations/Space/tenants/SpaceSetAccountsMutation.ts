import type { SpaceTenancy } from '../../../../../../types';

export type TSpaceSetAccountsMutation = { SpaceSetAccounts: SpaceTenancy };

const SpaceSetAccountsMutation = /* GraphQL */ `
  mutation SpaceSetAccountsMutation($enabled: Boolean!, $mailCredential: String) {
    SpaceSetAccounts(enabled: $enabled, mailCredential: $mailCredential) {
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

export default SpaceSetAccountsMutation;
