import { useCallback } from 'react';

import RowAction from '@pmodules/App/components/RowAction';

export type RedirectRowProps = {
  index: number;
  from: string;
  /** Where it goes, in words. */
  to: string;
  permanent: boolean;
  /** Why it does not do what it says. */
  problem?: string | undefined;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
};

/** One redirect of the list: from where, to where, how — and what keeps it from working. */
const RedirectRow = ({ index, from, to, permanent, problem, onEdit, onRemove }: RedirectRowProps) => {
  const handleEdit = useCallback(() => onEdit(index), [index, onEdit]);

  const handleRemove = useCallback(() => onRemove(index), [index, onRemove]);

  return (
    <li className="flex items-start gap-3 px-5 py-3">
      <div className="flex min-w-0 grow flex-col gap-1">
        <span className="text-ui-fg text-sm font-medium break-all">{from}</span>
        <span className="text-ui-fg-muted flex min-w-0 items-baseline gap-2 text-xs">
          <i className="fa-solid fa-arrow-right text-ui-fg-subtle text-[11px]" aria-hidden />
          <span className="sr-only">goes to</span>
          <span className="break-all">{to}</span>
        </span>
        {problem !== undefined && (
          <span className="text-xs leading-relaxed text-amber-700 dark:text-amber-400">
            <i className="fa-solid fa-triangle-exclamation mr-1.5" aria-hidden />
            {problem}
          </span>
        )}
      </div>
      <span className="text-ui-fg-subtle shrink-0 pt-0.5 text-xs">
        {permanent ? 'Permanent (301)' : 'Temporary (302)'}
      </span>
      <div className="flex shrink-0 items-center">
        <RowAction icon="fa-solid fa-pen" title={`Edit the redirect from ${from}`} onClick={handleEdit} />
        <RowAction
          icon="fa-regular fa-trash-can"
          title={`Remove the redirect from ${from}`}
          danger
          onClick={handleRemove}
        />
      </div>
    </li>
  );
};

export default RedirectRow;
