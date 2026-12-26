import { useMemo, useState } from 'react';

import { despiteVariables, standsInTheWay } from './helpers';
import useTestsStanding from './useTestsStanding';

import type { TestedSubject } from './helpers';
import type { TestsStandingRead } from './useTestsStanding';

export type TestsGateRead = TestsStandingRead & {
  /** Why it goes on with its tests not passing, as the person writes it. */
  despite: string;
  onDespite: (why: string) => void;
  /** Nothing may go out yet: the tests are asked, are being played or do not pass, and no reason was written. */
  blocked: boolean;
  /** The reason, as the publish or the merge carries it. */
  variables: { despiteTests?: string };
};

/** What a publish or a merge waits for: how the space's tests stand against it, and the reason to go on without them. */
const useTestsGate = (subject: TestedSubject | undefined, turn?: number): TestsGateRead => {
  const read = useTestsStanding(subject, turn);
  const [despite, setDespite] = useState('');
  const { standing, asking } = read;
  const variables = useMemo(() => despiteVariables(standing, despite), [despite, standing]);

  return { ...read, despite, onDespite: setDespite, blocked: asking || standsInTheWay(standing, despite), variables };
};

export default useTestsGate;
