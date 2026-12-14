import { SPACE_ACTIVITY_KINDS } from './types';
import { isRecord } from '../helpers/isRecord';

import type { SpaceActivity, SpaceActivityKind, SpaceActivityPage } from './types';

/** Whether a reader's word names a kind of activity: what a filter's `kinds` is checked against before it is read. */
export const isSpaceActivityKind = (value: unknown): value is SpaceActivityKind =>
  SPACE_ACTIVITY_KINDS.some(kind => kind === value);

const isActivity = (value: unknown): value is SpaceActivity => {
  if (!isRecord(value) || typeof value.at !== 'number') {
    return false;
  }

  switch (value.kind) {
    case 'change':
      return (
        typeof value.seq === 'number' &&
        typeof value.summary === 'string' &&
        typeof value.origin === 'string' &&
        isRecord(value.author) &&
        Array.isArray(value.touched)
      );
    case 'publish':
      return typeof value.message === 'string' && isRecord(value.author);
    case 'action':
      return typeof value.actionId === 'string' && typeof value.status === 'string';
    case 'access':
      return typeof value.message === 'string' && typeof value.action === 'string' && isRecord(value.author);
    case 'comment':
      return typeof value.message === 'string' && typeof value.threadId === 'string' && isRecord(value.author);
    case 'branch':
      return typeof value.message === 'string' && typeof value.branch === 'string' && isRecord(value.author);
    case 'review':
      return typeof value.message === 'string' && typeof value.reviewId === 'string' && isRecord(value.author);
    case 'sketch':
      return typeof value.message === 'string' && typeof value.sketchId === 'string' && isRecord(value.author);
    default:
      return false;
  }
};

/**
 * Whether a reply is a page of activity — what a client checks the platform's answer against before reading it, an
 * answer from a server of another version included.
 */
export const isSpaceActivityPage = (value: unknown): value is SpaceActivityPage =>
  isRecord(value) &&
  Array.isArray(value.activity) &&
  value.activity.every(isActivity) &&
  typeof value.cursor === 'string' &&
  typeof value.more === 'boolean' &&
  typeof value.waitedMs === 'number' &&
  typeof value.skippedMine === 'number';
