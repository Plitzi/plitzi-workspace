import clsx from 'clsx';

import { initialOf } from '../../helpers';

import type { CommentMessage } from '@plitzi/sdk-shared/comments';

export type WriterMarkProps = {
  message: Pick<CommentMessage, 'author' | 'client' | 'guest'>;
  size?: 'sm' | 'md';
};

/** Who wrote a message, at a glance: a person's initial, an agent's robot, a guest's silhouette. */
const WriterMark = ({ message, size = 'md' }: WriterMarkProps) => (
  <span
    aria-hidden
    className={clsx('flex shrink-0 items-center justify-center rounded-full font-semibold select-none', {
      'size-5 text-[9px]': size === 'sm',
      'size-6 text-[10px]': size === 'md',
      'bg-primary-100 text-primary-700 dark:bg-primary-400/20 dark:text-primary-200': !message.client && !message.guest,
      'bg-sky-100 text-sky-700 dark:bg-sky-400/20 dark:text-sky-200': Boolean(message.client),
      'bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200': !message.client && Boolean(message.guest)
    })}
  >
    {message.client && <i className="fa-solid fa-robot" />}
    {!message.client && message.guest && <i className="fa-solid fa-user" />}
    {!message.client && !message.guest && initialOf(message.author.name)}
  </span>
);

export default WriterMark;
