import { use, useCallback, useState } from 'react';

import TestStudioContext from '../../studio/TestStudioContext';
import OffstageCanvas from '../OffstageCanvas';
import PlayingAll from '../PlayingAll';
import TestList from '../TestList';
import TestView from '../TestView';

import type { TestListProps } from '../TestList';

export type TestsAreaProps = Omit<TestListProps, 'expanded' | 'onExpand'> & { externalStyle: string };

/**
 * The space's tests: the list, the one open beside the page it is played on, or all of them as they are played in turn.
 * One played from its row is followed in the list. One whose steps are read while they play is still read in the list,
 * once they have.
 */
const TestsArea = ({ externalStyle, ...list }: TestsAreaProps) => {
  const { flow, suite } = use(TestStudioContext);
  const [expanded, setExpanded] = useState<string>();
  const handleExpand = useCallback((id: string) => setExpanded(current => (current === id ? undefined : id)), []);

  if (suite === 'page') {
    return <PlayingAll externalStyle={externalStyle} expanded={expanded} onExpand={handleExpand} />;
  }

  return flow ? (
    <TestView externalStyle={externalStyle} problems={list.problems} />
  ) : (
    <div className="relative isolate flex min-h-0 grow flex-col">
      {suite === 'list' && <OffstageCanvas externalStyle={externalStyle} />}
      <TestList {...list} expanded={expanded} onExpand={handleExpand} />
    </div>
  );
};

export default TestsArea;
