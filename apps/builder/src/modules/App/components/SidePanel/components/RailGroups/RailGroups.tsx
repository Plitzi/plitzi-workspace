import { Fragment } from 'react';

import RailButton from '../RailButton';

import type { RailEntry } from '../../helpers';
import type { RailButtonProps } from '../RailButton';

export type RailGroupsProps = { groups: readonly (readonly RailEntry[])[]; onToggle: RailButtonProps['onToggle'] };

/** Groups of panels one under another, a line between each two. */
const RailGroups = ({ groups, onToggle }: RailGroupsProps) =>
  groups.map((group, index) => (
    <Fragment key={group[0].id}>
      {index > 0 && <span className="bg-ui-line my-1 h-px w-8 shrink-0" aria-hidden />}
      {group.map(entry => (
        <RailButton key={entry.id} {...entry} onToggle={onToggle} />
      ))}
    </Fragment>
  ));

export default RailGroups;
