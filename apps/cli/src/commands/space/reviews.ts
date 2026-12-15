import fs from 'node:fs/promises';

import chalk from 'chalk';

import { notesWriterOf } from '@plitzi/sdk-shared/handover';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { authorizedRequest } from '../../account/session';
import { connectToSpace } from '../account/account';
import { fail } from '../shared/terminal';

import type { AccountOptions } from '../account/account';
import type { DeliveryNotes, SpaceDelivery } from '@plitzi/sdk-shared/handover';
import type { ReviewRead } from '@plitzi/sdk-shared/reviews';

/**
 * `plitzi space reviews`, `plitzi space review` and `plitzi space delivery-notes`: the space's reviews read and asked
 * for, and a snapshot's delivery notes read and written — as the person signed in. What an agent asks and writes
 * without the MCP. Never a verdict, never a delivery: approving a version and marking it delivered are a person's, in
 * the builder.
 *
 *   plitzi space reviews --status changes-requested
 *   plitzi space review production --reviewer ana --note "The spring menu is in"
 *   plitzi space review --branch spring-menu --reviewer ana
 *   plitzi space delivery-notes production 4                  # the notes its delivery starts from
 *   plitzi space delivery-notes production 4 --write notes.md # written for whoever delivers it
 */

export interface ReviewsOptions extends AccountOptions {
  status?: string;
  environment?: string;
  /** A branch of the draft, by name: its reviews alone. */
  branch?: string;
  json?: boolean;
}

export interface ReviewOptions extends AccountOptions {
  /** A branch of the draft, by name, as it is now: what to review instead of a snapshot. */
  branch?: string;
  revision?: number;
  reviewer?: string[];
  note?: string;
  json?: boolean;
}

export interface DeliveryNotesOptions extends AccountOptions {
  /** A file holding the notes to write, whole. */
  write?: string;
  json?: boolean;
}

/** The platform's own words for a refusal, when it said one. */
const saidIn = (data: unknown): string | undefined =>
  isRecord(data) && typeof data.error === 'string'
    ? data.error
    : isRecord(data) && typeof data.reason === 'string'
      ? data.reason
      : undefined;

const isReview = (value: unknown): value is ReviewRead =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.status === 'string' &&
  typeof value.environment === 'string' &&
  (value.branch === undefined || typeof value.branch === 'string') &&
  Array.isArray(value.verdicts);

const isReviewList = (value: unknown): value is ReviewRead[] => Array.isArray(value) && value.every(isReview);

const isDelivery = (value: unknown): value is SpaceDelivery =>
  isRecord(value) && typeof value.notes === 'string' && typeof value.revision === 'number';

const isDeliveryNotes = (value: unknown): value is DeliveryNotes => isRecord(value) && typeof value.notes === 'string';

/** A review as lines a person scans: the version and where it stands, what it waits for, then who said what. */
export const reviewText = (review: ReviewRead): string[] => [
  `${chalk.bold(review.status)}  ${review.branch === undefined ? `${review.environment} r${String(review.revision)}` : `the branch ${review.branch} at change #${String(review.revision)}`}  ${chalk.dim(`#${review.id}`)}` +
    (review.waitingFor.length > 0 ? `  ${chalk.yellow(`waiting for ${review.waitingFor.join(', ')}`)}` : ''),
  `  ${chalk.dim(`asked by ${review.requestedBy.name}${review.reviewers.length > 0 ? ` of ${review.reviewers.map(person => person.name).join(', ')}` : ''}:`)} ${review.note ?? ''}`,
  ...review.verdicts.map(
    verdict =>
      `  ${chalk.dim(`${verdict.by.name}${verdict.by.guest ? ' (client)' : ''}:`)} ${verdict.verdict}${verdict.note ? ` — ${verdict.note}` : ''}`
  )
];

export const reviews = async (options: ReviewsOptions): Promise<void> => {
  const connection = await connectToSpace(options, 'to read the reviews of');
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const query = new URLSearchParams({
    ...(options.status ? { status: options.status } : {}),
    ...(options.environment ? { environment: options.environment } : {}),
    ...(options.branch ? { branch: options.branch } : {})
  });
  const answered = await authorizedRequest<unknown>(
    connection,
    `/spaces/${String(space.id)}/reviews${query.size > 0 ? `?${query.toString()}` : ''}`
  );
  if (!answered.ok) {
    fail('refused-by-platform', answered.error);

    return;
  }

  const { reply } = answered.value;
  const listed = isRecord(reply.data) ? reply.data.reviews : undefined;
  if (reply.status !== 200 || !isReviewList(listed)) {
    fail(
      'refused-by-platform',
      saidIn(reply.data) ??
        (reply.status === 404
          ? 'The platform keeps no reviews for its spaces (404): it is older than this CLI.'
          : `The platform answered ${String(reply.status)} with no reviews.`)
    );

    return;
  }

  if (options.json) {
    console.log(JSON.stringify({ reviews: listed }));

    return;
  }

  if (listed.length === 0) {
    console.log(chalk.dim(`No reviews on ${space.name}.`));

    return;
  }

  console.log(listed.flatMap(reviewText).join('\n'));
  console.log(chalk.dim('Ask one: plitzi space review <environment> --reviewer <name> --note "…"'));
};

export const review = async (environment: string | undefined, options: ReviewOptions): Promise<void> => {
  if ((environment === undefined) === (options.branch === undefined)) {
    fail(
      'wrong-options',
      'Name what to review: a snapshot by its environment (plitzi space review production), or a branch of the draft with --branch.'
    );

    return;
  }

  const connection = await connectToSpace(options, 'to ask a review of');
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const answered = await authorizedRequest<unknown>(connection, `/spaces/${String(space.id)}/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...(environment === undefined ? {} : { environment }),
      ...(options.branch === undefined ? {} : { branch: options.branch }),
      ...(options.revision === undefined ? {} : { revision: options.revision }),
      ...(options.reviewer ? { reviewers: options.reviewer } : {}),
      ...(options.note === undefined ? {} : { note: options.note })
    })
  });
  if (!answered.ok) {
    fail('refused-by-platform', answered.error);

    return;
  }

  const { reply } = answered.value;
  const asked = isRecord(reply.data) && reply.data.done === true ? reply.data.review : undefined;
  if (reply.status !== 200 || !isReview(asked)) {
    fail('refused-by-platform', saidIn(reply.data) ?? `The review was not asked (${String(reply.status)}).`);

    return;
  }

  if (options.json) {
    console.log(JSON.stringify({ review: asked }));

    return;
  }

  console.log(reviewText(asked).join('\n'));
  console.log(chalk.green(`Asked. Who was asked hears of it; read where it stands: plitzi space reviews`));
};

export const deliveryNotes = async (
  environment: string | undefined,
  revision: string | undefined,
  options: DeliveryNotesOptions
): Promise<void> => {
  const connection = await connectToSpace(options, 'to read the deliveries of');
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const base = `/spaces/${String(space.id)}/deliveries`;
  if (environment === undefined || revision === undefined) {
    if (options.write !== undefined) {
      fail(
        'wrong-options',
        'Notes are written for a snapshot: plitzi space delivery-notes <environment> <revision> --write <file>.'
      );

      return;
    }

    const answered = await authorizedRequest<unknown>(connection, base);
    const listed =
      answered.ok && isRecord(answered.value.reply.data) ? answered.value.reply.data.deliveries : undefined;
    if (!answered.ok || !Array.isArray(listed) || !listed.every(isDelivery)) {
      fail(
        'refused-by-platform',
        answered.ok ? (saidIn(answered.value.reply.data) ?? 'No deliveries came back.') : answered.error
      );

      return;
    }

    const deliveries = listed;
    if (options.json) {
      console.log(JSON.stringify({ deliveries }));
    } else if (deliveries.length === 0) {
      console.log(chalk.dim(`Nothing delivered on ${space.name} yet.`));
    } else {
      console.log(
        deliveries
          .map(
            each =>
              `${chalk.bold(`${each.environment} r${String(each.revision)}`)}  ${chalk.dim(`by ${each.by.name}, ${new Date(each.at).toISOString().slice(0, 10)}`)}\n${each.notes}`
          )
          .join('\n\n')
      );
    }

    return;
  }

  const notes =
    options.write === undefined ? undefined : await fs.readFile(options.write, 'utf8').catch(() => undefined);
  if (options.write !== undefined && notes === undefined) {
    fail('bad-value', `${options.write} cannot be read: --write takes a file holding the notes.`);

    return;
  }

  const answered =
    notes === undefined
      ? await authorizedRequest<unknown>(
          connection,
          `${base}/notes?${new URLSearchParams({ environment, revision }).toString()}`
        )
      : await authorizedRequest<unknown>(connection, `${base}/notes`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ environment, revision: Number(revision), notes })
        });
  if (!answered.ok) {
    fail('refused-by-platform', answered.error);

    return;
  }

  const { reply } = answered.value;
  const read = notes === undefined ? reply.data : isRecord(reply.data) ? reply.data.notes : undefined;
  if (reply.status !== 200 || !isDeliveryNotes(read)) {
    fail('refused-by-platform', saidIn(reply.data) ?? `The notes did not come back (${String(reply.status)}).`);

    return;
  }

  if (options.json) {
    console.log(JSON.stringify(read));

    return;
  }

  console.log(read.notes);
  console.log(
    chalk.dim(
      read.drafted
        ? `Written by ${notesWriterOf(read.drafted)}: what Mark delivered in the builder starts from — a person marks it delivered.`
        : `Drafted off the version: write your own with --write <file>, for whoever marks it delivered.`
    )
  );
};
