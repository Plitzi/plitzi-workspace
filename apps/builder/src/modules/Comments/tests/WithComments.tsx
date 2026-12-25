import { vi } from 'vitest';

import CommentsContext from '../CommentsContext';

import type { CommentsContextValue } from '../CommentsContext';
import type { ReactNode } from 'react';

export type WithCommentsProps = { value: Partial<CommentsContextValue>; children: ReactNode };

/** One part of the comments drawn alone, over the values it reads: the rest is what a space with none answers. */
const WithComments = ({ value, children }: WithCommentsProps) => {
  const none = {
    threads: [],
    people: [],
    links: [],
    linksFailed: false,
    pinsMode: 'all',
    pinsQuiet: 'twoWeeks',
    settings: { deleteAfterDays: 30 },
    writable: true,
    canModerate: true,
    refreshLinks: vi.fn()
  };

  // A part reads a few of the context's keys; the ones a test leaves out are never reached.
  return <CommentsContext value={{ ...none, ...value } as unknown as CommentsContextValue}>{children}</CommentsContext>;
};

export default WithComments;
