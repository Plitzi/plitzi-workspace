import type { SpaceDataKeyExport } from '../../../../../../types';

export type TSpaceExportDataKeyMutation = SpaceDataKeyExport;

const SpaceExportDataKeyMutation = /* GraphQL */ `
  mutation SpaceExportDataKeyMutation {
    SpaceExportDataKey {
      key
      algorithm
      opensWith
      sealedIn
    }
  }
`;

export default SpaceExportDataKeyMutation;
