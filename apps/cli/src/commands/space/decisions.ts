import fs from 'node:fs/promises';

import chalk from 'chalk';

import { isRecord } from '@plitzi/sdk-shared/helpers';

import { authorizedRequest } from '../../account/session';
import { connectToSpace } from '../account/account';
import { fail } from '../shared/terminal';

import type { AccountOptions } from '../account/account';
import type { DecisionNote } from '@plitzi/sdk-shared/handover';

/**
 * `plitzi space decisions` and `plitzi space decision`: the decisions kept with the space — what was decided, why, by
 * whom, and what each is about — read, and one written as the person signed in (or changed, by its id). What an agent
 * keeps without the MCP. Removing one is a person's, in the builder's Handover view.
 *
 *   plitzi space decisions
 *   plitzi space decision "Prices without tax" --why "The client sells to businesses." --page home
 *   plitzi space decision "One typeface" --why-file why.md --id 6b1c…   # that one, changed whole
 */

export interface DecisionsOptions extends AccountOptions {
  json?: boolean;
}

export interface DecisionOptions extends AccountOptions {
  /** Why it was decided, and what it rules out. */
  why?: string;
  /** A file holding the why, whole. */
  whyFile?: string;
  /** The decision to change; a new one when left out. */
  id?: string;
  page?: string;
  element?: string;
  json?: boolean;
}

/** The platform's own words for a refusal, when it said one. */
const saidIn = (data: unknown): string | undefined =>
  isRecord(data) && typeof data.error === 'string'
    ? data.error
    : isRecord(data) && typeof data.reason === 'string'
      ? data.reason
      : undefined;

const isDecision = (value: unknown): value is DecisionNote =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.title === 'string' &&
  typeof value.body === 'string' &&
  typeof value.at === 'number' &&
  isRecord(value.by);

/** What a decision is about, in words: the page or the element. */
const aboutText = (about: DecisionNote['about']): string =>
  about?.elementId ? `the element ${about.elementId}` : about?.pageId ? `the page ${about.pageId}` : 'the whole space';

/** A decision as lines a person scans: what, who and when, then why. */
export const decisionText = (note: DecisionNote): string[] => [
  `${chalk.bold(note.title)}  ${chalk.dim(`#${note.id}`)}`,
  `  ${chalk.dim(`${note.by.name}${note.client ? ` via ${note.client}` : ''}, ${new Date(note.at).toISOString().slice(0, 10)} · about ${aboutText(note.about)}`)}`,
  ...note.body.split('\n').map(line => `  ${line}`)
];

export const decisions = async (options: DecisionsOptions): Promise<void> => {
  const connection = await connectToSpace(options, 'to read the decisions of');
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const answered = await authorizedRequest<unknown>(connection, `/spaces/${String(space.id)}/decisions`);
  if (!answered.ok) {
    fail('refused-by-platform', answered.error);

    return;
  }

  const { reply } = answered.value;
  const listed = isRecord(reply.data) ? reply.data.decisions : undefined;
  if (reply.status !== 200 || !Array.isArray(listed) || !listed.every(isDecision)) {
    fail(
      'refused-by-platform',
      saidIn(reply.data) ??
        (reply.status === 404
          ? 'The platform keeps no decisions for its spaces (404): it is older than this CLI.'
          : `The platform answered ${String(reply.status)} with no decisions.`)
    );

    return;
  }

  if (options.json) {
    console.log(JSON.stringify({ decisions: listed }));

    return;
  }

  if (listed.length === 0) {
    console.log(chalk.dim(`No decision kept on ${space.name} yet.`));
  } else {
    console.log(listed.map(note => decisionText(note).join('\n')).join('\n\n'));
  }

  console.log(chalk.dim('Keep one: plitzi space decision "<what was decided>" --why "<why>"'));
};

export const decision = async (title: string, options: DecisionOptions): Promise<void> => {
  if ((options.why === undefined) === (options.whyFile === undefined)) {
    fail('wrong-options', 'A decision says why: give --why "<text>" or --why-file <file>, one of them.');

    return;
  }

  if (options.page !== undefined && options.element !== undefined) {
    fail('wrong-options', 'A decision is about one thing: --page or --element, not both.');

    return;
  }

  const why =
    options.whyFile === undefined ? options.why : await fs.readFile(options.whyFile, 'utf8').catch(() => undefined);
  if (why === undefined) {
    fail('bad-value', `${options.whyFile ?? ''} cannot be read: --why-file takes a file holding the why.`);

    return;
  }

  const connection = await connectToSpace(options, 'to keep a decision on');
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const answered = await authorizedRequest<unknown>(connection, `/spaces/${String(space.id)}/decisions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...(options.id === undefined ? {} : { id: options.id }),
      title,
      body: why,
      ...(options.page === undefined ? {} : { pageId: options.page }),
      ...(options.element === undefined ? {} : { elementId: options.element })
    })
  });
  if (!answered.ok) {
    fail('refused-by-platform', answered.error);

    return;
  }

  const { reply } = answered.value;
  const kept = isRecord(reply.data) && reply.data.done === true ? reply.data.note : undefined;
  if (reply.status !== 200 || !isDecision(kept)) {
    fail('refused-by-platform', saidIn(reply.data) ?? `The decision was not kept (${String(reply.status)}).`);

    return;
  }

  if (options.json) {
    console.log(JSON.stringify({ note: kept }));

    return;
  }

  console.log(decisionText(kept).join('\n'));
  console.log(
    chalk.green(
      options.id === undefined
        ? 'Kept, as yours: it shows in Handover → Decisions and in the handover summary.'
        : 'Changed: it shows as it is now in Handover → Decisions.'
    )
  );
};
