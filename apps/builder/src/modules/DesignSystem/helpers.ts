import type { CommentPerson } from '@plitzi/sdk-shared/comments';

/** The most leads a change request names: enough to reach someone, never a crowd. */
const NAMED_MOST = 5;

/** A change request to the design system, as a comment: its leads mentioned, what it is about, and what should change. */
export const changeRequestBody = (editors: readonly CommentPerson[], what: string, asked: string): string => {
  const named = editors.slice(0, NAMED_MOST).map(person => `@${person.name}`);

  return `${named.length > 0 ? `${named.join(' ')} ` : ''}A change to the design system's ${what}: ${asked.trim()}`;
};
