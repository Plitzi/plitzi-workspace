import { Fragment } from 'react';

import { SPACE_NAME } from '../../agentSteps';

export type SpaceNamedProps = { words: string; name: string };

/** Words that name the space, its name set apart: which one the agent is let into is what must not be got wrong. */
const SpaceNamed = ({ words, name }: SpaceNamedProps) =>
  words.split(SPACE_NAME).map((part, index) => (
    // The parts of one fixed sentence: none is ever added, removed or moved.
    <Fragment key={index}>
      {index > 0 && (
        <strong className="text-primary-700 dark:text-primary-300 font-semibold break-words">{name}</strong>
      )}
      {part}
    </Fragment>
  ));

export default SpaceNamed;
