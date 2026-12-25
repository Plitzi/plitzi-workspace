import type { CommentStatus, CommentThread } from '@plitzi/sdk-shared/comments';

const threadOf = (id: string, status: CommentStatus, extra: Partial<CommentThread> = {}): CommentThread => ({
  id,
  elementId: 'hero',
  pageId: 'home',
  context: { breakpoint: 'desktop' },
  status,
  messages: [{ id: `${id}-1`, author: { userId: 7, name: 'Ana' }, at: 1, body: `Note ${id}` }],
  createdAt: 1,
  updatedAt: 1,
  visibility: 'team',
  ...extra
});

export default threadOf;
