import chalk from 'chalk';

import { isCommentPending, isCommentPerson, isCommentThread } from '@plitzi/sdk-shared/comments';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { authorizedRequest } from '../../account/session';
import { connectToSpace } from '../account/account';
import { fail } from '../shared/terminal';

import type { Connection } from '../../account/connection';
import type { AccountOptions } from '../account/account';
import type { CommentStatus, CommentThread } from '@plitzi/sdk-shared/comments';

/**
 * `plitzi space comments` and `plitzi space comment`: the feedback people left on the space, pinned to its elements —
 * read, answered, taken on, marked addressed, resolved or reopened, as the person signed in. What an agent works from
 * when it attends a space's comments without the MCP.
 *
 *   plitzi space comments                       # the threads waiting
 *   plitzi space comments --mine                # …assigned to you, or naming you
 *   plitzi space comment <thread> --reply "Warmed the hero" --addressed
 *   plitzi space comment <thread> --assign bruno
 */

export interface CommentsOptions extends AccountOptions {
  /** Every thread, the resolved ones too. */
  all?: boolean;
  element?: string;
  /** Only the threads assigned to you, or naming you. */
  mine?: boolean;
  json?: boolean;
}

export interface CommentOptions extends AccountOptions {
  reply?: string;
  /** The reply an internal note: on a thread shared with a client, read by the team alone. */
  internal?: boolean;
  claim?: boolean;
  addressed?: boolean;
  resolve?: boolean;
  reopen?: boolean;
  /** Who to give the thread to: a name, or `me`. */
  assign?: string;
  unassign?: boolean;
  json?: boolean;
}

/** The threads waiting on someone: every status but resolved. */
const WAITING: CommentStatus[] = ['open', 'in-progress', 'addressed'];

/** The platform's own words for a refusal, when it said one. */
const saidIn = (data: unknown): string | undefined =>
  isRecord(data) && typeof data.error === 'string' ? data.error : undefined;

/** A thread as lines a person scans: its status, element, id and who it is assigned to, then who said what. */
export const threadText = (thread: CommentThread): string[] => [
  `${chalk.bold(thread.status)}  “${thread.elementId}” on ${thread.pageId}  ${chalk.dim(`#${thread.id}`)}` +
    (thread.assignee ? `  ${chalk.cyan(`→ @${thread.assignee.name}`)}` : '') +
    (thread.visibility === 'shared' ? `  ${chalk.dim('shared with the client')}` : '') +
    (thread.approval === 'pending' ? `  ${chalk.yellow('a guest wrote here: approve it in the builder')}` : '') +
    (thread.changesSince ? `  ${chalk.yellow(`its element changed since (${String(thread.changesSince)})`)}` : ''),
  ...thread.messages.map(message => {
    const who = message.client
      ? `${message.client} for ${message.author.name || 'a member'}`
      : message.guest
        ? `${message.author.name || 'a guest'} (guest)`
        : message.author.name || 'someone';

    return `  ${chalk.dim(`${who}${message.internal ? ' (internal)' : ''}:`)} ${message.body}`;
  })
];

export const comments = async (options: CommentsOptions): Promise<void> => {
  const connection = await connectToSpace(options, 'to read the comments of');
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const query = new URLSearchParams({
    ...(options.all ? {} : { statuses: WAITING.join(',') }),
    ...(options.element ? { elementId: options.element } : {}),
    ...(options.mine ? { mine: 'true' } : {})
  });
  const answered = await authorizedRequest<unknown>(
    connection,
    `/spaces/${String(space.id)}/comments${query.size > 0 ? `?${query.toString()}` : ''}`
  );
  if (!answered.ok) {
    fail('refused-by-platform', answered.error);

    return;
  }

  const { reply } = answered.value;
  const threads = isRecord(reply.data) && Array.isArray(reply.data.threads) ? reply.data.threads : undefined;
  if (reply.status !== 200 || !threads?.every(isCommentThread)) {
    fail(
      'refused-by-platform',
      saidIn(reply.data) ??
        (reply.status === 404
          ? 'The platform keeps no comments for its spaces (404): it is older than this CLI.'
          : `The platform answered ${String(reply.status)} with no comments.`)
    );

    return;
  }

  if (options.json) {
    console.log(JSON.stringify({ threads }));

    return;
  }

  if (threads.length === 0) {
    console.log(
      chalk.dim(
        options.mine
          ? `Nothing for you on ${space.name}.`
          : options.all
            ? `No comments on ${space.name}.`
            : `Nothing waiting on ${space.name}.`
      )
    );

    return;
  }

  console.log(threads.flatMap(threadText).join('\n'));
  const waiting = threads.filter(thread => isCommentPending(thread.status)).length;
  console.log(
    chalk.dim(`${String(waiting)} waiting. Answer one: plitzi space comment <thread> --reply "…" --addressed`)
  );
};

/**
 * The member an assignment names — a handle of the space's people, without case, or `me` — read off the platform's
 * list; undefined, said, when it names nobody there.
 */
const personNamed = async (connection: Connection, spaceId: number, named: string): Promise<number | undefined> => {
  const answered = await authorizedRequest<unknown>(connection, `/spaces/${String(spaceId)}/comments?statuses=open`);
  if (!answered.ok) {
    fail('refused-by-platform', answered.error);

    return undefined;
  }

  const { data } = answered.value.reply;
  const people = isRecord(data) && Array.isArray(data.people) ? data.people.filter(isCommentPerson) : [];
  const handle = named.replace(/^@/, '').toLowerCase();
  if (handle === 'me') {
    const viewerId = isRecord(data) && typeof data.viewerId === 'number' ? data.viewerId : undefined;
    if (viewerId === undefined) {
      fail('refused-by-platform', 'The platform did not say who you are: assign the thread by name.');
    }

    return viewerId;
  }

  const person = people.find(each => each.name.toLowerCase() === handle);
  if (!person) {
    fail(
      'bad-value',
      `${named} does not reach this space: assign it to one of ${people.map(each => each.name).join(', ')}.`
    );
  }

  return person?.userId;
};

/** What the flags ask of the thread, in the order it is done: the reply first, then the status. */
const statusAsked = (options: CommentOptions): CommentStatus[] =>
  [
    options.claim ? ('in-progress' as const) : undefined,
    options.addressed ? ('addressed' as const) : undefined,
    options.resolve ? ('resolved' as const) : undefined,
    options.reopen ? ('open' as const) : undefined
  ].filter((status): status is CommentStatus => status !== undefined);

export const comment = async (threadId: string, options: CommentOptions): Promise<void> => {
  const statuses = statusAsked(options);
  if (statuses.length > 1) {
    fail('wrong-options', 'One status at a time: --claim, --addressed, --resolve or --reopen.');

    return;
  }

  if (options.internal && !options.reply) {
    fail('wrong-options', '--internal makes the reply an internal note: give it with --reply "…".');
  }

  if (options.assign && options.unassign) {
    fail('wrong-options', 'Assign the thread or unassign it, not both.');

    return;
  }

  const assigning = Boolean(options.assign ?? options.unassign);
  if (!options.reply && statuses.length === 0 && !assigning) {
    fail(
      'wrong-options',
      'Say what to do with the thread: --reply "…", --claim, --addressed, --resolve, --reopen, --assign <name> or --unassign.'
    );

    return;
  }

  const connection = await connectToSpace(options, 'to answer a comment on');
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const assignee = options.assign ? await personNamed(connection, space.id, options.assign) : null;
  if (assignee === undefined) {
    return;
  }

  const base = `/spaces/${String(space.id)}/comments/${encodeURIComponent(threadId)}`;
  const writes = [
    ...(options.reply
      ? [
          {
            path: `${base}/replies`,
            method: 'POST',
            body: { body: options.reply, ...(options.internal ? { internal: true } : {}) }
          }
        ]
      : []),
    ...statuses.map(status => ({ path: `${base}/status`, method: 'PUT', body: { status } })),
    ...(assigning ? [{ path: `${base}/assignee`, method: 'PUT', body: { userId: assignee } }] : [])
  ];
  let thread: CommentThread | undefined;
  for (const write of writes) {
    const answered = await authorizedRequest<unknown>(connection, write.path, {
      method: write.method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(write.body)
    });
    if (!answered.ok) {
      fail('refused-by-platform', answered.error);

      return;
    }

    const { reply } = answered.value;
    const answer = isRecord(reply.data) ? reply.data.thread : undefined;
    if (reply.status !== 200 || !isCommentThread(answer)) {
      fail('refused-by-platform', saidIn(reply.data) ?? `The platform answered ${String(reply.status)}.`);

      return;
    }

    const unmatched = isRecord(reply.data) && Array.isArray(reply.data.unmatched) ? reply.data.unmatched : [];
    if (unmatched.length > 0) {
      console.error(
        chalk.yellow(
          `Nobody here is ${unmatched.join(', ')}: left as words. plitzi space comments --json lists people.`
        )
      );
    }

    thread = answer;
  }

  if (!thread) {
    return;
  }

  console.log(options.json ? JSON.stringify({ thread }) : threadText(thread).join('\n'));
};
