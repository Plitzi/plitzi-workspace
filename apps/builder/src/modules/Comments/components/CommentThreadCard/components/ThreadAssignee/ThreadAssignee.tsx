import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback } from 'react';

import CommentsContext from '../../../../CommentsContext';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadAssigneeProps = { thread: CommentThread };

/** Who is to answer a thread: anyone who reaches the space, or nobody — they hear of it by mail. */
const ThreadAssignee = ({ thread }: ThreadAssigneeProps) => {
  const { people, assign } = use(CommentsContext);
  const current = thread.assignee?.userId;
  // Someone given it who no longer reaches the space is still named, until it is given to another.
  const listed =
    thread.assignee && !people.some(person => person.userId === current) ? [thread.assignee, ...people] : people;

  const handleChange = useCallback(
    (value: string) => void assign(thread.id, value ? Number(value) : null),
    [assign, thread.id]
  );

  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="text-ui-fg-subtle shrink-0 text-[11px]" aria-hidden>
        Assigned to
      </span>
      <Select
        size="xs"
        aria-label="Assigned to"
        className="min-w-0 grow"
        title="Who is to answer it: they hear of it by mail"
        value={current === undefined ? '' : String(current)}
        onChange={handleChange}
      >
        <option value="">Nobody</option>
        {listed.map(person => (
          <option key={person.userId} value={String(person.userId)}>
            @{person.name}
          </option>
        ))}
      </Select>
    </span>
  );
};

export default ThreadAssignee;
