import { use } from 'react';

import TestStudioContext from '../../studio/TestStudioContext';
import PlayingAll from '../PlayingAll';
import TestList from '../TestList';
import TestView from '../TestView';

import type { TestListProps } from '../TestList';

export type TestsAreaProps = TestListProps & { externalStyle: string };

/**
 * The space's tests: the list, the one open beside the page it is played on, or all of them as they are played in turn.
 */
const TestsArea = ({ externalStyle, ...list }: TestsAreaProps) => {
  const { flow, playingAll } = use(TestStudioContext);
  if (playingAll) {
    return <PlayingAll externalStyle={externalStyle} />;
  }

  return flow ? <TestView externalStyle={externalStyle} problems={list.problems} /> : <TestList {...list} />;
};

export default TestsArea;
