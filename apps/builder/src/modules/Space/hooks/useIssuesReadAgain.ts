import { use, useCallback, useEffect, useRef } from 'react';

import useActivityAdded from '@pmodules/Network/hooks/useActivityAdded';
import QueueStatusContext from '@pmodules/Queue/QueueStatusContext';

import useSpaceIssues from './useSpaceIssues';

import type { SpaceActivityKind } from '@plitzi/sdk-shared/activity';

/**
 * How long the save queue stays drained before the list is asked for again. While someone edits, it drains after every
 * change, and each answer is the whole space read by the linter on the server: asked each time, a big space's checks
 * queued behind its own saves.
 */
export const QUIET_MS = 1500;

/** What is written on the space, by anyone: its pages, and what they read — its data, its connectors. */
const WRITTEN: readonly SpaceActivityKind[] = ['change'];

/** The draft's own place in the activity: a branch's changes are not in what is read here. */
const DRAFT = 'main';

/**
 * Reads the space's issues again when what they are about changed, mounted once for the whole builder: the save queue
 * drained — the server can only read what it holds, and the builder's own schema is ahead of it while anything is
 * queued — or something was written outside it, by an agent, by somebody else or in the Server panel. Both wait for the
 * same quiet moment, so an edit that does both is read once.
 */
const useIssuesReadAgain = (): void => {
  const processing = use(QueueStatusContext);
  const { refresh } = useSpaceIssues();
  const wasProcessing = useRef(processing);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const readSoon = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void refresh(), QUIET_MS);
  }, [refresh]);

  useEffect(() => {
    const drained = wasProcessing.current && !processing;
    wasProcessing.current = processing;
    // Another save before the moment is up cancels it: the list is asked for once the editing pauses.
    if (processing) {
      clearTimeout(timer.current);
    }

    if (drained) {
      readSoon();
    }
  }, [processing, readSoon]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleAdded = useCallback(
    (places: string[]) => {
      if (places.includes(DRAFT)) {
        readSoon();
      }
    },
    [readSoon]
  );

  useActivityAdded(WRITTEN, handleAdded);
};

export default useIssuesReadAgain;
