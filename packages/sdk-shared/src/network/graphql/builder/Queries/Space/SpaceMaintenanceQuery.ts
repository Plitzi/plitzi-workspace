/** An environment of a space, with its maintenance when it is under one — never the link's token. */
export type TSpaceMaintenanceEntry = {
  environment: string;
  since: string | null;
  until: string | null;
  message: string | null;
  by: string | null;
};

export type TSpaceMaintenanceQuery = { SpaceMaintenance: TSpaceMaintenanceEntry[] };

/** Every environment of the space, each with its maintenance when it is under one. */
const SpaceMaintenanceQuery = /* GraphQL */ `
  query SpaceMaintenanceQuery {
    SpaceMaintenance {
      environment
      since
      until
      message
      by
    }
  }
`;

export default SpaceMaintenanceQuery;
