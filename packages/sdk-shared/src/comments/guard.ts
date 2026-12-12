import { isCommentStatus, isCommentVisibility } from './types';
import { isRecord } from '../helpers/isRecord';

import type { ReviewThread } from './review';
import type { CommentPerson, CommentThread } from './types';

/**
 * Whether a reply is a comment thread — what a client checks the platform's answer against before reading it, an
 * answer from a server of another version included.
 */
export const isCommentThread = (value: unknown): value is CommentThread =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.elementId === 'string' &&
  isCommentStatus(value.status) &&
  isCommentVisibility(value.visibility) &&
  isRecord(value.context) &&
  Array.isArray(value.messages) &&
  value.messages.every(message => isRecord(message) && typeof message.body === 'string' && isRecord(message.author));

/** Whether a reply is a person of the space, as a comment names them. */
export const isCommentPerson = (value: unknown): value is CommentPerson =>
  isRecord(value) && typeof value.userId === 'number' && typeof value.name === 'string';

/** Whether a reply is a thread as a review link's guest reads it: what the overlay checks the link's answers against. */
export const isReviewThread = (value: unknown): value is ReviewThread =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.elementId === 'string' &&
  typeof value.pageId === 'string' &&
  (value.status === 'open' || value.status === 'resolved') &&
  typeof value.createdAt === 'number' &&
  Array.isArray(value.messages) &&
  value.messages.every(
    message =>
      isRecord(message) &&
      typeof message.id === 'string' &&
      typeof message.author === 'string' &&
      typeof message.body === 'string' &&
      typeof message.at === 'number'
  );
