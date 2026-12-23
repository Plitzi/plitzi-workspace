import { use, useCallback, useEffect, useRef } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import QueueStatusContext from '@pmodules/Queue/QueueStatusContext';

import useSaveSpaceTests, { TESTS_VARIABLES } from './useSaveSpaceTests';

import type { SavedTests } from './useSaveSpaceTests';
import type { SpaceTests } from '@plitzi/sdk-shared';
import type { TSpaceRunE2eTestsMutation, TSpaceTests } from '@plitzi/sdk-shared/network';

/**
 * The space's tests as the saved document keeps them, and how they stand against it — what a snapshot would meet. Asked
 * again each time the save queue drains, as the issues are: an edit of the space is what makes a test pass or fail — and
 * when somebody else saves the tests: the list is stored whole, and one saved from an old list would drop theirs.
 * `save` stores the list whole and answers how it stands, or what was wrong with it.
 */
export type SpaceTestsState = {
  answer: TSpaceTests | undefined;
  isLoading: boolean;
  /** The tests could not be read, and none are known. */
  failed: boolean;
  refresh: () => Promise<unknown>;
  save: (tests: SpaceTests) => Promise<SavedTests>;
  /** The e2e tests played now on the saved draft, by the server: each as it went, or why none was run. */
  runE2e: () => Promise<TSpaceRunE2eTestsMutation | { notRun: string; results: [] }>;
};

const useSpaceTests = (): SpaceTestsState => {
  const processing = use(QueueStatusContext);
  const { mutate: mutateNetwork, subscriptionManager } = useBuilderNetwork();
  const { data, error, isLoading, mutate } = useGraphQL('SpaceTests', undefined, TESTS_VARIABLES, {
    revalidateOnFocus: false
  });
  const wasProcessing = useRef(processing);

  // Asked again each time the view opens: the studio beside the canvas saves tests while it is closed.
  useEffect(() => {
    void mutate();
  }, [mutate]);

  useEffect(() => {
    if (wasProcessing.current && !processing) {
      void mutate();
    }

    wasProcessing.current = processing;
  }, [processing, mutate]);

  useEffect(
    () => subscriptionManager.subscribe('SPACE_UPDATE_TESTS', () => void mutate()),
    [mutate, subscriptionManager]
  );

  const store = useSaveSpaceTests();
  const save = useCallback(
    async (tests: SpaceTests): Promise<SavedTests> => {
      const saved = await store(tests);
      if (saved.ok) {
        await mutate();
      }

      return saved;
    },
    [mutate, store]
  );

  const runE2e = useCallback(async () => {
    const response = await mutateNetwork('SpaceRunE2eTests', {});
    if (!response.success || !response.result) {
      const problem = response.error instanceof Error ? response.error.message : response.error;

      return { notRun: problem || 'The journeys could not be run.', results: [] as [] };
    }

    return response.result;
  }, [mutateNetwork]);

  const refresh = useCallback(() => mutate(), [mutate]);

  return {
    answer: data?.SpaceTests ?? undefined,
    isLoading,
    failed: error !== undefined && !data,
    refresh,
    save,
    runE2e
  };
};

export default useSpaceTests;
