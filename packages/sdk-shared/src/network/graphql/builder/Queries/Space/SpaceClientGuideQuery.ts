export type TSpaceClientGuideQuery = { SpaceClientGuide: { guide: string; roles: { name: string; label: string }[] } };

/** A guide for whoever will edit the space with a role, and the roles there are to pick. */
const SpaceClientGuideQuery = /* GraphQL */ `
  query SpaceClientGuideQuery($role: String) {
    SpaceClientGuide(role: $role) {
      guide
      roles {
        name
        label
      }
    }
  }
`;

export default SpaceClientGuideQuery;
