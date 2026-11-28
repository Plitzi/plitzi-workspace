import type { SpaceTenancy } from '../../../../../../types';

export type TSpaceSetAccountsMutation = SpaceTenancy;

const SpaceSetAccountsMutation = /* GraphQL */ `
  mutation SpaceSetAccountsMutation($enabled: Boolean!, $mailCredential: String, $store: String, $credential: String) {
    SpaceSetAccounts(enabled: $enabled, mailCredential: $mailCredential, store: $store, credential: $credential) {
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

export default SpaceSetAccountsMutation;
