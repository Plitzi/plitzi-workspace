import { use, useCallback } from 'react';

import QueueHealthContext, { NOT_SAVED_YET } from '@pmodules/Queue/QueueHealthContext';
import { issuesFromError, PUBLISH_REFUSED } from '@pmodules/Space/helpers/spaceIssues';

import { errorOf, isPublished, reasonVariables } from './helpers';

import type { Environment } from '@plitzi/sdk-shared';
import type useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import type useShowSpaceIssues from '@pmodules/Space/hooks/useShowSpaceIssues';
import type useSpaceIssues from '@pmodules/Space/hooks/useSpaceIssues';

export type KeepLatestOptions = {
  environment: Environment;
  /** What the version holds, as the person wrote it. */
  description: string;
  /** Why it is kept, as the person wrote it: with the version, in the Activity. */
  reason: string;
  /** Why it is kept with the space's tests not passing, where a domain shows it as it is kept. */
  despiteTests: { despiteTests?: string };
  /** What the sheet reads the space through, handed down rather than asked for again. */
  mutate: ReturnType<typeof useBuilderNetwork>['mutate'];
  refreshIssues: ReturnType<typeof useSpaceIssues>['refresh'];
  showSpaceIssues: ReturnType<typeof useShowSpaceIssues>;
  /** What is read again once the version is kept: each environment's latest, and its versions. */
  refreshKept: () => Promise<unknown>;
  onFailure: (message: string) => void;
};

/**
 * The latest changes kept as a version, as Snapshot keeps them — refused, as Snapshot is, while the space has errors:
 * their list is shown instead. Its revision, or nothing when it was not kept.
 */
const useKeepLatest = ({
  environment,
  description,
  reason,
  despiteTests,
  mutate,
  refreshIssues,
  showSpaceIssues,
  refreshKept,
  onFailure
}: KeepLatestOptions) => {
  const { whenSaved } = use(QueueHealthContext);

  return useCallback(async (): Promise<number | undefined> => {
    if (!isPublished(environment)) {
      return undefined;
    }

    // An edit still on its way is not in the draft yet, nor in the version made of it.
    if (!(await whenSaved())) {
      onFailure(NOT_SAVED_YET);

      return undefined;
    }

    const issues = await refreshIssues();
    if (issues && issues.errors.length > 0) {
      await showSpaceIssues(issues, PUBLISH_REFUSED);

      return undefined;
    }

    const kept = await mutate(
      'SpacePublish',
      {
        environment,
        description: description.trim() || 'Published from the builder',
        ...reasonVariables(reason),
        ...despiteTests
      },
      true
    );
    const refused = issuesFromError(kept.error);
    if (refused) {
      await showSpaceIssues({ errors: refused, warnings: [], suggestions: [] }, PUBLISH_REFUSED);

      return undefined;
    }

    if (!kept.result) {
      onFailure(errorOf(kept.error, 'Your changes could not be saved as a version.'));

      return undefined;
    }

    await refreshKept();

    return kept.result.revision;
  }, [
    description,
    despiteTests,
    environment,
    mutate,
    onFailure,
    reason,
    refreshIssues,
    refreshKept,
    showSpaceIssues,
    whenSaved
  ]);
};

export default useKeepLatest;
