import type { SpaceRuntime } from '../../../../../types';

export type TSpaceRuntimeQuery = { SpaceRuntime: SpaceRuntime };

const SpaceRuntimeQuery = /* GraphQL */ `
  query SpaceRuntimeQuery {
    SpaceRuntime {
      environments {
        environment
        revision
        digest
        status
        error
        stoppedReason
        idleStopsAt
        endpoints
        tasks
        startedAt
        size
        tooSmall {
          functions {
            name
            needsMb
          }
          roomMb
          size
        }
        waitingFor {
          reason
          since
          attempts
        }
      }
      variables
      idleMinutes
      sizes {
        name
        label
        cpu
        memory
        bought
        displayAmount
      }
    }
  }
`;

export default SpaceRuntimeQuery;
