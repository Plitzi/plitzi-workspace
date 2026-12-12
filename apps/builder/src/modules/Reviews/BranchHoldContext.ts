import { createContext } from 'react';

import type { VersionReview } from '@plitzi/sdk-shared/reviews';

/**
 * The review the branch this builder is on waits for, if any: until its reviewers decide, the branch is read only —
 * the platform refuses every write to it, and the builder offers none (`useSpaceAccess`).
 */
export type BranchHold = { review?: VersionReview };

const BranchHoldContext = createContext<BranchHold>({});

export default BranchHoldContext;
