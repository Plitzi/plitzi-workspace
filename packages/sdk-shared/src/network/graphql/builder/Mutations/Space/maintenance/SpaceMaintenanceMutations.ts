import type { TSpaceMaintenanceEntry } from '../../../Queries/Space/SpaceMaintenanceQuery';

/** An environment put under maintenance: its maintenance, and the link that lets someone through — said this once. */
export type TSpaceMaintenanceBeginMutation = TSpaceMaintenanceEntry & { link: string | null; token: string | null };

/** An environment opened again. */
export type TSpaceMaintenanceEndMutation = { environment: string };

/**
 * Puts an environment of the space under maintenance: its visitors drawn its maintenance page, nothing of it run.
 * Refused unless the version the environment shows its visitors has its maintenance page.
 */
export const SpaceMaintenanceBeginMutation = /* GraphQL */ `
  mutation SpaceMaintenanceBeginMutation($environment: String!, $message: String, $until: String) {
    SpaceMaintenanceBegin(environment: $environment, message: $message, until: $until) {
      environment
      since
      until
      message
      by
      link
      token
    }
  }
`;

/** Opens an environment of the space again. */
export const SpaceMaintenanceEndMutation = /* GraphQL */ `
  mutation SpaceMaintenanceEndMutation($environment: String!) {
    SpaceMaintenanceEnd(environment: $environment) {
      environment
    }
  }
`;
