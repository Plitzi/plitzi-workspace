import useValueMemo from '@plitzi/plitzi-ui/hooks/useValueMemo';
import { use, useCallback, useEffect, useRef, useState } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import QueueHealthContext from '@pmodules/Queue/QueueHealthContext';

import { subjectKey, subjectVariables } from './helpers';

import type { TestedSubject } from './helpers';
import type { TestsStanding, TestsStandingAnswer } from '@plitzi/sdk-shared/spaceTests';

export type TestsStandingRead = {
  /** None while it is asked, or when the platform could not say: it holds back what it must all the same. */
  standing?: TestsStanding;
  /** The domains that show a new version of the subject's environment as it is saved. */
  followers: string[];
  asking: boolean;
  /** Reads them again: after a refusal, or a change of what they are asked of. */
  refresh: () => void;
  /** Has them played once more. */
  playAgain: () => void;
};

/** A play heard of no more for this long is asked about: its server went away, or this tab missed its last word. */
const QUIET_MS = 30_000;

/**
 * How the space's tests stand against what is about to go out — played there by the platform when they were not —, then
 * live as they are played (`SPACE_TESTS_STANDING`). Nothing is asked with no subject.
 *
 * @param turn Changes when the subject's content did, under the same name: a branch edited, the draft moved on.
 */
const useTestsStanding = (asked: TestedSubject | undefined, turn = 0): TestsStandingRead => {
  const { mutate, subscriptionManager } = useBuilderNetwork();
  const { whenSaved } = use(QueueHealthContext);
  // Every render may build it anew: the same one keeps its answer.
  const subject = useValueMemo(asked, 'soft');
  const key = subjectKey(subject);
  const [request, setRequest] = useState({ again: false, count: 0 });
  const [answered, setAnswered] = useState<{ key: string; answer?: TestsStandingAnswer }>();
  // What was heard since the last question, by print: newer than an answer still on its way.
  const heard = useRef(new Map<string, TestsStanding>());

  useEffect(
    () =>
      subscriptionManager.subscribe('SPACE_TESTS_STANDING', ({ print, standing }) => {
        heard.current.set(print, standing);
        setAnswered(current =>
          current?.answer?.print === print ? { ...current, answer: { ...current.answer, standing } } : current
        );
      }),
    [subscriptionManager]
  );

  useEffect(() => {
    if (!subject || key === undefined) {
      return undefined;
    }

    let live = true;
    const ask = async () => {
      // An edit still on its way is not in the draft yet: tests played now would be played on what goes out no more.
      if ('draft' in subject) {
        await whenSaved();
      }

      heard.current.clear();
      const { result } = await mutate(
        'SpaceTestsStanding',
        { ...subjectVariables(subject), ...(request.again ? { again: true } : {}) },
        true
      );
      if (live) {
        setAnswered({
          key,
          ...(result ? { answer: { ...result, standing: heard.current.get(result.print) ?? result.standing } } : {})
        });
      }
    };

    void ask();

    return () => {
      live = false;
    };
  }, [key, mutate, request, subject, turn, whenSaved]);

  const refresh = useCallback(() => setRequest(({ count }) => ({ again: false, count: count + 1 })), []);
  const playAgain = useCallback(() => setRequest(({ count }) => ({ again: true, count: count + 1 })), []);

  const asking = key !== undefined && answered?.key !== key;
  const answer = key === undefined || asking ? undefined : answered?.answer;
  const standing = answer?.standing;

  useEffect(() => {
    if (standing?.state !== 'playing') {
      return undefined;
    }

    const quiet = setTimeout(refresh, QUIET_MS);

    return () => clearTimeout(quiet);
  }, [refresh, standing]);

  return { followers: answer?.followers ?? [], asking, refresh, playAgain, ...(standing ? { standing } : {}) };
};

export default useTestsStanding;
