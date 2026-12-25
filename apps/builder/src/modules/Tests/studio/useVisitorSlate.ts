import { useMemo } from 'react';

import { useBuilderStoreGetter, useBuilderStoreSetter } from '@plitzi/sdk-shared/store';

import type { CommonState } from '@plitzi/sdk-shared';

type Runtime = NonNullable<CommonState['runtime']>;

/** What a page holds of whoever visits it: its state, each element's own — what a form was filled with — and the cookies they took. */
export type VisitorSlate = Pick<Runtime, 'state' | 'elements' | 'consent'>;

/**
 * What the canvas holds of its visitor, read, emptied and put back: a test starts as someone who was never there. With
 * the page's state emptied alone, a form kept what the test before it had typed.
 */
const useVisitorSlate = (): { read: () => VisitorSlate; wipe: () => void; put: (slate: VisitorSlate) => void } => {
  const getState = useBuilderStoreGetter('runtime.state');
  const getElements = useBuilderStoreGetter('runtime.elements');
  const getConsent = useBuilderStoreGetter('runtime.consent');
  const setStore = useBuilderStoreSetter();

  return useMemo(() => {
    const put = ({ state = {}, elements = {}, consent }: VisitorSlate): void => {
      setStore('runtime.state', state);
      setStore('runtime.elements', elements);
      setStore('runtime.consent', consent);
    };

    return {
      read: () => ({ state: getState(), elements: getElements(), consent: getConsent() }),
      wipe: () => put({}),
      put
    };
  }, [getConsent, getElements, getState, setStore]);
};

export default useVisitorSlate;
