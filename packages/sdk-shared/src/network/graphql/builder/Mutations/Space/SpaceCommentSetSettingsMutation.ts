import type { CommentSettings } from '../../../../../comments/types';

export type TSpaceCommentSetSettingsMutation = CommentSettings;

/** A space's comment settings: how long a thread done with is kept untouched before it is deleted. */
const SpaceCommentSetSettingsMutation = /* GraphQL */ `
  mutation SpaceCommentSetSettingsMutation($deleteAfterDays: Int!) {
    SpaceCommentSetSettings(deleteAfterDays: $deleteAfterDays) {
      deleteAfterDays
    }
  }
`;

export default SpaceCommentSetSettingsMutation;
