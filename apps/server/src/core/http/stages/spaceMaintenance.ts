import { createSpaceMaintenanceStage } from '@plitzi/sdk-kernel/maintenance';

import type { SSRContext } from '../pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';

/**
 * A space's environment under maintenance (`SSRSpaceDeployment.maintenance`), once the host is resolved: every call is
 * answered 503, and every page — its visitors' and its own people's — is the space's maintenance page, drawn at that
 * address with a 503 (`prepareRender`), or the server's where it has none. Only an author's preview draws its pages.
 */
export const spaceMaintenanceStage: Stage<SSRContext> = createSpaceMaintenanceStage({ pages: true });
