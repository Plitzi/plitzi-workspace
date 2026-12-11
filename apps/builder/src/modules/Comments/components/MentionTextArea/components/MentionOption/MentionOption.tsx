import clsx from 'clsx';
import { useCallback } from 'react';

import type { CommentPerson } from '@plitzi/sdk-shared/comments';
import type { MouseEvent } from 'react';

export type MentionOptionProps = {
  id: string;
  person: CommentPerson;
  active: boolean;
  onPick: (person: CommentPerson) => void;
};

/** One person a name being written may be: picked with a click, or with Enter while it is the active one. */
const MentionOption = ({ id, person, active, onPick }: MentionOptionProps) => {
  // Picked as the press starts: the text area keeps the focus, and the caret where the name goes.
  const handleMouseDown = useCallback(
    (e: MouseEvent<HTMLLIElement>) => {
      e.preventDefault();
      onPick(person);
    },
    [onPick, person]
  );

  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      className={clsx('text-ui-fg cursor-pointer truncate px-2 py-1 text-xs', {
        'bg-ui-active': active,
        'hover:bg-ui-hover': !active
      })}
      onMouseDown={handleMouseDown}
    >
      @{person.name}
    </li>
  );
};

export default MentionOption;
