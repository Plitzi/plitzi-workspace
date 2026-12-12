import { useCallback } from 'react';

import { formatTime } from '@pmodules/History/helpers';

import type { ReviewLink } from '@plitzi/sdk-shared/comments';

export type ReviewLinkRowProps = { link: ReviewLink; onRevoke: (id: string) => void };

/** One review link: whom it is for, who made it and when a guest last used it — and the way to close it. */
const ReviewLinkRow = ({ link, onRevoke }: ReviewLinkRowProps) => {
  const handleRevoke = useCallback(() => onRevoke(link.id), [link.id, onRevoke]);

  return (
    <li className="flex items-baseline gap-2 px-2.5 py-2 text-xs">
      <span className="text-ui-fg min-w-0 truncate font-medium">{link.label}</span>
      <span className="text-ui-fg-subtle truncate text-[11px]">
        {link.lastUsedAt ? `used ${formatTime(link.lastUsedAt)}` : `by ${link.createdBy.name || 'someone'}`}
      </span>
      <button
        type="button"
        className="text-ui-fg-subtle ml-auto shrink-0 cursor-pointer text-[11px] hover:text-red-600 dark:hover:text-red-400"
        onClick={handleRevoke}
      >
        Revoke
      </button>
    </li>
  );
};

export default ReviewLinkRow;
